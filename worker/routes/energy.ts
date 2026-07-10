import { Hono } from 'hono';
import { Bindings } from '../db';

export const energyRoutes = new Hono<{ Bindings: Bindings }>();

const SUN: Record<string, number> = { 'Nairobi': 6.5, 'Mombasa': 7.5, 'Kisumu': 6.8, 'Nakuru': 6.3, 'Kiambu': 6.4, 'Uasin Gishu': 6.5, 'Kilifi': 7.8, 'Machakos': 6.8 };

energyRoutes.post('/analyze', async (c) => {
  const { total_area_sqm, num_floors, num_bedrooms, county, project_type } = await c.req.json();
  if (!total_area_sqm || total_area_sqm <= 0) return c.json({ error: 'total_area_sqm must be positive' }, 400);
  const sun = SUN[county] || 6.5;
  const roofArea = Math.max(total_area_sqm * 0.7 / (num_floors || 1), 1);
  const panels = Math.max(Math.floor(roofArea / 2) * 300, 300);
  const monthlyGen = panels * sun * 0.8 * 30 / 1000;
  const monthlyUse = Math.max(total_area_sqm * (project_type === 'commercial' ? 25 : 12), 1);
  const baseCost = project_type === 'commercial' ? 22 : 18;
  const annualCost = monthlyUse * baseCost * 12;
  const monthlySolarSavings = Math.min(monthlyGen, monthlyUse) * 22;
  const annualSolarSavings = monthlySolarSavings * 12;
  const features = [
    { name: 'Solar Panels', description: `Install ${panels}W with ${Math.ceil(panels / 300)} panels`, cost_kes: panels * 60, annual_savings_kes: Math.round(annualSolarSavings || 1), payback_years: annualSolarSavings > 0 ? Math.round(panels * 60 / annualSolarSavings * 10) / 10 : 99, applicable: true },
    { name: 'Solar Water Heater', description: '200L solar water heating', cost_kes: 65000, annual_savings_kes: Math.round((num_bedrooms || 3) * 1200 * 12), payback_years: Math.round(65000 / ((num_bedrooms || 3) * 1200 * 12) * 10) / 10, applicable: true },
    { name: 'Roof Insulation', description: 'Polystyrene or rockwool', cost_kes: Math.round(roofArea * 850), annual_savings_kes: Math.round(roofArea * 150), payback_years: Math.round(roofArea * 850 / (roofArea * 150) * 10) / 10, applicable: true },
    { name: 'Natural Ventilation', description: 'Cross-ventilation windows', cost_kes: Math.round(total_area_sqm * 200), annual_savings_kes: Math.round(annualCost * 0.15), payback_years: Math.round(total_area_sqm * 200 / (annualCost * 0.15) * 10) / 10, applicable: true },
    { name: 'Rainwater Harvesting', description: `Collect from ${Math.round(roofArea)}m² roof`, cost_kes: 45000, annual_savings_kes: 18000, payback_years: 2.5, applicable: true },
    { name: 'LED Lighting', description: 'Full LED with motion sensors', cost_kes: Math.round(total_area_sqm * 150), annual_savings_kes: Math.round(total_area_sqm * 80), payback_years: Math.round(total_area_sqm * 150 / (total_area_sqm * 80) * 10) / 10, applicable: true },
  ];
  const tgc = features.reduce((s, f) => s + f.cost_kes, 0);
  const tgs = features.reduce((s, f) => s + f.annual_savings_kes, 0);
  const score = Math.min(100, Math.round((annualSolarSavings / annualCost) * 40 + (tgs / annualCost) * 30 + (sun / 8) * 30));
  let rating = 'D'; if (score >= 80) rating = 'A+'; else if (score >= 65) rating = 'A'; else if (score >= 50) rating = 'B'; else if (score >= 35) rating = 'C';
  return c.json({
    solar: { roof_area_m2: Math.round(roofArea), panel_capacity_w: panels, num_panels: Math.ceil(panels / 300), sun_hours_avg: sun, monthly_generation_kwh: Math.round(monthlyGen), monthly_savings_kes: Math.round(monthlySolarSavings) },
    consumption: { monthly_kwh: Math.round(monthlyUse), annual_kwh: Math.round(monthlyUse * 12), annual_cost_kes: Math.round(annualCost), monthly_cost_kes: Math.round(monthlyUse * baseCost) },
    overall_rating: rating, efficiency_score: score, green_features: features,
    recommendations: [`${county || 'Location'}: avg ${sun}h sunlight daily - excellent for solar`, 'Kenya Feed-in-Tariff: sell excess to KPLC', 'Use bamboo for sustainable interior finishes', 'Rainwater harvesting recommended year-round', 'Cross-ventilation reduces cooling by 30-40%', 'Plant indigenous trees for natural shade'],
    total_green_investment_kes: tgc, total_annual_savings_kes: tgs, payback_period_years: tgs > 0 ? Math.round(tgc / tgs * 10) / 10 : 99,
  });
});

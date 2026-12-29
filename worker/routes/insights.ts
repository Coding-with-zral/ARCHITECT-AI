import { Hono } from 'hono';
import { Bindings, uid } from '../db';
import {
  computeCostItems,
  computeEnergyRating,
  computeStructuralSuggestions,
  generateFloorRooms,
  getCountyProfile,
} from '../analytics';

export const insightsRoutes = new Hono<{ Bindings: Bindings }>();

interface InsightAlert {
  id: string;
  project_id: string;
  project_name: string;
  category: 'budget' | 'energy' | 'structural' | 'procurement' | 'planning';
  severity: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
  impact_kes: number;
  action_path: string;
}

insightsRoutes.get('/', async (c) => {
  const db = c.env.DB;
  const projects = (await db.prepare('SELECT * FROM projects ORDER BY updated_at DESC').all()).results as any[];
  const materials = (await db.prepare('SELECT * FROM materials').all()).results as any[];
  const estimates = (await db.prepare('SELECT * FROM cost_estimates').all()).results as any[];
  const plans = (await db.prepare('SELECT project_id, rooms_json FROM floor_plans').all()).results as any[];

  const alerts: InsightAlert[] = [];
  let totalSavings = 0;
  let overBudgetCount = 0;
  let lowEnergyCount = 0;
  let highRiskSoilCount = 0;

  for (const p of projects) {
    const profile = getCountyProfile(p.county);
    const estCost = Number(p.estimated_cost_kes || 0);
    const budget = Number(p.budget_kes || 0);

    // 1. Budget variance check
    if (budget > 0 && estCost > budget) {
      overBudgetCount++;
      const over = Math.round(estCost - budget);
      const pct = Math.round((over / budget) * 100);
      alerts.push({
        id: `budget-${p.id}`,
        project_id: p.id,
        project_name: p.name,
        category: 'budget',
        severity: pct >= 10 ? 'high' : 'medium',
        title: `Over budget by ${pct}%`,
        detail: `${p.name} exceeds target budget (${Math.round(budget / 1e6 * 10) / 10}M) by KES ${over.toLocaleString()}.`,
        impact_kes: over,
        action_path: `/cost-estimator?project=${p.id}`,
      });
    }

    // 2. Automated energy efficiency gap
    const energy = computeEnergyRating(Number(p.total_area_sqm), Number(p.num_floors), Number(p.num_bedrooms), p.county, p.project_type);
    if (p.energy_rating !== energy.rating && (energy.rating === 'A+' || energy.rating === 'A' || energy.rating === 'B')) {
      lowEnergyCount++;
      alerts.push({
        id: `energy-${p.id}`,
        project_id: p.id,
        project_name: p.name,
        category: 'energy',
        severity: 'medium',
        title: `Upgradeable to ${energy.rating} (${energy.paybackYears} yr payback)`,
        detail: `${profile.sun_hours}h/day peak sun in ${p.county} unlocks ~KES ${energy.annualSavingsKes.toLocaleString()}/yr savings.`,
        impact_kes: energy.annualSavingsKes,
        action_path: `/energy?project=${p.id}`,
      });
    }

    // 3. Geotechnical / coastal / seismic soil alerts
    if (profile.soil.toLowerCase().includes('black cotton') || profile.seismic_zone === '2B' || profile.wind_speed >= 150) {
      highRiskSoilCount++;
      alerts.push({
        id: `struct-${p.id}`,
        project_id: p.id,
        project_name: p.name,
        category: 'structural',
        severity: profile.soil.toLowerCase().includes('black cotton') ? 'high' : 'medium',
        title: `${profile.soil} / Zone ${profile.seismic_zone}`,
        detail: `${p.county} conditions require specialized ${profile.soil.toLowerCase().includes('black cotton') ? 'raft/1.5m excavation' : profile.wind_speed >= 150 ? 'wind bracing & sulfate protection' : 'Zone 2B seismic detailing'}.`,
        impact_kes: Math.round(Number(p.total_area_sqm) * 2000),
        action_path: `/structural?project=${p.id}`,
      });
    }

    // 4. Procurement cost optimization across project BOQ
    const pEsts = estimates.filter(e => e.project_id === p.id);
    let projSavings = 0;
    for (const e of pEsts) {
      const unitLower = String(e.unit || '').trim().toLowerCase();
      const match = materials.filter(m => {
        const catMatch =
          m.category === e.category ||
          (e.category === 'walls' && (m.category === 'blocks' || m.category === 'cement')) ||
          (e.category === 'foundation' && (m.category === 'cement' || m.category === 'steel')) ||
          (e.category === 'roofing' && m.category === 'roofing') ||
          (e.category === 'flooring' && m.category === 'finishing') ||
          (e.category === 'finishing' && m.category === 'finishing') ||
          (e.category === 'plumbing' && m.category === 'plumbing') ||
          (e.category === 'electrical' && m.category === 'electrical');
        const unitMatch = String(m.unit || '').trim().toLowerCase() === unitLower;
        return catMatch && unitMatch && m.name !== e.item;
      });
      const cheaper = match
        .filter(m => Number(m.unit_price_kes) < Number(e.unit_cost_kes))
        .sort((a, b) => Number(a.unit_price_kes) - Number(b.unit_price_kes))[0];
      if (cheaper) {
        projSavings += Math.round((Number(e.unit_cost_kes) - Number(cheaper.unit_price_kes)) * Number(e.quantity));
      }
    }
    if (projSavings > 50000) {
      totalSavings += projSavings;
      alerts.push({
        id: `proc-${p.id}`,
        project_id: p.id,
        project_name: p.name,
        category: 'procurement',
        severity: 'low',
        title: `Catalog savings available`,
        detail: `Cheaper local material equivalents could reduce unit costs by ~KES ${projSavings.toLocaleString()}.`,
        impact_kes: projSavings,
        action_path: `/materials`,
      });
    }

    // 5. Missing floor plan rooms check
    const pPlans = plans.filter(fp => fp.project_id === p.id);
    const hasRooms = pPlans.some(fp => {
      try { return JSON.parse(fp.rooms_json || '[]').length > 0; } catch { return false; }
    });
    if (!hasRooms) {
      alerts.push({
        id: `plan-${p.id}`,
        project_id: p.id,
        project_name: p.name,
        category: 'planning',
        severity: 'low',
        title: `Empty floor plan layout`,
        detail: `Run auto-analysis to generate dimensioned rooms for ${p.num_floors} ${Number(p.num_floors) === 1 ? 'floor' : 'floors'}.`,
        impact_kes: 0,
        action_path: `/floor-plans?project=${p.id}`,
      });
    }
  }

  const severityOrder = { high: 1, medium: 2, low: 3 };
  alerts.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity] || b.impact_kes - a.impact_kes);

  return c.json({
    summary: {
      total_projects_analyzed: projects.length,
      over_budget_projects: overBudgetCount,
      solar_upgrade_opportunities: lowEnergyCount,
      high_risk_sites: highRiskSoilCount,
      total_identified_savings_kes: totalSavings,
      active_alerts: alerts.length,
    },
    alerts: alerts.slice(0, 12),
    generated_at: new Date().toISOString(),
  });
});

// Recalculate floor plans, county-adjusted BOQ, structural notes, and energy rating automatically
insightsRoutes.post('/recalculate', async (c) => {
  const db = c.env.DB;
  const body = await c.req.json().catch(() => null) as { project_id?: string; include_costs?: boolean; include_plans?: boolean; confirm_replace?: boolean } | null;
  if (!body || body.confirm_replace !== true || (body.project_id !== undefined && (typeof body.project_id !== 'string' || !body.project_id.trim() || body.project_id.length > 128))) {
    return c.json({ error: 'Explicit confirmation is required for sample replacement' }, 400);
  }
  // This route is bundled only into the browser-local in-memory demo. Bound the local bulk action.
  const targetProjects = body.project_id
    ? (await db.prepare('SELECT * FROM projects WHERE id=?').bind(body.project_id).all()).results as any[]
    : (await db.prepare('SELECT * FROM projects LIMIT 51').all()).results as any[];
  if (targetProjects.length > 50) return c.json({ error: 'Re-analyze at most 50 sample projects at a time' }, 400);
  if (targetProjects.length === 0) return c.json({ error: 'No matching project found' }, 404);

  const includeCosts = body.include_costs === true;
  const includePlans = body.include_plans === true;
  let updatedCount = 0;

  for (const p of targetProjects) {
    const area = Math.max(Number(p.total_area_sqm || 100), 20);
    const floors = Math.max(Number(p.num_floors || 1), 1);
    const beds = Number(p.num_bedrooms || 0);
    const baths = Math.max(Number(p.num_bathrooms || 1), 1);
    const county = String(p.county || 'Nairobi');
    const pt = String(p.project_type || 'residential');

    const batch = [];

    // Energy rating auto-calculation
    const energy = computeEnergyRating(area, floors, beds, county, pt);

    // Structural suggestions refresh
    batch.push(db.prepare('DELETE FROM structural_suggestions WHERE project_id=?').bind(p.id));
    const sStmt = db.prepare(
      'INSERT INTO structural_suggestions (id,project_id,category,title,description,priority,estimated_cost_impact_kes,building_code_reference) VALUES (?,?,?,?,?,?,?,?)'
    );
    for (const s of computeStructuralSuggestions(county, floors, area)) {
      batch.push(sStmt.bind(uid(), p.id, ...s));
    }

    // County-adjusted BOQ refresh
    let estimatedCost = Number(p.estimated_cost_kes || 0);
    if (includeCosts) {
      batch.push(db.prepare('DELETE FROM cost_estimates WHERE project_id=?').bind(p.id));
      const cStmt = db.prepare(
        'INSERT INTO cost_estimates (id,project_id,category,item,quantity,unit,unit_cost_kes,total_cost_kes,supplier,notes) VALUES (?,?,?,?,?,?,?,?,?,?)'
      );
      const costs = computeCostItems(pt, county, area, floors, baths);
      estimatedCost = costs.reduce((sum, item) => sum + item[5], 0);
      for (const item of costs) {
        batch.push(cStmt.bind(uid(), p.id, ...item));
      }
    }

    // Floor plan auto-generation (fill empty plans or regenerate when specifically targeted)
    if (includePlans) {
      const existingPlans = (await db.prepare('SELECT * FROM floor_plans WHERE project_id=? ORDER BY floor_number ASC').bind(p.id).all()).results as any[];
      const hasEmpty = existingPlans.length === 0 || existingPlans.some(fp => {
        try { return JSON.parse(fp.rooms_json || '[]').length === 0; } catch { return true; }
      });
      if (hasEmpty || body.project_id) {
        batch.push(db.prepare('DELETE FROM floor_plans WHERE project_id=?').bind(p.id));
        const fpStmt = db.prepare('INSERT INTO floor_plans (id,project_id,floor_number,name,rooms_json,total_area_sqm) VALUES (?,?,?,?,?,?)');
        const floorCount = Math.min(floors, 8);
        for (let f = 1; f <= floorCount; f++) {
          const rooms = generateFloorRooms(pt, f, floorCount, area / floorCount, beds, baths, p.id.slice(0, 6));
          const sumArea = Math.round(rooms.reduce((s, r) => s + r.area_sqm, 0) * 10) / 10;
          batch.push(fpStmt.bind(uid(), p.id, f, floorCount === 1 ? 'Ground Floor' : `Floor ${f}`, JSON.stringify(rooms), sumArea));
        }
      }
    }

    batch.push(
      db.prepare("UPDATE projects SET estimated_cost_kes=?, energy_rating=?, updated_at=datetime('now') WHERE id=?")
        .bind(Math.round(estimatedCost), energy.rating, p.id)
    );

    await db.batch(batch);
    updatedCount++;
  }

  return c.json({
    status: 'ok',
    recalculated_projects: updatedCount,
    timestamp: new Date().toISOString(),
  });
});

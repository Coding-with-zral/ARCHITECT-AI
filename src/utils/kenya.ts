export const KENYA_COUNTIES = [
  { name: 'Nairobi', region: 'Central', avg_cost_sqm: 28000, soil: 'Volcanic clay', climate: 'Sub-humid' },
  { name: 'Mombasa', region: 'Coast', avg_cost_sqm: 25000, soil: 'Coral limestone', climate: 'Tropical' },
  { name: 'Kisumu', region: 'Western', avg_cost_sqm: 20000, soil: 'Black cotton', climate: 'Lake basin' },
  { name: 'Nakuru', region: 'Rift Valley', avg_cost_sqm: 22000, soil: 'Volcanic', climate: 'Highland' },
  { name: 'Kiambu', region: 'Central', avg_cost_sqm: 26000, soil: 'Red volcanic', climate: 'Sub-humid' },
  { name: 'Uasin Gishu', region: 'Rift Valley', avg_cost_sqm: 19000, soil: 'Clay loam', climate: 'Highland' },
  { name: 'Kilifi', region: 'Coast', avg_cost_sqm: 18000, soil: 'Sandy coastal', climate: 'Tropical' },
  { name: 'Machakos', region: 'Eastern', avg_cost_sqm: 21000, soil: 'Black cotton', climate: 'Semi-arid' },
  { name: 'Meru', region: 'Eastern', avg_cost_sqm: 20000, soil: 'Volcanic loam', climate: 'Highland' },
  { name: 'Nyeri', region: 'Central', avg_cost_sqm: 23000, soil: 'Red volcanic', climate: 'Highland' },
  { name: 'Narok', region: 'Rift Valley', avg_cost_sqm: 17000, soil: 'Sandy loam', climate: 'Semi-arid' },
  { name: 'Embu', region: 'Eastern', avg_cost_sqm: 19000, soil: 'Volcanic', climate: 'Highland' },
  { name: 'Kakamega', region: 'Western', avg_cost_sqm: 17500, soil: 'Clay', climate: 'Sub-humid' },
  { name: 'Bungoma', region: 'Western', avg_cost_sqm: 16000, soil: 'Black cotton', climate: 'Sub-humid' },
  { name: 'Laikipia', region: 'Central', avg_cost_sqm: 18000, soil: 'Mixed', climate: 'Semi-arid' },
];

export const COUNTY_MAP: Record<string, string> = Object.fromEntries(
  KENYA_COUNTIES.map(c => [c.name, c.region])
);

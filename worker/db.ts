import { MATERIALS_DATA } from './data/materials';
import { PROJECTS_DATA } from './data/projects';

export type Bindings = { DB: D1Database };

let seeded = false;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT DEFAULT '',
    project_type TEXT NOT NULL DEFAULT 'residential', status TEXT NOT NULL DEFAULT 'draft',
    location TEXT DEFAULT '', county TEXT DEFAULT 'Nairobi',
    total_area_sqm REAL DEFAULT 0, num_floors INTEGER DEFAULT 1,
    num_bedrooms INTEGER DEFAULT 3, num_bathrooms INTEGER DEFAULT 2,
    budget_kes REAL DEFAULT 0, estimated_cost_kes REAL DEFAULT 0,
    energy_rating TEXT DEFAULT 'C',
    created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS floor_plans (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL,
    floor_number INTEGER NOT NULL DEFAULT 1, name TEXT NOT NULL DEFAULT 'Ground Floor',
    rooms_json TEXT DEFAULT '[]', total_area_sqm REAL DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS cost_estimates (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL, category TEXT NOT NULL,
    item TEXT NOT NULL, quantity REAL DEFAULT 0, unit TEXT DEFAULT 'pcs',
    unit_cost_kes REAL DEFAULT 0, total_cost_kes REAL DEFAULT 0,
    supplier TEXT DEFAULT '', notes TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS materials (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
    unit TEXT NOT NULL, unit_price_kes REAL NOT NULL,
    supplier TEXT DEFAULT '', location TEXT DEFAULT '',
    in_stock INTEGER DEFAULT 1, eco_friendly INTEGER DEFAULT 0,
    thermal_rating REAL DEFAULT 3, durability_years INTEGER DEFAULT 25,
    description TEXT DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS structural_suggestions (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL, category TEXT NOT NULL,
    title TEXT NOT NULL, description TEXT NOT NULL, priority TEXT DEFAULT 'medium',
    estimated_cost_impact_kes REAL DEFAULT 0, building_code_reference TEXT DEFAULT ''
  )`,
];

export async function ensureSeeded(db: D1Database): Promise<void> {
  if (seeded) return;

  for (const sql of SCHEMA) {
    try { await db.prepare(sql).run(); } catch (e) { console.error('Schema error:', e); }
  }

  const count = await db.prepare('SELECT COUNT(*) as c FROM materials').first();
  if (Number(count?.c) > 0) { seeded = true; return; }

  await seedMaterials(db);
  await seedProjects(db);
  seeded = true;
}

function uid(): string { return crypto.randomUUID(); }

async function seedMaterials(db: D1Database) {
  const stmt = db.prepare('INSERT INTO materials (id,name,category,unit,unit_price_kes,supplier,location,in_stock,eco_friendly,thermal_rating,durability_years,description) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
  const batch = MATERIALS_DATA.map(m => stmt.bind(uid(), ...m));
  for (let i = 0; i < batch.length; i += 50) {
    try { await db.batch(batch.slice(i, i + 50)); } catch (e) { console.error('Seed materials error:', e); }
  }
}

async function seedProjects(db: D1Database) {
  const pStmt = db.prepare('INSERT INTO projects (id,name,description,project_type,status,location,county,total_area_sqm,num_floors,num_bedrooms,num_bathrooms,budget_kes,estimated_cost_kes,energy_rating) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const fpStmt = db.prepare('INSERT INTO floor_plans (id,project_id,floor_number,name,rooms_json,total_area_sqm) VALUES (?,?,?,?,?,?)');
  const cStmt = db.prepare('INSERT INTO cost_estimates (id,project_id,category,item,quantity,unit,unit_cost_kes,total_cost_kes,supplier,notes) VALUES (?,?,?,?,?,?,?,?,?,?)');
  const sStmt = db.prepare('INSERT INTO structural_suggestions (id,project_id,category,title,description,priority,estimated_cost_impact_kes,building_code_reference) VALUES (?,?,?,?,?,?,?,?)');

  for (const p of PROJECTS_DATA) {
    const pid = uid();
    const batch: D1PreparedStatement[] = [pStmt.bind(pid, ...p)];
    const area = Number(p[6]); const floors = Number(p[7]); const pt = String(p[2]); const baths = Number(p[9]); const county = String(p[5]);
    for (let f = 0; f < floors; f++) {
      batch.push(fpStmt.bind(uid(), pid, f + 1, floors === 1 ? 'Ground Floor' : `Floor ${f + 1}`, '[]', area / floors));
    }
    for (const c of genCosts(pt, area, baths)) batch.push(cStmt.bind(uid(), pid, ...c));
    for (const s of genStructural(county, floors, area)) batch.push(sStmt.bind(uid(), pid, ...s));
    try { await db.batch(batch); } catch (e) { console.error('Seed project error:', e); }
  }
}

function genCosts(pt: string, area: number, baths: number): [string, string, number, string, number, number, string, string][] {
  return [
    ['foundation', 'Foundation & Footings', area * 0.3, 'm3', 8500, Math.round(area * 0.3 * 8500), 'Various', 'Excavation and concrete'],
    ['walls', 'Block Walling', area * 1.8, 'm2', 1800, Math.round(area * 1.8 * 1800), 'Various', 'Machine cut stones'],
    ['roofing', 'Roofing System', area * 0.9, 'm2', 3500, Math.round(area * 0.9 * 3500), 'Mabati Rolling Mills', 'Colorbond'],
    ['flooring', 'Floor Finishes', area, 'm2', 2500, Math.round(area * 2500), 'Tile Centre Kenya', 'Ceramic tiles'],
    ['plumbing', 'Plumbing Works', baths + 1, 'points', 85000, (baths + 1) * 85000, 'Various', 'Pipes and fixtures'],
    ['electrical', 'Electrical Works', area * 0.5, 'points', 3500, Math.round(area * 0.5 * 3500), 'Various', 'Wiring and DB'],
    ['finishing', 'Painting', area * 3, 'm2', 450, Math.round(area * 3 * 450), 'Kansai Paints', 'Primer + 2 coats'],
    ['labor', 'Construction Labor', area, 'm2', pt === 'commercial' ? 14000 : 10000, Math.round(area * (pt === 'commercial' ? 14000 : 10000)), 'Contractor', 'Skilled labor'],
    ['permits', 'Building Permits', 1, 'lot', 150000, 150000, 'County Government', 'Plan approval'],
    ['landscaping', 'Landscaping', area * 0.3, 'm2', 1200, Math.round(area * 0.3 * 1200), 'Various', 'Driveway, garden'],
  ];
}

function genStructural(county: string, floors: number, area: number): [string, string, string, string, number, string][] {
  return [
    ['Foundation', 'Foundation Type', county === 'Mombasa' ? 'Coastal soils: deep pad or pile foundations.' : 'Strip foundation suitable for this area.', floors > 2 ? 'high' : 'medium', area * 2000, 'KS 1209:2020'],
    ['Structural Frame', 'Frame System', floors >= 3 ? 'RC frame with shear walls. Min C30 concrete.' : 'Load-bearing masonry with ring beam.', floors >= 3 ? 'critical' : 'medium', floors >= 3 ? 2500000 : 500000, 'KS 1207:2020'],
    ['Seismic', 'Seismic Compliance', 'Zone 2A. Ductile detailing required.', 'medium', 800000, 'KS 1208:2020'],
    ['Drainage', 'Drainage & Waterproofing', 'Perimeter drainage for rainy seasons.', 'high', 450000, 'KS 1212:2020'],
    ['Wind', 'Wind Load', (county === 'Mombasa' || county === 'Kilifi') ? 'Coastal: 150km/h design speed.' : 'Standard inland wind loads.', county === 'Mombasa' ? 'high' : 'low', 350000, 'KS 1206:2020'],
  ];
}

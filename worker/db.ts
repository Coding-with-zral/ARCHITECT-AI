import { MATERIALS_DATA } from './data/materials';
import { PROJECTS_DATA } from './data/projects';
import { computeCostItems, computeEnergyRating, computeStructuralSuggestions, generateFloorRooms } from './analytics';

export interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>;
}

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

export function uid(): string { return crypto.randomUUID(); }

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
    const area = Number(p[6]);
    const floors = Number(p[7]);
    const pt = String(p[2]);
    const beds = Number(p[8]);
    const baths = Number(p[9]);
    const county = String(p[5]);
    const budget = Number(p[10]);

    const autoCosts = computeCostItems(pt, county, area, floors, baths);
    const autoEnergy = computeEnergyRating(area, floors, beds, county, pt);
    const rowCopy = [...p];
    // Keep realistic county-driven cost and preserve intentional variance for analysis
    rowCopy[11] = Number(p[11]) || autoCosts.reduce((s, c) => s + c[5], 0);
    rowCopy[12] = rowCopy[12] || autoEnergy.rating;

    const batch: D1PreparedStatement[] = [pStmt.bind(pid, ...rowCopy)];
    const floorCap = Math.min(floors, 8);
    for (let f = 1; f <= floorCap; f++) {
      const rooms = generateFloorRooms(pt, f, floorCap, area / floorCap, beds, baths, pid.slice(0, 6));
      const floorTotal = Math.round(rooms.reduce((s, r) => s + r.area_sqm, 0) * 10) / 10;
      batch.push(fpStmt.bind(uid(), pid, f, floorCap === 1 ? 'Ground Floor' : `Floor ${f}`, JSON.stringify(rooms), floorTotal));
    }
    for (const c of autoCosts) batch.push(cStmt.bind(uid(), pid, ...c));
    for (const s of computeStructuralSuggestions(county, floors, area)) batch.push(sStmt.bind(uid(), pid, ...s));
    try { await db.batch(batch); } catch (e) { console.error('Seed project error:', e); }
    void budget;
  }
}

export function genCosts(pt: string, area: number, baths: number, county = 'Nairobi', floors = 1): [string, string, number, string, number, number, string, string][] {
  return computeCostItems(pt, county, area, floors, baths);
}

export function genStructural(county: string, floors: number, area: number): [string, string, string, string, number, string][] {
  return computeStructuralSuggestions(county, floors, area);
}

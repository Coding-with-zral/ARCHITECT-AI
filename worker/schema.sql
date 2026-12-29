-- Additive schema only. Local review; never run against live D1 without explicit migration approval.

CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT DEFAULT '',
    project_type TEXT NOT NULL DEFAULT 'residential', status TEXT NOT NULL DEFAULT 'draft',
    location TEXT DEFAULT '', county TEXT DEFAULT 'Nairobi',
    total_area_sqm REAL DEFAULT 0, num_floors INTEGER DEFAULT 1,
    num_bedrooms INTEGER DEFAULT 3, num_bathrooms INTEGER DEFAULT 2,
    budget_kes REAL DEFAULT 0, estimated_cost_kes REAL DEFAULT 0,
    energy_rating TEXT DEFAULT 'C',
    created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now'))
  );

CREATE TABLE IF NOT EXISTS floor_plans (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL,
    floor_number INTEGER NOT NULL DEFAULT 1, name TEXT NOT NULL DEFAULT 'Ground Floor',
    rooms_json TEXT DEFAULT '[]', total_area_sqm REAL DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

CREATE TABLE IF NOT EXISTS cost_estimates (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL, category TEXT NOT NULL,
    item TEXT NOT NULL, quantity REAL DEFAULT 0, unit TEXT DEFAULT 'pcs',
    unit_cost_kes REAL DEFAULT 0, total_cost_kes REAL DEFAULT 0,
    supplier TEXT DEFAULT '', notes TEXT DEFAULT ''
  );

CREATE TABLE IF NOT EXISTS materials (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
    unit TEXT NOT NULL, unit_price_kes REAL NOT NULL,
    supplier TEXT DEFAULT '', location TEXT DEFAULT '',
    in_stock INTEGER DEFAULT 1, eco_friendly INTEGER DEFAULT 0,
    thermal_rating REAL DEFAULT 3, durability_years INTEGER DEFAULT 25,
    description TEXT DEFAULT ''
  );

CREATE TABLE IF NOT EXISTS structural_suggestions (
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL, category TEXT NOT NULL,
    title TEXT NOT NULL, description TEXT NOT NULL, priority TEXT DEFAULT 'medium',
    estimated_cost_impact_kes REAL DEFAULT 0, building_code_reference TEXT DEFAULT ''
  );

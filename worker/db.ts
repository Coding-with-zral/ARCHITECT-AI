export type Bindings = { DB: D1Database };

export async function ensureSeeded(db: D1Database): Promise<void> {
  await initSchema(db);
  const count = await db.prepare('SELECT COUNT(*) as c FROM materials').first();
  if (Number(count?.c) > 0) return;

  await seedMaterials(db);
  await seedProjects(db);
}

async function initSchema(db: D1Database) {
  await db.exec(`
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
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS cost_estimates (
      id TEXT PRIMARY KEY, project_id TEXT NOT NULL, category TEXT NOT NULL,
      item TEXT NOT NULL, quantity REAL DEFAULT 0, unit TEXT DEFAULT 'pcs',
      unit_cost_kes REAL DEFAULT 0, total_cost_kes REAL DEFAULT 0,
      supplier TEXT DEFAULT '', notes TEXT DEFAULT '',
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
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
      estimated_cost_impact_kes REAL DEFAULT 0, building_code_reference TEXT DEFAULT '',
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );
  `);
}

function uid(): string {
  return crypto.randomUUID();
}

async function seedMaterials(db: D1Database) {
  const materials: [string,string,string,number,string,string,number,number,number,number,string][] = [
    ['Portland Cement 50kg','cement','bag',750,'East African Portland Cement','Athi River',1,0,3,50,'Standard Portland cement'],
    ['Bamburi Cement 50kg','cement','bag',780,'Bamburi Cement','Mombasa',1,0,3,50,'High-quality cement from Bamburi'],
    ['Ready Mix Concrete C25','cement','m3',8500,'Mars Concrete','Nairobi',1,0,3,50,'Ready mix concrete grade C25'],
    ['Steel Rebar Y12','steel','length',950,'Devki Steel','Nairobi',1,0,2,60,'12mm steel reinforcement bar, 12m'],
    ['Steel Rebar Y16','steel','length',1680,'Devki Steel','Nairobi',1,0,2,60,'16mm steel reinforcement bar, 12m'],
    ['Steel Rebar Y20','steel','length',2600,'Devki Steel','Nairobi',1,0,2,60,'20mm steel reinforcement bar, 12m'],
    ['Binding Wire 25kg','steel','roll',3200,'Sameer Africa','Nairobi',1,0,2,40,'Galvanized binding wire'],
    ['Machine Cut Stones 6x8x12','blocks','piece',35,'Machakos Stone Quarry','Machakos',1,0,4,60,'Machine cut quarry stones'],
    ['Concrete Hollow Blocks 6in','blocks','piece',45,'Simba Cement Blocks','Nairobi',1,0,3,50,'6-inch hollow concrete blocks'],
    ['Concrete Hollow Blocks 4in','blocks','piece',30,'Simba Cement Blocks','Nairobi',1,0,3,50,'4-inch hollow blocks'],
    ['Naturally Fired Bricks','blocks','piece',25,'Local Artisans','Machakos',1,1,5,50,'Traditional fire-clay bricks'],
    ['Cypress Timber 2x3','timber','piece',650,'Kenya Forestry','Nyeri',1,1,5,30,'Cypress for door/window frames'],
    ['Mahogany Timber 2x2','timber','piece',1200,'Timber Mart','Nairobi',1,1,4,40,'Premium mahogany for finishes'],
    ['Pine Timber Plank 1x8','timber','piece',450,'Kenya Forestry','Nyeri',1,1,4,20,'Pine planks for ceiling/flooring'],
    ['GCI Roofing Sheet 2.4m','roofing','sheet',520,'Mabati Rolling Mills','Athi River',1,0,2,25,'Pre-painted galvanized iron sheet'],
    ['Colorbond Roofing Sheet 2.4m','roofing','sheet',850,'Mabati Rolling Mills','Athi River',1,0,2,30,'Premium colorbond roofing'],
    ['Roofing Tiles Concrete','roofing','piece',95,'Roof Tiles Kenya','Nairobi',1,0,4,40,'Concrete roof tiles'],
    ['Ceramic Floor Tiles 60x60','finishing','m2',1200,'Tile Centre Kenya','Nairobi',1,0,3,30,'Porcelain floor tiles 60x60cm'],
    ['Wall Paint 20L','finishing','tin',5500,'Kansai Paints','Nairobi',1,0,3,10,'Exterior wall paint 20 liters'],
    ['Gypsum Board 4x8','finishing','sheet',950,'Gypsum Board Kenya','Nairobi',1,0,4,30,'Standard gypsum ceiling board'],
    ['PVC Pipe 4in 3m','plumbing','length',450,'Kevian Kenya','Nairobi',1,0,3,30,'4-inch PVC drainage pipe'],
    ['PVC Pipe 2in 3m','plumbing','length',220,'Kevian Kenya','Nairobi',1,0,3,30,'2-inch PVC water pipe'],
    ['Water Tank 1000L','plumbing','piece',8500,'Roto Tanks','Nairobi',1,0,3,15,'Polyethylene water storage tank'],
    ['Cable 2.5mm 100m','electrical','roll',4200,'Kable Haliki','Nairobi',1,0,2,30,'2.5mm cable for lighting'],
    ['Cable 4mm 100m','electrical','roll',6500,'Kable Haliki','Nairobi',1,0,2,30,'4mm cable for sockets'],
    ['Consumer Unit 12-Way','electrical','piece',4500,'Schneider Electric','Nairobi',1,0,3,20,'12-way distribution board'],
    ['Solar Panel 300W','energy','piece',18000,'M-KOPA Solar','Nairobi',1,1,5,25,'300W monocrystalline solar panel'],
    ['Solar Water Heater 200L','energy','piece',65000,'Flat Dish Kenya','Nairobi',1,1,5,20,'200-liter solar water heating system'],
    ['Polystyrene Foam Board','insulation','m2',450,'Polystyrene Kenya','Nairobi',1,0,5,30,'EPS foam insulation board'],
    ['Rockwool Insulation','insulation','m2',850,'Rockwool EA','Nairobi',1,1,5,50,'Mineral wool insulation'],
    ['Standard Toilet','fixtures','piece',12000,'Various','Nairobi',1,0,3,25,'One-piece ceramic toilet'],
    ['Shower Head Set','fixtures','set',4500,'Hansgrohe EA','Nairobi',1,0,3,15,'Complete shower head with mixer'],
    ['Kitchen Sink Stainless','fixtures','piece',8500,'Franke Kenya','Nairobi',1,0,3,20,'Double bowl stainless steel sink'],
  ];
  const stmt = db.prepare('INSERT INTO materials (id,name,category,unit,unit_price_kes,supplier,location,in_stock,eco_friendly,thermal_rating,durability_years,description) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
  const batch = materials.map(m => stmt.bind(uid(), m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], m[9], m[10]));
  await db.batch(batch);
}

async function seedProjects(db: D1Database) {
  const projects = [
    ['Runda Modern Villa','Contemporary 5-bedroom villa with solar integration','residential','in_progress','Runda Estate','Nairobi',450,2,5,4,15000000,14200000,'A'],
    ['Westlands Office Tower','Mixed-use commercial building, 8 floors','commercial','review','Westlands Business Park','Nairobi',2400,8,0,16,180000000,165000000,'B'],
    ['Kilimani Townhouse','3-story townhouse complex with 4 units','residential','draft','Kilimani','Nairobi',180,3,3,2,6500000,7200000,'C'],
    ['Mombasa Beach House','Coastal-style residence with enhanced ventilation','residential','construction','Nyali Beach','Mombasa',320,2,4,3,12000000,11500000,'A'],
    ['Kisumu Hospital Extension','New wing for outpatient department','institutional','approved','Kisumu CBD','Kisumu',800,3,0,8,45000000,42000000,'B'],
    ['Nakuru Shopping Mall','Two-story retail and entertainment complex','commercial','in_progress','Nakuru CBD','Nakuru',3500,2,0,20,120000000,135000000,'C'],
    ['Kiambu Green Estate','Eco-friendly housing with solar and rainwater','mixed_use','in_progress','Kiambu Town','Kiambu',1200,2,3,2,8500000,7800000,'A'],
    ['Eldoret Warehouse','Industrial storage and distribution center','industrial','draft','Eldoret Industrial Area','Uasin Gishu',5000,1,0,4,85000000,78000000,'D'],
  ];
  const pStmt = db.prepare('INSERT INTO projects (id,name,description,project_type,status,location,county,total_area_sqm,num_floors,num_bedrooms,num_bathrooms,budget_kes,estimated_cost_kes,energy_rating) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const fpStmt = db.prepare('INSERT INTO floor_plans (id,project_id,floor_number,name,rooms_json,total_area_sqm) VALUES (?,?,?,?,?,?)');
  const cStmt = db.prepare('INSERT INTO cost_estimates (id,project_id,category,item,quantity,unit,unit_cost_kes,total_cost_kes,supplier,notes) VALUES (?,?,?,?,?,?,?,?,?,?)');
  const sStmt = db.prepare('INSERT INTO structural_suggestions (id,project_id,category,title,description,priority,estimated_cost_impact_kes,building_code_reference) VALUES (?,?,?,?,?,?,?,?)');

  const batch: D1PreparedStatement[] = [];
  for (const p of projects) {
    const pid = uid();
    batch.push(pStmt.bind(pid, p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8], p[9], p[10], p[11], p[12]));
    const area = Number(p[6]); const floors = Number(p[7]);
    for (let f = 0; f < floors; f++) {
      batch.push(fpStmt.bind(uid(), pid, f+1, floors===1?'Ground Floor':`Floor ${f+1}`, '[]', area/floors));
    }
    const costs = genCosts(p[2] as string, area, Number(p[9]));
    for (const c of costs) batch.push(cStmt.bind(uid(), pid, ...c));
    const suggs = genStructural(p[5] as string, floors, area);
    for (const s of suggs) batch.push(sStmt.bind(uid(), pid, ...s));
  }
  await db.batch(batch);
}

function genCosts(pt: string, area: number, baths: number): [string,string,number,string,number,number,string,string][] {
  return [
    ['foundation','Foundation & Footings',area*0.3,'m3',8500,Math.round(area*0.3*8500),'Various','Excavation and concrete'],
    ['walls','Block Walling',area*1.8,'m2',1800,Math.round(area*1.8*1800),'Various','Machine cut stones'],
    ['roofing','Roofing System',area*0.9,'m2',3500,Math.round(area*0.9*3500),'Mabati Rolling Mills','Colorbond'],
    ['flooring','Floor Finishes',area,'m2',2500,Math.round(area*2500),'Tile Centre Kenya','Ceramic tiles'],
    ['plumbing','Plumbing Works',baths+1,'points',85000,(baths+1)*85000,'Various','Pipes and fixtures'],
    ['electrical','Electrical Works',area*0.5,'points',3500,Math.round(area*0.5*3500),'Various','Wiring and DB'],
    ['finishing','Painting',area*3,'m2',450,Math.round(area*3*450),'Kansai Paints','Primer + 2 coats'],
    ['labor','Construction Labor',area,'m2',pt==='commercial'?14000:10000,Math.round(area*(pt==='commercial'?14000:10000)),'Contractor','Skilled labor'],
    ['permits','Building Permits',1,'lot',150000,150000,'County Government','Plan approval'],
    ['landscaping','Landscaping',area*0.3,'m2',1200,Math.round(area*0.3*1200),'Various','Driveway, garden'],
  ];
}

function genStructural(county: string, floors: number, area: number): [string,string,string,string,number,string][] {
  return [
    ['Foundation','Foundation Type',county==='Mombasa'?'Coastal soils: deep pad or pile foundations.':'Strip foundation suitable for this area.',floors>2?'high':'medium',area*2000,'KS 1209:2020'],
    ['Structural Frame','Frame System',floors>=3?'RC frame with shear walls. Min C30 concrete.':'Load-bearing masonry with ring beam.',floors>=3?'critical':'medium',floors>=3?2500000:500000,'KS 1207:2020'],
    ['Seismic','Seismic Compliance','Zone 2A. Ductile detailing required.','medium',800000,'KS 1208:2020'],
    ['Drainage','Drainage & Waterproofing','Perimeter drainage for rainy seasons.','high',450000,'KS 1212:2020'],
    ['Wind','Wind Load',(county==='Mombasa'||county==='Kilifi')?'Coastal: 150km/h design speed.':'Standard inland wind loads.',(county==='Mombasa')?'high':'low',350000,'KS 1206:2020'],
  ];
}

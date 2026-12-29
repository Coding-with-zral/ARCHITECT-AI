import { Hono } from 'hono';
import { Bindings, uid } from '../db';
import {
  computeCostItems,
  computeEnergyRating,
  computeStructuralSuggestions,
  generateFloorRooms,
} from '../analytics';

export const projectsRoutes = new Hono<{ Bindings: Bindings }>();

projectsRoutes.get('/', async (c) => {
  const rows = await c.env.DB.prepare('SELECT * FROM projects ORDER BY updated_at DESC').all();
  return c.json(rows.results);
});

projectsRoutes.get('/stats', async (c) => {
  const db = c.env.DB;
  const total = await db.prepare('SELECT COUNT(*) as c FROM projects').first();
  const active = await db.prepare("SELECT COUNT(*) as c FROM projects WHERE status IN ('in_progress','review','construction')").first();
  const totalCost = await db.prepare('SELECT COALESCE(SUM(estimated_cost_kes),0) as t FROM projects').first();
  const avgSqm = await db.prepare('SELECT COALESCE(AVG(estimated_cost_kes/NULLIF(total_area_sqm,0)),0) as a FROM projects WHERE total_area_sqm>0').first();
  const energyEff = await db.prepare("SELECT COUNT(*) as c FROM projects WHERE energy_rating IN ('A+','A','B')").first();
  const statusRows = await db.prepare('SELECT status, COUNT(*) as c FROM projects GROUP BY status').all();
  const typeRows = await db.prepare('SELECT project_type, COUNT(*) as c FROM projects GROUP BY project_type').all();
  const countyRows = await db.prepare('SELECT county, COUNT(*) as count, COALESCE(SUM(estimated_cost_kes),0) as total_cost FROM projects GROUP BY county ORDER BY total_cost DESC').all();
  const byStatus: Record<string, number> = {};
  (statusRows.results as any[]).forEach(r => byStatus[r.status] = Number(r.c));
  const byType: Record<string, number> = {};
  (typeRows.results as any[]).forEach(r => byType[r.project_type] = Number(r.c));
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const tc = Number(totalCost?.t || 0);
  return c.json({
    total_projects: Number(total?.c || 0),
    active_projects: Number(active?.c || 0),
    total_estimated_cost_kes: Math.round(tc),
    average_cost_per_sqm: Math.round(Number(avgSqm?.a || 0)),
    energy_efficient_projects: Number(energyEff?.c || 0),
    projects_by_status: byStatus,
    projects_by_type: byType,
    projects_by_county: countyRows.results,
    monthly_costs: months.map((m, i) => ({ month: m, cost: Math.round(tc * [0.05,0.08,0.12,0.15,0.18,0.14,0.11,0.07,0.05,0.03,0.015,0.005][i]) })),
  });
});

projectsRoutes.get('/:id', async (c) => {
  const row = await c.env.DB.prepare('SELECT * FROM projects WHERE id=?').bind(c.req.param('id')).first();
  if (!row) return c.json({ error: 'Not found' }, 404);
  return c.json(row);
});

projectsRoutes.post('/', async (c) => {
  const db = c.env.DB;
  const b = await c.req.json();
  const id = uid();
  const area = Math.max(Number(b.total_area_sqm || 0), 20);
  const floors = Math.max(Number(b.num_floors || 1), 1);
  const beds = Number(b.num_bedrooms || 0);
  const baths = Math.max(Number(b.num_bathrooms || 1), 1);
  const county = String(b.county || 'Nairobi');
  const projectType = String(b.project_type || 'residential');

  const starterCosts = computeCostItems(projectType, county, area, floors, baths);
  const computedEstimate = starterCosts.reduce((sum, item) => sum + item[5], 0);
  const estimatedCost = Number(b.estimated_cost_kes || 0) > 0 ? Number(b.estimated_cost_kes) : computedEstimate;
  const autoEnergy = computeEnergyRating(area, floors, beds, county, projectType);
  const energyRating = b.energy_rating && b.auto_energy === false ? b.energy_rating : autoEnergy.rating;

  await db.prepare(
    'INSERT INTO projects (id,name,description,project_type,status,location,county,total_area_sqm,num_floors,num_bedrooms,num_bathrooms,budget_kes,estimated_cost_kes,energy_rating,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,datetime(\'now\'),datetime(\'now\'))'
  ).bind(
    id,
    b.name || '',
    b.description || '',
    projectType,
    b.status || 'draft',
    b.location || '',
    county,
    area,
    floors,
    beds,
    baths,
    Number(b.budget_kes || 0),
    Math.round(estimatedCost),
    energyRating
  ).run();

  const batch = [];
  const fpStmt = db.prepare('INSERT INTO floor_plans (id,project_id,floor_number,name,rooms_json,total_area_sqm) VALUES (?,?,?,?,?,?)');
  const floorCount = Math.min(floors, 8);
  for (let f = 1; f <= floorCount; f++) {
    const rooms = generateFloorRooms(projectType, f, floorCount, area / floorCount, beds, baths, id.slice(0, 6));
    const sumArea = Math.round(rooms.reduce((s, r) => s + r.area_sqm, 0) * 10) / 10;
    batch.push(fpStmt.bind(uid(), id, f, floorCount === 1 ? 'Ground Floor' : `Floor ${f}`, JSON.stringify(rooms), sumArea));
  }
  const cStmt = db.prepare('INSERT INTO cost_estimates (id,project_id,category,item,quantity,unit,unit_cost_kes,total_cost_kes,supplier,notes) VALUES (?,?,?,?,?,?,?,?,?,?)');
  for (const cost of starterCosts) {
    batch.push(cStmt.bind(uid(), id, ...cost));
  }
  const sStmt = db.prepare('INSERT INTO structural_suggestions (id,project_id,category,title,description,priority,estimated_cost_impact_kes,building_code_reference) VALUES (?,?,?,?,?,?,?,?)');
  for (const s of computeStructuralSuggestions(county, floors, area)) {
    batch.push(sStmt.bind(uid(), id, ...s));
  }
  if (batch.length > 0) {
    await db.batch(batch);
  }

  const created = await db.prepare('SELECT * FROM projects WHERE id=?').bind(id).first();
  return c.json(created, 201);
});

projectsRoutes.put('/:id', async (c) => {
  const db = c.env.DB;
  const b = await c.req.json();
  const id = c.req.param('id');
  const existing = (await db.prepare('SELECT * FROM projects WHERE id=?').bind(id).first()) as any;
  if (!existing) return c.json({ error: 'Not found' }, 404);

  const nextType = String(b.project_type ?? existing.project_type);
  const nextCounty = String(b.county ?? existing.county);
  const nextArea = Number(b.total_area_sqm ?? existing.total_area_sqm);
  const nextFloors = Math.max(Number(b.num_floors ?? existing.num_floors), 1);
  const nextBeds = Number(b.num_bedrooms ?? existing.num_bedrooms);
  const nextBaths = Math.max(Number(b.num_bathrooms ?? existing.num_bathrooms), 1);

  const specChanged =
    nextType !== existing.project_type ||
    nextCounty !== existing.county ||
    nextArea !== Number(existing.total_area_sqm) ||
    nextFloors !== Number(existing.num_floors) ||
    nextBeds !== Number(existing.num_bedrooms) ||
    nextBaths !== Number(existing.num_bathrooms);

  const autoEnergy = computeEnergyRating(nextArea, nextFloors, nextBeds, nextCounty, nextType);
  const nextRating = specChanged && !b.explicit_energy_rating ? autoEnergy.rating : (b.energy_rating ?? existing.energy_rating);

  await db.prepare(
    `UPDATE projects SET name=COALESCE(?,name), description=COALESCE(?,description), project_type=?, status=COALESCE(?,status), location=COALESCE(?,location), county=?, total_area_sqm=?, num_floors=?, num_bedrooms=?, num_bathrooms=?, budget_kes=COALESCE(?,budget_kes), estimated_cost_kes=COALESCE(?,estimated_cost_kes), energy_rating=?, updated_at=datetime('now') WHERE id=?`
  ).bind(
    b.name,
    b.description,
    nextType,
    b.status,
    b.location,
    nextCounty,
    nextArea,
    nextFloors,
    nextBeds,
    nextBaths,
    b.budget_kes,
    b.estimated_cost_kes,
    nextRating,
    id
  ).run();

  // Auto-refresh structural code checks when site or scale parameters change
  if (specChanged) {
    const batch = [db.prepare('DELETE FROM structural_suggestions WHERE project_id=?').bind(id)];
    const sStmt = db.prepare('INSERT INTO structural_suggestions (id,project_id,category,title,description,priority,estimated_cost_impact_kes,building_code_reference) VALUES (?,?,?,?,?,?,?,?)');
    for (const s of computeStructuralSuggestions(nextCounty, nextFloors, Math.max(nextArea, 20))) {
      batch.push(sStmt.bind(uid(), id, ...s));
    }
    await db.batch(batch);
  }

  const updated = await db.prepare('SELECT * FROM projects WHERE id=?').bind(id).first();
  return c.json(updated);
});

projectsRoutes.delete('/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  await db.batch([
    db.prepare('DELETE FROM floor_plans WHERE project_id=?').bind(id),
    db.prepare('DELETE FROM cost_estimates WHERE project_id=?').bind(id),
    db.prepare('DELETE FROM structural_suggestions WHERE project_id=?').bind(id),
    db.prepare('DELETE FROM projects WHERE id=?').bind(id),
  ]);
  return c.body(null, 204);
});

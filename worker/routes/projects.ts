import { Hono } from 'hono';
import { Bindings, ensureSeeded } from '../db';

export const projectsRoutes = new Hono<{ Bindings: Bindings }>();

projectsRoutes.get('/', async (c) => {
  const db = c.env.DB;
  await ensureSeeded(db);
  const rows = await db.prepare('SELECT * FROM projects ORDER BY updated_at DESC').all();
  return c.json(rows.results);
});

projectsRoutes.get('/stats', async (c) => {
  const db = c.env.DB;
  await ensureSeeded(db);
  const total = await db.prepare('SELECT COUNT(*) as c FROM projects').first();
  const active = await db.prepare("SELECT COUNT(*) as c FROM projects WHERE status IN ('in_progress','review','construction')").first();
  const totalCost = await db.prepare('SELECT COALESCE(SUM(estimated_cost_kes),0) as t FROM projects').first();
  const avgSqm = await db.prepare('SELECT COALESCE(AVG(estimated_cost_kes/NULLIF(total_area_sqm,0)),0) as a FROM projects WHERE total_area_sqm>0').first();
  const energyEff = await db.prepare("SELECT COUNT(*) as c FROM projects WHERE energy_rating IN ('A','B')").first();
  const statusRows = await db.prepare('SELECT status, COUNT(*) as c FROM projects GROUP BY status').all();
  const typeRows = await db.prepare('SELECT project_type, COUNT(*) as c FROM projects GROUP BY project_type').all();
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
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO projects (id,name,description,project_type,status,location,county,total_area_sqm,num_floors,num_bedrooms,num_bathrooms,budget_kes,estimated_cost_kes,energy_rating,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,datetime(\'now\'),datetime(\'now\'))').bind(id, b.name||'', b.description||'', b.project_type||'residential', b.status||'draft', b.location||'', b.county||'Nairobi', b.total_area_sqm||0, b.num_floors||1, b.num_bedrooms||3, b.num_bathrooms||2, b.budget_kes||0, b.estimated_cost_kes||0, b.energy_rating||'C').run();
  const created = await db.prepare('SELECT * FROM projects WHERE id=?').bind(id).first();
  return c.json(created, 201);
});

projectsRoutes.put('/:id', async (c) => {
  const db = c.env.DB;
  const b = await c.req.json();
  const id = c.req.param('id');
  await db.prepare(`UPDATE projects SET name=COALESCE(?,name), description=COALESCE(?,description), project_type=COALESCE(?,project_type), status=COALESCE(?,status), location=COALESCE(?,location), county=COALESCE(?,county), total_area_sqm=COALESCE(?,total_area_sqm), num_floors=COALESCE(?,num_floors), num_bedrooms=COALESCE(?,num_bedrooms), num_bathrooms=COALESCE(?,num_bathrooms), budget_kes=COALESCE(?,budget_kes), estimated_cost_kes=COALESCE(?,estimated_cost_kes), energy_rating=COALESCE(?,energy_rating), updated_at=datetime('now') WHERE id=?`).bind(b.name,b.description,b.project_type,b.status,b.location,b.county,b.total_area_sqm,b.num_floors,b.num_bedrooms,b.num_bathrooms,b.budget_kes,b.estimated_cost_kes,b.energy_rating,id).run();
  const updated = await db.prepare('SELECT * FROM projects WHERE id=?').bind(id).first();
  return c.json(updated);
});

projectsRoutes.delete('/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM projects WHERE id=?').bind(c.req.param('id')).run();
  return c.body(null, 204);
});

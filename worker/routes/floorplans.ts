import { Hono } from 'hono';
import { Bindings, ensureSeeded } from '../db';

export const floorPlansRoutes = new Hono<{ Bindings: Bindings }>();

floorPlansRoutes.get('/project/:projectId', async (c) => {
  await ensureSeeded(c.env.DB);
  const db = c.env.DB;
  const rows = await db.prepare('SELECT * FROM floor_plans WHERE project_id=? ORDER BY floor_number ASC').bind(c.req.param('projectId')).all();
  return c.json(rows.results.map((r: any) => ({ ...r, rooms: JSON.parse(r.rooms_json || '[]') })));
});

floorPlansRoutes.post('/project/:projectId', async (c) => {
  const db = c.env.DB;
  const b = await c.req.json();
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO floor_plans (id,project_id,floor_number,name,rooms_json,total_area_sqm) VALUES (?,?,?,?,?,?)').bind(id, c.req.param('projectId'), b.floor_number||1, b.name||'Ground Floor', JSON.stringify(b.rooms||[]), b.total_area_sqm||0).run();
  const plan = await db.prepare('SELECT * FROM floor_plans WHERE id=?').bind(id).first() as any;
  return c.json({ ...plan, rooms: JSON.parse(plan.rooms_json || '[]') }, 201);
});

floorPlansRoutes.put('/:id', async (c) => {
  const db = c.env.DB;
  const b = await c.req.json();
  await db.prepare('UPDATE floor_plans SET name=COALESCE(?,name), rooms_json=COALESCE(?,rooms_json), total_area_sqm=COALESCE(?,total_area_sqm) WHERE id=?').bind(b.name, b.rooms ? JSON.stringify(b.rooms) : null, b.total_area_sqm, c.req.param('id')).run();
  const plan = await db.prepare('SELECT * FROM floor_plans WHERE id=?').bind(c.req.param('id')).first() as any;
  return c.json({ ...plan, rooms: JSON.parse(plan.rooms_json || '[]') });
});

floorPlansRoutes.delete('/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM floor_plans WHERE id=?').bind(c.req.param('id')).run();
  return c.body(null, 204);
});

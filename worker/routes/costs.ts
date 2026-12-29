import { Hono } from 'hono';
import { Bindings } from '../db';

export const costsRoutes = new Hono<{ Bindings: Bindings }>();

costsRoutes.get('/project/:projectId', async (c) => {
  const rows = await c.env.DB.prepare('SELECT * FROM cost_estimates WHERE project_id=? ORDER BY category ASC').bind(c.req.param('projectId')).all();
  return c.json(rows.results);
});

costsRoutes.get('/summary/:projectId', async (c) => {
  const rows = await c.env.DB.prepare('SELECT category, SUM(total_cost_kes) as total FROM cost_estimates WHERE project_id=? GROUP BY category ORDER BY total DESC').bind(c.req.param('projectId')).all();
  const grandTotal = (rows.results as any[]).reduce((s, r) => s + Number(r.total), 0);
  return c.json({ categories: rows.results, grand_total_kes: grandTotal });
});

async function syncProjectEstimate(db: Bindings['DB'], projectId: string) {
  const row = await db.prepare('SELECT COALESCE(SUM(total_cost_kes), 0) as total FROM cost_estimates WHERE project_id=?').bind(projectId).first();
  const total = Math.round(Number(row?.total || 0));
  await db.prepare("UPDATE projects SET estimated_cost_kes=?, updated_at=datetime('now') WHERE id=?").bind(total, projectId).run();
}

costsRoutes.post('/project/:projectId', async (c) => {
  const db = c.env.DB;
  const projectId = c.req.param('projectId');
  const b = await c.req.json();
  const id = crypto.randomUUID();
  const total = Number(b.quantity || 0) * Number(b.unit_cost_kes || 0);
  await db.prepare('INSERT INTO cost_estimates (id,project_id,category,item,quantity,unit,unit_cost_kes,total_cost_kes,supplier,notes) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(id, projectId, b.category, b.item, b.quantity || 0, b.unit || 'pcs', b.unit_cost_kes || 0, total, b.supplier || '', b.notes || '').run();
  await syncProjectEstimate(db, projectId);
  const est = await db.prepare('SELECT * FROM cost_estimates WHERE id=?').bind(id).first();
  return c.json(est, 201);
});

costsRoutes.put('/:id', async (c) => {
  const db = c.env.DB;
  const b = await c.req.json();
  const existing = await db.prepare('SELECT * FROM cost_estimates WHERE id=?').bind(c.req.param('id')).first() as any;
  if (!existing) return c.json({ error: 'Cost estimate not found' }, 404);
  const qty = b.quantity ?? existing.quantity;
  const ucost = b.unit_cost_kes ?? existing.unit_cost_kes;
  await db.prepare('UPDATE cost_estimates SET category=COALESCE(?,category), item=COALESCE(?,item), quantity=?, unit=COALESCE(?,unit), unit_cost_kes=?, total_cost_kes=?, supplier=COALESCE(?,supplier), notes=COALESCE(?,notes) WHERE id=?').bind(b.category, b.item, qty, b.unit, ucost, Number(qty) * Number(ucost), b.supplier, b.notes, c.req.param('id')).run();
  await syncProjectEstimate(db, existing.project_id);
  const updated = await db.prepare('SELECT * FROM cost_estimates WHERE id=?').bind(c.req.param('id')).first();
  return c.json(updated);
});

costsRoutes.delete('/:id', async (c) => {
  const db = c.env.DB;
  const existing = await db.prepare('SELECT project_id FROM cost_estimates WHERE id=?').bind(c.req.param('id')).first() as any;
  await db.prepare('DELETE FROM cost_estimates WHERE id=?').bind(c.req.param('id')).run();
  if (existing?.project_id) {
    await syncProjectEstimate(db, existing.project_id);
  }
  return c.body(null, 204);
});

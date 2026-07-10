import { Hono } from 'hono';
import { Bindings, ensureSeeded } from '../db';

export const materialsRoutes = new Hono<{ Bindings: Bindings }>();

materialsRoutes.get('/', async (c) => {
  const db = c.env.DB;
  await ensureSeeded(db);
  const category = c.req.query('category');
  const search = c.req.query('search');
  let sql = 'SELECT * FROM materials WHERE 1=1';
  const args: any[] = [];
  if (category) { sql += ' AND category=?'; args.push(category); }
  if (search) { sql += ' AND (name LIKE ? OR supplier LIKE ?)'; args.push(`%${search}%`, `%${search}%`); }
  sql += ' ORDER BY category ASC, name ASC';
  const rows = await db.prepare(sql).bind(...args).all();
  return c.json(rows.results);
});

materialsRoutes.get('/categories', async (c) => {
  const rows = await c.env.DB.prepare('SELECT DISTINCT category FROM materials ORDER BY category ASC').all();
  return c.json(rows.results.map((r: any) => r.category));
});

materialsRoutes.get('/optimize/:projectId', async (c) => {
  const db = c.env.DB;
  const estimates = (await db.prepare('SELECT * FROM cost_estimates WHERE project_id=?').bind(c.req.param('projectId')).all()).results as any[];
  const materials = (await db.prepare('SELECT * FROM materials').all()).results as any[];
  const optimizations = estimates.map(e => {
    const match = materials.filter(m => m.category===e.category || (e.category==='walls'&&(m.category==='blocks'||m.category==='cement')) || (e.category==='roofing'&&m.category==='roofing') || (e.category==='flooring'&&m.category==='finishing') || (e.category==='plumbing'&&m.category==='plumbing') || (e.category==='electrical'&&m.category==='electrical'));
    const cheaper = match.filter(m => Number(m.unit_price_kes) < Number(e.unit_cost_kes)).sort((a,b) => Number(a.unit_price_kes)-Number(b.unit_price_kes))[0];
    return { current_item:e.item, current_cost:e.total_cost_kes, cheaper_alternative:cheaper?{name:cheaper.name,unit_price:cheaper.unit_price_kes,supplier:cheaper.supplier,potential_savings:Math.round((Number(e.unit_cost_kes)-Number(cheaper.unit_price_kes))*Number(e.quantity))}:null };
  });
  const totalSavings = optimizations.reduce((s,o) => s+(o.cheaper_alternative?.potential_savings||0), 0);
  return c.json({ optimizations, total_potential_savings_kes:totalSavings, recommendations:['Buy materials in bulk for 10-15% discounts','Consider machine-cut stones for integrity','Source timber from Nyeri/Nanyuki certified forestry','Use local products to reduce transport costs','Negotiate long-term supply contracts'] });
});

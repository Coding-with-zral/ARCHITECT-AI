import { Hono } from 'hono';
import { Bindings } from '../db';

export const materialsRoutes = new Hono<{ Bindings: Bindings }>();

materialsRoutes.get('/', async (c) => {
  const db = c.env.DB;
  const category = c.req.query('category');
  const search = c.req.query('search');
  const eco = c.req.query('eco');
  const inStock = c.req.query('in_stock');
  let sql = 'SELECT * FROM materials WHERE 1=1';
  const args: any[] = [];
  if (category) { sql += ' AND category=?'; args.push(category); }
  if (search) { sql += ' AND (name LIKE ? OR supplier LIKE ? OR location LIKE ?)'; args.push(`%${search}%`, `%${search}%`, `%${search}%`); }
  if (eco === '1' || eco === 'true') { sql += ' AND eco_friendly=1'; }
  if (inStock === '1' || inStock === 'true') { sql += ' AND in_stock=1'; }
  sql += ' ORDER BY category ASC, name ASC';
  const rows = await db.prepare(sql).bind(...args).all();
  return c.json(rows.results);
});

materialsRoutes.post('/', async (c) => {
  const db = c.env.DB;
  const b = await c.req.json();
  if (!b.name || !b.category || !b.unit_price_kes) {
    return c.json({ error: 'name, category, and unit_price_kes are required' }, 400);
  }
  const id = crypto.randomUUID();
  await db.prepare(
    'INSERT INTO materials (id,name,category,unit,unit_price_kes,supplier,location,in_stock,eco_friendly,thermal_rating,durability_years,description) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'
  ).bind(
    id,
    String(b.name).trim(),
    String(b.category).trim().toLowerCase(),
    String(b.unit || 'piece').trim(),
    Math.max(Number(b.unit_price_kes), 0),
    String(b.supplier || 'Local Supplier').trim(),
    String(b.location || 'Nairobi').trim(),
    b.in_stock === false || b.in_stock === 0 ? 0 : 1,
    b.eco_friendly ? 1 : 0,
    Math.min(5, Math.max(1, Number(b.thermal_rating || 3))),
    Math.max(1, Number(b.durability_years || 25)),
    String(b.description || '').trim()
  ).run();
  const created = await db.prepare('SELECT * FROM materials WHERE id=?').bind(id).first();
  return c.json(created, 201);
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
    const unitLower = String(e.unit || '').trim().toLowerCase();
    const match = materials.filter(m => {
      const catMatch =
        m.category === e.category ||
        (e.category === 'walls' && (m.category === 'blocks' || m.category === 'cement')) ||
        (e.category === 'foundation' && (m.category === 'cement' || m.category === 'steel')) ||
        (e.category === 'roofing' && m.category === 'roofing') ||
        (e.category === 'flooring' && m.category === 'finishing') ||
        (e.category === 'finishing' && m.category === 'finishing') ||
        (e.category === 'plumbing' && m.category === 'plumbing') ||
        (e.category === 'electrical' && m.category === 'electrical');
      const unitMatch = String(m.unit || '').trim().toLowerCase() === unitLower;
      return catMatch && unitMatch && m.name !== e.item;
    });
    const cheaper = match
      .filter(m => Number(m.unit_price_kes) < Number(e.unit_cost_kes))
      .sort((a, b) => Number(a.unit_price_kes) - Number(b.unit_price_kes))[0];
    const eco = match
      .filter(m => Number(m.eco_friendly) === 1)
      .sort((a, b) => Number(b.thermal_rating) - Number(a.thermal_rating))[0];
    return {
      estimate_id: e.id,
      category: e.category,
      quantity: Number(e.quantity),
      current_item: e.item,
      current_unit_cost: Number(e.unit_cost_kes),
      current_cost: Number(e.total_cost_kes),
      unit: e.unit,
      cheaper_alternative: cheaper ? {
        name: cheaper.name,
        unit_price: Number(cheaper.unit_price_kes),
        unit: cheaper.unit,
        supplier: cheaper.supplier,
        potential_savings: Math.round((Number(e.unit_cost_kes) - Number(cheaper.unit_price_kes)) * Number(e.quantity)),
      } : null,
      eco_alternative: eco ? {
        name: eco.name,
        unit_price: Number(eco.unit_price_kes),
        thermal_rating: Number(eco.thermal_rating),
        supplier: eco.supplier,
      } : null,
    };
  });
  const totalSavings = optimizations.reduce((s, o) => s + (o.cheaper_alternative?.potential_savings || 0), 0);
  return c.json({
    optimizations,
    total_potential_savings_kes: totalSavings,
    recommendations: [
      'Buy materials in bulk for 10-15% discounts from quarries and mills',
      'Consider machine-cut stones from Machakos/Juja for structural integrity',
      'Source certified cypress and pine timber directly from Nyeri/Nanyuki',
      'Prioritize local County suppliers to cut haulage charges by up to 20%',
      'Negotiate phased supply contracts locked against cement price swings',
    ],
  });
});

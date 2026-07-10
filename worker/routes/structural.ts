import { Hono } from 'hono';
import { Bindings, ensureSeeded } from '../db';

export const structuralRoutes = new Hono<{ Bindings: Bindings }>();

structuralRoutes.get('/project/:projectId', async (c) => {
  await ensureSeeded(c.env.DB);
  const rows = await c.env.DB.prepare("SELECT * FROM structural_suggestions WHERE project_id=? ORDER BY CASE priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 WHEN 'low' THEN 4 END ASC").bind(c.req.param('projectId')).all();
  return c.json(rows.results);
});

structuralRoutes.get('/analyze/:projectId', async (c) => {
  await ensureSeeded(c.env.DB);
  const project = await c.env.DB.prepare('SELECT * FROM projects WHERE id=?').bind(c.req.param('projectId')).first() as any;
  if (!project) return c.json({ error: 'Not found' }, 404);
  const cd: Record<string, any> = {
    'Nairobi': { soil: 'Volcanic clay', seismic_zone: '2A', wind_speed: 120, rainfall_mm: 1000 },
    'Mombasa': { soil: 'Coral limestone', seismic_zone: '2A', wind_speed: 160, rainfall_mm: 1100 },
    'Kisumu': { soil: 'Black cotton', seismic_zone: '2A', wind_speed: 130, rainfall_mm: 1200 },
    'Nakuru': { soil: 'Volcanic', seismic_zone: '2A', wind_speed: 110, rainfall_mm: 950 },
    'Kiambu': { soil: 'Red volcanic', seismic_zone: '2A', wind_speed: 115, rainfall_mm: 1100 },
    'Uasin Gishu': { soil: 'Clay loam', seismic_zone: '2A', wind_speed: 125, rainfall_mm: 1100 },
  };
  const ci = cd[project.county] || cd['Nairobi'];
  const area = Number(project.total_area_sqm);
  const floors = Number(project.num_floors);
  return c.json({
    project_id: c.req.param('projectId'),
    county_info: { county: project.county, ...ci },
    structural_requirements: [
      { element: 'Foundation', requirement: ci.soil.includes('black cotton') ? 'Black cotton soil: use raft foundation to 1.5m.' : 'Strip foundation suitable.', code_reference: 'KS 1209:2020', estimated_cost_kes: area * 2500 },
      { element: 'Structural Frame', requirement: floors >= 3 ? 'RC frame with shear walls. Min C30.' : 'Load-bearing masonry with ring beam.', code_reference: 'KS 1207:2020', estimated_cost_kes: area * (floors > 2 ? 8000 : 3500) },
      { element: 'Roofing', requirement: `Wind: ${ci.wind_speed}km/h. Hurricane straps coastal.`, code_reference: 'KS 1206:2020', estimated_cost_kes: area * 3500 },
      { element: 'Seismic', requirement: `Zone ${ci.seismic_zone}. Ductile detailing required.`, code_reference: 'KS 1208:2020', estimated_cost_kes: area * 1500 },
    ],
    risk_assessment: { foundation_risk: ci.soil.includes('black cotton') ? 'high' : 'low', flood_risk: ci.rainfall_mm > 1200 ? 'moderate' : 'low', seismic_risk: 'low-moderate', wind_risk: ci.wind_speed > 140 ? 'moderate' : 'low' },
  });
});

structuralRoutes.post('/project/:projectId', async (c) => {
  const db = c.env.DB;
  const b = await c.req.json();
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO structural_suggestions (id,project_id,category,title,description,priority,estimated_cost_impact_kes,building_code_reference) VALUES (?,?,?,?,?,?,?,?)').bind(id, c.req.param('projectId'), b.category, b.title, b.description, b.priority || 'medium', b.estimated_cost_impact_kes || 0, b.building_code_reference || '').run();
  const s = await db.prepare('SELECT * FROM structural_suggestions WHERE id=?').bind(id).first();
  return c.json(s, 201);
});

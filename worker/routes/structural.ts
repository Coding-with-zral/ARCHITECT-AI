import { Hono } from 'hono';
import { Bindings } from '../db';
import { getCountyProfile } from '../analytics';

export const structuralRoutes = new Hono<{ Bindings: Bindings }>();

structuralRoutes.get('/project/:projectId', async (c) => {
  const rows = await c.env.DB.prepare("SELECT * FROM structural_suggestions WHERE project_id=? ORDER BY CASE priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 WHEN 'low' THEN 4 END ASC").bind(c.req.param('projectId')).all();
  return c.json(rows.results);
});

structuralRoutes.get('/analyze/:projectId', async (c) => {
  const project = await c.env.DB.prepare('SELECT * FROM projects WHERE id=?').bind(c.req.param('projectId')).first() as any;
  if (!project) return c.json({ error: 'Not found' }, 404);
  const ci = getCountyProfile(project.county);
  const area = Number(project.total_area_sqm);
  const floors = Number(project.num_floors);
  const isBlackCotton = ci.soil.toLowerCase().includes('black cotton');
  const isCoastal = project.county === 'Mombasa' || project.county === 'Kilifi';
  return c.json({
    project_id: c.req.param('projectId'),
    county_info: { county: project.county, soil: ci.soil, seismic_zone: ci.seismic_zone, wind_speed: ci.wind_speed, rainfall_mm: ci.rainfall_mm },
    structural_requirements: [
      { element: 'Foundation', requirement: isBlackCotton ? 'Black cotton soil: use raft foundation or excavate to firm strata (1.5m+).' : isCoastal ? 'Coastal soils: sulfate-resistant cement with pad/pile footings.' : 'Strip foundation suitable with standard soil bearing test.', code_reference: 'KS 1209:2020', estimated_cost_kes: area * (isBlackCotton ? 3200 : isCoastal ? 2900 : 2500) },
      { element: 'Structural Frame', requirement: floors >= 3 ? 'RC frame with shear walls. Min C30 concrete.' : 'Load-bearing masonry with ring beam.', code_reference: 'KS 1207:2020', estimated_cost_kes: area * (floors > 2 ? 8000 : 3500) },
      { element: 'Roofing', requirement: `Design wind: ${ci.wind_speed} km/h. ${isCoastal ? 'Hurricane straps and anti-corrosion fasteners required.' : 'Standard purlin tie-down anchoring.'}`, code_reference: 'KS 1206:2020', estimated_cost_kes: area * (isCoastal ? 4100 : 3500) },
      { element: 'Seismic', requirement: `Zone ${ci.seismic_zone}. Ductile detailing and reinforced ring beams required.`, code_reference: 'KS 1208:2020', estimated_cost_kes: area * (ci.seismic_zone === '2B' ? 2100 : 1500) },
    ],
    risk_assessment: { foundation_risk: isBlackCotton ? 'high' : 'low', flood_risk: ci.rainfall_mm > 1200 ? 'moderate' : 'low', seismic_risk: ci.seismic_zone === '2B' ? 'moderate' : 'low-moderate', wind_risk: ci.wind_speed > 140 ? 'moderate' : 'low' },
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

structuralRoutes.delete('/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM structural_suggestions WHERE id=?').bind(c.req.param('id')).run();
  return c.body(null, 204);
});

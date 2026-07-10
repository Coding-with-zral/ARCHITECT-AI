import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { projectsRoutes } from './routes/projects';
import { floorPlansRoutes } from './routes/floorplans';
import { costsRoutes } from './routes/costs';
import { materialsRoutes } from './routes/materials';
import { structuralRoutes } from './routes/structural';
import { energyRoutes } from './routes/energy';
import { interiorRoutes } from './routes/interior';
import { countiesRoutes } from './routes/counties';

export type Bindings = {
  DB: D1Database;
  ENVIRONMENT: string;
};

const app = new Hono<{ Bindings: Bindings }>();

app.use('*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type'],
}));

app.route('/api/projects', projectsRoutes);
app.route('/api/floorplans', floorPlansRoutes);
app.route('/api/costs', costsRoutes);
app.route('/api/materials', materialsRoutes);
app.route('/api/structural', structuralRoutes);
app.route('/api/energy', energyRoutes);
app.route('/api/interior', interiorRoutes);
app.route('/api/counties', countiesRoutes);

app.get('/api/health', async (c) => {
  const db = c.env.DB;
  const m = await db.prepare('SELECT COUNT(*) as c FROM materials').first();
  const p = await db.prepare('SELECT COUNT(*) as c FROM projects').first();
  return c.json({ status: 'ok', materials: m?.c, projects: p?.c, timestamp: new Date().toISOString() });
});

app.get('*', async (c) => {
  return c.text('ArchitectAI Kenya API - Deployed on Cloudflare Workers', 200);
});

export default app;

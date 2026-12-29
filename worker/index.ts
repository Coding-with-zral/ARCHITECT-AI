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
import { insightsRoutes } from './routes/insights';
import { D1Database, ensureSeeded } from './db';

export type Bindings = {
  DB: D1Database;
  ASSETS?: { fetch(request: Request): Promise<Response> };
  ENVIRONMENT: string;
};

const app = new Hono<{ Bindings: Bindings }>();

app.use('/api/*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type'],
}));

app.use('/api/*', async (c, next) => {
  try {
    await ensureSeeded(c.env.DB);
  } catch (e) {
    console.error('ensureSeeded failed:', e);
  }
  await next();
});

app.route('/api/projects', projectsRoutes);
app.route('/api/floorplans', floorPlansRoutes);
app.route('/api/costs', costsRoutes);
app.route('/api/materials', materialsRoutes);
app.route('/api/structural', structuralRoutes);
app.route('/api/energy', energyRoutes);
app.route('/api/interior', interiorRoutes);
app.route('/api/counties', countiesRoutes);
app.route('/api/insights', insightsRoutes);

app.get('/api/health', async (c) => {
  const db = c.env.DB;
  try {
    const m = await db.prepare('SELECT COUNT(*) as c FROM materials').first();
    const p = await db.prepare('SELECT COUNT(*) as c FROM projects').first();
    return c.json({ status: 'ok', materials: m?.c, projects: p?.c, timestamp: new Date().toISOString() });
  } catch (e) {
    return c.json({ status: 'error', message: String(e) }, 500);
  }
});

app.get('*', async (c) => {
  if (c.env.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.json({ error: 'Not found' }, 404);
});

export default app;

import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { authenticateOwner } from './auth';
import { projectsRoutes } from './routes/projects';
import { floorPlansRoutes } from './routes/floorplans';
import { costsRoutes } from './routes/costs';
import { materialsRoutes } from './routes/materials';
import { structuralRoutes } from './routes/structural';
import { energyRoutes } from './routes/energy';
import { interiorRoutes } from './routes/interior';
import { countiesRoutes } from './routes/counties';
import { insightsRoutes } from './routes/insights';
import { D1Database } from './db';

export type Bindings = {
  DB: D1Database;
  ASSETS?: { fetch(request: Request): Promise<Response> };
  ENVIRONMENT: string;
  ARCHITECT_ADMIN_TOKEN?: string;
};

const app = new Hono<{ Bindings: Bindings }>();

// The database is a single-owner workspace, never a public multi-tenant demo.
// Authentication and no-store headers must run before any database access.
app.use('/api/*', async (c, next) => {
  c.header('Cache-Control', 'no-store');
  c.header('X-Content-Type-Options', 'nosniff');
  const origin = c.req.header('Origin');
  if (origin && origin !== new URL(c.req.url).origin) {
    return c.json({ error: 'Cross-origin API access denied' }, 403);
  }
  const result = await authenticateOwner(c.env.ARCHITECT_ADMIN_TOKEN, c.req.header('Authorization'));
  if (result !== 200) {
    return c.json({ error: result === 503 ? 'Workspace access is not configured' : 'Authentication required' }, result);
  }
  await next();
});
app.use('/api/*', bodyLimit({ maxSize: 64 * 1024, onError: (c) => c.json({ error: 'Request body too large' }, 413) }));
app.get('/api/access', (c) => c.json({ authenticated: true }));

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
    return c.json({ status: 'error', error: 'Database unavailable' }, 503);
  }
});

app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404));
app.onError((_e, c) => c.json({ error: 'Request failed' }, 500));

app.get('*', async (c) => {
  if (c.env.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.json({ error: 'Not found' }, 404);
});

export default app;

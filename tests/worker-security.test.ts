import { describe, expect, it, vi } from 'vitest';
import app from '../worker/index';
import { authenticateOwner } from '../worker/auth';
import type { D1Database } from '../worker/db';

// Fixture credential only; never a deployed credential.
const fixture = 'synthetic-test-only-owner-token-000000000';
function route(path: string, method: string, token?: string, body?: Record<string, unknown>, origin?: string, configured?: string) {
  const prepare = vi.fn(() => { throw new Error('Unexpected database access'); });
  const batch = vi.fn(() => { throw new Error('Unexpected database write'); });
  const DB = { prepare, batch } as unknown as D1Database;
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (origin) headers.Origin = origin;
  if (body) headers['Content-Type'] = 'application/json';
  const response = app.fetch(new Request(`https://example.invalid${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined }), { DB, ENVIRONMENT: 'test', ARCHITECT_ADMIN_TOKEN: configured });
  return { response, prepare, batch };
}

describe('Fail-closed single-owner access', () => {
  it('rejects missing and weak server tokens', async () => {
    expect(await authenticateOwner(undefined, `Bearer ${fixture}`)).toBe(503);
    expect(await authenticateOwner('short', `Bearer ${fixture}`)).toBe(503);
    expect((await route('/api/projects', 'GET', fixture).response).status).toBe(503);
  });
  it('blocks all project reads and mutations without database operations', async () => {
    for (const [path, method] of [['/api/projects','GET'], ['/api/projects','POST'], ['/api/projects/example','PUT'], ['/api/projects/example','DELETE'], ['/api/floorplans/project/example','GET'], ['/api/costs/project/example','POST'], ['/api/structural/example','DELETE'], ['/api/materials','GET'], ['/api/insights','GET'], ['/api/health','GET'], ['/api/insights/recalculate','POST']]) {
      const r = route(path, method, undefined, undefined, undefined, fixture);
      const res = await r.response;
      expect(res.status, `${method} ${path}`).toBe(401);
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(r.prepare).not.toHaveBeenCalled(); expect(r.batch).not.toHaveBeenCalled();
    }
  });
  it('validates token without touching D1', async () => {
    const valid = route('/api/access', 'GET', fixture, undefined, undefined, fixture);
    expect((await valid.response).status).toBe(200);
    expect(valid.prepare).not.toHaveBeenCalled(); expect(valid.batch).not.toHaveBeenCalled();
    const invalid = route('/api/access', 'GET', fixture + 'x', undefined, undefined, fixture);
    expect((await invalid.response).status).toBe(401);
  });
  it('rejects cross-origin API requests before D1 access', async () => {
    const r = route('/api/projects', 'DELETE', fixture, undefined, 'https://other.invalid', fixture);
    expect((await r.response).status).toBe(403);
    expect(r.prepare).not.toHaveBeenCalled();
  });
  it('rejects bulk or unconfirmed recalc before database access even for correct owner', async () => {
    for (const body of [{}, {confirm_replace:true}, {project_id:'example'}, {project_id:'' , confirm_replace:true}]) {
      const r = route('/api/insights/recalculate', 'POST', fixture, body, undefined, fixture);
      expect((await r.response).status).toBe(400);
      expect(r.prepare).not.toHaveBeenCalled(); expect(r.batch).not.toHaveBeenCalled();
    }
  });
  it('authenticated GET passes through to D1 without any schema/seed writes', async () => {
    const all = vi.fn(async () => ({ success: true, results: [{ id: 'synthetic' }] }));
    const prepare = vi.fn(() => ({ all }));
    const batch = vi.fn();
    const DB = { prepare, batch } as unknown as D1Database;
    const response = await app.fetch(new Request('https://example.invalid/api/projects', { headers: { Authorization: `Bearer ${fixture}` } }), { DB, ENVIRONMENT: 'test', ARCHITECT_ADMIN_TOKEN: fixture });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([{ id: 'synthetic' }]);
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(prepare.mock.calls[0]).toEqual(['SELECT * FROM projects ORDER BY updated_at DESC']);
    expect(batch).not.toHaveBeenCalled();
  });
});

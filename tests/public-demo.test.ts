import { beforeAll, describe, expect, it, vi } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { createDemoWorkspace } from '../src/utils/demoDatabase';
import worker from '../worker/public-demo';

let SQL: SqlJsStatic;
beforeAll(async () => { SQL = await initSqlJs(); });

describe('Standalone sample demo', () => {
  it('starts with fictional projects, locally computed portfolio statistics and all catalogs', async () => {
    const demo = await createDemoWorkspace(SQL);
    try {
      const projects = await (await demo.request('/projects')).json() as { id:string; name:string }[];
      expect(projects.length).toBe(8);
      expect(projects.every(p => p.name.startsWith('Sample — '))).toBe(true);
      const stats = await (await demo.request('/projects/stats')).json() as { total_projects:number };
      expect(stats.total_projects).toBe(8);
      expect((await demo.request('/materials')).status).toBe(200);
      expect((await demo.request('/counties')).status).toBe(200);
      expect((await demo.request('/insights')).status).toBe(200);
      const recalculated = await demo.request('/insights/recalculate', { method:'POST', body:JSON.stringify({confirm_replace:true,include_costs:true,include_plans:true}) });
      expect(recalculated.status).toBe(200);
      expect((await recalculated.json() as {recalculated_projects:number}).recalculated_projects).toBe(8);
      expect((await demo.request(`/floorplans/project/${projects[0].id}`)).status).toBe(200);
      expect((await demo.request(`/costs/project/${projects[0].id}`)).status).toBe(200);
    } finally { demo.close(); }
  });
  it('supports local create, edit, delete and isolates every tab or refresh', async () => {
    const first = await createDemoWorkspace(SQL);
    const second = await createDemoWorkspace(SQL);
    try {
      const response = await first.request('/projects', { method:'POST', body:JSON.stringify({name:'Fictional Test', county:'Nairobi', total_area_sqm:80, num_floors:1, num_bedrooms:2, num_bathrooms:1}) });
      expect(response.status).toBe(201);
      const project = await response.json() as { id:string; name:string };
      expect(project.name).toBe('Fictional Test');
      expect((await second.request(`/projects/${project.id}`)).status).toBe(404);
      const changed = await first.request(`/projects/${project.id}`, { method:'PUT', body:JSON.stringify({name:'Fictional Updated'}) });
      expect(changed.status).toBe(200);
      expect((await changed.json() as { name:string }).name).toBe('Fictional Updated');
      expect((await first.request(`/floorplans/project/${project.id}`)).status).toBe(200);
      expect((await first.request(`/costs/project/${project.id}`)).status).toBe(200);
      expect((await first.request('/insights/recalculate', { method:'POST',body:JSON.stringify({}) })).status).toBe(400);
      expect((await first.request(`/projects/${project.id}`, { method:'DELETE' })).status).toBe(204);
      expect((await first.request(`/projects/${project.id}`)).status).toBe(404);
      const refreshed = await createDemoWorkspace(SQL);
      expect((await refreshed.request(`/projects/${project.id}`)).status).toBe(404);
      refreshed.close();
    } finally { first.close(); second.close(); }
  });
  it('does not issue network requests while evaluating synthetic APIs', async () => {
    const fetchSpy = vi.spyOn(globalThis,'fetch').mockRejectedValue(new Error('Network forbidden'));
    const demo = await createDemoWorkspace(SQL);
    try {
      expect((await demo.request('/projects')).status).toBe(200);
      expect((await demo.request('/energy/analyze', { method:'POST',body:JSON.stringify({ total_area_sqm:100, county:'Nairobi' }) })).status).toBe(200);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally { demo.close(); fetchSpy.mockRestore(); }
  });
  it('public Worker denies all hosted API paths and permits only static assets', async () => {
    const fetchAsset = vi.fn(async () => new Response('static'));
    const env = { ASSETS: { fetch: fetchAsset } };
    for (const method of ['GET','POST','PUT','DELETE']) {
      expect((await worker.fetch(new Request('https://example.invalid/api/projects',{method}), env)).status).toBe(404);
    }
    expect(fetchAsset).not.toHaveBeenCalled();
    expect((await worker.fetch(new Request('https://example.invalid/'),env)).status).toBe(200);
    expect((await worker.fetch(new Request('https://example.invalid/projects',{method:'POST'}),env)).status).toBe(405);
  });
});

import initSqlJs, { type Database, type SqlValue, type SqlJsStatic } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import { Hono } from 'hono';
import { initializeLocalDatabase, type D1Database, type D1PreparedStatement, type D1Result } from '../../worker/db';
import { projectsRoutes } from '../../worker/routes/projects';
import { floorPlansRoutes } from '../../worker/routes/floorplans';
import { costsRoutes } from '../../worker/routes/costs';
import { materialsRoutes } from '../../worker/routes/materials';
import { structuralRoutes } from '../../worker/routes/structural';
import { energyRoutes } from '../../worker/routes/energy';
import { interiorRoutes } from '../../worker/routes/interior';
import { countiesRoutes } from '../../worker/routes/counties';
import { insightsRoutes } from '../../worker/routes/insights';

const app = new Hono<{ Bindings: { DB: D1Database } }>();
app.route('/api/projects', projectsRoutes);
app.route('/api/floorplans', floorPlansRoutes);
app.route('/api/costs', costsRoutes);
app.route('/api/materials', materialsRoutes);
app.route('/api/structural', structuralRoutes);
app.route('/api/energy', energyRoutes);
app.route('/api/interior', interiorRoutes);
app.route('/api/counties', countiesRoutes);
app.route('/api/insights', insightsRoutes);
app.onError((_error, c) => c.json({ error: 'Unable to complete demo action' }, 400));

function parameter(value: unknown): SqlValue {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'string' || typeof value === 'number' || value instanceof Uint8Array) return value;
  return String(value);
}

export function memoryAdapter(sqlite: Database): D1Database {
  function prepare(query: string, params: unknown[] = []): D1PreparedStatement {
    function records(): Record<string, unknown>[] {
      const statement = sqlite.prepare(query, params.map(parameter));
      try {
        const result: Record<string, unknown>[] = [];
        while (statement.step()) result.push(statement.getAsObject());
        return result;
      } finally { statement.free(); }
    }
    return {
      bind: (...values) => prepare(query, values),
      async first<T>() { return (records()[0] ?? null) as T | null; },
      async all<T>() { return { success: true, results: records() as T[] }; },
      async run(): Promise<D1Result> { sqlite.run(query, params.map(parameter)); return { success: true, results: [] }; },
    };
  }
  return {
    prepare,
    async batch(statements) {
      sqlite.run('BEGIN');
      try {
        const result = [];
        for (const statement of statements) result.push(await statement.run());
        sqlite.run('COMMIT');
        return result;
      } catch (error) { sqlite.run('ROLLBACK'); throw error; }
    },
  };
}

// SQL.js runs entirely in the browser. This creates a new, isolated in-memory sample
// database for each tab/reload; no storage APIs, Cloudflare bindings or network API.
export async function createDemoWorkspace(SQL: SqlJsStatic) {
  const sqlite = new SQL.Database();
  const DB = memoryAdapter(sqlite);
  await initializeLocalDatabase(DB, true);
  // Process requests in order to prevent concurrent local transactions.
  let queue = Promise.resolve();
  return {
    request(path: string, options?: RequestInit): Promise<Response> {
      const request = new Request(`https://demo.invalid/api${path}`, { ...options, headers: { 'Content-Type': 'application/json' } });
      const response = queue.then(() => app.fetch(request, { DB }));
      queue = response.then(() => undefined, () => undefined);
      return response;
    },
    close: () => sqlite.close(),
  };
}

let workspace: ReturnType<typeof createDemoWorkspace> | undefined;
export async function demoRequest(url: string, options?: RequestInit) {
  workspace ??= initSqlJs({ locateFile: () => wasmUrl }).then(createDemoWorkspace);
  return (await workspace).request(url, options);
}

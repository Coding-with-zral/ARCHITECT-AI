import { createServer, IncomingMessage, ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { getRequestListener } from '@hono/node-server';
import apiApp from './worker/index';
import { D1Database, D1PreparedStatement, D1Result, initializeLocalDatabase } from './worker/db';

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const IS_PROD = process.env.NODE_ENV === 'production';
const DIST_DIR = resolve(process.cwd(), 'dist');

interface SqliteStatement {
  all(...params: unknown[]): Record<string, unknown>[];
  get(...params: unknown[]): Record<string, unknown> | undefined;
  run(...params: unknown[]): { changes: number };
}

interface SqliteDatabase {
  prepare(sql: string): SqliteStatement;
  exec(sql: string): void;
}

function normalizeParam(value: unknown): string | number | bigint | Uint8Array | null {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'bigint') {
    return value;
  }
  if (value instanceof Uint8Array) return value;
  return String(value);
}

async function createSqliteD1Adapter(): Promise<D1Database> {
  // Use Node 22's built-in SQLite (in-memory) so all D1 SQL queries run unmodified
  const sqliteModule = (await import('node:sqlite' as string)) as {
    DatabaseSync: new (path: string) => SqliteDatabase;
  };
  const sqlite = new sqliteModule.DatabaseSync(':memory:');

  function makeStatement(query: string, boundValues: unknown[] = []): D1PreparedStatement {
    return {
      bind(...values: unknown[]) {
        return makeStatement(query, values);
      },
      async first<T = Record<string, unknown>>() {
        const stmt = sqlite.prepare(query);
        const row = stmt.get(...boundValues.map(normalizeParam));
        return (row ?? null) as T | null;
      },
      async all<T = Record<string, unknown>>() {
        const stmt = sqlite.prepare(query);
        const rows = stmt.all(...boundValues.map(normalizeParam));
        return { results: rows as T[], success: true };
      },
      async run(): Promise<D1Result> {
        const stmt = sqlite.prepare(query);
        stmt.run(...boundValues.map(normalizeParam));
        return { results: [], success: true };
      },
    };
  }

  return {
    prepare(query: string) {
      return makeStatement(query);
    },
    async batch(statements: D1PreparedStatement[]) {
      const results: D1Result[] = [];
      for (const stmt of statements) {
        results.push(await stmt.run());
      }
      return results;
    },
  };
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
};

async function serveStatic(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const urlPath = (req.url || '/').split('?')[0];
  const safePath = urlPath.replace(/^\/+/, '');
  const candidate = resolve(DIST_DIR, safePath);

  if (candidate !== DIST_DIR && !candidate.startsWith(`${DIST_DIR}/`)) {
    res.writeHead(403);
    res.end('Forbidden');
    return true;
  }

  let targetFile = candidate;
  if (!existsSync(targetFile) || statSync(targetFile).isDirectory()) {
    // SPA fallback for client-side routes
    if (extname(urlPath) === '') {
      targetFile = join(DIST_DIR, 'index.html');
    } else {
      return false;
    }
  }

  if (!existsSync(targetFile)) {
    return false;
  }

  const data = await readFile(targetFile);
  const contentType = MIME_TYPES[extname(targetFile).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': contentType });
  res.end(data);
  return true;
}

async function start() {
  const db = await createSqliteD1Adapter();
  await initializeLocalDatabase(db, !IS_PROD && process.env.ARCHITECT_SAMPLE_DATA === 'true');

  const apiListener = getRequestListener((request) =>
    apiApp.fetch(request, {
      DB: db,
      ENVIRONMENT: IS_PROD ? 'production' : 'development',
      ARCHITECT_ADMIN_TOKEN: process.env.ARCHITECT_ADMIN_TOKEN,
    })
  );

  let viteMiddlewares: ((req: IncomingMessage, res: ServerResponse, next: () => void) => void) | null = null;
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    viteMiddlewares = vite.middlewares;
  }

  const server = createServer(async (req, res) => {
    const urlPath = (req.url || '/').split('?')[0];

    if (urlPath === '/api' || urlPath.startsWith('/api/')) {
      return apiListener(req, res);
    }

    if (viteMiddlewares) {
      return viteMiddlewares(req, res, () => {
        res.writeHead(404);
        res.end('Not found');
      });
    }

    try {
      const served = await serveStatic(req, res);
      if (!served) {
        res.writeHead(404);
        res.end('Not found');
      }
    } catch (err) {
      console.error('Static serve error:', err);
      res.writeHead(500);
      res.end('Internal server error');
    }
  });

  server.listen(PORT, HOST, () => {
    console.log(`ArchitectAI Kenya server running on http://${HOST}:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

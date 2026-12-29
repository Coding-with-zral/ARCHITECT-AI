# ArchitectAI Kenya — public sample-data demo

This is the deliberately separate **public demonstration** of the December 29 master UI. All bundled projects are fictional samples. SQL.js runs a fresh in-memory database entirely inside each browser tab. Creating, updating and deleting projects, costs and plans modifies only that tab. Refresh or Reset Demo erases all changes. Do not enter client, personal, confidential or real construction information. Outputs are illustrative estimates, not professional advice. No live AI, payments, provider APIs, credentials or remote data.

## Local verification

Node 22.19+ and npm.

```bash
npm ci --ignore-scripts
npm run lint
npm test -- --maxWorkers=2
npm run build
npm run preview
npm run review:bundle
```

`wrangler.toml` targets existing `architect` only. The Worker serves static assets and returns 404 for `/api/*`; the sole binding is ASSETS. No D1, KV, Durable Objects, environment variables or secrets are required. Never attach the private D1 database to this public release. The separately maintained `architectbuild` Worker and owner-only draft PRs remain unchanged. Production deployment is separate, authorized work.

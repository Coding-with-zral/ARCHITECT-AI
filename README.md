# ArchitectAI Kenya

AI Architecture Assistant for the Kenyan market, deployed on Cloudflare.

## Features
- Dashboard with KPIs and analytics
- Project management across 15 Kenyan counties
- Interactive floor plan designer (SVG)
- Cost estimator with Kenya pricing (KES)
- Structural analysis with Kenya Building Codes
- Interior design (Swahili Contemporary, Afro Modern, etc.)
- 40+ Kenyan materials catalog
- Energy efficiency analysis with solar calculations

## Tech Stack
- **Frontend:** React 18 + TypeScript + Vite + Tailwind CSS
- **API:** Cloudflare Workers + Hono framework
- **Database:** Cloudflare D1 (SQLite-compatible edge database)
- **Deployment:** Cloudflare Pages + Workers (FREE tier)

## Free Tier (Cloudflare)
| Resource | Free Allowance |
|----------|---------------|
| Workers Requests | 100,000/day |
| D1 Reads | 5,000,000/day |
| D1 Writes | 100,000/day |
| D1 Storage | 5 GB |
| Pages Bandwidth | Unlimited |
| Pages Builds | 500/month |
| Custom Domains | 100/project |

## Private workspace access and local review

This app is a **single-owner workspace**, not a multi-tenant service or anonymous demo. All database and analysis APIs require a unique deployment-specific `ARCHITECT_ADMIN_TOKEN` (at least 32 characters, high entropy). Set this only as a server-side Worker secret after deployment approval; never embed it in frontend assets, Git, or a `VITE_` variable. An absent or weak secret returns HTTP 503 without touching D1. The sign-in screen keeps the supplied token in memory; locking or refreshing clears access. No cross-origin API access is allowed.

For local testing, use Node 22.19+ and npm. The standalone server creates only a private in-memory SQLite database and binds localhost by default. To opt into bundled fictional demo records, set `ARCHITECT_SAMPLE_DATA=true` during local development; provide a unique local-only token through the environment. No sample data is loaded into deployed Workers.

```bash
npm ci
npm run lint
npm test
npm run build
npx wrangler deploy --dry-run
```

The Worker never creates or seeds D1 during requests. `worker/schema.sql` contains only additive table definitions. `npm run db:init` explicitly targets local D1. Before any production release, review the schema against the actual existing D1 database and take an authorized backup; do not run remote initialization blindly. Configure an appropriate edge rate limit before exposing the workspace, protect account credentials, and retain the existing Worker name/binding. Bulk portfolio recalculation is disabled; a single project replacement requires explicit confirmation.

The `architect` and `architectbuild` Worker names must remain separate. Production deployment is a distinct approved operation; this review does not deploy or modify live data. For a public marketing demo, use a separate synthetic, read-only release without the private database binding.

## Project Structure

```
architect-ai/
├── worker/                  # Cloudflare Worker API (Hono)
│   ├── index.ts            # Worker entry + routing
│   ├── db.ts               # D1 database + seeding
│   └── routes/             # API route handlers
├── src/                    # React frontend
│   ├── components/         # Layout, Sidebar
│   ├── pages/              # 8 page modules
│   ├── utils/              # API client, formatters
│   └── hooks/              # Custom hooks
├── wrangler.toml           # Cloudflare config
└── package.json
```

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| GET /api/projects | List projects |
| GET /api/projects/stats | Dashboard statistics |
| POST /api/projects | Create project |
| GET /api/floorplans/project/:id | Floor plans |
| GET /api/costs/summary/:id | Cost breakdown |
| GET /api/materials | Material catalog |
| GET /api/materials/optimize/:id | Cost optimization |
| POST /api/energy/analyze | Energy analysis |
| POST /api/interior/suggest | Interior design |
| GET /api/structural/analyze/:id | Structural analysis |
| GET /api/counties | Kenya counties data |

## Kenya-Specific Data
- 15 counties with soil, climate, cost/m² data
- 40+ materials from Kenyan suppliers (Devki, Bamburi, Mabati, etc.)
- Kenya Building Codes (KS 1206-1212:2020) references
- KPLC electricity pricing for solar calculations

## License
MIT

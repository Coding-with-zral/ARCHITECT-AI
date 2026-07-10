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

## Deploy to Cloudflare (One-Click)

### Prerequisites
1. Install Node.js 18+
2. Create free [Cloudflare account](https://dash.cloudflare.com/sign-up)

### Setup

```bash
npm install
npx wrangler login          # Login to Cloudflare
npx wrangler d1 create architect-ai-db   # Create D1 database
```

Update `wrangler.toml` with your database ID from the output above.

```bash
npm run db:init              # Create tables
npm run build                # Build frontend
npx wrangler pages deploy dist --project-name=architect-ai
```

### Local Development

```bash
npm run dev    # Starts Workers (port 8787) + Vite (port 5173)
```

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

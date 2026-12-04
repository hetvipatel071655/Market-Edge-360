# MarketEdge 360

Multi-tenant SaaS workspace for SEO diagnostics, competitor intelligence, campaign budget/ROI/ROAS tracking, and real-estate property & lead CRM.

## Tech Stack
- **MongoDB** (shared database + tenant-scoped shared collections via Mongoose)
- **Express.js + TypeScript** (`server.ts` + layered `server/` modules)
- **React.js + Vite + Tailwind CSS** (`src/`)
- **Node.js** (`tsx`)

## Requirements
- Node.js 20+
- MongoDB Server running locally or a `MONGODB_URI` connection string

## Setup & Running Locally
1. Install dependencies:
   ```powershell
   npm install
   ```
2. Copy environment configuration:
   ```powershell
   Copy-Item .env.example .env
   ```
   Update `MONGODB_URI` and `SESSION_SECRET` as needed (seed users default to `DEMO_USER_PASSWORD`, e.g. `MarketEdge@2026`).
3. Start development server (Express API + Vite SPA on port `3000`):
   ```powershell
   npm run dev
   ```

## Testing & Verification
```powershell
npm run lint    # TypeScript type-check (tsc --noEmit)
npm test        # Unit + MongoDB integration tests
npm run build   # Production frontend build into dist/
```

## Project Structure
- `server.ts` — Server bootstrapper (MongoDB connect, seed on empty DB, Express + Vite/static serving)
- `server/` — Modular monolith (`config/`, `models/`, `repositories/`, `services/`, `controllers/`, `routes/`, `middlewares/`, `validators/`, `workers/`, `utils/`, `tests/`)
- `src/` — React frontend
- `docs/` — Architecture, API contract, database schema, security, validation, testing, and decision logs

## Documentation
See [docs/CONTEXT.md](docs/CONTEXT.md), [docs/API_CONTRACT.md](docs/API_CONTRACT.md), [docs/DATABASE.md](docs/DATABASE.md), and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

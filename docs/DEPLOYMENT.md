# Deployment & Environment

## Required Environment Variables (`.env`)
- `PORT` — Server HTTP port (default `3000`)
- `NODE_ENV` — `development` | `production` | `test`
- `MONGODB_URI` — MongoDB connection URI (default `mongodb://127.0.0.1:27017/marketedge360`)
- `SESSION_SECRET` — Cryptographic secret for HMAC/JWT signing (required in production)
- `ENABLE_DEMO_AUTH` — `true` in dev/demo; must be `false` in production
- `CORS_ORIGIN` — Allowed frontend origin(s) in production
- `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` — Rate limiter configuration
- `GEMINI_API_KEY` — Optional Phase 3 AI integration (not required for MVP)

## Local Development
```powershell
npm install
npm run dev      # Express API + Vite middleware on http://localhost:3000
npm run lint     # TypeScript type-check (tsc --noEmit)
npm test         # Backend unit & integration tests
```

## Production Build & Run
```powershell
npm run build    # Builds Vite frontend into dist/
NODE_ENV=production npm start
```

## Health Check
- `GET /api/health` — Returns HTTP `200` when API and MongoDB are healthy (`503` if MongoDB is disconnected).

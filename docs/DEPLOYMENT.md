# Deployment & Environment

## Required Environment Variables (`.env`)
- `PORT` — Server HTTP port (default `3000`)
- `NODE_ENV` — `development` | `production` | `test`
- `MONGODB_URI` — MongoDB connection URI (default `mongodb://127.0.0.1:27017/marketedge360`)
- `SESSION_SECRET` — Cryptographic secret for HMAC/JWT signing (required in production)
- `ENABLE_DEMO_AUTH` — `true` in dev/demo; must be `false` in production
- `FRONTEND_URL` / `CORS_ORIGIN` — Allowed frontend origin(s) in production (comma-separated, e.g. `https://market-edge-360.vercel.app`)
- `VITE_API_BASE_URL` — Frontend build-time backend origin (e.g. `https://your-render-backend.onrender.com`) when frontend is hosted separately on Vercel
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
- `GET /health` — Returns HTTP `200` (`{ "success": true, "message": "Backend is running" }`) when MongoDB is connected, or `503` when degraded.
- `GET /api/health` — Returns HTTP `200` when API and MongoDB are healthy (`503` if MongoDB is disconnected).

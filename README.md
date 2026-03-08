# Global News Radar

Real-time global news dashboard with a radar-style UI. Monorepo: React frontend (MapLibre, PixiJS) + Express backend (WebSocket). Step 6-1: performance and large-event handling (bounded cache, capped feed/map rendering, WebSocket batching, memoization).

## Project structure

```
├── frontend/
│   └── src/
│       ├── config/limits.ts
│       ├── services/eventSelectors.ts
│       └── types/dashboard.ts  (+ components, pages, hooks, …)
├── backend/
│   ├── src/
│   │   ├── server.ts
│   │   ├── config.ts
│   │   ├── types.ts
│   │   ├── websocket.ts
│   │   ├── services/
│   │   │   ├── eventService.ts
│   │   │   ├── ingestionPipeline.ts
│   │   │   ├── locationResolver.ts
│   │   │   ├── continentResolver.ts
│   │   │   ├── categoryMapper.ts
│   │   │   └── dedupService.ts
│   │   └── providers/
│   │       ├── types.ts
│   │       ├── mockNewsProvider.ts
│   │       ├── gdeltNewsProvider.ts
│   │       └── newsApiProvider.ts
│   ├── .env.example
│   └── package.json
├── package.json
└── README.md
```

## Prerequisites

- Node.js 18+
- npm
- (Optional) NewsAPI key from https://newsapi.org for `newsapi` provider

## Install dependencies

```bash
npm run install:all
```

## Configuration

Copy the example env and adjust:

```bash
cp backend/.env.example backend/.env
```

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `3000` |
| `NEWS_PROVIDER` | `mock` \| `gdelt` \| `newsapi` | `mock` |
| `POLL_INTERVAL_MS` | Polling interval for real providers (min 30000) | `60000` |
| `NEWSAPI_KEY` | Required when `NEWS_PROVIDER=newsapi` | — |
| `MAX_RECENT_EVENTS` | Max events in cache | `500` |
| `EVENT_RETENTION_MS` | Drop events older than this (ms); 0 = off | `0` |

## Run during development

**Run both frontend and backend:**

```bash
npm run dev
```

- **Frontend:** http://localhost:5173  
- **Backend:** http://localhost:3000  
- **WebSocket:** ws://localhost:3000  

### Mock mode (default)

No env or set `NEWS_PROVIDER=mock`:

```bash
cd backend && npm run dev
```

Uses mock provider: initial events + generated events every few seconds. No API keys.

### GDELT mode

```bash
# In backend/.env
NEWS_PROVIDER=gdelt
POLL_INTERVAL_MS=60000
```

Then start backend. Fetches from GDELT DOC 2.0 API, normalizes, enriches (location/continent/category), deduplicates, and broadcasts new events over WebSocket. GET /events returns current cache.

### NewsAPI mode

1. Get an API key from https://newsapi.org  
2. In `backend/.env`:

```bash
NEWS_PROVIDER=newsapi
NEWSAPI_KEY=your_api_key_here
POLL_INTERVAL_MS=60000
```

3. Start backend. If `NEWSAPI_KEY` is missing, the server falls back to mock and logs a warning.

## Backend API

- **GET /health** — Health check; response includes `provider`.
- **GET /events** — Current recent events (from cache for real providers, from provider for mock).
- **WebSocket** — New events broadcast in real time (mock: interval; real: after each poll).

## Current scope (step 5)

- **Real ingestion:** GDELT and NewsAPI providers fetch raw data and normalize to candidates; pipeline enriches (location, continent, category), deduplicates, and publishes.
- **Location resolution:** Use provider coords if present; else location-hint lookup table; else continent fallback. Optional `locationName` and `geoConfidence` on events.
- **Continent assignment:** Bounds-based; America as one group.
- **Category mapping:** Keyword-based into Politics, Economy, Conflict, Disaster, Technology.
- **Deduplication:** Source + normalized title fingerprint; recent event cache capped.
- **Frontend:** Unchanged UX; event detail panel shows **Open article** link when `url` is present.
- **Mock mode:** Still available; no API keys, immediate events.

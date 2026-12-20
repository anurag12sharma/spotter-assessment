# Weather-Aware Truck Routing (Spotter Assessment)

React + Django application that compares up to **three HERE truck routes**, samples **Open-Meteo** forecasts at distance-based checkpoints using **ETA-aligned** times, applies **wind/rain/snow + load** risk rules, ranks routes, and visualizes results on a **MapLibre** map with a **0–48h corridor heatmap**.

## Live URLs

| Asset | URL |
|-------|-----|
| GitHub | https://github.com/anurag12sharma/spotter-assessment |
| Hosted app | _After deploy — [DEPLOY_CLOUD_SHELL.md](DEPLOY_CLOUD_SHELL.md) (easiest) or [DEPLOY.md](DEPLOY.md)_ |
| Loom walkthrough | _Add your recording link before submission_ |

**Local E2E verified:** `POST /api/v1/trips/plan` returns routes, checkpoints, recommendation, and heatmap (~60s first run while Open-Meteo loads).

## Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, [Liquid Glass UI](https://liquidglass.onemorethink.dev/docs) (vendored WebGL2 components), UI SDK, TanStack Query, MapLibre (`react-map-gl`)
- **Backend:** Django 6, DRF, drf-spectacular (OpenAPI)
- **Routing / geocode:** HERE Routing v8 (truck) + Autosuggest
- **Weather:** Open-Meteo Forecast API
- **Deploy:** GCP Cloud Run (API), Firebase Hosting (SPA + `/api` rewrite)

## Quick start (local)

1. Copy environment file:

```bash
cp .env.example .env
```

2. Add a [HERE API key](https://developer.here.com/) as `HERE_API_KEY`. Without it, the API returns **mock data** for UI development.

3. Add a free [MapTiler](https://www.maptiler.com/) key as `VITE_MAPTILER_KEY` in the repo root `.env` (recommended — Vite `envDir` points at parent) or in `frontend/.env.local`.

Without it, the app falls back to MapLibre demo tiles (may be less reliable).

4. Liquid Glass is installed under `frontend/src/components/liquid-glass/` via shadcn (`npx shadcn add https://liquidglass.onemorethink.dev/r/liquid-glass.json`). Do not edit engine/shader files; use props and Tailwind classes.

5. Backend:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate   # Windows
pip install -r requirements.txt
python manage.py runserver
```

6. Frontend (proxies `/api` → `localhost:8000`):

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173

See [VERIFICATION.md](VERIFICATION.md) for a pre-submission UI checklist.

### Docker Compose

```bash
docker compose up --build
```

## API

- `GET /api/v1/health`
- `GET /api/v1/geocode/autosuggest?q=Chicago`
- `POST /api/v1/trips/plan`

Example body:

```json
{
  "origin": { "label": "Chicago, IL", "lat": 41.8781, "lng": -87.6298 },
  "destination": { "label": "Indianapolis, IN", "lat": 39.7684, "lng": -86.1581 },
  "departure_at": "2026-12-18T14:00:00Z",
  "load_weight_lb": 32000,
  "checkpoint_interval_mi": 25,
  "include_heatmap": true
}
```

OpenAPI: http://localhost:8000/api/docs/

## Risk & ranking

See [DECISIONS.md](DECISIONS.md) for threshold boundaries, load rules, checkpoint mileage, and tie-break order.

## Tests

```bash
cd backend
pytest -q
```

## GCP deployment

### Secrets (Secret Manager)

- `HERE_API_KEY`
- `DJANGO_SECRET_KEY`

### Cloud Run (API)

```bash
gcloud builds submit --config=cloudbuild.yaml
```

Or build/push the `backend/Dockerfile` manually and deploy to Cloud Run with secrets mounted as env vars.

### Firebase Hosting (frontend)

```bash
cd frontend && npm run build
firebase deploy --only hosting
```

Set `VITE_API_BASE_URL` at build time if the SPA talks to Cloud Run directly instead of Firebase rewrites.

Update `cloudbuild.yaml` / `firebase.json` `_CORS_ORIGINS` and rewrite `serviceId` to match your project.

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs backend pytest and frontend production build on push/PR.

## Loom outline (5–10 min)

1. Problem statement and assessment requirements
2. Plan trip (origin, destination, departure, load, interval)
3. Three routes, checkpoint popups, recommended route reason
4. Heatmap slider 0–48h (+ play)
5. Backend architecture, tests, GCP deploy, repo link

## License

MIT (assessment submission).
#!/usr/bin/env bash
# Deploy API (Cloud Run) + SPA (Firebase Hosting) — run from repo root in Cloud Shell.
set -euo pipefail

PROJECT_ID="${GCP_PROJECT_ID:-$(gcloud config get-value project 2>/dev/null)}"
REGION="${GCP_REGION:-us-central1}"

if [[ -z "$PROJECT_ID" || "$PROJECT_ID" == "(unset)" ]]; then
  echo "export GCP_PROJECT_ID=your-project-id"
  exit 1
fi

CORS="https://${PROJECT_ID}.web.app,https://${PROJECT_ID}.firebaseapp.com"
echo "Project: $PROJECT_ID | CORS: $CORS"

if [[ ! -f .firebaserc ]]; then
  cat > .firebaserc <<EOF
{
  "projects": {
    "default": "$PROJECT_ID"
  }
}
EOF
fi

gcloud config set project "$PROJECT_ID"

echo "[1/4] Cloud Build -> Cloud Run..."
gcloud builds submit --config=cloudbuild.yaml \
  --substitutions="_CORS_ORIGINS=${CORS}"

echo "[2/4] Install Node deps..."
(cd frontend && npm ci)

echo "[3/4] Build frontend..."
export VITE_API_BASE_URL=/api/v1
if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env 2>/dev/null || true
  set +a
fi
if [[ -z "${VITE_MAPTILER_KEY:-}" ]]; then
  echo "Warning: VITE_MAPTILER_KEY not set — map may use fallback tiles."
fi
(cd frontend && npm run build)

echo "[4/4] Firebase Hosting..."
npx --yes firebase-tools deploy --only hosting --project "$PROJECT_ID"

echo ""
echo "Deployed:"
echo "  https://${PROJECT_ID}.web.app"
echo "  https://${PROJECT_ID}.web.app/api/v1/health"
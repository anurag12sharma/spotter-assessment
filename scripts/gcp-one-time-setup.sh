#!/usr/bin/env bash
# One-time setup — run in Google Cloud Shell from repo root.
set -euo pipefail

PROJECT_ID="${GCP_PROJECT_ID:-}"
if [[ -z "$PROJECT_ID" ]]; then
  PROJECT_ID="$(gcloud config get-value project 2>/dev/null || true)"
fi
if [[ -z "$PROJECT_ID" || "$PROJECT_ID" == "(unset)" ]]; then
  echo "Set GCP project: export GCP_PROJECT_ID=your-project-id"
  echo "Or: gcloud config set project your-project-id"
  exit 1
fi

HERE_API_KEY="${HERE_API_KEY:-}"
DJANGO_SECRET_KEY="${DJANGO_SECRET_KEY:-}"

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env 2>/dev/null || true
  set +a
fi

if [[ -z "$HERE_API_KEY" ]]; then
  read -rsp "HERE API key: " HERE_API_KEY
  echo
fi
if [[ -z "$DJANGO_SECRET_KEY" || "$DJANGO_SECRET_KEY" == "change-me-in-production" ]]; then
  DJANGO_SECRET_KEY="$(openssl rand -base64 36 | tr -d '/+=' | head -c 48)"
  echo "Generated DJANGO_SECRET_KEY (save if needed): $DJANGO_SECRET_KEY"
fi

gcloud config set project "$PROJECT_ID"

echo "Enabling APIs..."
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  secretmanager.googleapis.com \
  artifactregistry.googleapis.com \
  firebasehosting.googleapis.com

create_or_update_secret() {
  local name="$1"
  local value="$2"
  if gcloud secrets describe "$name" &>/dev/null; then
    echo "Updating secret $name"
    printf '%s' "$value" | gcloud secrets versions add "$name" --data-file=-
  else
    echo "Creating secret $name"
    printf '%s' "$value" | gcloud secrets create "$name" --data-file=-
  fi
}

create_or_update_secret HERE_API_KEY "$HERE_API_KEY"
create_or_update_secret DJANGO_SECRET_KEY "$DJANGO_SECRET_KEY"

PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
SA="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"
for secret in HERE_API_KEY DJANGO_SECRET_KEY; do
  gcloud secrets add-iam-policy-binding "$secret" \
    --member="serviceAccount:${SA}" \
    --role="roles/secretmanager.secretAccessor" \
    --quiet
done

CB_SA="${PROJECT_NUMBER}@cloudbuild.gserviceaccount.com"
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:${CB_SA}" \
  --role="roles/run.admin" \
  --quiet
gcloud iam service-accounts add-iam-policy-binding "$SA" \
  --member="serviceAccount:${CB_SA}" \
  --role="roles/iam.serviceAccountUser" \
  --quiet

# Link Firebase to GCP project (ignore if already linked)
if command -v firebase &>/dev/null; then
  firebase projects:addfirebase "$PROJECT_ID" 2>/dev/null || true
fi

echo ""
echo "One-time setup done. Next: ./scripts/deploy.sh"
echo "Reminder: Firebase Blaze billing required for Hosting -> Cloud Run rewrites."
echo "  https://console.firebase.google.com/project/${PROJECT_ID}/usage/details"
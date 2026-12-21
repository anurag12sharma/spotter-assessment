# Deploy to GCP (assessment submission)

Local plan API works (`POST /api/v1/trips/plan` → **200**). These steps publish **Firebase Hosting (UI)** + **Cloud Run (API)**.

## Prerequisites

1. [Google Cloud SDK](https://cloud.google.com/sdk/docs/install) (`gcloud`) — **not installed in PATH on this machine yet**; install and reopen the terminal.
2. Firebase CLI: `npx firebase-tools` (no global install required) or `npm install -g firebase-tools`
3. GCP project with **Blaze (pay-as-you-go) billing** — required for Firebase Hosting → Cloud Run rewrites
4. HERE API key (same as local `.env`)

### Automated scripts (Windows PowerShell)

From repo root, after `gcloud` is installed:

```powershell
$env:GCP_PROJECT_ID = "YOUR_PROJECT_ID"
.\scripts\gcp-one-time-setup.ps1 -ProjectId $env:GCP_PROJECT_ID   # once per project
.\scripts\deploy.ps1
```

The deploy script builds the SPA with `VITE_API_BASE_URL=/api/v1`, runs Cloud Build, and publishes Firebase Hosting.

## 1. One-time GCP setup

```bash
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com secretmanager.googleapis.com artifactregistry.googleapis.com
```

### Secrets (Secret Manager)

```bash
echo -n "YOUR_HERE_KEY" | gcloud secrets create HERE_API_KEY --data-file=-
echo -n "YOUR_DJANGO_SECRET" | gcloud secrets create DJANGO_SECRET_KEY --data-file=-
```

Grant Cloud Run access to secrets (default compute SA):

```bash
PROJECT_NUMBER=$(gcloud projects describe YOUR_PROJECT_ID --format='value(projectNumber)')
gcloud secrets add-iam-policy-binding HERE_API_KEY \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
gcloud secrets add-iam-policy-binding DJANGO_SECRET_KEY \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

## 2. Deploy API (Cloud Run)

From repo root:

```bash
gcloud builds submit --config=cloudbuild.yaml --substitutions=_CORS_ORIGINS=https://YOUR_PROJECT_ID.web.app
```

Or manually:

```bash
gcloud builds submit ./backend --tag gcr.io/YOUR_PROJECT_ID/spotter-weather-api
gcloud run deploy spotter-weather-api \
  --image gcr.io/YOUR_PROJECT_ID/spotter-weather-api \
  --region us-central1 \
  --allow-unauthenticated \
  --timeout 300 \
  --memory 512Mi \
  --set-secrets=HERE_API_KEY=HERE_API_KEY:latest,DJANGO_SECRET_KEY=DJANGO_SECRET_KEY:latest \
  --set-env-vars=DJANGO_DEBUG=false,CORS_ALLOWED_ORIGINS=https://YOUR_PROJECT_ID.web.app,DJANGO_ALLOWED_HOSTS=*
```

Note the service URL: `https://spotter-weather-api-XXXX-uc.a.run.app`

## 3. Firebase Hosting (frontend + `/api` rewrite)

```bash
firebase login
firebase init hosting
# Select existing project, public directory: frontend/dist, SPA: yes
```

Build SPA (API proxied via Firebase rewrite — use relative `/api/v1`):

```bash
cd frontend
set VITE_API_BASE_URL=/api/v1
npm run build
cd ..
firebase deploy --only hosting
```

Update [firebase.json](firebase.json) `serviceId` if your Cloud Run service name differs.

## 4. Verify production

1. Open `https://YOUR_PROJECT_ID.web.app`
2. Plan Chicago → Indianapolis
3. `curl https://YOUR_PROJECT.web.app/api/v1/health`

## 5. Submission checklist (Spotter)

| Item | URL |
|------|-----|
| GitHub | https://github.com/anurag12sharma/spotter-assessment |
| Hosted app | https://spotter-assessment-518306.web.app |
| Loom | https://www.loom.com/share/7085dd54db7f4490808db81372953733 |

Paste all three into Ena’s application form.

## Faster fallback (no GCP yet)

Until CLIs are installed, submit **GitHub** + record **Loom on localhost**; add hosted URL when deploy completes.
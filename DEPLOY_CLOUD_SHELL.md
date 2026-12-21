# Easiest deploy path (no local `gcloud` install)

Use **Google Cloud Shell** in the browser. It already has `gcloud`, `git`, and `npm`.

Estimated time: **20–30 minutes** the first time (mostly creating the project and linking billing).

## A. Create GCP + Firebase (console clicks)

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. **Select organization** → **New project** → name it e.g. `spotter-assessment` → **Create**.
3. **Billing** → link a billing account (required). Assessment traffic stays within free-tier credits for most demos.
4. Open [Firebase Console](https://console.firebase.google.com/) → **Add project** → choose the **same** GCP project.
5. In Firebase: **Upgrade to Blaze** (pay-as-you-go). Required for Hosting rewrites to **Cloud Run**.
6. Note your **Project ID** (e.g. `spotter-assessment-12345`).

## B. Open Cloud Shell

1. In Cloud Console, click the **terminal icon** (top right) → **Cloud Shell**.
2. Clone your repo (push local changes to GitHub first):

```bash
git clone https://github.com/anurag12sharma/spotter-assessment.git
cd spotter-assessment
```

If the repo is private, use a [personal access token](https://github.com/settings/tokens) or `gh auth login` in Cloud Shell.

Optional — map tiles in production (recommended):

```bash
export VITE_MAPTILER_KEY="your_maptiler_key"
```

Or upload a minimal `.env` with `HERE_API_KEY` and `VITE_MAPTILER_KEY` via Cloud Shell **⋮ → Upload**.

## C. One-time API + secrets setup

```bash
export GCP_PROJECT_ID="YOUR_PROJECT_ID_HERE"
chmod +x scripts/*.sh
./scripts/gcp-one-time-setup.sh
```

When prompted, paste your **HERE API key** (same as local).

## D. Deploy

```bash
export GCP_PROJECT_ID="YOUR_PROJECT_ID_HERE"
./scripts/deploy.sh
```

First `plan trip` in production can take **~60s** (Open-Meteo cold cache). Cloud Run timeout is **300s**.

## E. Verify

```bash
curl -s "https://${GCP_PROJECT_ID}.web.app/api/v1/health"
```

Browser: open `https://YOUR_PROJECT_ID.web.app` → plan **Chicago → Indianapolis**.

## F. Submission

Update [README.md](README.md) **Live URLs**:

| Asset | URL |
|-------|-----|
| GitHub | https://github.com/anurag12sharma/spotter-assessment |
| Hosted app | https://spotter-assessment-518306.web.app |
| Loom | https://www.loom.com/share/7085dd54db7f4490808db81372953733 |

## Troubleshooting

| Issue | Fix |
|-------|-----|
| `DisallowedHost` on Cloud Run | Redeploy with latest `cloudbuild.yaml` (`DJANGO_ALLOWED_HOSTS=*`). |
| Plan returns mock routes | `HERE_API_KEY` secret missing/wrong — rerun `gcp-one-time-setup.sh`. |
| Firebase rewrite 404 | Service must be named `spotter-weather-api` in `us-central1` (see [firebase.json](firebase.json)). |
| `permission denied` on Cloud Build | Rerun `gcp-one-time-setup.sh` (grants Cloud Build → Run). |
| CORS errors | Redeploy with `_CORS_ORIGINS` including both `web.app` and `firebaseapp.com` (`deploy.sh` does this). |

## After you install local `gcloud` (optional)

Same scripts on Windows:

```powershell
$env:GCP_PROJECT_ID = "YOUR_PROJECT_ID"
.\scripts\gcp-one-time-setup.ps1 -ProjectId $env:GCP_PROJECT_ID
.\scripts\deploy.ps1
```

See also [DEPLOY.md](DEPLOY.md).
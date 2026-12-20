# Spotter assessment — deploy API (Cloud Run) + SPA (Firebase Hosting)
# Prerequisites: gcloud CLI, billing enabled, secrets HERE_API_KEY + DJANGO_SECRET_KEY in Secret Manager.
# Usage:
#   $env:GCP_PROJECT_ID = "your-project-id"
#   .\scripts\deploy.ps1
# Optional: $env:VITE_MAPTILER_KEY for map tiles at build time (reads repo .env if unset).

param(
    [string]$ProjectId = $env:GCP_PROJECT_ID,
    [string]$Region = "us-central1"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

if (-not $ProjectId) {
    Write-Host "Set GCP project: `$env:GCP_PROJECT_ID = 'your-project-id' or pass -ProjectId" -ForegroundColor Yellow
    $ProjectId = (gcloud config get-value project 2>$null)
}
if (-not $ProjectId) {
    throw "No GCP project. Run: gcloud config set project YOUR_PROJECT_ID"
}

$HostingOrigins = "https://${ProjectId}.web.app,https://${ProjectId}.firebaseapp.com"
Write-Host "Project: $ProjectId | CORS: $HostingOrigins" -ForegroundColor Cyan

# Link Firebase (creates .firebaserc if missing)
$firebaserc = Join-Path $RepoRoot ".firebaserc"
if (-not (Test-Path $firebaserc)) {
    @"
{
  "projects": {
    "default": "$ProjectId"
  }
}
"@ | Set-Content -Path $firebaserc -Encoding utf8
}

Write-Host "`n[1/3] Cloud Build -> Cloud Run (spotter-weather-api)..." -ForegroundColor Green
gcloud config set project $ProjectId | Out-Null
gcloud builds submit --config=cloudbuild.yaml `
    --substitutions="_CORS_ORIGINS=$HostingOrigins"

Write-Host "`n[2/3] Build frontend (API via Firebase /api rewrite)..." -ForegroundColor Green
$env:VITE_API_BASE_URL = "/api/v1"
if (-not $env:VITE_MAPTILER_KEY) {
    $dotenv = Join-Path $RepoRoot ".env"
    if (Test-Path $dotenv) {
        Get-Content $dotenv | ForEach-Object {
            if ($_ -match '^\s*VITE_MAPTILER_KEY=(.+)$') {
                $env:VITE_MAPTILER_KEY = $Matches[1].Trim().Trim('"')
            }
        }
    }
}
Push-Location (Join-Path $RepoRoot "frontend")
npm run build
Pop-Location

Write-Host "`n[3/3] Firebase Hosting..." -ForegroundColor Green
npx --yes firebase-tools deploy --only hosting --project $ProjectId

Write-Host "`nDone." -ForegroundColor Green
Write-Host "  App:  https://${ProjectId}.web.app"
Write-Host "  Health: https://${ProjectId}.web.app/api/v1/health"
Write-Host "Update README Live URLs and record Loom."
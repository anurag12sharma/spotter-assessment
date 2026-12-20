# One-time GCP setup for Spotter deploy. Run once per project.
param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectId,
    [string]$HereApiKey = $env:HERE_API_KEY,
    [string]$DjangoSecret = $env:DJANGO_SECRET_KEY
)

$ErrorActionPreference = "Stop"

if (-not $HereApiKey) {
    $envFile = Join-Path (Split-Path -Parent $PSScriptRoot) ".env"
    if (Test-Path $envFile) {
        Get-Content $envFile | ForEach-Object {
            if ($_ -match '^\s*HERE_API_KEY=(.+)$') { $HereApiKey = $Matches[1].Trim() }
            if ($_ -match '^\s*DJANGO_SECRET_KEY=(.+)$') { $DjangoSecret = $Matches[1].Trim() }
        }
    }
}
if (-not $HereApiKey) { throw "HERE_API_KEY required (env or repo .env)" }
if (-not $DjangoSecret -or $DjangoSecret -eq "change-me-in-production") {
    $DjangoSecret = -join ((48..57 + 65..90 + 97..122) | Get-Random -Count 48 | ForEach-Object { [char]$_ })
    Write-Host "Generated DJANGO_SECRET_KEY (save it if you need to reuse):" -ForegroundColor Yellow
    Write-Host $DjangoSecret
}

gcloud config set project $ProjectId

Write-Host "Enabling APIs..." -ForegroundColor Cyan
gcloud services enable run.googleapis.com cloudbuild.googleapis.com `
    secretmanager.googleapis.com artifactregistry.googleapis.com `
    firebasehosting.googleapis.com

# Firebase: link project (may prompt in browser first time)
Write-Host "Ensure Firebase is enabled for this GCP project in console if deploy fails." -ForegroundColor Yellow

function Set-Secret($Name, $Value) {
    $exists = gcloud secrets describe $Name 2>$null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "Updating secret $Name"
        $Value | gcloud secrets versions add $Name --data-file=-
    } else {
        Write-Host "Creating secret $Name"
        $Value | gcloud secrets create $Name --data-file=-
    }
}

Set-Secret "HERE_API_KEY" $HereApiKey
Set-Secret "DJANGO_SECRET_KEY" $DjangoSecret

$ProjectNumber = gcloud projects describe $ProjectId --format="value(projectNumber)"
$Sa = "${ProjectNumber}-compute@developer.gserviceaccount.com"
foreach ($secret in @("HERE_API_KEY", "DJANGO_SECRET_KEY")) {
    gcloud secrets add-iam-policy-binding $secret `
        --member="serviceAccount:$Sa" `
        --role="roles/secretmanager.secretAccessor" | Out-Null
}

# Cloud Build needs to deploy to Run
$CbSa = "${ProjectNumber}@cloudbuild.gserviceaccount.com"
gcloud projects add-iam-policy-binding $ProjectId `
    --member="serviceAccount:$CbSa" `
    --role="roles/run.admin" | Out-Null
gcloud iam service-accounts add-iam-policy-binding $Sa `
    --member="serviceAccount:$CbSa" `
    --role="roles/iam.serviceAccountUser" | Out-Null

Write-Host "`nOne-time setup complete. Next: .\scripts\deploy.ps1" -ForegroundColor Green
Write-Host "Firebase Hosting -> Cloud Run rewrite requires Blaze (pay-as-you-go) billing."
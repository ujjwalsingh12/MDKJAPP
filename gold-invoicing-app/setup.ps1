# ==============================================================
#  setup.ps1 -- one-command setup for a new Windows machine
#  Usage:  .\setup.ps1
#          .\setup.ps1 rajsi        (skip the prompt)
#
#  Run from PowerShell (not CMD):
#  Right-click the folder -> Open in Terminal -> paste the command
# ==============================================================

param(
    [string]$Company = ""
)

Write-Host ""
Write-Host "======================================"
Write-Host "  Gold Invoicing App -- First Setup"
Write-Host "======================================"
Write-Host ""

# -- Check Docker is running -----------------------------------
try {
    docker ps 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Docker not ready" }
} catch {
    Write-Host "Error: Docker is not running."
    Write-Host "Start Docker Desktop and try again."
    exit 1
}

# -- Pick a company --------------------------------------------
if ($Company -eq "") {
    Write-Host "Which company do you want to activate?"
    Write-Host "  rajsi  ->  Rajsi Art Jewels"
    Write-Host "  mdkj   ->  MDKJ Jewellers"
    Write-Host ""
    $Company = Read-Host "Enter company name"
}

$EnvFile = ".env.$Company"

if (-not (Test-Path $EnvFile)) {
    Write-Host ""
    Write-Host "Error: '$EnvFile' not found."
    Write-Host "Available: rajsi, mdkj"
    exit 1
}

# -- Copy env files --------------------------------------------
Copy-Item $EnvFile -Destination ".env" -Force
Copy-Item $EnvFile -Destination "frontend\.env" -Force

$Store = (Get-Content ".env" | Where-Object { $_ -match "^VITE_STORE_NAME=" }) -replace "^VITE_STORE_NAME=", ""
$DB    = (Get-Content ".env" | Where-Object { $_ -match "^DB_NAME=" })          -replace "^DB_NAME=", ""

Write-Host ""
Write-Host "OK  Company  : $Store"
Write-Host "OK  Database : $DB"
Write-Host ""

# -- Build and start (auto-retry on network errors) ------------
Write-Host "Building and starting containers..."
Write-Host "(This takes a few minutes on the first run - coffee time)"
Write-Host ""

$maxAttempts = 5
$attempt = 0
$success = $false

while ($attempt -lt $maxAttempts -and -not $success) {
    if ($attempt -gt 0) {
        Write-Host ""
        Write-Host "Retrying... (attempt $($attempt + 1) of $maxAttempts)"
        Write-Host ""
    }
    docker-compose up --build -d
    if ($LASTEXITCODE -eq 0) {
        $success = $true
    } else {
        $attempt++
        if ($attempt -lt $maxAttempts) {
            Write-Host "Download interrupted. Retrying in 5 seconds..."
            Start-Sleep -Seconds 5
        }
    }
}

if (-not $success) {
    Write-Host ""
    Write-Host "Error: Failed after $maxAttempts attempts."
    Write-Host "Check your internet connection and try running the script again."
    exit 1
}

# -- Wait for Postgres -----------------------------------------
Write-Host ""
Write-Host "Waiting for database to be ready..."

$max = 30
$count = 0
do {
    Start-Sleep -Seconds 2
    $count++
    Write-Host -NoNewline "."
    docker exec gold_pg pg_isready -U postgres -q 2>&1 | Out-Null
} while ($LASTEXITCODE -ne 0 -and $count -lt $max)

Write-Host ""

if ($count -ge $max) {
    Write-Host "Warning: Postgres did not become ready in time."
    Write-Host "Try: docker-compose logs db"
}

# -- Done ------------------------------------------------------
Write-Host ""
Write-Host "======================================"
Write-Host "        Setup complete!"
Write-Host "======================================"
Write-Host ""
Write-Host "  Store    : $Store"
Write-Host "  Database : $DB"
Write-Host ""
Write-Host "  Open in browser:"
Write-Host "  -> http://localhost:5173"
Write-Host ""
Write-Host "  Day-to-day:"
Write-Host "  -> Start : docker-compose up -d"
Write-Host "  -> Stop  : docker-compose down"
Write-Host ""

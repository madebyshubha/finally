# Start the FinAlly container (Windows PowerShell). Idempotent: safe to run repeatedly.
# Usage: .\scripts\start_windows.ps1 [-Build]
param(
    [switch]$Build
)

$ErrorActionPreference = "Stop"

$ContainerName = "finally"
$ImageName = "finally"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

if (-not (Test-Path ".env")) {
    Write-Host "No .env found - creating one from .env.example."
    Write-Host "Edit .env to add your OPENROUTER_API_KEY before using the AI chat."
    Copy-Item ".env.example" ".env"
}

# Remove any existing container so this script is idempotent.
docker stop $ContainerName 2>$null | Out-Null
docker rm $ContainerName 2>$null | Out-Null

# Build if requested or if the image does not exist yet.
$imageExists = docker image inspect $ImageName 2>$null
if ($Build -or -not $imageExists) {
    Write-Host "Building Docker image..."
    docker build -t $ImageName .
}

docker run -d `
    --name $ContainerName `
    -v finally-data:/app/db `
    -p 8000:8000 `
    --env-file .env `
    $ImageName

Write-Host "FinAlly is running at http://localhost:8000"

# Best-effort browser open.
try { Start-Process "http://localhost:8000" } catch { }

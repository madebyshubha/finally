param([switch]$Build)

$ContainerName = "finally"
$ImageName = "finally"
$Port = 8000

Set-Location (Split-Path $PSScriptRoot -Parent)

# Build if requested or image doesn't exist
if ($Build -or -not (docker image inspect $ImageName 2>$null)) {
    Write-Host "Building Docker image..."
    docker build -t $ImageName .
}

# Stop existing container if running
$running = docker ps -q --filter "name=^${ContainerName}$"
if ($running) {
    Write-Host "Stopping existing container..."
    docker stop $ContainerName | Out-Null
    docker rm $ContainerName | Out-Null
}

# Start container
docker run -d `
    --name $ContainerName `
    -p "${Port}:8000" `
    -v finally-data:/app/db `
    --env-file .env `
    $ImageName

Write-Host ""
Write-Host "v FinAlly is running at http://localhost:${Port}"
Write-Host "  Logs: docker logs -f $ContainerName"
Write-Host "  Stop: .\scripts\stop_windows.ps1"
Write-Host ""

Start-Sleep 2
Start-Process "http://localhost:${Port}"

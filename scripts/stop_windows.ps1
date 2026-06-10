$ContainerName = "finally"

$running = docker ps -q --filter "name=^${ContainerName}$"
if ($running) {
    docker stop $ContainerName | Out-Null
    docker rm $ContainerName | Out-Null
    Write-Host "v FinAlly stopped. Data persists in Docker volume 'finally-data'."
} else {
    Write-Host "FinAlly is not running."
}

# Stop and remove the FinAlly container (Windows PowerShell).
# The finally-data volume is preserved so portfolio data persists.
$ContainerName = "finally"

docker stop $ContainerName 2>$null | Out-Null
docker rm $ContainerName 2>$null | Out-Null

Write-Host "FinAlly stopped. (Data volume 'finally-data' preserved.)"

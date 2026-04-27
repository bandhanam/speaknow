# Boots the Compose Desktop preview window.
#   1. Ensures Temurin JDK 17 is available (downloads to %LOCALAPPDATA% if missing — no admin).
#   2. Bootstraps gradle-wrapper.jar if absent.
#   3. Runs `gradlew :preview:run`.
$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

. "$repoRoot\scripts\ensure-jdk.ps1"

# Bootstrap the Gradle wrapper jar if needed.
& "$repoRoot\scripts\bootstrap-gradle.ps1"

Write-Host "`n>>> Starting Compose Desktop preview ..." -ForegroundColor Cyan
& "$repoRoot\gradlew.bat" ":preview:run" "--console=plain"
exit $LASTEXITCODE

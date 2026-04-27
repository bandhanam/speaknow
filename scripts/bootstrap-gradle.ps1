# Downloads gradle-wrapper.jar (~60 KB) the first time you build.
# Re-running is a no-op once the jar is in place.
$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$jarPath  = Join-Path $repoRoot "gradle\wrapper\gradle-wrapper.jar"

if (Test-Path $jarPath) { return }

$jarUrl = "https://raw.githubusercontent.com/gradle/gradle/v8.7.0/gradle/wrapper/gradle-wrapper.jar"
Write-Host "Fetching gradle-wrapper.jar from $jarUrl ..."
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Invoke-WebRequest -Uri $jarUrl -OutFile $jarPath -UseBasicParsing
Write-Host "Saved $jarPath"

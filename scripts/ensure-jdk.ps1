# Installs Temurin JDK 17 (user-scope, no admin) under %LOCALAPPDATA%\AiCommunicator\jdk-17.
# Returns nothing; sets $env:JAVA_HOME / $env:PATH for the current session.
# Re-running is a no-op once the JDK is in place.

$ErrorActionPreference = "Stop"

$installRoot = Join-Path $env:LOCALAPPDATA "AiCommunicator"
$jdkRoot     = Join-Path $installRoot "jdk-17"
$javaExe     = Join-Path $jdkRoot "bin\java.exe"

if (Test-Path $javaExe) {
    $env:JAVA_HOME = $jdkRoot
    $env:PATH = "$jdkRoot\bin;$env:PATH"
    Write-Host "Using existing JDK at $jdkRoot"
    return
}

# Already on PATH? Use it.
$existing = Get-Command java -ErrorAction SilentlyContinue
if ($existing) {
    Write-Host "Using java from PATH: $($existing.Source)"
    if (-not $env:JAVA_HOME) {
        $bin = Split-Path -Parent $existing.Source
        $env:JAVA_HOME = Split-Path -Parent $bin
    }
    return
}

New-Item -ItemType Directory -Force -Path $installRoot | Out-Null
$zipPath = Join-Path $installRoot "temurin-17.zip"

# Multiple mirrors. We try them in order; first one that succeeds wins.
$urls = @(
    "https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.12%2B7/OpenJDK17U-jdk_x64_windows_hotspot_17.0.12_7.zip",
    "https://api.adoptium.net/v3/binary/latest/17/ga/windows/x64/jdk/hotspot/normal/eclipse?project=jdk",
    "https://aka.ms/download-jdk/microsoft-jdk-17-windows-x64.zip"
)

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 -bor [Net.SecurityProtocolType]::Tls13

$downloaded = $false
foreach ($url in $urls) {
    try {
        Write-Host "Downloading JDK 17 from $url ..."
        # BITS handles flaky connections better than Invoke-WebRequest.
        Start-BitsTransfer -Source $url -Destination $zipPath -ErrorAction Stop
        $downloaded = $true
        break
    } catch {
        Write-Warning "Failed: $($_.Exception.Message)"
        try {
            Write-Host "Retrying with curl.exe ..."
            & curl.exe -fSL --retry 3 --retry-delay 2 -o $zipPath $url
            if ($LASTEXITCODE -eq 0 -and (Test-Path $zipPath) -and (Get-Item $zipPath).Length -gt 1MB) {
                $downloaded = $true
                break
            }
        } catch {
            Write-Warning "curl also failed: $($_.Exception.Message)"
        }
    }
}

if (-not $downloaded) { throw "All JDK download mirrors failed." }

Write-Host "Extracting to $installRoot ..."
Expand-Archive -Path $zipPath -DestinationPath $installRoot -Force
Remove-Item $zipPath -Force

# Adoptium ships as jdk-17.x.x+xx — rename to a stable folder name.
$extracted = Get-ChildItem -Path $installRoot -Directory | Where-Object { $_.Name -like "jdk-17*" -and $_.Name -ne "jdk-17" } | Select-Object -First 1
if ($extracted) {
    if (Test-Path $jdkRoot) { Remove-Item $jdkRoot -Recurse -Force }
    Rename-Item -Path $extracted.FullName -NewName "jdk-17"
}

if (-not (Test-Path $javaExe)) {
    throw "JDK install failed: $javaExe not found."
}

$env:JAVA_HOME = $jdkRoot
$env:PATH = "$jdkRoot\bin;$env:PATH"
Write-Host "JDK 17 installed at $jdkRoot"
& $javaExe -version

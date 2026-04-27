# One-shot local runner for AiCommunicator on Windows.
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File scripts/run-local.ps1
#
# Steps:
#   1. Checks JAVA_HOME / ANDROID_HOME and prints friendly hints if missing.
#   2. Writes app/local.properties pointing at ANDROID_HOME (sdk.dir).
#   3. Runs: gradlew :app:assembleDebug
#   4. If a device/emulator is connected (adb devices), installs + launches it.

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

function Assert-Cmd($name, $hint) {
    if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
        Write-Host "ERROR: '$name' not found on PATH." -ForegroundColor Red
        Write-Host "       $hint" -ForegroundColor Yellow
        exit 1
    }
}

# --- 1. Java -----------------------------------------------------------------
if (-not $env:JAVA_HOME) {
    Write-Host "JAVA_HOME is not set." -ForegroundColor Yellow
    Write-Host "Install Microsoft OpenJDK 17:  winget install Microsoft.OpenJDK.17"
    Write-Host "Then set JAVA_HOME, e.g.:"
    Write-Host '  setx JAVA_HOME "C:\Program Files\Microsoft\jdk-17.0.10.7-hotspot"'
    exit 1
}

# --- 2. Android SDK ----------------------------------------------------------
if (-not $env:ANDROID_HOME -and -not $env:ANDROID_SDK_ROOT) {
    $defaultSdk = Join-Path $env:LOCALAPPDATA "Android\Sdk"
    if (Test-Path $defaultSdk) {
        $env:ANDROID_HOME = $defaultSdk
        Write-Host "Using detected Android SDK: $defaultSdk"
    } else {
        Write-Host "ANDROID_HOME is not set and no SDK found at $defaultSdk." -ForegroundColor Yellow
        Write-Host "Install Android Studio (which installs the SDK to %LOCALAPPDATA%\Android\Sdk),"
        Write-Host "then re-run this script."
        exit 1
    }
}
$sdkDir = $env:ANDROID_HOME
if (-not $sdkDir) { $sdkDir = $env:ANDROID_SDK_ROOT }

# --- 3. local.properties -----------------------------------------------------
$localProps = Join-Path $repoRoot "local.properties"
$sdkEscaped = $sdkDir.Replace('\', '\\')
"sdk.dir=$sdkEscaped" | Set-Content -Path $localProps -Encoding ASCII
Write-Host "Wrote $localProps"

# --- 4. Build ----------------------------------------------------------------
Write-Host "`n>>> Building debug APK ..." -ForegroundColor Cyan
& "$repoRoot\gradlew.bat" ":app:assembleDebug"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# --- 5. Install + launch (if a device is attached) ---------------------------
$adb = Join-Path $sdkDir "platform-tools\adb.exe"
if (Test-Path $adb) {
    $devices = & $adb devices | Select-String -Pattern "\bdevice$"
    if ($devices.Count -gt 0) {
        Write-Host "`n>>> Installing on attached device ..." -ForegroundColor Cyan
        & "$repoRoot\gradlew.bat" ":app:installDebug"
        Write-Host "`n>>> Launching com.aicommunicator/.ui.MainActivity ..." -ForegroundColor Cyan
        & $adb shell am start -n com.aicommunicator/.ui.MainActivity | Out-Null
        Write-Host "`nApp launched. Watch logs with:" -ForegroundColor Green
        Write-Host "  $adb logcat -s AiCommunicator:V"
    } else {
        Write-Host "`nNo device/emulator detected." -ForegroundColor Yellow
        Write-Host "APK is at:  app\build\outputs\apk\debug\app-debug.apk"
        Write-Host "Start an emulator from Android Studio, then re-run this script."
    }
} else {
    Write-Host "adb not found at $adb - install platform-tools via the Android SDK Manager." -ForegroundColor Yellow
}

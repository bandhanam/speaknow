# Imports the Zscaler / corporate root CAs from the Windows trust store into
# our local JDK's cacerts. Required for Gradle / Maven downloads on a Zscaler-
# inspected network. Idempotent — safe to re-run.

$ErrorActionPreference = "Stop"

$jdkRoot   = Join-Path $env:LOCALAPPDATA "AiCommunicator\jdk-17"
$keytool   = Join-Path $jdkRoot "bin\keytool.exe"
$cacerts   = Join-Path $jdkRoot "lib\security\cacerts"
$exportDir = Join-Path $env:LOCALAPPDATA "AiCommunicator\corp-certs"

if (-not (Test-Path $keytool))  { throw "keytool not found at $keytool. Run scripts/ensure-jdk.ps1 first." }
if (-not (Test-Path $cacerts))  { throw "cacerts not found at $cacerts." }
New-Item -ItemType Directory -Force -Path $exportDir | Out-Null

# Pull every Zscaler-issued root + intermediate from the user and machine stores.
$stores = @("Cert:\CurrentUser\Root", "Cert:\LocalMachine\Root", "Cert:\CurrentUser\CA", "Cert:\LocalMachine\CA")
$found  = @()
foreach ($store in $stores) {
    if (-not (Test-Path $store)) { continue }
    $found += Get-ChildItem $store -ErrorAction SilentlyContinue |
        Where-Object {
            $_.Subject -match "Zscaler" -or
            $_.Issuer  -match "Zscaler" -or
            $_.Subject -match "Norstella" -or
            $_.Subject -match "Citrix"
        }
}

# Always pull the live chain too, so we capture the leaf+intermediate for the
# specific Zscaler instance in front of dl.google.com (covers both root and
# intermediate trust path issues).
$livePem = Join-Path $exportDir "live-google-chain.pem"
& $keytool -printcert -sslserver dl.google.com:443 -rfc 2>&1 |
    Out-File -FilePath $livePem -Encoding ascii

$files = @()
$i = 0
foreach ($cert in ($found | Sort-Object Thumbprint -Unique)) {
    $i++
    $alias = "corp-cert-$i-$($cert.Thumbprint.Substring(0,8))"
    $path  = Join-Path $exportDir "$alias.cer"
    [IO.File]::WriteAllBytes($path, $cert.RawData)
    Write-Host "Exported: $($cert.Subject)"
    $files += $path
}
if (Test-Path $livePem) { $files += $livePem }

$pwd = "changeit"
$prevPref = $ErrorActionPreference
$ErrorActionPreference = "Continue"  # keytool prints warnings to stderr

foreach ($file in $files) {
    $alias = [IO.Path]::GetFileNameWithoutExtension($file)

    # Delete any prior import with the same alias so re-runs work.
    & $keytool -delete -alias $alias -keystore $cacerts -storepass $pwd 2>&1 | Out-Null

    # PEM bundle (live chain) — split into individual certs and import each.
    if ($file.EndsWith(".pem")) {
        $body = Get-Content $file -Raw
        $blocks = [regex]::Matches($body, "(?ms)-----BEGIN CERTIFICATE-----.*?-----END CERTIFICATE-----")
        $j = 0
        foreach ($block in $blocks) {
            $j++
            $sub = Join-Path $exportDir "live-chain-$j.cer"
            $block.Value | Out-File -FilePath $sub -Encoding ascii
            $subAlias = "live-chain-$j"
            & $keytool -delete -alias $subAlias -keystore $cacerts -storepass $pwd 2>&1 | Out-Null
            & $keytool -importcert -noprompt -trustcacerts -alias $subAlias -file $sub -keystore $cacerts -storepass $pwd 2>&1 |
                Where-Object { $_ -notmatch "^Warning:" } | ForEach-Object { Write-Host $_ }
        }
        continue
    }

    & $keytool -importcert -noprompt -trustcacerts -alias $alias -file $file -keystore $cacerts -storepass $pwd 2>&1 |
        Where-Object { $_ -notmatch "^Warning:" } | ForEach-Object { Write-Host $_ }
    Write-Host "Imported $alias into JDK cacerts" -ForegroundColor Green
}

$ErrorActionPreference = $prevPref

# Verify by re-checking the chain.
Write-Host "`nVerifying: " -NoNewline
$check = & $keytool -list -keystore $cacerts -storepass $pwd 2>&1 |
    Select-String -Pattern "zscaler|corp-cert|live-chain" -SimpleMatch
$count = ($check | Measure-Object).Count
if ($count -gt 0) {
    Write-Host "$count corporate certs are now in the JDK cacerts." -ForegroundColor Green
} else {
    Write-Host "No corp certs detected after import." -ForegroundColor Red
}

Write-Host "Done. Re-run your Gradle command." -ForegroundColor Cyan

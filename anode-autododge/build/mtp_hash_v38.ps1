$ErrorActionPreference = "Continue"
Add-Type -AssemblyName System.Windows.Forms
$log = Join-Path $PSScriptRoot "sha_v38.log"
$file = "velocity-brawl-v38-signed.apk"
$tmp = Join-Path $env:TEMP "v38hash"
Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
Set-Content -Path $log -Value ("HASH v38 start " + (Get-Date -Format "HH:mm:ss")) -Encoding ASCII
$sh = New-Object -ComObject Shell.Application
$dev = $sh.Namespace(17).Items() | Where-Object { $_.Name -match "POCO" } | Select-Object -First 1
if (-not $dev) { Add-Content $log "NO_POCO"; exit 1 }
try {
  $storage = $dev.GetFolder.Items() | Select-Object -First 1
  $dl = $null
  foreach ($i in $storage.GetFolder.Items()) { if ($i.Name -ieq "Download") { $dl = $i.GetFolder; break } }
  if (-not $dl) { Add-Content $log "NO_DOWNLOAD"; exit 1 }
  $f = $null
  foreach ($it in @($dl.Items())) { if ($it.ExtendedProperty("System.FileName") -ieq $file) { $f = $it; break } }
  if (-not $f) { Add-Content $log "MISSING_ON_PHONE"; exit 1 }
  Add-Content $log ("phone size=" + $f.ExtendedProperty("System.Size"))
  $dest = $sh.Namespace($tmp)
  $dest.CopyHere($f, 0x14)
  $out = Join-Path $tmp $file
  $ok = $false
  for ($k = 0; $k -lt 3600; $k++) {
    [System.Windows.Forms.Application]::DoEvents()
    Start-Sleep -Milliseconds 500
    if (Test-Path $out) {
      $a = (Get-Item $out).Length
      if ($k % 8 -eq 0) { Add-Content $log ("copy back size=" + $a) }
      if ($a -eq $f.ExtendedProperty("System.Size")) {
        Start-Sleep -Milliseconds 800
        if ((Get-Item $out).Length -eq $f.ExtendedProperty("System.Size")) { $ok = $true; break }
      }
    }
  }
  if (-not $ok) { Add-Content $log "READBACK_TIMEOUT"; exit 1 }
  $h = (Get-FileHash -Algorithm SHA256 -Path $out).Hash.ToLower()
  Add-Content $log ("phone sha256=" + $h)
  Add-Content $log ("local sha256=" + (Get-FileHash -Algorithm SHA256 -Path "C:\Users\Valentin\Downloads\$file").Hash.ToLower())
  Add-Content $log "DONE"
} catch { Add-Content $log ("ERR " + $_.Exception.Message) }
Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue

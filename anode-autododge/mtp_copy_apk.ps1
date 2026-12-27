param([string]$Ver)
$ErrorActionPreference = "Continue"
Add-Type -AssemblyName System.Windows.Forms
$root = $PSScriptRoot
$log = Join-Path $root "build\copy_$Ver.log"
$flag = Join-Path $root "build\copy_$Ver.flag"
Remove-Item $flag -ErrorAction SilentlyContinue
function Log($m) { Add-Content -Path $log -Value ((Get-Date -Format "HH:mm:ss") + " " + $m) -Encoding ASCII }
Set-Content -Path $log -Value "COPY $Ver start" -Encoding ASCII
$file = "velocity-brawl-$Ver-signed.apk"
$src = Join-Path "C:\Users\Valentin\Downloads" $file
if (-not (Test-Path $src)) { Log "MISSING_LOCAL"; Set-Content -Path $flag -Value "missing" -Encoding ASCII; exit 1 }
$localSize = (Get-Item $src).Length
$localHash = (Get-FileHash -Algorithm SHA256 -Path $src).Hash.ToLower()
Log "local size=$localSize sha256=$localHash"
$sh = New-Object -ComObject Shell.Application
$dev = $sh.Namespace(17).Items() | Where-Object { $_.Name -match "POCO" } | Select-Object -First 1
if (-not $dev) { Log "NO DEVICE"; Set-Content -Path $flag -Value "nodev" -Encoding ASCII; exit 1 }
$storage = $dev.GetFolder.Items() | Select-Object -First 1
$dl = $null
foreach ($i in $storage.GetFolder.Items()) { if ($i.Name -ieq "Download") { $dl = $i.GetFolder; break } }
if (-not $dl) { Log "NO DOWNLOAD"; Set-Content -Path $flag -Value "nodl" -Encoding ASCII; exit 1 }
$existing = $null
foreach ($it in @($dl.Items())) { if ($it.ExtendedProperty("System.FileName") -ieq $file) { $existing = $it; break } }
if ($existing) {
  $sz0 = $existing.ExtendedProperty("System.Size")
  if ($sz0 -eq $localSize) { Log "ALREADY SAME SIZE size=$sz0" }
  else { Log "REMOVE old size=$sz0"; $existing.InvokeVerb("delete"); Start-Sleep -Seconds 4 }
}
$onPhone = $false
foreach ($it in @($dl.Items())) { if ($it.ExtendedProperty("System.FileName") -ieq $file) { if ($it.ExtendedProperty("System.Size") -eq $localSize) { $onPhone = $true }; break } }
if (-not $onPhone) {
  Log "COPY $file size=$localSize"
  $dl.CopyHere($src, 0x14)
  for ($k = 0; $k -lt 7200; $k++) {
    [System.Windows.Forms.Application]::DoEvents()
    Start-Sleep -Milliseconds 500
    $f = $null
    foreach ($it in @($dl.Items())) { if ($it.ExtendedProperty("System.FileName") -ieq $file) { $f = $it; break } }
    if ($f) {
      $sz = $f.ExtendedProperty("System.Size")
      if ($k % 10 -eq 0) { Log "copy progress k=$k size=$sz" }
      if ($sz -eq $localSize) { Log "COPY OK size=$sz"; $onPhone = $true; break }
    } elseif ($k % 10 -eq 0) { Log "not visible yet k=$k" }
  }
}
if (-not $onPhone) { Log "COPY_TIMEOUT"; Set-Content -Path $flag -Value "timeout" -Encoding ASCII; exit 1 }
$tmp = Join-Path $env:TEMP ("vbhash_" + $Ver)
Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
$f = $null
foreach ($it in @($dl.Items())) { if ($it.ExtendedProperty("System.FileName") -ieq $file) { $f = $it; break } }
$phoneSize = $f.ExtendedProperty("System.Size")
Log "phone size=$phoneSize"
$dest = $sh.Namespace($tmp)
$dest.CopyHere($f, 0x14)
$out = Join-Path $tmp $file
$ok = $false
for ($k = 0; $k -lt 7200; $k++) {
  [System.Windows.Forms.Application]::DoEvents()
  Start-Sleep -Milliseconds 500
  if (Test-Path $out) {
    $a = (Get-Item $out).Length
    if ($k % 10 -eq 0) { Log "readback size=$a" }
    if ($a -eq $phoneSize) {
      Start-Sleep -Milliseconds 1500
      $b = (Get-Item $out).Length
      if ($b -eq $phoneSize) { $ok = $true; break }
    }
  }
}
if (-not $ok) { Log "READBACK_TIMEOUT"; Set-Content -Path $flag -Value "rb_timeout" -Encoding ASCII; exit 1 }
$phoneHash = (Get-FileHash -Algorithm SHA256 -Path $out).Hash.ToLower()
Log "phone sha256=$phoneHash"
Log "local sha256=$localHash"
if ($phoneHash -eq $localHash) { Log "IDENTICAL"; Set-Content -Path $flag -Value "ok" -Encoding ASCII }
else { Log "DIFFERENT"; Set-Content -Path $flag -Value "diff" -Encoding ASCII }
Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue

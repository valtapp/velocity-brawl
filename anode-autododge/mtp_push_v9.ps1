$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Windows.Forms
$root = $PSScriptRoot
$log = Join-Path $root "build\push_v9.log"
$flag = Join-Path $root "build\push_v9.flag"
Remove-Item $flag -ErrorAction SilentlyContinue
function Log($m) { Add-Content -Path $log -Value ((Get-Date -Format "HH:mm:ss") + " " + $m) -Encoding ASCII }
Set-Content -Path $log -Value "PUSH v9 start" -Encoding ASCII
$sh = New-Object -ComObject Shell.Application
$dev = $sh.Namespace(17).Items() | Where-Object { $_.Name -match "POCO" } | Select-Object -First 1
if (-not $dev) { Log "NO DEVICE"; Set-Content -Path $flag -Value "nodev" -Encoding ASCII; exit 1 }
$storage = $dev.GetFolder.Items() | Select-Object -First 1
$dl = $null
foreach ($i in $storage.GetFolder.Items()) { if ($i.Name -ieq "Download") { $dl = $i.GetFolder; break } }
if (-not $dl) { Log "NO DOWNLOAD"; Set-Content -Path $flag -Value "nodl" -Encoding ASCII; exit 1 }
$files = @("velocity-brawl-v9-dodge-velocity-signed.apk", "velocity-brawl-v9-dodge-anode-signed.apk")
foreach ($fileName in $files) {
  $srcApk = Join-Path "C:\Users\Valentin\Downloads" $fileName
  if (-not (Test-Path $srcApk)) { Log ("MISSING " + $fileName); continue }
  $apkSize = (Get-Item $srcApk).Length
  Log ("COPY " + $fileName + " size=" + $apkSize)
  $dl.CopyHere($srcApk, 0x14)
  Log ("COPY called " + $fileName)
  $ok = $false
  for ($k = 0; $k -lt 1800; $k++) {
    [System.Windows.Forms.Application]::DoEvents()
    Start-Sleep -Milliseconds 500
    $f = $null
    foreach ($it in @($dl.Items())) {
      if ($it.ExtendedProperty("System.FileName") -ieq $fileName) { $f = $it; break }
    }
    if ($f) {
      $sz = $f.ExtendedProperty("System.Size")
      if ($k % 8 -eq 0) { Log ($fileName + " progress k=" + $k + " size=" + $sz) }
      if ($sz -eq $apkSize) { $ok = $true; break }
    } elseif ($k % 8 -eq 0) { Log ($fileName + " not visible yet k=" + $k) }
  }
  if ($ok) { Log ("OK file=" + $fileName + " size=" + $apkSize) } else { Log ("TIMEOUT " + $fileName) }
  Set-Content -Path $flag -Value "done" -Encoding ASCII
}

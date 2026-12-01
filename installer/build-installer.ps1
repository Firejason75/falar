# Builds "Falar Setup <version>.exe" with the C# compiler that comes with Windows (.NET Framework 4).
# Same way VOID's installer is built. Nothing to download. Falar is its own app: own name, own folder,
# own data (%APPDATA%\Falar). Nothing personal goes in the Setup: your progress stays on your PC.
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$root = Split-Path $here -Parent
$desktopDir = Join-Path $root 'desktop'
$dist = Join-Path $root 'dist'
New-Item -ItemType Directory -Path $dist -Force | Out-Null
$logFile = Join-Path $dist 'build-log.txt'
"Build started $(Get-Date -Format o)" | Set-Content $logFile
function Log($m) { Write-Host $m; Add-Content $logFile $m }

try {
  $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
  if (-not (Test-Path $csc)) { $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
  if (-not (Test-Path $csc)) { throw "Couldn't find Windows' C# compiler (.NET Framework 4). Turn on .NET Framework 4.8 in 'Turn Windows features on or off'." }
  $fw = Split-Path $csc -Parent

  $version = (Get-Content (Join-Path $desktopDir 'package.json') -Raw | ConvertFrom-Json).version
  if (-not $version) { $version = '0.0.0' }
  Log "Falar version $version"
  $engine = & (Join-Path $here 'get-engine.ps1')

  # ---- 1. stage the app files ----
  $stage = Join-Path $env:TEMP ('falar-setup-' + [guid]::NewGuid())
  New-Item -ItemType Directory -Path $stage -Force | Out-Null
  Log 'Collecting the app files...'
  foreach ($f in @('index.html', 'icon.svg', 'manifest.webmanifest', 'README.md')) { Copy-Item (Join-Path $root $f) $stage }
  Copy-Item (Join-Path $root 'css') $stage -Recurse
  Copy-Item (Join-Path $root 'js') $stage -Recurse
  $sd = Join-Path $stage 'desktop'
  New-Item -ItemType Directory -Path $sd | Out-Null
  foreach ($f in @('main.js', 'preload.js', 'logger.js', 'updater.js', 'package.json', 'icon.ico', 'icon.png')) { Copy-Item (Join-Path $desktopDir $f) $sd }
  Log 'Adding the app engine...'
  Copy-Item $engine (Join-Path $sd 'electron') -Recurse
  # the engine gets Falar's name, so Task Manager and Windows show "Falar" instead of "electron"
  Rename-Item (Join-Path $sd 'electron\electron.exe') 'Falar.exe'
  Set-Content (Join-Path $stage 'version.txt') $version -NoNewline
  # safety net: the GitHub token may never end up in the Setup
  $bad = Get-ChildItem $stage -Recurse -File -Force | Where-Object { $_.Name -in @('.release-token', '.env') }
  if ($bad) { throw "Refusing to build: personal file(s) found in the package: $($bad.FullName -join ', ')" }

  # ---- 2. compile ----
  $common = @('/nologo', '/optimize+', '/codepage:65001', '/platform:anycpu', '/target:winexe', "/win32icon:$(Join-Path $desktopDir 'icon.ico')",
    "/win32manifest:$(Join-Path $here 'app.manifest')",
    "/r:$fw\System.Windows.Forms.dll", "/r:$fw\System.Drawing.dll", "/r:$fw\System.IO.Compression.dll", "/r:$fw\System.IO.Compression.FileSystem.dll")
  $verCs = Join-Path $env:TEMP ('falar-version-' + [guid]::NewGuid() + '.cs')
  Set-Content $verCs "[assembly: System.Reflection.AssemblyInformationalVersion(`"$version`")]`r`n[assembly: System.Reflection.AssemblyFileVersion(`"$version.0`")]`r`n[assembly: System.Reflection.AssemblyVersion(`"$version.0`")]"
  Log 'Building Uninstall.exe...'
  $out = & $csc @common '/define:UNINSTALLER' "/out:$(Join-Path $stage 'Uninstall.exe')" (Join-Path $here 'Setup.cs') $verCs 2>&1
  $out | ForEach-Object { Log "  $_" }
  if ($LASTEXITCODE -ne 0) { throw 'Uninstall.exe did not build (see dist\build-log.txt).' }

  Log 'Packing (this takes a minute)...'
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip = Join-Path $env:TEMP ('falar-payload-' + [guid]::NewGuid() + '.zip')
  [System.IO.Compression.ZipFile]::CreateFromDirectory($stage, $zip, [System.IO.Compression.CompressionLevel]::Optimal, $false)

  $name = "Falar Setup $version.exe"
  $setup = Join-Path $dist $name
  Log "Building $name..."
  $out = & $csc @common "/out:$setup" "/resource:$zip,payload.zip" (Join-Path $here 'Setup.cs') $verCs 2>&1
  $out | ForEach-Object { Log "  $_" }
  if ($LASTEXITCODE -ne 0) { throw 'Setup did not build (see dist\build-log.txt).' }

  Remove-Item $zip, $verCs -ErrorAction SilentlyContinue
  Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue
  $mb = [math]::Round((Get-Item $setup).Length / 1MB, 1)
  $deskDir = [Environment]::GetFolderPath('Desktop')
  Get-ChildItem $deskDir -File -Filter 'Falar Setup *.exe' -ErrorAction SilentlyContinue | Where-Object { $_.Name -ne $name } | ForEach-Object { Log "Removing old $($_.Name) from the desktop"; Remove-Item $_.FullName -ErrorAction SilentlyContinue }
  Copy-Item $setup (Join-Path $deskDir $name) -Force
  Log ''
  Log "Done! $name ($mb MB) is on your desktop (and in the dist folder)."
  Log 'Run it to install Falar. Windows may say "Windows protected your PC" because it is not signed: click More info, then Run anyway.'
  Log "BUILD OK $(Get-Date -Format o)"
} catch {
  Log "BUILD FAILED: $($_.Exception.Message)"
  exit 1
}

# Makes sure Falar has its own copy of the app engine (Electron) in desktop\electron.
# The first time, it copies the engine VOID already uses, so nothing needs downloading.
# After that Falar has its own copy and doesn't depend on VOID at all.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$target = Join-Path $root 'desktop\electron'
if (Test-Path (Join-Path $target 'electron.exe')) { return $target }

$cands = @(
  'D:\VOID\VOID Companion\app\desktop\electron',
  (Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'VOID Companion Source\app\desktop\electron'),
  (Join-Path $env:LOCALAPPDATA 'Programs\VOID Companion\desktop\electron'),
  (Join-Path $env:ProgramFiles 'VOID Companion\desktop\electron')
)
$src = $null
foreach ($c in $cands) {
  if ((Test-Path (Join-Path $c 'electron.exe')) -or (Test-Path (Join-Path $c 'VOID Companion.exe'))) { $src = $c; break }
}
if (-not $src) { throw "Couldn't find the app engine (Electron). Put an Electron 33 folder in desktop\electron, or ask Claude to help." }
Write-Host "Copying the app engine from $src (one time only, about 270 MB)..."
Copy-Item $src $target -Recurse -Force
$voidExe = Join-Path $target 'VOID Companion.exe'
if (Test-Path $voidExe) { Rename-Item $voidExe 'electron.exe' }
return $target

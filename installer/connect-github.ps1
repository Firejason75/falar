# One time: puts Falar online at https://firejason75.github.io/falar/ (GitHub Pages), so it can be
# installed on phones. After this, Publish update.bat / Quick publish.bat update the phones too.
# Only the app's own files go up: never dist\, the app engine or your .release-token (see .gitignore).
# 'Continue': git writes normal progress to stderr, which Windows PowerShell would otherwise treat as a crash.
# Every git step is checked by its exit code instead.
$ErrorActionPreference = 'Continue'
$root = Split-Path $PSScriptRoot -Parent
$repoUrl = 'https://github.com/Firejason75/falar.git'
Set-Location $root
function Run($what) { Write-Host "> git $what"; $out = & git @($what -split ' ') 2>&1; $out | ForEach-Object { Write-Host "  $_" }; if ($LASTEXITCODE -ne 0) { throw "git $what failed" } }

trap { Write-Host ''; Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red; exit 1 }
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  throw "Git isn't installed. Install it with:  winget install --id Git.Git -e   then run this again."
}
if (Test-Path (Join-Path $root '.release-token')) {
  $ign = Get-Content (Join-Path $root '.gitignore') -Raw
  if ($ign -notmatch '\.release-token') { throw '.release-token is not in .gitignore. Stopping so your token never goes online.' }
}

# Step 1: the repo on GitHub. If it already exists, no questions.
& git ls-remote $repoUrl *> $null
if ($LASTEXITCODE -ne 0) {
  Write-Host ''
  Write-Host 'Step 1: make the repo on GitHub:'
  Write-Host '  Repository name: falar   -   Public   -   do NOT tick "Add a README"'
  Write-Host '  https://github.com/new?name=falar&visibility=public'
  Read-Host 'Press Enter when the repo exists'
}

if (-not (Test-Path (Join-Path $root '.git'))) {
  Run 'init -b main'
}
$remotes = & git remote
if ($remotes -notcontains 'origin') { Run "remote add origin $repoUrl" }
& git config user.name *> $null; if ($LASTEXITCODE -ne 0) { Run 'config user.name Dosse' }
& git config user.email *> $null; if ($LASTEXITCODE -ne 0) { Run 'config user.email dosse@users.noreply.github.com' }
Run 'add -A'
& git diff --cached --quiet; if ($LASTEXITCODE -ne 0) { & git commit -m "Falar" | Out-Host }
Write-Host 'Uploading (a GitHub login window may pop up the first time)...'
Run 'push -u origin main'

Write-Host ''
Write-Host 'Uploaded! Step 2 (once): turn on GitHub Pages:'
Write-Host '  Source: Deploy from a branch  -  Branch: main  /  (root)  -  Save'
Write-Host '  https://github.com/Firejason75/falar/settings/pages'
Write-Host ''
Write-Host 'In a minute or two Falar is live at  https://firejason75.github.io/falar/'
Write-Host 'Open that on your phone:  Android: Chrome menu -> Install app   iPhone: Safari Share -> Add to Home Screen'

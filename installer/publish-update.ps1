# Publishes a new Falar version (same system as VOID): bumps the version, builds the update, and uploads it as a
# GitHub release to the public updates repo Firejason75/falar-updates (it holds only Setup/patch files, never code
# or keys). Everyone's installed Falar finds it within 6 hours (or right away with "Check now") and offers to update.
#
# First time:
#   1. Make the repo on GitHub: name "falar-updates", Public, tick "Add a README file" (releases need one commit).
#   2. Run Publish update.bat. It opens the token page: make a fine-grained token, "Only select repositories" ->
#      falar-updates, Repository permissions -> Contents: Read and write. Paste it into the Notepad window
#      (.release-token in the Falar folder), save, run Publish update.bat again.
#   The token never leaves this PC except to talk to GitHub, it's in .gitignore, and it is never put in Setup.
#
# Small updates: usually only Falar's own files change (lessons, pages, ~200 KB), not the app engine (Electron).
# Then only a small patch is uploaded and everyone's Falar swaps its files and restarts. A full Setup is built and
# uploaded too when the engine changed since the last full Setup, when there is none yet, or when you type F below.
param([switch]$Quick, [string]$Notes = '')  # -Quick: no questions (small update). Used by 'Quick publish.bat'
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$here = $PSScriptRoot
$root = Split-Path $here -Parent
$desktopDir = Join-Path $root 'desktop'
$repo = 'Firejason75/falar-updates'
New-Item -ItemType Directory -Force (Join-Path $root 'dist') | Out-Null
# everything printed here is also saved to dist\publish-log.txt (the token is never printed)
try { Start-Transcript -Path (Join-Path $root 'dist\publish-log.txt') -Force | Out-Null } catch { }
trap { Write-Host ''; Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red; Write-Host "(at line $($_.InvocationInfo.ScriptLineNumber): $($_.InvocationInfo.Line.Trim()))"; try { Stop-Transcript | Out-Null } catch { }; exit 1 }
$tokFile = Join-Path $root '.release-token'

if (-not (Test-Path $tokFile) -or -not (Get-Content $tokFile -Raw)) {
  if (-not (Test-Path $tokFile)) { Set-Content $tokFile '' }
  Write-Host ''
  Write-Host 'First time: Falar needs a GitHub token to upload updates.'
  Write-Host "  0. Make sure the repo exists: github.com/new -> name falar-updates, Public, tick 'Add a README file'."
  Write-Host '  1. In the page that opens: Token name "Falar updates", Expiration up to you,'
  Write-Host "     Repository access: Only select repositories -> $repo"
  Write-Host '     Permissions -> Repository permissions -> Contents: Read and write'
  Write-Host '  2. Generate token, copy it.'
  Write-Host '  3. Paste it into the Notepad window that opens (one line), save, close Notepad.'
  Write-Host '  4. Run Publish update.bat again.'
  Start-Process 'https://github.com/settings/personal-access-tokens/new'
  Start-Process notepad.exe $tokFile
  exit 1
}
$token = (Get-Content $tokFile -Raw).Trim()
if (-not $token) { throw 'The .release-token file is empty. Paste your GitHub token into it.' }
$h = @{ Authorization = "Bearer $token"; 'User-Agent' = 'Falar-publisher'; Accept = 'application/vnd.github+json'; 'X-GitHub-Api-Version' = '2022-11-28' }

function Ver($s) { $p = ($s -replace '^v', '').Split('.') | ForEach-Object { [int]$_ }; while ($p.Count -lt 3) { $p += 0 }; return $p }
function Newer($a, $b) { $x = Ver $a; $y = Ver $b; for ($i = 0; $i -lt 3; $i++) { if ($x[$i] -ne $y[$i]) { return $x[$i] -gt $y[$i] } }; return $false }

# ---- 0. does the repo exist, and can the token see it? ----
try { Invoke-RestMethod "https://api.github.com/repos/$repo" -Headers $h | Out-Null }
catch {
  $code = $_.Exception.Response.StatusCode.value__
  if ($code -eq 401) { throw 'GitHub said the token is wrong or expired. Make a new one and paste it in .release-token.' }
  if ($code -eq 404) { throw "GitHub can't find $repo. Make it (Public, with a README) at github.com/new, and give the token access to it." }
  throw "Couldn't reach GitHub ($code): $($_.Exception.Message)"
}

# ---- 1. which version is out now? ----
$latest = $null
try { $latest = (Invoke-RestMethod "https://api.github.com/repos/$repo/releases/latest" -Headers $h).tag_name -replace '^v', '' }
catch { Write-Host 'No release published yet: this will be the first.' }
$pkgFile = Join-Path $desktopDir 'package.json'
$pkg = Get-Content $pkgFile -Raw
$version = ([regex]'"version"\s*:\s*"([^"]+)"').Match($pkg).Groups[1].Value
if ($latest -and -not (Newer $version $latest)) {
  $p = Ver $latest; $version = "$($p[0]).$($p[1]).$($p[2] + 1)"
  $pkg = ([regex]'"version"\s*:\s*"[^"]+"').Replace($pkg, "`"version`": `"$version`"", 1)
  [IO.File]::WriteAllText($pkgFile, $pkg)
}
Write-Host ''
Write-Host "Publishing Falar $version$(if ($latest) { " (out now: $latest)" })"
$notes = if ($Quick) { $Notes } else { Read-Host 'What changed in this update? (one line, or just press Enter)' }
if (-not $notes) { $notes = 'Fixes and improvements.' }

# ---- 2. small or full? ----
& (Join-Path $here 'get-engine.ps1') | Out-Null
$engine = (Get-Content (Join-Path $desktopDir 'electron\version') -Raw -ErrorAction SilentlyContinue)
if ($engine) { $engine = $engine.Trim() }
if (-not $engine) { throw "Couldn't read the app engine version (desktop\electron\version)." }
$full = $true
try {
  $all = Invoke-RestMethod "https://api.github.com/repos/$repo/releases?per_page=50" -Headers $h
  $have = $all | Where-Object { ($_.body -match "engine:\s*$([regex]::Escape($engine))(\s|$)") -and ($_.assets | Where-Object { $_.name -match 'setup.*\.exe$' }) }
  if ($have) { $full = $false }
} catch { }
if (-not $full) {
  $ans = if ($Quick) { '' } else { Read-Host 'Engine unchanged: publishing a small update. Press Enter, or type F to also build and upload a full Setup' }
  if ($ans -match '^\s*f') { $full = $true }
} else { Write-Host "A full Setup goes up this time (first one for app engine $engine). After this, updates are small." }

# ---- 3. build ----
# the patch: all of Falar's own files (not the engine), base64 in one gzipped JSON
$files = New-Object System.Collections.Generic.List[string]
foreach ($f in @('index.html', 'icon.svg', 'manifest.webmanifest', 'README.md')) { $files.Add($f) }
foreach ($d in @('css', 'js')) { Get-ChildItem (Join-Path $root $d) -File | ForEach-Object { $files.Add("$d/$($_.Name)") } }
foreach ($f in @('main.js', 'preload.js', 'logger.js', 'updater.js', 'package.json', 'icon.ico', 'icon.png')) { $files.Add("desktop/$f") }
$bad = $files | Where-Object { (Split-Path $_ -Leaf) -in @('.release-token', '.env') }
if ($bad) { throw "Refusing to build: personal file(s) found: $($bad -join ', ')" }
$sb = New-Object System.Text.StringBuilder
[void]$sb.Append('{"version":"' + $version + '","engine":"' + $engine + '","files":{')
$first = $true
foreach ($f in $files) {
  $bytes = [IO.File]::ReadAllBytes((Join-Path $root $f.Replace('/', '\')))
  if (-not $first) { [void]$sb.Append(',') }; $first = $false
  [void]$sb.Append('"' + $f + '":"' + [Convert]::ToBase64String($bytes) + '"')
}
[void]$sb.Append('}}')
$patch = Join-Path $root "dist\Falar-Patch-$version.json.gz"
$raw = [Text.Encoding]::UTF8.GetBytes($sb.ToString())
Add-Type -AssemblyName System.IO.Compression -ErrorAction SilentlyContinue
$fs = [IO.File]::Create($patch)
$gz = New-Object IO.Compression.GZipStream($fs, [IO.Compression.CompressionLevel]::Optimal)
$gz.Write($raw, 0, $raw.Length); $gz.Close(); $fs.Close()
$psha = (Get-FileHash $patch -Algorithm SHA256).Hash.ToLower()
Write-Host "Small update: $($files.Count) files, $([math]::Round((Get-Item $patch).Length / 1KB)) KB"
$setup = $null; $sha = $null
if ($full) {
  & (Join-Path $here 'build-installer.ps1')
  if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { throw 'Building the Setup failed (see dist\build-log.txt).' }
  $setup = Join-Path $root "dist\Falar Setup $version.exe"
  if (-not (Test-Path $setup)) { throw "Setup wasn't built: $setup" }
  $sha = (Get-FileHash $setup -Algorithm SHA256).Hash.ToLower()
}

# ---- 4. release + upload ----
Write-Host 'Creating the release on GitHub...'
$lines = @($notes, '')
if ($sha) { $lines += "sha256: $sha" }
$lines += "patch-sha256: $psha"; $lines += "engine: $engine"
$body = @{ tag_name = "v$version"; name = "Falar $version"; body = ($lines -join "`n"); draft = $false; prerelease = $false } | ConvertTo-Json
# send the JSON as real UTF-8 (Windows PowerShell 5 otherwise mangles Swedish/Portuguese letters and emoji)
$bodyBytes = [Text.Encoding]::UTF8.GetBytes($body)
$rel = $null
for ($try = 1; -not $rel -and $try -le 2; $try++) {
try { $rel = Invoke-RestMethod "https://api.github.com/repos/$repo/releases" -Method Post -Headers $h -Body $bodyBytes -ContentType 'application/json; charset=utf-8' }
catch {
  $code = $_.Exception.Response.StatusCode.value__; $msg = $_.ErrorDetails.Message
  if ($code -eq 401) { throw 'GitHub said the token is wrong or expired. Make a new one and paste it in .release-token.' }
  if ($code -eq 403 -or $code -eq 404) { throw "GitHub refused to make the release ($code): the token needs Contents: Read and write on $repo. $msg" }
  if ($code -eq 422) { throw "GitHub says v$version can't be made ($msg). If the repo is empty, add a README on GitHub. If v$version already exists from an earlier try, delete it on GitHub (Releases and Tags), then run this again." }
  if ($code -ge 500 -and $try -lt 2) { Write-Host "GitHub had a hiccup ($code), trying once more..."; Start-Sleep -Seconds 5; continue }
  throw "Making the release failed ($code): $($_.Exception.Message) $msg"
}
}
function Upload($file, $asset) {
  $mb = [math]::Round((Get-Item $file).Length / 1MB, 1)
  Write-Host "Uploading $asset ($mb MB)..."
  try {
    Invoke-RestMethod "https://uploads.github.com/repos/$repo/releases/$($rel.id)/assets?name=$asset" -Method Post -Headers $h -InFile $file -ContentType 'application/octet-stream' -TimeoutSec 3600 | Out-Null
  } catch {
    # don't leave a release without its file: everyone would see an update they can't download
    try { Invoke-RestMethod "https://api.github.com/repos/$repo/releases/$($rel.id)" -Method Delete -Headers $h | Out-Null; Invoke-RestMethod "https://api.github.com/repos/$repo/git/refs/tags/v$version" -Method Delete -Headers $h | Out-Null } catch { }
    throw "The upload failed, so the release was removed again: $($_.Exception.Message)"
  }
}
Upload $patch "Falar-Patch-$version.json.gz"
if ($setup) { Write-Host 'The full Setup takes a few minutes on a normal connection.'; Upload $setup "Falar-Setup-$version.exe" }
# old builds in dist aren't needed (every published one is on GitHub): keep the newest Setup and this patch
Get-ChildItem (Join-Path $root 'dist') -File | Where-Object { $_.Name -match '^Falar-Patch-.*\.json\.gz$' -and $_.FullName -ne $patch } | Remove-Item -ErrorAction SilentlyContinue
if ($setup) { Get-ChildItem (Join-Path $root 'dist') -File -Filter 'Falar Setup *.exe' | Where-Object { $_.FullName -ne $setup } | Remove-Item -ErrorAction SilentlyContinue }
# ---- 5. phones: update the website (GitHub Pages) too ----
# version.json tells phones which version they got and what changed
$vj = @{ version = $version; notes = $notes } | ConvertTo-Json
[IO.File]::WriteAllText((Join-Path $root 'version.json'), $vj, (New-Object Text.UTF8Encoding $false))
$phones = 'not updated'
if ((Test-Path (Join-Path $root '.git')) -and (Get-Command git -ErrorAction SilentlyContinue)) {
  $eap = $ErrorActionPreference; $ErrorActionPreference = 'Continue'  # git prints progress on stderr
  try {
    Push-Location $root
    & git add -A 2>&1 | Out-Null
    & git commit -m "Falar $version - $notes" 2>&1 | Out-Null
    $out = & git push 2>&1
    if ($LASTEXITCODE -ne 0) { throw ($out -join ' ') }
    $phones = 'updated (live in 1-2 minutes)'
  } catch { Write-Host "Phones/website NOT updated: $($_.Exception.Message)" -ForegroundColor Yellow }
  finally { Pop-Location; $ErrorActionPreference = $eap }
} else { Write-Host 'Phones/website not updated: run "Connect to GitHub.bat" once to put Falar online.' -ForegroundColor Yellow }

Write-Host ''
Write-Host "Phones and website: $phones"
Write-Host "Done! Falar $version is out$(if (-not $setup) { ' as a small update' }). Everyone's Falar offers it within 6 hours (or now, with Settings -> Updates -> Check now)."
Write-Host $rel.html_url
try { Stop-Transcript | Out-Null } catch { }

# Falar 🇵🇹

A personal app for learning **European Portuguese** (Portugal, not Brazil).
It works on PC and phone, works offline, and has no server or accounts.

## PC app (own app, separate from VOID)

- **`Build installer.bat`** makes **Falar Setup 1.0.0.exe** and puts it on your desktop. Run it to install Falar like any program (Start menu, desktop shortcut, Apps & features, uninstaller).
- **`Open PC app.bat`** opens the PC app straight from this folder, without installing. Handy when testing changes.
- The first time, it copies the app engine (Electron) that VOID already uses into `desktop\electron`. After that Falar has its own copy and doesn't need VOID.
- Your progress is saved in `%APPDATA%\Falar`, separate from VOID.
- New version: change `"version"` in `desktop\package.json`, run `Build installer.bat` again and run the new Setup. It updates and keeps your progress.
- **Updates (same as VOID):** installed copies check GitHub when they start and every 6 hours, and show a "Falar x.y.z is out" banner. One click downloads it, checks it and installs it. Small updates (lessons, pages) are ~100 KB and just restart Falar; a full Setup is only needed when the app engine changes.
- **Publishing an update:** edit the files, then run **`Publish update.bat`** (asks what changed) or **`Quick publish.bat`** (no questions). It bumps the version, builds and uploads to the public repo `Firejason75/falar-updates`.
  - First time: make the repo on GitHub (name `falar-updates`, Public, tick *Add a README file*). Publish update.bat then opens the token page and Notepad for `.release-token`: fine-grained token, only that repo, *Contents: Read and write*. The token stays on your PC and is never put in Setup or pushed to GitHub (`.gitignore`).
- **Error log:** everything that goes wrong (crashes, page errors, failed updates or links) is written to `%APPDATA%\Falar\logs\falar.log`. Settings → Error log shows it, with Copy and Open log folder. Build and publish problems go to `dist\build-log.txt` and `dist\publish-log.txt`. The browser/phone version keeps its own log, also under Settings → Error log.
- Links from Lety: copy the link in your chat and switch to Falar. It picks the link up from the clipboard.
- The PC app has no speaking (microphone) exercises, because Windows apps don't get Google's speech recognition. Do those on your phone or in Chrome.

## Run it in the browser

Double-click **`start.bat`**. It opens http://localhost:5174 in your browser.

## Phone app (Android and iPhone)

The phone version is the same app, installed from the website. It works offline, has speaking exercises, and updates by itself.

1. **Once:** run **`Connect to GitHub.bat`**. It opens GitHub to make the repo `falar` (Public, no README), uploads Falar, and opens the Pages settings: *Deploy from a branch → main → / (root) → Save*.
2. Open **https://firejason75.github.io/falar/** on the phone:
   - **Android:** Chrome menu ⋮ → **Install app** (or tap the *Install* banner in Falar)
   - **iPhone:** Safari → Share → **Add to Home Screen**
3. Send Lety the same link.

**Updates:** `Publish update.bat` / `Quick publish.bat` update the PC app *and* the phones. Phones pick up the new version next time Falar opens online and show what changed (from `version.json`).

On iPhone the home-screen app keeps its own progress, separate from Safari. Use **Settings → Backup** to move progress between devices.

## Put it online by hand (GitHub Pages)

1. Create a new repo on GitHub named `falar` (`Firejason75/falar`). Links Lety sends from the PC app point to `https://firejason75.github.io/falar/`. If you pick another name, change `F.PUBLIC_URL` in `js/core.js`
2. Push this folder to it (GitHub Desktop or `git init`, `git add .`, `git commit`, `git push`)
3. Repo → **Settings → Pages** → Source: *Deploy from a branch* → `main` / root → Save
4. After a minute it's live at `https://firejason75.github.io/falar/`
5. On your phone: open the link → browser menu → **Add to Home screen**. Send Lety the same link.

When you change files, bump `VERSION` in `sw.js` (e.g. `falar-v2`) so phones pick up the update.

## How Lety mode works (no server needed)

- Lety opens the site and picks **"I'm the native speaker helping"**.
- She adds phrases in the **Teach** tab and fixes lessons from **Phrases → ✎ Fix**.
- She taps **Send to Dosse** and sends the link in your chat. Everything is packed inside the link.
- You open the link and tap **Add**. Her phrases show up under **Lety → Learn new**, and her corrections replace the lesson text.
- It works the other way too: write questions in **Lety → Ask Lety**, send them, and her answers come back as phrases you can learn.

Progress is saved in each browser. Use **Settings → Backup** before switching devices.

## Audio

The app uses your device's built-in voices. For the real Portugal accent, install a **Portuguese (Portugal)** voice:

- **Windows:** Settings → Time & language → Speech → Add voices → Portuguese (Portugal). Microsoft Edge also has natural Portugal voices built in.
- **Android:** Settings → Text-to-speech → Google → Install voice data → Portuguese (Portugal)
- **iPhone:** Settings → Accessibility → Spoken Content → Voices → Portuguese (Portugal)

Speaking exercises use the microphone and need Chrome or Edge (or Safari on iPhone).

## Files

| File | What it is |
|---|---|
| `js/course.js` | All lessons. Add or edit units here. Each item is `["Portuguese", "English", { hint, note, br, alt }]` |
| `js/core.js` | Storage, spaced repetition, voices, share links |
| `js/app.js` | Screens, lesson engine and exercises |
| `css/style.css` | Dark theme |
| `sw.js` | Offline mode |
| `serve.js` / `start.bat` | Local test server |
| `desktop\` | PC app (Electron): `main.js`, `preload.js`, `logger.js` (error log), `updater.js` (auto-updates), icons, version in `package.json` |
| `installer\` | Setup.exe source (C#, built with Windows' own compiler, same as VOID), `publish-update.ps1` |

## Ideas for later

- More units: shopping, directions, past tense, phone calls with her family
- Lety records her own voice for her phrases (would need a small free backend like Supabase)
- An AI conversation partner that only speaks European Portuguese

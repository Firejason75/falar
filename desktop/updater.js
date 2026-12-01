// Auto-updates for installed copies of Falar (same system as VOID Companion).
// Looks at the latest release of a public GitHub repo that only holds Setup and patch files (no code, no keys).
// When it's newer than this copy: downloads it, checks its SHA-256 against the release notes, then
//   - small update (patch): writes Falar's own files (lessons, pages, ~200 KB) and restarts
//   - full Setup: runs it in update mode (Setup closes Falar, updates, keeps your progress, opens Falar again)
// The full Setup is only needed when the app engine (Electron) changes, or for new installs.
// Copies run from the project folder (not installed) only show that an update exists.
const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const zlib = require('zlib');

const cmp = (a, b) => {
  const pa = String(a).replace(/^v/i, '').split('.').map(n => parseInt(n) || 0), pb = String(b).replace(/^v/i, '').split('.').map(n => parseInt(n) || 0);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0) ? 1 : -1;
  return 0;
};

module.exports = function createUpdater({ DATA, ROOT, log, installed, restart, onChange, repo = 'Firejason75/falar-updates',
  get, spawn = require('child_process').spawn, platform = process.platform, apiBase = 'https://api.github.com' }) {
  const DIR = path.join(DATA, 'updates');
  let current = installed && installed.version;
  if (!current) { try { current = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop', 'package.json'), 'utf8')).version; } catch { current = '0.0.0'; } }
  const engine = process.versions.electron || null; // a patch only fits the engine it was made for
  const st = { current, latest: null, available: false, notes: '', url: null, size: 0, sha256: null, kind: null, checkedAt: 0, error: null, busy: null, progress: 0, ready: null };
  const changed = () => { try { onChange && onChange(state()); } catch { /* window gone */ } };

  // GET with redirects (GitHub sends downloads on to its file servers)
  get = get || ((url, { json = true, onData, file } = {}, hops = 0) => new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': 'Falar/' + current, Accept: json ? 'application/vnd.github+json' : 'application/octet-stream' }, timeout: 20000 }, res => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && hops < 5) { res.resume(); return resolve(get(new URL(res.headers.location, url).toString(), { json, onData, file }, hops + 1)); }
      if (res.statusCode === 404) { res.resume(); const e = new Error('No updates published yet.'); e.status = 404; return reject(e); }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error(`GitHub answered ${res.statusCode}`)); }
      if (file) {
        const out = fs.createWriteStream(file);
        res.on('data', c => onData && onData(c));
        res.pipe(out);
        out.on('finish', () => out.close(() => resolve(true)));
        out.on('error', reject); res.on('error', reject);
        return;
      }
      let d = ''; res.setEncoding('utf8');
      res.on('data', c => { d += c; if (d.length > 2e6) req.destroy(new Error('answer too big')); });
      res.on('end', () => { try { resolve(json ? JSON.parse(d) : d); } catch (e) { reject(e); } });
    });
    req.on('timeout', () => req.destroy(new Error('GitHub took too long to answer')));
    req.on('error', reject);
  }));

  const parse = r => {
    const body = String(r.body || '');
    const m = re => { const x = re.exec(body); return x ? x[1].toLowerCase() : null; };
    const assets = r.assets || [];
    const setup = assets.find(a => /setup.*\.exe$/i.test(a.name || '')), patch = assets.find(a => /patch.*\.json\.gz$/i.test(a.name || ''));
    return { tag: String(r.tag_name || '').replace(/^v/i, ''), body, setup, patch, setupSha: m(/(?:^|\n)\s*sha256[:\s]+([a-f0-9]{64})/i), patchSha: m(/patch-sha256[:\s]+([a-f0-9]{64})/i), engine: (/engine[:\s]+([0-9][\w.-]*)/i.exec(body) || [])[1] || null };
  };
  const cleanNotes = b => b.replace(/(patch-)?sha256[:\s]+[a-f0-9]{64}/ig, '').replace(/engine[:\s]+[0-9][\w.-]*/ig, '').trim().slice(0, 4000);

  async function check() {
    if (st.busy) return state();
    st.busy = 'check'; changed();
    try {
      const x = parse(await get(`${apiBase}/repos/${repo}/releases/latest`));
      let pick = null;
      if (x.tag && cmp(x.tag, current) > 0) {
        if (x.patch && x.patchSha && x.engine && engine && x.engine === engine) pick = { kind: 'patch', a: x.patch, sha: x.patchSha };
        else if (x.setup && x.setupSha) pick = { kind: 'setup', a: x.setup, sha: x.setupSha };
        else {
          // a small update for a different engine: take the newest full Setup instead (it then gets small updates again)
          const list = await get(`${apiBase}/repos/${repo}/releases?per_page=30`).catch(() => []);
          for (const r of Array.isArray(list) ? list : []) { const y = parse(r); if (y.setup && y.setupSha && cmp(y.tag, current) > 0) { pick = { kind: 'setup', a: y.setup, sha: y.setupSha, tag: y.tag }; break; } }
        }
      }
      Object.assign(st, { latest: x.tag || null, notes: cleanNotes(x.body),
        url: pick ? pick.a.browser_download_url : null, size: pick ? pick.a.size : 0, sha256: pick ? pick.sha : null, kind: pick ? pick.kind : null, viaTag: pick && pick.tag || null,
        available: !!pick, checkedAt: Date.now(), error: null });
      if (st.available) log.info(`[update] version ${x.tag} is available (this is ${current}): ${pick.kind === 'patch' ? 'small update' : 'full Setup'} ${Math.round(st.size / 1024)} KB`);
    } catch (e) {
      st.checkedAt = Date.now();
      st.error = e.status === 404 ? null : 'Couldn\'t check for updates: ' + e.message; // nothing published yet isn't an error
      if (e.status !== 404) log.warn('[update] check failed:', e.message);
    } finally { st.busy = null; changed(); }
    return state();
  }

  async function download() {
    if (!st.available || !st.url) { const e = new Error('No update to download.'); e.status = 400; throw e; }
    if (st.busy) return state();
    st.busy = 'download'; st.progress = 0; st.error = null; changed();
    fs.mkdirSync(DIR, { recursive: true });
    const final = path.join(DIR, st.kind === 'patch' ? `Falar-Patch-${st.latest}.json.gz` : `Falar-Setup-${st.viaTag || st.latest}.exe`), part = final + '.part';
    let lastPush = 0;
    try {
      const h = crypto.createHash('sha256'); let got = 0;
      await get(st.url, { json: false, file: part, onData: c => {
        h.update(c); got += c.length; st.progress = st.size ? Math.min(99, Math.round(got * 100 / st.size)) : 0;
        if (Date.now() - lastPush > 250) { lastPush = Date.now(); changed(); }
      } });
      const sum = h.digest('hex');
      if (st.size && got !== st.size) throw new Error(`the download was cut short (${got} of ${st.size} bytes)`);
      if (sum !== st.sha256) throw new Error("the file doesn't match its checksum, so it wasn't used");
      fs.renameSync(part, final);
      for (const f of fs.readdirSync(DIR)) if (path.join(DIR, f) !== final) { try { fs.unlinkSync(path.join(DIR, f)); } catch { /* in use */ } }
      st.ready = final; st.progress = 100;
      log.info(`[update] downloaded and checked ${path.basename(final)}`);
    } catch (e) {
      try { fs.unlinkSync(part); } catch { /* not there */ }
      st.error = 'Download failed: ' + e.message; log.error('[update]', st.error);
    } finally { st.busy = null; changed(); }
    return state();
  }

  // Small update: check every file in the patch, write them over Falar's own files, drop files that were removed,
  // then restart. Only the pages, lessons and desktop scripts are touched, never the engine or your progress.
  const ALLOWED = /^(index\.html|icon\.svg|manifest\.webmanifest|README\.md|desktop\/(main\.js|preload\.js|logger\.js|updater\.js|package\.json|icon\.ico|icon\.png)|(css|js)\/[\w.-]+)$/;
  function applyPatch(file) {
    const p = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
    if (!p || typeof p.files !== 'object' || !p.version) throw new Error('the update file is damaged');
    if (p.engine && engine && p.engine !== engine) throw new Error(`it's made for app engine ${p.engine}, this copy has ${engine}`);
    const names = Object.keys(p.files);
    if (!names.includes('index.html') || !names.includes('js/app.js') || !names.includes('desktop/main.js')) throw new Error('the update file is incomplete');
    for (const n of names) if (!ALLOWED.test(n) || n.split('/').includes('..')) throw new Error('the update file has an unexpected file: ' + n.slice(0, 80));
    // write everything to temp files first, then swap them in (so a bad write leaves the old version whole)
    const tmp = [];
    try {
      for (const n of names) { const dest = path.join(ROOT, ...n.split('/')); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest + '.falar-new', Buffer.from(String(p.files[n]), 'base64')); tmp.push(dest); }
    } catch (e) { for (const d of tmp) { try { fs.unlinkSync(d + '.falar-new'); } catch { /* gone */ } } throw e; }
    for (const d of tmp) fs.renameSync(d + '.falar-new', d);
    // page files that aren't in the new version any more
    const keep = new Set(names.map(n => path.join(ROOT, ...n.split('/'))));
    for (const sub of ['css', 'js']) {
      let l = []; try { l = fs.readdirSync(path.join(ROOT, sub)); } catch { continue; }
      for (const f of l) { const full = path.join(ROOT, sub, f); if (!keep.has(full)) { try { fs.unlinkSync(full); } catch { /* in use */ } } }
    }
    try { const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'installed.json'), 'utf8')); j.version = p.version; fs.writeFileSync(path.join(ROOT, 'installed.json'), JSON.stringify(j, null, 2)); } catch { /* not installed */ }
    try { fs.writeFileSync(path.join(ROOT, 'version.txt'), p.version); } catch { /* fine */ }
    return { version: p.version, files: names.length };
  }

  // Applies a small update and restarts, or starts Setup in update mode (it closes Falar itself).
  function install() {
    if (!installed) { const e = new Error('This copy runs from the project folder. Update it with Build installer.bat instead.'); e.status = 400; throw e; }
    if (!st.ready || !fs.existsSync(st.ready)) { const e = new Error('Download the update first.'); e.status = 400; throw e; }
    if (/\.json\.gz$/i.test(st.ready)) {
      let r; try { r = applyPatch(st.ready); } catch (e) { const er = new Error("The update couldn't be applied: " + e.message); log.error('[update]', er.message); st.error = er.message; changed(); throw er; }
      log.info(`[update] small update to ${r.version} applied (${r.files} files), restarting`);
      try { fs.unlinkSync(st.ready); } catch { /* fine */ }
      st.ready = null;
      if (restart) setTimeout(restart, 400);
      return { ok: true, restarting: true };
    }
    if (platform !== 'win32') { const e = new Error('Updates install on Windows only.'); e.status = 400; throw e; }
    log.info(`[update] starting Setup ${st.latest} to update from ${current}`);
    const p = spawn(st.ready, ['/autoupdate'], { detached: true, stdio: 'ignore', windowsHide: false, cwd: require('os').tmpdir() }); // not inside Falar's folder: Setup replaces it
    p.on && p.on('error', e => log.error('[update] could not start Setup:', e.message));
    p.unref && p.unref();
    return { ok: true };
  }

  function state() {
    return { current, latest: st.latest, available: st.available, notes: st.notes, size: st.size, checkedAt: st.checkedAt, error: st.error,
      busy: st.busy, progress: st.progress, ready: !!st.ready, installed: !!installed, repo, kind: st.kind, engine };
  }

  // Old Falar Setup files on the Desktop or in Downloads aren't needed once this copy is newer
  function tidyOldSetups() {
    if (!installed || platform !== 'win32') return;
    const home = require('os').homedir();
    for (const d of [path.join(home, 'Desktop'), path.join(home, 'Downloads'), path.join(home, 'OneDrive', 'Desktop')]) {
      let list = []; try { list = fs.readdirSync(d); } catch { continue; }
      for (const f of list) {
        const m = /^Falar[ -]Setup[ -](\d+\.\d+\.\d+)(?: \(\d+\))?\.exe$/i.exec(f);
        if (!m || cmp(m[1], current) >= 0) continue; // keep this version (to send to someone) and anything newer
        try { fs.unlinkSync(path.join(d, f)); log.info(`[update] removed old ${f} from ${path.basename(d)}`); } catch { /* in use or not allowed */ }
      }
    }
  }
  const tidy = setTimeout(tidyOldSetups, 90e3); if (tidy.unref) tidy.unref();
  const first = setTimeout(check, 20e3); if (first.unref) first.unref();
  const every = setInterval(check, 6 * 3600e3); if (every.unref) every.unref();
  return { check, download, install, state, applyPatch, tidyOldSetups, _cmp: cmp, _st: st };
};

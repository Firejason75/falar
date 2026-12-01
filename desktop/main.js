// Falar desktop app. Its own app, separate from VOID: own window, own name,
// own data in %APPDATA%\Falar. The lessons are the same files as the website (one folder up).
const { app, BrowserWindow, Menu, shell, nativeTheme, protocol, net, session, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');            // index.html, css\, js\ live here
const ICON = path.join(__dirname, 'icon.png');
const ALLOWED = /^\/(index\.html|icon\.svg|manifest\.webmanifest|css\/[\w.-]+|js\/[\w.-]+)$/;

// falar://app/ behaves like a real https site (secure context: clipboard, storage), but reads local files
protocol.registerSchemesAsPrivileged([{ scheme: 'falar', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

if (!app.requestSingleInstanceLock()) { app.quit(); return; }
app.setAppUserModelId('Falar');

// ---- error log: %APPDATA%\Falar\logs\falar.log ----
const log = require('./logger.js')(path.join(app.getPath('userData'), 'logs'));
let installed = null;
try { installed = JSON.parse(fs.readFileSync(path.join(ROOT, 'installed.json'), 'utf8')); } catch { /* run from the project folder */ }
log.info(`Falar ${installed ? installed.version : app.getVersion()} starting (${installed ? 'installed' : 'project folder'}, engine ${process.versions.electron}, Windows ${require('os').release()})`);
process.on('uncaughtException', (e) => log.error('[crash] uncaught:', e));
process.on('unhandledRejection', (e) => log.error('[crash] unhandled promise:', e));
app.on('render-process-gone', (e, wc, d) => { log.error('[crash] page stopped:', d.reason, 'code', d.exitCode); if (d.reason !== 'clean-exit' && win && !win.isDestroyed()) setTimeout(() => win && !win.isDestroyed() && win.reload(), 1000); });
app.on('child-process-gone', (e, d) => { if (d.reason !== 'clean-exit') log.warn('[crash] helper process gone:', d.type, d.reason, 'code', d.exitCode); });

// ---- updates (same system as VOID) ----
const updater = require('./updater.js')({
  DATA: app.getPath('userData'), ROOT, log, installed,
  restart: () => { log.info('Restarting after update'); app.relaunch(); app.exit(0); },
  onChange: (state) => { if (win && !win.isDestroyed()) win.webContents.send('falar:update-state', state); }
});

let win;
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function readState() { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch { return {}; } }
function saveState() {
  try {
    if (!win || win.isDestroyed() || win.isMinimized()) return;
    const b = win.getNormalBounds();
    fs.writeFileSync(stateFile(), JSON.stringify({ x: b.x, y: b.y, width: b.width, height: b.height, max: win.isMaximized(), zoom: win.webContents.getZoomLevel() }));
  } catch {}
}

function createWindow() {
  const st = readState();
  win = new BrowserWindow({
    width: st.width || 1040, height: st.height || 820, x: st.x, y: st.y,
    minWidth: 420, minHeight: 620, title: 'Falar', icon: ICON,
    backgroundColor: '#0a0c0f', autoHideMenuBar: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  if (st.max) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.loadURL('falar://app/index.html');
  win.webContents.on('did-finish-load', () => { if (st.zoom) win.webContents.setZoomLevel(st.zoom); });
  win.webContents.on('did-fail-load', (e, code, desc, url) => log.error('[page] failed to load', url, code, desc));
  win.webContents.on('unresponsive', () => log.warn('[page] not responding'));
  win.webContents.on('preload-error', (e, file, err) => log.error('[page] preload error', file, err));
  // links to the web open in your normal browser, never inside Falar
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('falar://')) { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); } });
  // zoom and fullscreen keys (there's no menu bar)
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const wc = win.webContents, ctrl = input.control || input.meta;
    if (ctrl && (input.key === '=' || input.key === '+')) { wc.setZoomLevel(Math.min(wc.getZoomLevel() + 0.5, 4)); e.preventDefault(); }
    else if (ctrl && input.key === '-') { wc.setZoomLevel(Math.max(wc.getZoomLevel() - 0.5, -3)); e.preventDefault(); }
    else if (ctrl && input.key === '0') { wc.setZoomLevel(0); e.preventDefault(); }
    else if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (ctrl && input.shift && input.key.toLowerCase() === 'i') { wc.toggleDevTools(); e.preventDefault(); }
  });
  win.on('close', saveState);
  win.webContents.on('console-message', (e, level, message, line, source) => { if (level >= 3) log.error('[page console]', message, source ? `(${String(source).split('/').pop()}:${line})` : ''); });
  win.on('closed', () => { win = null; });
}

ipcMain.on('falar:version', (e) => { e.returnValue = updater.state().current; });
// errors from the page (window.onerror, failed promises) end up in the same log
ipcMain.on('falar:log', (e, level, msg) => { const m = String(msg).slice(0, 4000); if (level === 'error') log.error('[page]', m); else if (level === 'warn') log.warn('[page]', m); else log.info('[page]', m); });
ipcMain.handle('falar:log-read', () => log.read());
ipcMain.handle('falar:log-clear', () => { log.clear(); log.info('Log cleared'); return true; });
ipcMain.handle('falar:log-open', () => shell.openPath(log.dir));
ipcMain.handle('falar:update-state', () => updater.state());
ipcMain.handle('falar:update-check', () => updater.check());
ipcMain.handle('falar:update-download', () => updater.download());
ipcMain.handle('falar:update-install', () => updater.install());
ipcMain.on('falar:open', (e, url) => { if (/^https?:\/\//i.test(String(url))) shell.openExternal(String(url)); });

app.whenReady().then(() => {
  nativeTheme.themeSource = 'dark';   // dark title bar
  Menu.setApplicationMenu(null);
  protocol.handle('falar', (req) => {
    let p = decodeURIComponent(new URL(req.url).pathname);
    if (p === '/' || p === '') p = '/index.html';
    if (!ALLOWED.test(p)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(path.join(ROOT, p)).toString());
  });
  // the app may read the clipboard (to pick up links from Lety) and use the mic
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(['clipboard-read', 'clipboard-sanitized-write', 'media'].includes(perm)));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => ['clipboard-read', 'clipboard-sanitized-write', 'media'].includes(perm));
  createWindow();
});

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
app.on('quit', () => log.info('Falar closed'));

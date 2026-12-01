// Falar's error log: %APPDATA%\Falar\logs\falar.log
// Everything that goes wrong (crashes, page errors, failed updates) is written here with a time stamp.
// When the file passes 1 MB it moves to falar.old.log and a fresh one starts, so it never grows forever.
const fs = require('fs');
const path = require('path');

module.exports = function createLogger(dir) {
  const file = path.join(dir, 'falar.log'), old = path.join(dir, 'falar.old.log');
  try { fs.mkdirSync(dir, { recursive: true }); } catch { /* checked on write */ }
  const MAX = 1024 * 1024;

  function fmt(a) {
    if (a instanceof Error) return a.stack || a.message;
    if (typeof a === 'object' && a !== null) { try { return JSON.stringify(a); } catch { return String(a); } }
    return String(a);
  }
  function write(level, parts) {
    const line = `${new Date().toISOString()} [${level}] ${parts.map(fmt).join(' ')}`.replace(/\r?\n/g, '\n    ') + '\r\n';
    try {
      try { if (fs.statSync(file).size > MAX) fs.renameSync(file, old); } catch { /* no file yet */ }
      fs.appendFileSync(file, line);
    } catch { /* disk full or locked: nothing sensible to do */ }
    if (level === 'ERROR') console.error(line.trim()); else console.log(line.trim());
  }
  // the last part of the log (newest at the bottom), for the viewer in Settings
  function read(maxBytes = 64 * 1024) {
    try {
      const st = fs.statSync(file), start = Math.max(0, st.size - maxBytes);
      const fd = fs.openSync(file, 'r'), buf = Buffer.alloc(st.size - start);
      fs.readSync(fd, buf, 0, buf.length, start); fs.closeSync(fd);
      let t = buf.toString('utf8');
      if (start > 0) t = t.slice(t.indexOf('\n') + 1);
      return t;
    } catch { return ''; }
  }
  function clear() { try { fs.writeFileSync(file, ''); } catch { /* fine */ } try { fs.unlinkSync(old); } catch { /* fine */ } }

  return {
    file, dir,
    info: (...a) => write('INFO', a),
    warn: (...a) => write('WARN', a),
    error: (...a) => write('ERROR', a),
    read, clear
  };
};

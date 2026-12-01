/* Falar core: utils, storage, course model, spaced repetition, speech, share links. */
(function () {
  "use strict";
  const F = (window.F = {});

  /* ---------- utils ---------- */
  const DAY = 86400000;
  F.DAY = DAY;
  F.$ = (sel, el) => (el || document).querySelector(sel);
  F.esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  F.shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  F.pick = (a) => a[Math.floor(Math.random() * a.length)];
  F.uid = (p) => (p || "") + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  F.dayKey = (t) => { const d = new Date(t == null ? Date.now() : t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

  // Lowercase, hyphens to spaces, strip punctuation. keepAccents=false also strips diacritics.
  F.norm = function (s, keepAccents) {
    s = String(s || "").toLowerCase().normalize("NFC");
    if (!keepAccents) s = s.normalize("NFD").replace(/[̀-ͯ]/g, "");
    return s.replace(/[-‐–—]/g, " ").replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
  };
  F.slug = (s) => F.norm(s, true).replace(/ /g, "-");
  F.words = (s) => String(s).replace(/[.,!?;:¿¡"“”«»…]/g, "").split(/\s+/).filter(Boolean);

  F.lev = function (a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  };
  F.similarity = (a, b) => { const L = Math.max(a.length, b.length) || 1; return 1 - F.lev(a, b) / L; };

  /* Check a typed Portuguese answer. Returns {ok, exact, tip}. */
  F.checkAnswer = function (input, item) {
    const answers = [item.pt].concat(item.alt || []);
    const inA = F.norm(input, true), inN = F.norm(input, false);
    for (const ans of answers) if (F.norm(ans, true) === inA) {
      const tip = ans.includes("-") && !String(input).includes("-") ? "Written with a hyphen: " + ans : "";
      return { ok: true, exact: !tip, match: ans, tip };
    }
    for (const ans of answers) if (F.norm(ans, false) === inN) return { ok: true, exact: false, match: ans, tip: "Watch the accents: " + ans };
    for (const ans of answers) {
      const a = F.norm(ans, false);
      if (a.length > 6 && F.lev(a, inN) === 1) return { ok: true, exact: false, match: ans, tip: "Small typo. It's: " + ans };
    }
    return { ok: false };
  };

  /* ---------- error log ----------
     PC app: written to %APPDATA%\Falar\logs\falar.log (with crashes from the app itself).
     Browser/phone: the last 300 lines are kept in this browser. Settings → Error log shows both. */
  const LOGKEY = "falar.log";
  F.log = function (level, ...parts) {
    const msg = parts.map((p) => (p instanceof Error ? (p.stack || p.message) : typeof p === "object" ? (() => { try { return JSON.stringify(p); } catch (e) { return String(p); } })() : String(p))).join(" ");
    if (window.falarDesktop && window.falarDesktop.log) { try { window.falarDesktop.log(level, msg); } catch (e) {} return; }
    try {
      const list = JSON.parse(localStorage.getItem(LOGKEY) || "[]");
      list.push(new Date().toISOString() + " [" + level.toUpperCase() + "] " + msg);
      localStorage.setItem(LOGKEY, JSON.stringify(list.slice(-300)));
    } catch (e) {}
    if (level === "error") console.error(msg); else console.log(msg);
  };
  F.readLog = async function () {
    if (window.falarDesktop && window.falarDesktop.readLog) return await window.falarDesktop.readLog();
    try { return JSON.parse(localStorage.getItem(LOGKEY) || "[]").join("\n"); } catch (e) { return ""; }
  };
  F.clearLog = async function () {
    if (window.falarDesktop && window.falarDesktop.clearLog) return window.falarDesktop.clearLog();
    try { localStorage.removeItem(LOGKEY); } catch (e) {}
  };
  window.addEventListener("error", (e) => F.log("error", (e.message || "Error") + (e.filename ? " (" + String(e.filename).split("/").pop() + ":" + e.lineno + ")" : ""), e.error && e.error.stack ? "\n" + e.error.stack : ""));
  window.addEventListener("unhandledrejection", (e) => F.log("error", "Unhandled promise:", e.reason));

  /* ---------- storage ---------- */
  const KEY = "falar.v1";
  const defaults = () => ({
    v: 1,
    profile: { onboarded: false, role: "learner", me: "Dosse", partner: "Lety" },
    settings: { voiceURI: "", rate: 0.95, speak: true, listen: true, goal: 30, unlockAll: false },
    progress: { lessons: {}, items: {} },
    stats: { xp: 0, byDay: {}, streak: 0, lastDay: "" },
    lety: { phrases: {}, fixes: {} },
    questions: {},
    speakPausedUntil: 0
  });
  function merge(base, over) {
    if (!over || typeof over !== "object" || Array.isArray(over)) return over === undefined ? base : over;
    const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    for (const k in over) out[k] = base && typeof base[k] === "object" && base[k] && !Array.isArray(base[k]) ? merge(base[k], over[k]) : over[k];
    return out;
  }
  F.load = function () {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { raw = null; F.log("error", "Saved progress couldn't be read:", e); }
    F.S = merge(defaults(), raw || {});
    return F.S;
  };
  F.save = function () { try { localStorage.setItem(KEY, JSON.stringify(F.S)); } catch (e) { F.log("error", "Saving progress failed:", e); } };
  F.reset = function () { F.S = defaults(); F.save(); };
  F.defaults = defaults;
  F.mergeState = merge;

  /* ---------- course model ---------- */
  // Builds units/lessons/items from COURSE + Lety's fixes and phrases.
  F.buildCourse = function () {
    const items = new Map();
    const fixes = (F.S && F.S.lety.fixes) || {};
    const units = (window.COURSE || []).map((u) => ({
      id: u.id, icon: u.icon, title: u.title, pt: u.pt, tips: u.tips || [],
      lessons: u.lessons.map((l, li) => {
        const ids = l.items.map((row) => {
          const [pt, en, extra] = row;
          const id = F.slug(pt);
          if (!items.has(id)) {
            const it = Object.assign({ id, pt, en, unit: u.id }, extra || {});
            it.original = { pt: it.pt, en: it.en, note: it.note };
            const fx = fixes[id];
            if (fx && !fx.removed) {
              if (fx.pt) it.pt = fx.pt;
              if (fx.en) it.en = fx.en;
              if (fx.note != null && fx.note !== "") it.note = fx.note;
              it.fixed = true;
            }
            items.set(id, it);
          }
          return id;
        });
        return { id: u.id + "-" + (li + 1), unit: u.id, n: li + 1, title: l.title, items: ids };
      })
    }));
    const letyIds = [];
    const ph = (F.S && F.S.lety.phrases) || {};
    Object.values(ph).sort((a, b) => (a.t || 0) - (b.t || 0)).forEach((p) => {
      if (p.deleted || !p.pt || !p.en) return;
      items.set(p.id, { id: p.id, pt: p.pt, en: p.en, note: p.note, lety: true, unit: "lety-own" });
      letyIds.push(p.id);
    });
    F.C = { units, items, letyIds, lessons: units.flatMap((u) => u.lessons) };
    return F.C;
  };
  F.item = (id) => F.C.items.get(id);

  F.lessonState = function (lesson) {
    const p = F.S.progress.lessons[lesson.id];
    if (p && p.done) return "done";
    if (F.S.settings.unlockAll) return "open";
    const all = F.C.lessons, i = all.indexOf(lesson);
    if (i === 0) return "open";
    const prev = F.S.progress.lessons[all[i - 1].id];
    return prev && prev.done ? "open" : "locked";
  };
  F.nextLesson = () => F.C.lessons.find((l) => F.lessonState(l) === "open");

  /* ---------- spaced repetition (Leitner boxes) ---------- */
  const BOX_DAYS = [0, 1, 2, 4, 7, 15, 30, 60];
  F.learnItem = function (id) {
    const P = F.S.progress.items;
    if (!P[id]) P[id] = { box: 1, due: Date.now() + 20 * 3600000, right: 0, wrong: 0, t: Date.now() };
  };
  F.grade = function (id, ok) {
    const P = F.S.progress.items;
    const s = P[id] || (P[id] = { box: 0, due: 0, right: 0, wrong: 0, t: Date.now() });
    if (ok) { s.right++; s.box = Math.min(s.box + 1, BOX_DAYS.length - 1); s.due = Date.now() + BOX_DAYS[s.box] * DAY - 3600000; }
    else { s.wrong++; s.box = 1; s.due = Date.now() + 10 * 60000; }
    s.last = Date.now();
  };
  F.learnedIds = () => Object.keys(F.S.progress.items).filter((id) => F.C.items.has(id));
  F.dueIds = () => F.learnedIds().filter((id) => F.S.progress.items[id].due <= Date.now()).sort((a, b) => F.S.progress.items[a].due - F.S.progress.items[b].due);
  F.strength = (id) => { const s = F.S.progress.items[id]; return s ? Math.min(1, s.box / 6) : 0; };

  /* ---------- xp & streak ---------- */
  F.addXP = function (n) {
    const st = F.S.stats, today = F.dayKey(), yest = F.dayKey(Date.now() - DAY);
    st.xp += n;
    st.byDay[today] = (st.byDay[today] || 0) + n;
    if (st.lastDay !== today) { st.streak = st.lastDay === yest ? st.streak + 1 : 1; st.lastDay = today; }
  };
  F.streak = function () {
    const st = F.S.stats;
    return st.lastDay === F.dayKey() || st.lastDay === F.dayKey(Date.now() - DAY) ? st.streak : 0;
  };
  F.xpToday = () => F.S.stats.byDay[F.dayKey()] || 0;

  /* ---------- speech: European Portuguese voice ---------- */
  const synth = window.speechSynthesis;
  F.voices = [];
  const langOf = (v) => String(v.lang || "").replace("_", "-").toLowerCase();
  function loadVoices() {
    if (!synth) return;
    F.voices = synth.getVoices().filter((v) => langOf(v).startsWith("pt"));
    if (F.onVoices) F.onVoices();
  }
  if (synth) { loadVoices(); synth.onvoiceschanged = loadVoices; }
  F.isPT = (v) => langOf(v) === "pt-pt";
  F.voice = function () {
    const vs = F.voices;
    if (!vs.length) return null;
    const chosen = vs.find((v) => v.voiceURI === F.S.settings.voiceURI);
    if (chosen) return chosen;
    const pt = vs.filter(F.isPT);
    return pt.find((v) => /natural|online|neural|premium|enhanced/i.test(v.name)) || pt[0] || vs[0];
  };
  F.hasPTVoice = () => F.voices.some(F.isPT);
  F.canSpeak = () => !!synth;
  F.say = function (text, slow) {
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = F.voice();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "pt-PT";
    u.rate = (F.S.settings.rate || 0.95) * (slow ? 0.6 : 1);
    synth.speak(u);
  };

  /* ---------- speech recognition (speaking exercises) ---------- */
  // The PC app (Electron) has no speech recognition service, so speaking exercises are phone/browser only.
  F.desktop = !!window.falarDesktop;
  F.version = F.desktop ? window.falarDesktop.version : "";
  const SR = F.desktop ? null : window.SpeechRecognition || window.webkitSpeechRecognition;
  F.canListen = () => !!SR;
  F.listen = function () {
    return new Promise((resolve, reject) => {
      if (!SR) return reject(new Error("unsupported"));
      const r = new SR();
      r.lang = "pt-PT"; r.interimResults = false; r.maxAlternatives = 5;
      let done = false;
      r.onresult = (e) => { done = true; resolve(Array.from(e.results[0]).map((a) => a.transcript)); };
      r.onerror = (e) => { if (!done) { done = true; reject(new Error(e.error || "error")); } };
      r.onend = () => { if (!done) { done = true; resolve([]); } };
      try { r.start(); } catch (e) { reject(e); }
      F._rec = r;
    });
  };
  F.stopListening = () => { try { F._rec && F._rec.stop(); } catch (e) {} };

  /* ---------- share links (no server needed) ---------- */
  const b64u = {
    enc(bytes) { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); },
    dec(str) { str = str.replace(/-/g, "+").replace(/_/g, "/"); while (str.length % 4) str += "="; const bin = atob(str); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
  };
  async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }
  F.encodePack = async function (obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    if (typeof CompressionStream !== "undefined") {
      try { return "z" + b64u.enc(await pipe(bytes, new CompressionStream("deflate-raw"))); } catch (e) { /* fall through */ }
    }
    return "j" + b64u.enc(bytes);
  };
  F.decodePack = async function (code) {
    code = String(code || "").trim();
    const m = code.match(/pack=([A-Za-z0-9_-]+)/); if (m) code = m[1];
    const kind = code[0], data = b64u.dec(code.slice(1));
    let bytes = data;
    if (kind === "z") bytes = await pipe(data, new DecompressionStream("deflate-raw"));
    else if (kind !== "j") throw new Error("Not a Falar link");
    const pack = JSON.parse(new TextDecoder().decode(bytes));
    if (!pack || pack.app !== "falar") throw new Error("Not a Falar link");
    return pack;
  };
  F.buildPack = function () {
    const S = F.S, pack = { app: "falar", v: 1, from: S.profile.role, name: S.profile.me, t: Date.now() };
    if (S.profile.role === "tutor") {
      pack.phrases = Object.values(S.lety.phrases);
      pack.fixes = Object.entries(S.lety.fixes).map(([id, f]) => Object.assign({ id }, f));
    } else {
      pack.questions = Object.values(S.questions).filter((q) => !q.answered && !q.deleted).map((q) => ({ id: q.id, text: q.text, t: q.t }));
    }
    return pack;
  };
  // Where share links point when sent from the PC app (the GitHub Pages site).
  F.PUBLIC_URL = "https://firejason75.github.io/falar/";
  F.shareURL = async function () {
    const base = /^https?:$/.test(location.protocol) ? location.href.split("#")[0] : F.PUBLIC_URL;
    return base + "#pack=" + (await F.encodePack(F.buildPack()));
  };
  // Merges a pack into local state. Returns a summary of what changed.
  F.importPack = function (pack) {
    const S = F.S, sum = { phrases: 0, fixes: 0, questions: 0, answered: 0, from: pack.from, name: pack.name };
    if (pack.from === "tutor") {
      (pack.phrases || []).forEach((p) => {
        const cur = S.lety.phrases[p.id];
        if (!cur || (p.u || p.t || 0) >= (cur.u || cur.t || 0)) {
          if (!cur || cur.pt !== p.pt || cur.en !== p.en || cur.note !== p.note || !!cur.deleted !== !!p.deleted) { if (!p.deleted) sum.phrases++; }
          S.lety.phrases[p.id] = p;
        }
        if (p.q && S.questions[p.q] && !S.questions[p.q].answered) { S.questions[p.q].answered = p.id; sum.answered++; }
      });
      (pack.fixes || []).forEach((f) => {
        const { id } = f, rest = Object.assign({}, f); delete rest.id;
        const cur = S.lety.fixes[id];
        if (JSON.stringify(cur) !== JSON.stringify(rest)) sum.fixes++;
        if (rest.removed) delete S.lety.fixes[id]; else S.lety.fixes[id] = rest;
      });
    } else if (pack.from === "learner") {
      (pack.questions || []).forEach((q) => {
        if (!S.questions[q.id]) { S.questions[q.id] = { id: q.id, text: q.text, t: q.t, answered: false }; sum.questions++; }
      });
    }
    F.save();
    F.buildCourse();
    return sum;
  };
})();

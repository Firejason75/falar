/* Falar UI: tabs, lesson engine, exercises, Lety mode. */
(function () {
  "use strict";
  const { $, esc } = F;
  const app = $("#app"), overlay = $("#overlay");
  let tab = "learn";
  let phraseFilter = null, phraseQuery = "";
  let session = null;

  const isTutor = () => F.S.profile.role === "tutor";
  const partner = () => esc(F.S.profile.partner || (isTutor() ? "Dosse" : "Lety"));
  const speakOn = () => F.S.settings.speak && F.canListen() && Date.now() > (F.S.speakPausedUntil || 0);
  const listenOn = () => F.S.settings.listen && F.canSpeak();

  /* ---------- small helpers ---------- */
  function toast(msg) {
    document.querySelectorAll(".toast").forEach((x) => x.remove());
    const t = document.createElement("div");
    t.className = "toast"; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add("show"), 10);
    setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, 2600);
  }
  function modal(html, buttons) {
    return new Promise((resolve) => {
      const m = document.createElement("div");
      m.className = "modal-bg";
      m.innerHTML = `<div class="modal">${html}<div class="modal-btns">${(buttons || [{ label: "OK", value: true, cls: "primary" }])
        .map((b, i) => `<button class="btn ${b.cls || ""}" data-i="${i}">${esc(b.label)}</button>`).join("")}</div></div>`;
      document.body.appendChild(m);
      m.addEventListener("click", (e) => {
        const b = e.target.closest("[data-i]");
        if (b) { const v = buttons ? buttons[+b.dataset.i].value : true; const vals = {}; m.querySelectorAll("[name]").forEach((x) => (vals[x.name] = x.value)); m.remove(); resolve(v === "form" ? vals : v); }
        else if (e.target === m) { m.remove(); resolve(null); }
      });
      const first = m.querySelector("input,textarea"); if (first) setTimeout(() => first.focus(), 50);
    });
  }
  const audioBtn = (text, cls) => `<button class="audio ${cls || ""}" data-say="${esc(text)}" title="Listen" aria-label="Listen">🔊</button>`;
  const slowBtn = (text) => `<button class="audio slow" data-say="${esc(text)}" data-slow="1" title="Slowly" aria-label="Listen slowly">🐢</button>`;
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-say]");
    if (b) { e.preventDefault(); F.say(b.dataset.say, !!b.dataset.slow); }
  });

  /* ---------- updates (PC app, same system as VOID) ---------- */
  const UPD = window.falarDesktop && window.falarDesktop.update;
  let upd = null;
  const cleanErr = (e) => String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
  function updBanner() {
    if (!upd || !(upd.available || upd.busy === "download" || upd.ready)) return "";
    const kb = upd.size ? (upd.size > 1048576 ? Math.round(upd.size / 1048576) + " MB" : Math.max(1, Math.round(upd.size / 1024)) + " KB") : "";
    if (upd.busy === "download") return `<div class="banner upd"><b>Downloading Falar ${esc(upd.latest)}…</b><div class="meter"><span style="width:${upd.progress}%"></span></div></div>`;
    return `<div class="banner upd"><div><b>🎁 Falar ${esc(upd.latest)} is out</b>${upd.notes ? `<small>${esc(upd.notes.split("\n")[0])}</small>` : ""}</div>
      <button class="btn primary sm" data-upd-go>${upd.ready ? "Restart to update" : "Update" + (kb ? " · " + kb : "")}</button></div>`;
  }
  function drawUpd() {
    document.querySelectorAll("[data-upd-slot]").forEach((el) => {
      el.innerHTML = el.dataset.updSlot === "card" ? updCard() : updBanner();
      el.querySelectorAll("[data-upd-go]").forEach((b) => (b.onclick = updateNow));
      const c = el.querySelector("[data-upd-check]"); if (c) c.onclick = async () => { c.disabled = true; try { upd = await UPD.check(); if (!upd.available && !upd.error) toast("Falar is up to date"); } catch (e) { toast(cleanErr(e)); } drawUpd(); };
    });
  }
  function updCard() {
    if (!UPD) return "";
    const u = upd || {};
    const when = u.checkedAt ? new Date(u.checkedAt).toLocaleString() : "not yet";
    let status = u.busy === "check" ? "Checking…" : u.busy === "download" ? `Downloading ${esc(u.latest)}… ${u.progress}%` : u.available ? `Version ${esc(u.latest)} is ready to install` : "Up to date";
    return `<section class="card"><h3>Updates</h3>
      <p class="muted">This is Falar <b>${esc(u.current || F.version)}</b>${u.installed === false ? " (running from the project folder)" : ""}. Falar checks for updates when it starts and every 6 hours.</p>
      <p>${status}</p>${u.error ? `<p class="err">${esc(u.error)}</p>` : ""}
      ${u.available && u.notes ? `<p class="muted small">What's new: ${esc(u.notes)}</p>` : ""}
      <div class="row">${u.available || u.ready ? `<button class="btn primary" data-upd-go ${u.busy ? "disabled" : ""}>${u.ready ? "Restart to update" : "Update now"}</button>` : ""}
      <button class="btn" data-upd-check ${u.busy ? "disabled" : ""}>Check now</button></div>
      <p class="muted small">Last checked: ${esc(when)}</p></section>`;
  }
  async function updateNow() {
    if (session) return;
    try {
      if (!upd.ready) { upd = await UPD.download(); drawUpd(); if (!upd.ready) { toast(upd.error || "The download didn't finish"); return; } }
      toast(upd.kind === "patch" ? "Updating… Falar restarts in a moment" : "Opening the installer…");
      await UPD.install();
    } catch (e) { F.log("error", "Update failed:", cleanErr(e)); modal(`<h3>Update didn't work</h3><p class="muted">${esc(cleanErr(e))}</p><p class="muted small">Details are in Settings → Error log.</p>`); }
  }
  if (UPD) {
    UPD.onState((st) => { upd = st; drawUpd(); });
    UPD.state().then((st) => { upd = st; drawUpd(); }).catch(() => {});
  }

  /* ---------- phone app: install + updates ----------
     On phones Falar is installed from the website (Add to Home screen). Updates arrive by themselves:
     every time Falar opens online it loads the newest files, and version.json says what changed. */
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  let installEvt = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; if (!session) render(); });
  window.addEventListener("appinstalled", () => { installEvt = null; F.log("info", "Installed as an app"); toast("Falar is on your home screen 🎉"); if (!session) render(); });
  const canOfferInstall = () => !F.desktop && !standalone() && (installEvt || isIOS) && /^https?:$/.test(location.protocol);
  async function installApp() {
    if (installEvt) { installEvt.prompt(); try { await installEvt.userChoice; } catch (e) {} installEvt = null; render(); return; }
    modal(`<h3>📲 Put Falar on your iPhone</h3><ol class="tips"><li>Open this page in <b>Safari</b>.</li><li>Tap the <b>Share</b> button (square with an arrow).</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>
      <p class="muted small">On iPhone the home-screen app keeps its own progress. To bring progress over from Safari, use Settings → Backup.</p>`);
  }
  function phoneCard() {
    if (F.desktop) return "";
    const v = F.webVersion ? ` · version ${esc(F.webVersion)}` : "";
    if (standalone()) return `<section class="card"><h3>📱 Phone app</h3><p class="muted">Installed ✓${v}. Updates come by themselves whenever Falar opens with internet.</p></section>`;
    return `<section class="card"><h3>📱 Phone app</h3><p class="muted">Install Falar on your home screen. It opens like a normal app, works offline and updates by itself${v}.</p>
      ${canOfferInstall() ? `<button class="btn primary" data-install>📲 Install Falar</button>` : `<p class="muted small">Open <b>${esc(F.PUBLIC_URL)}</b> on your phone: Chrome menu ⋮ → <b>Install app</b> (Android), or Safari Share → <b>Add to Home Screen</b> (iPhone).</p>`}
      ${!isIOS ? `<p class="muted small">Android: you can also get the <a href="${esc(F.PUBLIC_URL)}downloads/Falar.apk">Falar APK</a>.</p>` : ""}</section>`;
  }
  async function checkWebVersion() {
    if (F.desktop || !/^https?:$/.test(location.protocol)) return;
    try {
      const r = await fetch("version.json", { cache: "no-store" }); if (!r.ok) return;
      const v = await r.json(); F.webVersion = v.version;
      const seen = localStorage.getItem("falar.seenVersion");
      localStorage.setItem("falar.seenVersion", v.version);
      if (seen && seen !== v.version && F.S.profile.onboarded) {
        F.log("info", "Updated from " + seen + " to " + v.version);
        modal(`<h3>🎁 Falar updated to ${esc(v.version)}</h3>${v.notes ? `<p class="muted">${esc(v.notes)}</p>` : ""}`, [{ label: "Nice", value: true, cls: "primary" }]);
      }
      if (tab === "settings" && !session) render();
    } catch (e) { /* offline: fine */ }
  }

  /* ---------- shell ---------- */
  function render() {
    F.buildCourse();
    const goal = F.S.settings.goal, xp = F.xpToday(), pct = Math.min(100, Math.round((xp / goal) * 100));
    const tabs = [
      ["learn", "🧭", "Learn"], ["review", "🔁", "Review"], ["phrases", "📖", "Phrases"],
      ["lety", isTutor() ? "✏️" : "💌", isTutor() ? "Teach" : partner()], ["settings", "⚙️", "Settings"]
    ];
    const dueN = F.dueIds().length, openQ = Object.values(F.S.questions).filter((q) => !q.answered && !q.deleted).length;
    app.innerHTML = `
      <header class="top">
        <div class="brand"><span class="logo"></span>Falar<small>Português de Portugal</small></div>
        <div class="stats">
          <span class="chip" title="Day streak">🔥 ${F.streak()}</span>
          <span class="chip ring" title="XP today / daily goal" style="--p:${pct}">⚡ ${xp}/${goal}</span>
        </div>
      </header>
      <main id="main">${views[tab]()}</main>
      <nav class="tabs">${tabs.map(([k, i, l]) => `<button data-tab="${k}" class="${k === tab ? "on" : ""}"><span>${i}</span>${l}${
        k === "review" && dueN ? `<b class="badge">${dueN}</b>` : k === "lety" && isTutor() && openQ ? `<b class="badge">${openQ}</b>` : ""}</button>`).join("")}</nav>`;
    app.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => { tab = b.dataset.tab; render(); window.scrollTo(0, 0); }));
    const after = afters[tab]; if (after) after();
    drawUpd();
    app.querySelectorAll("[data-install]").forEach((b) => (b.onclick = installApp));
    app.querySelectorAll("[data-noinstall]").forEach((b) => (b.onclick = () => { localStorage.setItem("falar.noInstallBanner", "1"); render(); }));
  }

  function voiceBanner() {
    if (!F.canSpeak()) return `<div class="banner warn">Your browser can't play audio. Try Chrome or Edge.</div>`;
    if (!F.voices.length || F.hasPTVoice()) return "";
    return `<div class="banner warn"><b>No Portugal voice found.</b> Audio will sound Brazilian until you add one.
      <details><summary>How to add a Portugal voice</summary>
      <p><b>Windows:</b> Settings → Time &amp; language → Speech → Add voices → Portuguese (Portugal), then restart the browser. Microsoft Edge also has built-in natural Portugal voices.</p>
      <p><b>Android:</b> Settings → Text-to-speech → Google → Install voice data → Portuguese (Portugal).</p>
      <p><b>iPhone:</b> Settings → Accessibility → Spoken Content → Voices → Portuguese (Portugal).</p></details></div>`;
  }

  /* ---------- views ---------- */
  const views = {}, afters = {};

  views.learn = function () {
    const next = F.nextLesson(), due = F.dueIds().length;
    const nextUnit = next && F.C.units.find((u) => u.id === next.unit);
    const newLety = F.C.letyIds.filter((id) => !F.S.progress.items[id]).length;
    let h = `<div data-upd-slot="banner"></div>` + voiceBanner();
    if (canOfferInstall() && !localStorage.getItem("falar.noInstallBanner") && window.innerWidth < 900)
      h += `<div class="banner upd"><div><b>📲 Get Falar as an app</b><small>On your home screen, works offline</small></div><button class="btn primary sm" data-install>Install</button><button class="x" data-noinstall aria-label="Hide">✕</button></div>`;
    if (next) h += `<section class="hero"><div><small>Next up · ${esc(nextUnit.title)}</small><h2>${esc(next.title)}</h2></div>
      <button class="btn primary big" data-start="${next.id}">${F.S.progress.lessons[F.C.lessons[0].id] ? "Continue" : "Start"}</button></section>`;
    else h += `<section class="hero"><div><small>Course complete</small><h2>Parabéns! 🎉</h2></div><button class="btn primary big" data-go="review">Review</button></section>`;
    if (due) h += `<button class="card row-card" data-review="due"><span>🔁</span><div><b>${due} phrase${due > 1 ? "s" : ""} ready for review</b><small>Keep them fresh</small></div><i>›</i></button>`;
    if (newLety && !isTutor()) h += `<button class="card row-card lety" data-lety-study><span>💌</span><div><b>${newLety} new from ${partner()}</b><small>Learn them now</small></div><i>›</i></button>`;
    F.C.units.forEach((u) => {
      const done = u.lessons.filter((l) => F.lessonState(l) === "done").length;
      h += `<section class="unit"><header><span class="u-icon">${u.icon}</span><div><h3>${esc(u.title)}</h3><small>${esc(u.pt)} · ${done}/${u.lessons.length}</small></div>
        <button class="btn ghost sm" data-tips="${u.id}">Tips</button></header><div class="path">`;
      u.lessons.forEach((l) => {
        const st = F.lessonState(l), cur = next && next.id === l.id;
        h += `<button class="node ${st} ${cur ? "current" : ""}" data-start="${l.id}" ${st === "locked" ? "disabled" : ""}>
          <span class="dot">${st === "done" ? "✓" : st === "locked" ? "🔒" : l.n}</span><span class="lbl">${esc(l.title)}</span></button>`;
      });
      h += `</div></section>`;
    });
    return h;
  };
  afters.learn = function () {
    app.querySelectorAll("[data-start]").forEach((b) => (b.onclick = () => startLesson(F.C.lessons.find((l) => l.id === b.dataset.start))));
    app.querySelectorAll("[data-tips]").forEach((b) => (b.onclick = () => showTips(b.dataset.tips)));
    bindCommon();
  };
  function bindCommon() {
    app.querySelectorAll("[data-review]").forEach((b) => (b.onclick = () => startReview(b.dataset.review)));
    app.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => { tab = b.dataset.go; render(); }));
    app.querySelectorAll("[data-lety-study]").forEach((b) => (b.onclick = startLetyStudy));
  }
  function showTips(unitId) {
    const u = F.C.units.find((x) => x.id === unitId);
    modal(`<h3>${u.icon} ${esc(u.title)}</h3><ul class="tips">${u.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`, [{ label: "Got it", value: true, cls: "primary" }]);
  }

  views.review = function () {
    const learned = F.learnedIds(), due = F.dueIds();
    if (!learned.length) return `<section class="empty"><h2>Nothing to review yet</h2><p>Finish your first lesson and your phrases will show up here.</p><button class="btn primary" data-go="learn">Go to lessons</button></section>`;
    const strong = learned.filter((id) => F.strength(id) >= 0.66).length;
    return `<section class="card"><h2>Review</h2><p class="muted">${learned.length} phrases learned · ${strong} strong · ${due.length} due now</p>
      <div class="meter"><span style="width:${Math.round((strong / learned.length) * 100)}%"></span></div></section>
      <div class="grid">
        <button class="card rtile" data-review="due" ${due.length ? "" : "disabled"}><span>🔁</span><b>Due review</b><small>${due.length ? due.length + " ready" : "All caught up"}</small></button>
        <button class="card rtile" data-review="weak"><span>💪</span><b>Weakest phrases</b><small>Practice what's hard</small></button>
        <button class="card rtile" data-review="listen" ${listenOn() ? "" : "disabled"}><span>👂</span><b>Listening</b><small>Train your ear for Portugal</small></button>
        <button class="card rtile" data-review="speak" ${F.canListen() ? "" : "disabled"}><span>🎙️</span><b>Speaking</b><small>${F.canListen() ? "Say it out loud" : F.desktop ? "On your phone or in Chrome" : "Needs Chrome or Edge"}</small></button>
      </div>`;
  };
  afters.review = bindCommon;

  views.phrases = function () {
    const learned = F.learnedIds();
    if (!phraseFilter) phraseFilter = learned.length && !isTutor() ? "learned" : "all";
    const filters = [["all", "All"], ["learned", "Learned"], ["lety", "From " + partner()], ["br", "🇵🇹 vs 🇧🇷"], ["fixed", "Corrected"]];
    return `<div class="searchbar"><input id="q" type="search" placeholder="Search Portuguese or English…" value="${esc(phraseQuery)}"></div>
      <div class="chips">${filters.map(([k, l]) => `<button class="fchip ${phraseFilter === k ? "on" : ""}" data-f="${k}">${l}</button>`).join("")}</div>
      <div id="plist"></div>`;
  };
  function phraseList() {
    const q = F.norm(phraseQuery), all = Array.from(F.C.items.values());
    let list = all.filter((it) => {
      if (phraseFilter === "learned" && !F.S.progress.items[it.id]) return false;
      if (phraseFilter === "lety" && !it.lety) return false;
      if (phraseFilter === "br" && !it.br) return false;
      if (phraseFilter === "fixed" && !it.fixed) return false;
      return !q || F.norm(it.pt).includes(q) || F.norm(it.en).includes(q);
    });
    if (!list.length) return `<p class="muted center">Nothing here yet.</p>`;
    return list.map((it) => {
      const s = F.strength(it.id);
      return `<article class="phrase ${it.lety ? "from-lety" : ""}">
        ${audioBtn(it.pt)}
        <div class="ph-body"><b>${esc(it.pt)}</b>${it.fixed ? `<span class="tag">✓ ${partner()}</span>` : ""}${it.lety ? `<span class="tag lety">💌</span>` : ""}
          <div>${esc(it.en)}</div>
          ${it.hint ? `<small class="hint">🗣 ${esc(it.hint)}</small>` : ""}
          ${it.br ? `<small class="br">🇧🇷 Brazil/Duolingo: ${esc(it.br)}</small>` : ""}
          ${it.note ? `<small class="note">${esc(it.note)}</small>` : ""}
        </div>
        <div class="ph-side">${F.S.progress.items[it.id] ? `<span class="str" title="Strength"><i style="width:${Math.round(s * 100)}%"></i></span>` : ""}
          ${isTutor() && !it.lety ? `<button class="btn ghost sm" data-fix="${esc(it.id)}">✎ Fix</button>` : ""}</div>
      </article>`;
    }).join("");
  }
  afters.phrases = function () {
    const pl = $("#plist"), draw = () => { pl.innerHTML = phraseList(); pl.querySelectorAll("[data-fix]").forEach((b) => (b.onclick = () => fixItem(b.dataset.fix))); };
    draw();
    $("#q").oninput = (e) => { phraseQuery = e.target.value; draw(); };
    app.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => { phraseFilter = b.dataset.f; render(); }));
  };

  /* ---------- Lety tab (learner) / Teach tab (tutor) ---------- */
  views.lety = function () { return isTutor() ? tutorView() : learnerLetyView(); };
  function importBox() {
    return `<section class="card"><h3>📥 Got a link from ${partner()}?</h3><p class="muted">${F.desktop ? "Copy the link in your chat and come back here. Falar picks it up, or paste it below." : "Just open it, or paste it here."}</p>
      <div class="row"><input id="paste" placeholder="Paste link…"><button class="btn" id="doPaste">Import</button></div>
      ${navigator.clipboard && navigator.clipboard.readText ? `<button class="btn ghost sm" id="clipPaste">📋 Paste the link I copied</button>` : ""}</section>`;
  }
  function learnerLetyView() {
    const ids = F.C.letyIds, fresh = ids.filter((id) => !F.S.progress.items[id]);
    const qs = Object.values(F.S.questions).filter((q) => !q.deleted).sort((a, b) => b.t - a.t);
    const fixes = Object.values(F.S.lety.fixes).filter((f) => !f.removed).length;
    return `<section class="card lety-card"><h2>💌 ${partner()}'s corner</h2>
        <p class="muted">${ids.length} phrases from ${partner()} · ${fixes} lesson correction${fixes === 1 ? "" : "s"}</p>
        <div class="row"><button class="btn primary" data-lety-study ${fresh.length ? "" : "disabled"}>${fresh.length ? `Learn ${fresh.length} new` : "All learned"}</button>
        <button class="btn" id="seeLety" ${ids.length ? "" : "disabled"}>See all</button></div></section>
      <section class="card"><h3>❓ Ask ${partner()}</h3><p class="muted">Write what you want to say. ${partner()} answers with the real Portugal way, and it turns into a phrase you can learn.</p>
        <div class="row"><input id="askIn" placeholder="How do I say…"><button class="btn" id="askAdd">Add</button></div>
        <ul class="qlist">${qs.map((q) => {
          const ans = q.answered && F.item(q.answered);
          return `<li class="${q.answered ? "done" : ""}"><span>${esc(q.text)}</span>${ans ? `<b>→ ${esc(ans.pt)}</b>` : `<button class="x" data-delq="${esc(q.id)}" aria-label="Delete">✕</button>`}</li>`;
        }).join("") || `<li class="muted">No questions yet.</li>`}</ul>
        <button class="btn primary" id="share" ${qs.some((q) => !q.answered) ? "" : "disabled"}>Send questions to ${partner()}</button></section>
      ${importBox()}`;
  }
  function tutorView() {
    const qs = Object.values(F.S.questions).filter((q) => !q.answered && !q.deleted);
    const mine = Object.values(F.S.lety.phrases).filter((p) => !p.deleted).sort((a, b) => (b.u || b.t) - (a.u || a.t));
    const fixes = Object.entries(F.S.lety.fixes).filter(([, f]) => !f.removed);
    return `<section class="card lety-card"><h2>Olá ${esc(F.S.profile.me)}! ✏️</h2>
        <p class="muted">Add the phrases you really use and fix anything in the lessons that sounds wrong (Phrases tab → ✎ Fix). Then tap <b>Send to ${partner()}</b> and send him the link.</p>
        <button class="btn primary big" id="share">Send to ${partner()}</button></section>
      ${qs.length ? `<section class="card"><h3>❓ ${partner()} asks</h3><ul class="qlist">${qs.map((q) => `<li><span>${esc(q.text)}</span><button class="btn sm primary" data-answer="${esc(q.id)}">Answer</button></li>`).join("")}</ul></section>` : ""}
      <section class="card"><h3>➕ Add a phrase</h3>
        <label>Portuguese<input id="nPt" placeholder="ex: Estás bom?"></label>
        <label>English meaning<input id="nEn" placeholder="ex: Are you OK?"></label>
        <label>Note (optional)<input id="nNote" placeholder="When or how to use it"></label>
        <input type="hidden" id="nQ"><input type="hidden" id="nId">
        <div class="row"><button class="btn primary" id="nSave">Save phrase</button><button class="btn ghost" id="nClear">Clear</button></div></section>
      <section class="card"><h3>Your phrases (${mine.length})</h3>${mine.map((p) => `<article class="phrase">${audioBtn(p.pt)}<div class="ph-body"><b>${esc(p.pt)}</b><div>${esc(p.en)}</div>${p.note ? `<small class="note">${esc(p.note)}</small>` : ""}</div>
          <div class="ph-side"><button class="btn ghost sm" data-edit="${esc(p.id)}">Edit</button><button class="btn ghost sm" data-del="${esc(p.id)}">Delete</button></div></article>`).join("") || `<p class="muted">None yet.</p>`}</section>
      <section class="card"><h3>Your lesson corrections (${fixes.length})</h3>${fixes.map(([id, f]) => {
        const it = F.item(id); if (!it) return "";
        return `<article class="phrase"><div class="ph-body">${it.pt !== it.original.pt ? `<s class="muted">${esc(it.original.pt)}</s>` : ""}<b>${esc(it.pt)}</b><div>${esc(it.en)}</div>${f.note ? `<small class="note">${esc(f.note)}</small>` : ""}</div>
          <div class="ph-side"><button class="btn ghost sm" data-fix="${esc(id)}">Edit</button><button class="btn ghost sm" data-undo="${esc(id)}">Undo</button></div></article>`;
      }).join("") || `<p class="muted">None yet. Go to Phrases and tap ✎ Fix on anything that sounds off.</p>`}</section>
      ${importBox()}`;
  }
  afters.lety = function () {
    bindCommon();
    const share = $("#share"); if (share) share.onclick = shareLink;
    $("#doPaste").onclick = () => handlePack($("#paste").value);
    const cp = $("#clipPaste");
    if (cp) cp.onclick = async () => { let t = ""; try { t = await navigator.clipboard.readText(); } catch (e) { return toast("Couldn't read the clipboard. Long-press the box and paste"); } if (!/pack=/.test(t)) return toast("No Falar link on the clipboard"); handlePack(t); };
    if (!isTutor()) {
      const see = $("#seeLety"); if (see) see.onclick = () => { phraseFilter = "lety"; tab = "phrases"; render(); };
      const add = () => { const v = $("#askIn").value.trim(); if (!v) return; const id = F.uid("q-"); F.S.questions[id] = { id, text: v, t: Date.now(), answered: false }; F.save(); render(); };
      $("#askAdd").onclick = add; $("#askIn").onkeydown = (e) => { if (e.key === "Enter") add(); };
      app.querySelectorAll("[data-delq]").forEach((b) => (b.onclick = () => { delete F.S.questions[b.dataset.delq]; F.save(); render(); }));
      return;
    }
    const clear = () => ["nPt", "nEn", "nNote", "nQ", "nId"].forEach((k) => ($("#" + k).value = ""));
    $("#nClear").onclick = clear;
    $("#nSave").onclick = () => {
      const pt = $("#nPt").value.trim(), en = $("#nEn").value.trim();
      if (!pt || !en) return toast("Add both Portuguese and English");
      const id = $("#nId").value || F.uid("l-"), old = F.S.lety.phrases[id], q = $("#nQ").value || (old && old.q) || undefined;
      F.S.lety.phrases[id] = { id, pt, en, note: $("#nNote").value.trim() || undefined, t: old ? old.t : Date.now(), u: Date.now(), q };
      if (q && F.S.questions[q]) F.S.questions[q].answered = id;
      F.save(); toast("Saved. Send it to " + (F.S.profile.partner || "Dosse") + " when you're ready"); render();
    };
    app.querySelectorAll("[data-answer]").forEach((b) => (b.onclick = () => {
      const q = F.S.questions[b.dataset.answer]; clear();
      $("#nEn").value = q.text.replace(/^how (do|can) (i|you) say\s*/i, "").replace(/\?$/, ""); $("#nQ").value = q.id; $("#nPt").focus();
      $("#nPt").scrollIntoView({ behavior: "smooth", block: "center" });
    }));
    app.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => {
      const p = F.S.lety.phrases[b.dataset.edit];
      $("#nPt").value = p.pt; $("#nEn").value = p.en; $("#nNote").value = p.note || ""; $("#nId").value = p.id; $("#nQ").value = p.q || "";
      $("#nPt").scrollIntoView({ behavior: "smooth", block: "center" });
    }));
    app.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => {
      if (!(await modal("<h3>Delete this phrase?</h3>", [{ label: "Cancel", value: false }, { label: "Delete", value: true, cls: "danger" }]))) return;
      const id = b.dataset.del; F.S.lety.phrases[id] = { id, deleted: true, u: Date.now() }; F.save(); render();
    }));
    app.querySelectorAll("[data-fix]").forEach((b) => (b.onclick = () => fixItem(b.dataset.fix)));
    app.querySelectorAll("[data-undo]").forEach((b) => (b.onclick = () => { F.S.lety.fixes[b.dataset.undo] = { removed: true, t: Date.now() }; F.save(); render(); }));
  };

  async function fixItem(id) {
    const it = F.item(id);
    const v = await modal(`<h3>✎ Fix this phrase</h3><p class="muted">Original: <b>${esc(it.original.pt)}</b> — ${esc(it.original.en)}</p>
      <label>How you'd say it in Portugal<input name="pt" value="${esc(it.pt)}"></label>
      <label>English meaning<input name="en" value="${esc(it.en)}"></label>
      <label>Note for ${partner()} (optional)<input name="note" value="${esc((F.S.lety.fixes[id] || {}).note || "")}" placeholder="ex: We'd rather say…"></label>`,
      [{ label: "Cancel", value: null }, { label: "Save", value: "form", cls: "primary" }]);
    if (!v) return;
    const pt = v.pt.trim(), en = v.en.trim(), note = v.note.trim();
    if (pt === it.original.pt && en === it.original.en && !note) F.S.lety.fixes[id] = { removed: true, t: Date.now() };
    else F.S.lety.fixes[id] = { pt: pt !== it.original.pt ? pt : undefined, en: en !== it.original.en ? en : undefined, note: note || undefined, t: Date.now() };
    F.save(); toast("Saved. It goes to " + (F.S.profile.partner || "Dosse") + " with your next link"); render();
  }

  async function shareLink() {
    const url = await F.shareURL();
    F.S.lastClip = url; F.save();
    const text = isTutor() ? "New Portuguese phrases for you 💌" : "My Portuguese questions for you ❓";
    if (navigator.share && !F.desktop) { try { await navigator.share({ title: "Falar", text, url }); return; } catch (e) { if (e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(url); toast("Link copied. Paste it in your chat"); }
    catch (e) { F.log("warn", "Clipboard write failed:", e.message); modal(`<h3>Copy this link</h3><textarea readonly rows="5" onclick="this.select()">${esc(url)}</textarea>`); }
  }

  async function handlePack(code) {
    if (!code || !String(code).trim()) return;
    let pack;
    try { pack = await F.decodePack(code); } catch (e) { F.log("warn", "Couldn't read a share link:", e.message); return toast("That link doesn't look like a Falar link"); }
    if (pack.from === F.S.profile.role) {
      return modal(`<h3>This is your own link</h3><p class="muted">Send it to ${partner()} instead. They open it in their Falar app.</p>`);
    }
    const n = pack.from === "tutor" ? `${(pack.phrases || []).filter((p) => !p.deleted).length} phrases and ${(pack.fixes || []).filter((f) => !f.removed).length} corrections` : `${(pack.questions || []).length} questions`;
    const ok = await modal(`<h3>💌 From ${esc(pack.name || "your partner")}</h3><p>This link has ${n}. Add them to your app?</p>`, [{ label: "Not now", value: false }, { label: "Add", value: true, cls: "primary" }]);
    if (!ok) return;
    const s = F.importPack(pack);
    const parts = [];
    const pl = (n, w) => n + " " + w + (n === 1 ? "" : "s");
    if (s.phrases) parts.push(pl(s.phrases, "new phrase")); if (s.fixes) parts.push(pl(s.fixes, "correction")); if (s.answered) parts.push(pl(s.answered, "answer")); if (s.questions) parts.push(pl(s.questions, "question"));
    toast(parts.length ? "Added " + parts.join(", ") : "Already up to date");
    tab = "lety"; render();
  }
  // PC app: when you copy a link Lety sent and come back to Falar, it offers to add it.
  async function checkClipboard() {
    if (!F.desktop || !F.S.profile.onboarded || session || document.querySelector(".modal-bg")) return;
    let txt = "";
    try { txt = await navigator.clipboard.readText(); } catch (e) { return; }
    if (!txt || txt === F.S.lastClip || !/pack=[A-Za-z0-9_-]{10,}/.test(txt)) return;
    F.S.lastClip = txt; F.save();
    handlePack(txt);
  }
  window.addEventListener("focus", () => setTimeout(checkClipboard, 150));
  async function checkHash() {
    if (!location.hash.includes("pack=")) return;
    const code = location.hash;
    history.replaceState(null, "", location.pathname + location.search);
    await handlePack(code);
  }

  /* ---------- settings ---------- */
  views.settings = function () {
    const s = F.S.settings, p = F.S.profile, v = F.voice();
    return `<section class="card"><h3>You</h3>
        <label>Your name<input id="sMe" value="${esc(p.me)}"></label>
        <label>${p.role === "tutor" ? "Learner's" : "Tutor's"} name<input id="sPartner" value="${esc(p.partner)}"></label>
        <label>I am…<select id="sRole"><option value="learner" ${p.role === "learner" ? "selected" : ""}>Learning Portuguese</option><option value="tutor" ${p.role === "tutor" ? "selected" : ""}>The native speaker helping (tutor mode)</option></select></label></section>
      <section class="card"><h3>Audio</h3>${voiceBanner()}
        <label>Voice<select id="sVoice">${F.voices.length ? F.voices.map((x) => `<option value="${esc(x.voiceURI)}" ${v && v.voiceURI === x.voiceURI ? "selected" : ""}>${F.isPT(x) ? "🇵🇹" : "🇧🇷"} ${esc(x.name)}</option>`).join("") : `<option>No Portuguese voices found</option>`}</select></label>
        <label>Speed <output>${s.rate.toFixed(2)}×</output><input id="sRate" type="range" min="0.6" max="1.2" step="0.05" value="${s.rate}"></label>
        <button class="btn" id="sTest">▶ Test: "Olá! Tenho saudades tuas."</button>
        <label class="toggle"><input type="checkbox" id="sListen" ${s.listen ? "checked" : ""}> Listening exercises</label>
        <label class="toggle"><input type="checkbox" id="sSpeak" ${s.speak && F.canListen() ? "checked" : ""} ${F.canListen() ? "" : "disabled"}> Speaking exercises ${F.canListen() ? "" : F.desktop ? "<small>(on your phone or in Chrome)</small>" : "<small>(needs Chrome or Edge)</small>"}</label></section>
      <section class="card"><h3>Learning</h3>
        <label>Daily goal<select id="sGoal">${[[10, "Casual · 10 XP"], [30, "Regular · 30 XP"], [50, "Serious · 50 XP"], [80, "Intense · 80 XP"]].map(([n, l]) => `<option value="${n}" ${s.goal === n ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="toggle"><input type="checkbox" id="sUnlock" ${s.unlockAll ? "checked" : ""}> Unlock all lessons</label></section>
      <div data-upd-slot="card"></div>${phoneCard()}
      <section class="card"><h3>Error log</h3><p class="muted">If something breaks, the details are saved here${F.desktop ? " and in <code>%APPDATA%\\Falar\\logs\\falar.log</code>" : ""}. Send it to Claude to get it fixed.</p>
        <div class="row"><button class="btn" id="logShow">Show error log</button>${F.desktop ? `<button class="btn" id="logFolder">Open log folder</button>` : ""}</div></section>
      <section class="card"><h3>Backup</h3><p class="muted">Your progress is saved in this browser. Make a backup before switching phone or PC.</p>
        <div class="row"><button class="btn" id="sExport">Download backup</button><button class="btn" id="sImport">Restore backup</button><input type="file" id="sFile" accept=".json" hidden></div>
        <button class="btn danger ghost" id="sReset">Reset everything</button></section>
      <p class="muted center small">Falar${F.version ? " " + esc(F.version) + " · PC app" : F.webVersion ? " " + esc(F.webVersion) : ""} · European Portuguese 🇵🇹</p>`;
  };
  afters.settings = function () {
    const S = F.S, upd = () => { F.save(); };
    $("#sMe").onchange = (e) => { S.profile.me = e.target.value.trim() || S.profile.me; upd(); };
    $("#sPartner").onchange = (e) => { S.profile.partner = e.target.value.trim() || S.profile.partner; upd(); render(); };
    $("#sRole").onchange = (e) => { S.profile.role = e.target.value; const tmp = S.profile.me; if (confirmSwapNames()) { S.profile.me = S.profile.partner; S.profile.partner = tmp; } upd(); render(); };
    $("#sVoice").onchange = (e) => { S.settings.voiceURI = e.target.value; upd(); F.say("Olá!"); };
    $("#sRate").oninput = (e) => { S.settings.rate = +e.target.value; e.target.previousElementSibling.textContent = S.settings.rate.toFixed(2) + "×"; upd(); };
    $("#sTest").onclick = () => F.say("Olá! Tenho saudades tuas.");
    $("#sListen").onchange = (e) => { S.settings.listen = e.target.checked; upd(); };
    $("#sSpeak").onchange = (e) => { S.settings.speak = e.target.checked; S.speakPausedUntil = 0; upd(); };
    $("#sGoal").onchange = (e) => { S.settings.goal = +e.target.value; upd(); render(); };
    $("#sUnlock").onchange = (e) => { S.settings.unlockAll = e.target.checked; upd(); };
    $("#sExport").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: "application/json" }));
      a.download = "falar-backup-" + F.dayKey() + ".json"; a.click();
    };
    $("#logShow").onclick = showLog;
    const lf = $("#logFolder"); if (lf) lf.onclick = () => window.falarDesktop.openLogFolder();
    $("#sImport").onclick = () => $("#sFile").click();
    $("#sFile").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { const data = JSON.parse(await f.text()); if (!data.progress) throw 0; F.S = F.mergeState(F.defaults(), data); F.save(); toast("Backup restored"); render(); }
      catch (err) { F.log("warn", "Restore backup failed:", err && err.message || err); toast("That file isn't a Falar backup"); }
    };
    $("#sReset").onclick = async () => {
      if (await modal("<h3>Reset everything?</h3><p>All progress, phrases and settings on this device will be deleted.</p>", [{ label: "Cancel", value: false }, { label: "Reset", value: true, cls: "danger" }])) { F.reset(); location.reload(); }
    };
  };
  async function showLog() {
    const text = (await F.readLog()) || "";
    const lines = text.trim().split(/\r?\n/).filter(Boolean);
    const problems = lines.filter((l) => /\[(ERROR|WARN)\]/.test(l)).length;
    const v = await modal(`<h3>Error log</h3><p class="muted small">${lines.length ? `${problems} problem${problems === 1 ? "" : "s"} in the last ${lines.length} lines. Newest at the bottom.` : "Nothing logged yet. 👍"}</p>
      <textarea class="logbox" readonly rows="14">${esc(text.trim())}</textarea>`,
      [{ label: "Clear", value: "clear", cls: "ghost" }, { label: "Copy", value: "copy" }, { label: "Close", value: null, cls: "primary" }]);
    if (v === "copy") {
      try { await navigator.clipboard.writeText("Falar " + (F.version || "web") + " error log\n" + text); toast("Log copied. Paste it to Claude"); } catch (e) { toast("Couldn't copy. Select the text and copy it"); }
    } else if (v === "clear") { await F.clearLog(); toast("Log cleared"); }
  }
  function confirmSwapNames() {
    const p = F.S.profile;
    return (p.role === "tutor" && p.me === "Dosse") || (p.role === "learner" && p.me === "Lety");
  }

  /* ---------- onboarding ---------- */
  function onboarding() {
    overlay.innerHTML = `<div class="onboard"><div class="logo big"></div><h1>Falar</h1><p class="lead">European Portuguese, the way they speak in Portugal.</p>
      <p class="muted">Who's using this app?</p>
      <button class="btn primary big wide" data-role="learner">🎓 I'm learning Portuguese</button>
      <button class="btn big wide" data-role="tutor">🇵🇹 I'm the native speaker helping</button></div>`;
    overlay.classList.add("open");
    overlay.querySelectorAll("[data-role]").forEach((b) => (b.onclick = async () => {
      const tutor = b.dataset.role === "tutor";
      const v = await modal(`<h3>${tutor ? "Olá! 👋" : "Bem-vindo! 👋"}</h3>
        <label>Your name<input name="me" value="${tutor ? "Lety" : "Dosse"}"></label>
        <label>${tutor ? "Who are you helping?" : "Who's your Portuguese tutor?"}<input name="partner" value="${tutor ? "Dosse" : "Lety"}"></label>`,
        [{ label: "Let's go", value: "form", cls: "primary" }]);
      if (!v) return;
      Object.assign(F.S.profile, { role: b.dataset.role, me: v.me.trim() || (tutor ? "Lety" : "Dosse"), partner: v.partner.trim() || (tutor ? "Dosse" : "Lety"), onboarded: true });
      F.save(); overlay.classList.remove("open"); overlay.innerHTML = "";
      tab = tutor ? "lety" : "learn"; render(); checkHash();
    }));
  }

  /* ================= LESSON ENGINE ================= */
  function distractors(id, n, field) {
    const it = F.item(id), seen = new Set([F.norm(it[field])]);
    const pool = F.shuffle(Array.from(F.C.items.values()).filter((x) => x.id !== id && !x.lety));
    pool.sort((a, b) => (b.unit === it.unit) - (a.unit === it.unit) + (Math.random() - 0.5) * 0.8);
    const out = [];
    for (const x of pool) { const k = F.norm(x[field]); if (!seen.has(k)) { seen.add(k); out.push(x[field]); } if (out.length >= n) break; }
    return out;
  }
  const wc = (id) => F.words(F.item(id).pt).length;
  function easyEx(id) {
    const t = ["mc_pt_en", "mc_en_pt"]; if (listenOn()) t.push("listen_mc");
    return { type: F.pick(t), id };
  }
  function hardEx(id) {
    const n = wc(id), t = [];
    if (n >= 2) t.push("build", "build");
    if (n <= 4) t.push("type");
    if (n <= 3 && listenOn()) t.push("listen_type");
    if (!t.length) t.push("build");
    return { type: F.pick(t), id };
  }
  function anyEx(id) { return Math.random() < 0.4 ? easyEx(id) : hardEx(id); }

  function lessonSteps(ids) {
    const steps = [], fresh = ids.filter((id) => !F.S.progress.items[id]);
    ids.forEach((id) => { if (fresh.includes(id)) steps.push({ type: "intro", id }); steps.push(easyEx(id)); });
    if (ids.length >= 4) steps.push({ type: "match", ids: F.shuffle(ids).slice(0, 5) });
    F.shuffle(ids).forEach((id) => steps.push(hardEx(id)));
    if (speakOn()) F.shuffle(ids).slice(0, 2).forEach((id) => steps.push({ type: "speak", id }));
    return steps;
  }
  function startLesson(lesson) {
    if (!lesson) return;
    runSession({ title: lesson.title, kind: "lesson", lesson, ids: lesson.items, steps: lessonSteps(lesson.items) });
  }
  function startLetyStudy() {
    const ids = F.C.letyIds.filter((id) => !F.S.progress.items[id]).slice(0, 7);
    if (!ids.length) return toast("No new phrases right now");
    runSession({ title: "From " + (F.S.profile.partner || "Lety"), kind: "lety", ids, steps: lessonSteps(ids) });
  }
  function startReview(mode) {
    const learned = F.learnedIds();
    let ids;
    if (mode === "due") ids = F.dueIds().slice(0, 12);
    else ids = learned.slice().sort((a, b) => F.strength(a) - F.strength(b) || (F.S.progress.items[b].wrong - F.S.progress.items[a].wrong)).slice(0, 10);
    if (mode === "listen" || mode === "speak") ids = F.shuffle(learned).sort((a, b) => F.strength(a) - F.strength(b)).slice(0, 10);
    if (!ids.length) return toast("Nothing to review right now");
    let steps;
    if (mode === "listen") steps = F.shuffle(ids).map((id) => ({ type: wc(id) <= 3 && Math.random() < 0.5 ? "listen_type" : "listen_mc", id }));
    else if (mode === "speak") steps = F.shuffle(ids).map((id) => ({ type: "speak", id, force: true }));
    else {
      steps = F.shuffle(ids).map(anyEx);
      if (ids.length >= 4) steps.splice(Math.floor(steps.length / 2), 0, { type: "match", ids: F.shuffle(ids).slice(0, 5) });
      if (speakOn()) F.shuffle(ids).slice(0, 2).forEach((id) => steps.push({ type: "speak", id }));
    }
    runSession({ title: { due: "Review", weak: "Weakest phrases", listen: "Listening", speak: "Speaking" }[mode], kind: "review", ids, steps });
  }

  function runSession(cfg) {
    session = Object.assign(cfg, { i: 0, done: 0, firstTry: 0, attempts: 0, graded: new Set(), start: Date.now(), total: cfg.steps.length });
    overlay.classList.add("open");
    nextStep();
  }
  async function quitSession() {
    if (session && session.done > 1 && !(await modal("<h3>Quit this lesson?</h3><p class='muted'>Your progress in this lesson will be lost.</p>", [{ label: "Keep going", value: false, cls: "primary" }, { label: "Quit", value: true, cls: "danger" }]))) return;
    session = null; speechSynthesis && speechSynthesis.cancel(); F.stopListening();
    overlay.classList.remove("open"); overlay.innerHTML = ""; render();
  }

  function frame(inner, opts) {
    const s = session, pct = Math.round((s.done / s.total) * 100);
    overlay.innerHTML = `<div class="lesson">
      <div class="l-top"><button class="x" id="lx" aria-label="Close">✕</button><div class="bar"><span style="width:${pct}%"></span></div></div>
      <div class="l-body">${inner}</div>
      <div class="l-foot" id="foot"><div class="fb" id="fb"></div>
        <div class="foot-btns">${opts && opts.skip ? `<button class="btn ghost" id="skip">${opts.skip}</button>` : ""}<button class="btn primary big" id="check" ${opts && opts.ready ? "" : "disabled"}>${opts && opts.label ? opts.label : "Check"}</button></div></div></div>`;
    $("#lx").onclick = quitSession;
  }

  function nextStep() {
    const s = session;
    if (!s) return;
    if (s.i >= s.steps.length) return finish();
    const step = s.steps[s.i];
    if (step.type === "speak" && !step.force && !speakOn()) { s.i++; s.done++; return nextStep(); }
    EX[step.type](step);
  }

  // Called when the learner presses Check. result: {ok, correct, tip}
  function resolve(step, result) {
    const s = session, fb = $("#fb"), foot = $("#foot"), btn = $("#check");
    const first = !step.retry;
    s.attempts++;
    if (result.ok && first) s.firstTry++;
    if (step.id && !s.graded.has(step.id) && s.kind === "review") { s.graded.add(step.id); F.grade(step.id, !!result.ok); }
    if (step.id && s.kind !== "review" && !result.ok) s.graded.add("miss:" + step.id);
    foot.classList.add(result.ok ? "good" : "bad");
    const it = step.id && F.item(step.id);
    fb.innerHTML = result.ok
      ? `<b>${F.pick(["Muito bem!", "Boa!", "Perfeito!", "Isso mesmo!", "Excelente!"])}</b>${result.tip ? `<div>${esc(result.tip)}</div>` : ""}${it && result.showAns ? `<div>${esc(it.pt)}</div>` : ""}`
      : `<b>Correct answer:</b><div class="ans">${esc(result.correct || (it && it.pt) || "")}</div>${it ? `<small>${esc(it.en)}</small>` : ""}${result.tip ? `<div>${esc(result.tip)}</div>` : ""}`;
    if (it && result.sayAfter !== false && listenOn()) F.say(it.pt);
    if (!result.ok && !result.noRetry && (step.retry || 0) < 2) {
      s.steps.push(Object.assign({}, step, { retry: (step.retry || 0) + 1 })); s.total++;
    }
    const skip = $("#skip"); if (skip) skip.remove();
    btn.disabled = false; btn.textContent = "Continue";
    btn.onclick = () => { s.i++; s.done++; nextStep(); };
    btn.focus();
  }

  function finish() {
    const s = session;
    const acc = s.attempts ? Math.round((s.firstTry / s.attempts) * 100) : 100;
    let xp;
    if (s.kind === "review") xp = Math.max(5, s.firstTry);
    else {
      s.ids.forEach((id) => { F.learnItem(id); if (s.graded.has("miss:" + id)) { F.S.progress.items[id].box = 1; F.S.progress.items[id].due = Date.now() + 4 * 3600000; } });
      xp = 10 + (acc === 100 ? 5 : 0);
      if (s.lesson) { const p = F.S.progress.lessons[s.lesson.id] || {}; F.S.progress.lessons[s.lesson.id] = { done: true, best: Math.max(p.best || 0, acc), t: Date.now() }; }
    }
    const before = F.xpToday(); F.addXP(xp); F.save();
    const goalHit = before < F.S.settings.goal && F.xpToday() >= F.S.settings.goal;
    overlay.innerHTML = `<div class="lesson done"><div class="l-body center">
      <div class="trophy">${acc === 100 ? "🏆" : acc >= 70 ? "⭐" : "💪"}</div>
      <h1>${s.kind === "review" ? "Review done!" : "Lesson complete!"}</h1>
      <p class="muted">${esc(s.title)}</p>
      <div class="results"><div><b>+${xp}</b><small>XP</small></div><div><b>${acc}%</b><small>accuracy</small></div><div><b>🔥 ${F.streak()}</b><small>day streak</small></div></div>
      ${goalHit ? `<p class="goal">🎯 Daily goal reached!</p>` : ""}
      ${s.kind !== "review" ? `<p class="muted small">These phrases come back in Review so you don't forget them.</p>` : ""}
      </div><div class="l-foot"><div class="foot-btns"><button class="btn primary big" id="check">Continue</button></div></div></div>`;
    $("#check").onclick = () => { session = null; overlay.classList.remove("open"); overlay.innerHTML = ""; render(); };
    $("#check").focus();
  }

  /* ---------- exercises ---------- */
  const EX = {};
  const prompt = (label, body) => `<p class="ask">${label}</p>${body}`;

  EX.intro = function (step) {
    const it = F.item(step.id);
    frame(prompt("New phrase", `<div class="intro-card">
      <div class="pt-big">${esc(it.pt)}</div><div class="en">${esc(it.en)}</div>
      <div class="audio-row">${audioBtn(it.pt, "lg")}${slowBtn(it.pt)}</div>
      ${it.hint ? `<div class="hint">🗣 Sounds like: <b>${esc(it.hint)}</b></div>` : ""}
      ${it.br ? `<div class="br">🇧🇷 Brazil/Duolingo says: <s>${esc(it.br)}</s></div>` : ""}
      ${it.note ? `<div class="note">💡 ${esc(it.note)}</div>` : ""}
      ${it.fixed ? `<div class="note lety">✓ Checked by ${partner()}</div>` : ""}</div>`), { ready: true, label: "Continue" });
    if (listenOn()) setTimeout(() => F.say(it.pt), 250);
    $("#check").onclick = () => { session.i++; session.done++; nextStep(); };
    $("#check").focus();
  };

  function choice(step, question, options, correct, after) {
    frame(question + `<div class="options">${options.map((o, i) => `<button class="opt" data-o="${esc(o)}"><kbd>${i + 1}</kbd>${esc(o)}</button>`).join("")}</div>`);
    let sel = null;
    const opts = overlay.querySelectorAll(".opt");
    opts.forEach((b) => (b.onclick = () => { if (b.disabled) return; opts.forEach((x) => x.classList.remove("sel")); b.classList.add("sel"); sel = b.dataset.o; $("#check").disabled = false; }));
    $("#check").onclick = () => {
      if (sel == null) return;
      const ok = sel === correct;
      opts.forEach((b) => { b.disabled = true; if (b.dataset.o === correct) b.classList.add("right"); else if (b.classList.contains("sel")) b.classList.add("wrong"); });
      resolve(step, Object.assign({ ok, correct }, after));
    };
  }
  EX.mc_pt_en = function (step) {
    const it = F.item(step.id), opts = F.shuffle([it.en].concat(distractors(step.id, 3, "en")));
    choice(step, prompt("What does this mean?", `<div class="pt-big">${esc(it.pt)} ${audioBtn(it.pt)}</div>`), opts, it.en, { correct: it.en, sayAfter: false });
    if (listenOn()) setTimeout(() => F.say(it.pt), 250);
  };
  EX.mc_en_pt = function (step) {
    const it = F.item(step.id), opts = F.shuffle([it.pt].concat(distractors(step.id, 3, "pt")));
    choice(step, prompt("How do you say this in Portugal?", `<div class="en-big">${esc(it.en)}</div>`), opts, it.pt);
  };
  EX.listen_mc = function (step) {
    const it = F.item(step.id), opts = F.shuffle([it.pt].concat(distractors(step.id, 3, "pt")));
    choice(step, prompt("What do you hear?", `<div class="audio-row">${audioBtn(it.pt, "xl")}${slowBtn(it.pt)}</div>`), opts, it.pt, { sayAfter: false });
    setTimeout(() => F.say(it.pt), 250);
  };

  const ACCENTS = ["á", "à", "â", "ã", "ç", "é", "ê", "í", "ó", "ô", "õ", "ú"];
  function typing(step, question) {
    frame(question + `<textarea id="ans" rows="2" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type in Portuguese…"></textarea>
      <div class="accents">${ACCENTS.map((a) => `<button tabindex="-1" data-acc="${a}">${a}</button>`).join("")}</div>`);
    const ta = $("#ans"), btn = $("#check");
    ta.oninput = () => (btn.disabled = !ta.value.trim());
    ta.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); if (!btn.disabled) btn.click(); } };
    overlay.querySelectorAll("[data-acc]").forEach((b) => (b.onmousedown = (e) => {
      e.preventDefault(); const p = ta.selectionStart; ta.value = ta.value.slice(0, p) + b.dataset.acc + ta.value.slice(ta.selectionEnd); ta.selectionStart = ta.selectionEnd = p + 1; ta.oninput();
    }));
    setTimeout(() => ta.focus(), 50);
    btn.onclick = () => {
      if (btn.textContent !== "Check") return;
      ta.disabled = true;
      const r = F.checkAnswer(ta.value, F.item(step.id));
      resolve(step, { ok: r.ok, tip: r.tip, correct: F.item(step.id).pt });
    };
  }
  EX.type = function (step) {
    const it = F.item(step.id);
    typing(step, prompt("Write this in Portuguese", `<div class="en-big">${esc(it.en)}</div>`));
  };
  EX.listen_type = function (step) {
    const it = F.item(step.id);
    typing(step, prompt("Type what you hear", `<div class="audio-row">${audioBtn(it.pt, "xl")}${slowBtn(it.pt)}</div>`));
    setTimeout(() => F.say(it.pt), 300);
  };

  EX.build = function (step) {
    const it = F.item(step.id), low = (w) => w.charAt(0).toLowerCase() + w.slice(1);
    const words = F.words(it.pt).map((w, i) => (i === 0 ? low(w) : w));
    const extra = [];
    const have = new Set(words.map((w) => F.norm(w, true)));
    for (const s of F.shuffle(distractors(step.id, 6, "pt"))) {
      for (const [i, w] of F.words(s).entries()) { const k = F.norm(w, true); if (!have.has(k)) { have.add(k); extra.push(i === 0 ? low(w) : w); break; } }
      if (extra.length >= Math.min(3, Math.max(2, Math.ceil(words.length / 2)))) break;
    }
    const tiles = F.shuffle(words.concat(extra)).map((w, i) => ({ w, i }));
    frame(prompt("Build this sentence in Portuguese", `<div class="en-big">${esc(it.en)}</div>`) +
      `<div class="answer-line" id="line"></div><div class="bank" id="bank">${tiles.map((t) => `<button class="tile" data-t="${t.i}">${esc(t.w)}</button>`).join("")}</div>`);
    const line = $("#line"), bank = $("#bank"), btn = $("#check"), chosen = [];
    const sync = () => {
      line.innerHTML = chosen.map((t) => `<button class="tile" data-c="${t.i}">${esc(t.w)}</button>`).join("");
      bank.querySelectorAll(".tile").forEach((b) => b.classList.toggle("used", chosen.some((c) => c.i === +b.dataset.t)));
      btn.disabled = !chosen.length;
    };
    bank.onclick = (e) => { const b = e.target.closest("[data-t]"); if (!b || b.classList.contains("used") || btn.textContent !== "Check") return; chosen.push(tiles.find((t) => t.i === +b.dataset.t)); sync(); };
    line.onclick = (e) => { const b = e.target.closest("[data-c]"); if (!b || btn.textContent !== "Check") return; chosen.splice(chosen.findIndex((t) => t.i === +b.dataset.c), 1); sync(); };
    btn.onclick = () => {
      if (btn.textContent !== "Check") return;
      const r = F.checkAnswer(chosen.map((t) => t.w).join(" "), it);
      resolve(step, { ok: r.ok, correct: it.pt });
    };
  };

  EX.match = function (step) {
    const ids = step.ids.filter((id) => F.item(id));
    const left = F.shuffle(ids), right = F.shuffle(ids);
    frame(prompt("Tap the matching pairs", `<div class="match"><div>${left.map((id) => `<button class="m" data-side="pt" data-id="${esc(id)}">${esc(F.item(id).pt)}</button>`).join("")}</div>
      <div>${right.map((id) => `<button class="m" data-side="en" data-id="${esc(id)}">${esc(F.item(id).en)}</button>`).join("")}</div></div>`));
    let sel = null, matched = 0, misses = 0;
    overlay.querySelectorAll(".m").forEach((b) => (b.onclick = () => {
      if (b.classList.contains("ok")) return;
      if (b.dataset.side === "pt" && listenOn()) F.say(F.item(b.dataset.id).pt);
      if (!sel || sel.dataset.side === b.dataset.side) { overlay.querySelectorAll(".m.sel").forEach((x) => x.classList.remove("sel")); sel = b; b.classList.add("sel"); return; }
      if (sel.dataset.id === b.dataset.id) {
        [sel, b].forEach((x) => { x.classList.remove("sel"); x.classList.add("ok"); x.disabled = true; });
        matched++;
        if (matched === ids.length) resolve(step, { ok: misses <= 1, tip: misses ? misses + " mix-up" + (misses > 1 ? "s" : "") : "", noRetry: true, sayAfter: false, correct: "All pairs matched" });
      } else {
        misses++;
        [sel, b].forEach((x) => { x.classList.add("bad"); setTimeout(() => x.classList.remove("bad", "sel"), 450); });
      }
      sel = null;
    }));
  };

  EX.speak = function (step) {
    const it = F.item(step.id);
    frame(prompt("Say this out loud", `<div class="pt-big">${esc(it.pt)} ${audioBtn(it.pt)}</div><div class="en">${esc(it.en)}</div>
      ${it.hint ? `<div class="hint">🗣 ${esc(it.hint)}</div>` : ""}
      <button class="mic" id="mic">🎙️<span>Tap and speak</span></button><div class="heard" id="heard"></div>`),
      { skip: step.force ? "Skip" : "Can't speak now" });
    const mic = $("#mic"), heard = $("#heard"), btn = $("#check");
    btn.textContent = "Check";
    $("#skip").onclick = () => {
      if (!step.force) { F.S.speakPausedUntil = Date.now() + 15 * 60000; F.save(); toast("Speaking paused for 15 minutes"); }
      F.stopListening(); session.i++; session.done++; nextStep();
    };
    mic.onclick = async () => {
      if (mic.classList.contains("on")) return F.stopListening();
      mic.classList.add("on"); mic.querySelector("span").textContent = "Listening…"; heard.textContent = "";
      let alts = [];
      try { alts = await F.listen(); }
      catch (e) { F.log("warn", "Speech recognition:", e.message); mic.classList.remove("on"); mic.querySelector("span").textContent = "Tap and speak"; heard.textContent = e.message === "not-allowed" ? "Microphone blocked. Allow it in the browser's address bar." : "Didn't catch that. Try again."; return; }
      mic.classList.remove("on"); mic.querySelector("span").textContent = "Tap to try again";
      if (!alts.length) { heard.textContent = "Didn't hear anything. Try again."; return; }
      const target = F.norm(it.pt);
      const best = alts.map((a) => ({ a, s: F.similarity(F.norm(a), target) })).sort((x, y) => y.s - x.s)[0];
      heard.innerHTML = `Heard: <b>${esc(best.a)}</b>`;
      if (best.s >= 0.75) resolve(step, { ok: true, tip: best.s < 0.95 ? "Close enough. Keep practicing the sounds." : "", sayAfter: false, noRetry: true });
      else { btn.disabled = false; btn.textContent = "Check"; btn.onclick = () => resolve(step, { ok: false, correct: it.pt, tip: "Listen and try it again later.", noRetry: true }); }
    };
  };

  /* keyboard: 1-4 picks options, Enter = check/continue */
  document.addEventListener("keydown", (e) => {
    if (!session || !overlay.classList.contains("open")) return;
    if (document.activeElement && document.activeElement.tagName === "TEXTAREA") return;
    if (/^[1-4]$/.test(e.key)) { const o = overlay.querySelectorAll(".opt")[+e.key - 1]; if (o) o.click(); }
    if (e.key === "Enter") { const b = $("#check"); if (b && !b.disabled && document.activeElement !== b) { e.preventDefault(); b.click(); } }
    if (e.key === "Escape") quitSession();
  });

  /* ---------- boot ---------- */
  F.load(); F.buildCourse();
  F.onVoices = () => { if (!session && (tab === "settings" || tab === "learn") && F.S.profile.onboarded) render(); };
  window.addEventListener("hashchange", checkHash);
  checkWebVersion();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkWebVersion(); });
  if (!F.S.profile.onboarded) onboarding();
  else { if (isTutor()) tab = "lety"; render(); checkHash(); }
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(() => {});
})();

/* Deck engine (from the RL_CAR deck): 1920x1080 stage, step-based builds, notes, timer, menu.
   Slides register with Deck.slide({ id, mount, enter, step, leave }); a slide has as many
   steps (clicks) as it has lines in window.NOTES[id]. Videos inside a slide play only while
   it is shown. */
(function () {
  'use strict';

  const W = 1920, H = 1080;
  const SPEAKERS = [{ first: 'Groupe' }];
  // [slide id, speaker index, short title for the menu, part shown in the slide header,
  //  annex label]. Annexes (A1-A8) come after "Merci" and are shown only if the jury asks:
  // they are left out of the slide count, the progress line and the 15-min talk.
  const ORDER = [
    ['title', 0, 'Titre', ''],
    ['model', 0, 'Le modèle', 'Le modèle'],
    ['validation', 0, 'Théorie vs simulation', 'Validation'],
    ['q1', 0, 'Q1 · Stabilité', 'Q1 · Waterfall sans limite'],
    ['need', 0, 'Le besoin', 'Le besoin'],
    ['q2', 0, 'Q2 · Files de 10 places', 'Q2 · Waterfall avec limites'],
    ['sizing', 0, 'Dimensionner K', 'Dimensionnement'],
    ['backup', 0, 'Backup', 'Q3 · Backup'],
    ['channels', 0, 'ING / PREPA', 'Q4 · Channels and dams'],
    ['gains', 0, 'Ce que la direction gagne', 'Ce que la direction gagne'],
    ['end', 0, 'Merci', ''],
    ['a1-summary', 0, 'A1 · Tableau récapitulatif', 'Annexe A1 · Tableau récapitulatif', 'A1'],
    ['a2-reco', 0, 'A2 · Recommandation', 'Annexe A2 · Recommandation', 'A2'],
    ['a3-method', 0, 'A3 · Démarche', 'Annexe A3 · Démarche', 'A3'],
    ['a4-steps', 0, 'A4 · Étapes du projet', 'Annexe A4 · Étapes du projet', 'A4'],
    ['a5-hyp', 0, 'A5 · Hypothèses', 'Annexe A5 · Hypothèses du modèle', 'A5'],
    ['a6-findings', 0, 'A6 · Trouvailles', 'Annexe A6 · Nos trouvailles', 'A6'],
    ['a7-stats', 0, 'A7 · Méthode statistique', 'Annexe A7 · Méthode statistique', 'A7'],
    ['a8-limits', 0, 'A8 · Limites', 'Annexe A8 · Limites et prochaines étapes', 'A8'],
  ];
  const MAIN = ORDER.filter(o => !o[4]).length;   // slides of the talk (1-11, "Merci" last)
  const N_ANNEX = ORDER.length - MAIN;
  const TOTAL_TARGET = 15 * 60;   // seconds: 15 min of talk, slides 1-MAIN only
  const SPEAKER_TARGET = 15 * 60; // one voice for the whole talk

  const TOKENS = (() => {
    const cs = getComputedStyle(document.documentElement);
    const v = n => cs.getPropertyValue(n).trim();
    return {
      bg: v('--bg'), ink: v('--ink'), ink2: v('--ink-2'), mute: v('--mute'), line: v('--line'),
      soft: v('--soft'), accent: v('--accent'), accentSoft: v('--accent-soft'),
      danger: v('--danger'), dangerSoft: v('--danger-soft'), warn: v('--warn'), warnSoft: v('--warn-soft'),
    };
  })();

  const params = new URLSearchParams(location.search);
  const SHOT = params.has('shot');
  let reduced = false;
  try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* ignore */ }
  const DPR = SHOT ? 1 : Math.min(2, window.devicePixelRatio || 1);

  const defs = Object.create(null);
  const recs = [];
  let stage, viewport, chrome, cur = -1, step = 0, started = false;

  const Deck = window.Deck = {
    W: W, H: H, SPEAKERS: SPEAKERS, ORDER: ORDER.map(o => o[0]), MAIN: MAIN, TOKENS: TOKENS, SHOT: SHOT,
    slide(def) { defs[def.id] = def; },
    boot: boot,
    go: (i, s) => go(i, s || 0, 0),
    next: next,
    prev: prev,
    get index() { return cur; },
    get step() { return step; },
  };

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  // ---------- per-slide API ----------
  function makeApi(rec) {
    return {
      id: rec.id, root: rec.root, W: W, H: H, TOKENS: TOKENS, gsap: window.gsap,
      reduced: reduced, shot: SHOT, dpr: DPR,
      get active() { return rec.active; },
      get step() { return rec.step; },
      /** Per-frame callback fn(timeSeconds, dtSeconds), only while this slide is active. */
      raf(fn) { rec.loops.add(fn); return () => rec.loops.delete(fn); },
      /** A fresh gsap timeline for this step; kills the previous step's timeline. */
      tl(opts) { if (rec.tl) rec.tl.kill(); rec.tl = window.gsap.timeline(opts || {}); return rec.tl; },
      /** Canvas of w x h stage px with a crisp backing store; ctx draws in stage px. */
      canvas(w, h, cls) {
        const c = el('canvas', cls || '');
        c.width = Math.round(w * DPR);
        c.height = Math.round(h * DPR);
        c.style.width = w + 'px';
        c.style.height = h + 'px';
        const ctx = c.getContext('2d');
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        return { canvas: c, ctx: ctx };
      },
    };
  }

  function stepsFor(id, def) {
    const n = (window.NOTES && window.NOTES[id]) ? window.NOTES[id].length : 1;
    return Math.max(1, def && def.steps ? def.steps : n);
  }

  function buildSlides() {
    ORDER.forEach(([id, speaker, short, part, annex], i) => {
      const def = defs[id] || null;
      const root = el('section', 'slide');
      root.id = 's-' + id;
      root.dataset.speaker = speaker;
      stage.appendChild(root);
      const rec = { id: id, i: i, speaker: speaker, short: short, annex: annex || null, def: def, root: root, steps: stepsFor(id, def), step: 0, active: false, loops: new Set(), tl: null };
      rec.api = makeApi(rec);
      recs.push(rec);
      if (!def) {
        root.innerHTML = '<h2 class="headline">' + short + '</h2>';
      } else {
        try { def.mount && def.mount(root, rec.api); } catch (err) { fail(rec, err); }
      }
      if (annex) root.classList.add('is-annex');
      const num = annex ? annex + ' / A' + N_ANNEX : (i + 1) + ' / ' + MAIN;
      if (part) root.appendChild(el('div', 'slide-part', '<span>' + part + '</span><span>' + num + '</span>'));
    });
  }

  function fail(rec, err) {
    console.error('[deck] slide ' + rec.id + ' failed:', err);
    const box = el('div', 'err');
    box.textContent = 'Slide "' + rec.id + '" failed: ' + (err && err.stack ? err.stack : err);
    rec.root.appendChild(box);
  }

  function call(rec, fn, args) {
    if (!rec.def || typeof rec.def[fn] !== 'function') return;
    try { rec.def[fn].apply(rec.def, args); } catch (err) { fail(rec, err); }
  }

  function applyFragments(rec, s) {
    rec.root.querySelectorAll('[data-step]').forEach(e => e.classList.toggle('is-on', s >= +e.dataset.step));
    rec.root.querySelectorAll('[data-step-only]').forEach(e => e.classList.toggle('is-on', s === +e.dataset.stepOnly));
    rec.root.querySelectorAll('[data-step-until]').forEach(e => e.classList.toggle('is-off', s > +e.dataset.stepUntil));
  }

  function setStep(s, dir) {
    const rec = recs[cur];
    s = Math.max(0, Math.min(rec.steps - 1, s));
    step = s;
    rec.step = s;
    if (dir === 0) rec.root.classList.add('jump');
    applyFragments(rec, s);
    call(rec, 'step', [rec.root, s, dir, rec.api]);
    if (dir === 0) { void rec.root.offsetWidth; requestAnimationFrame(() => rec.root.classList.remove('jump')); }
    updateChrome();
    updateNotes();
    syncHash();
  }

  function videos(rec, play) {
    rec.root.querySelectorAll('video').forEach(v => {
      if (play && v.dataset.autoplay !== undefined) {
        if (v.dataset.restart !== undefined) { try { v.currentTime = 0; } catch (e) { /* not loaded */ } }
        const p = v.play(); if (p && p.catch) p.catch(() => {});
      } else if (!play) v.pause();
    });
  }

  function go(i, s, dir) {
    i = Math.max(0, Math.min(recs.length - 1, i));
    const prevRec = recs[cur];
    if (prevRec && cur !== i) {
      prevRec.active = false;
      prevRec.root.classList.remove('is-active');
      if (prevRec.tl) { prevRec.tl.progress(1); prevRec.tl.kill(); prevRec.tl = null; }
      videos(prevRec, false);
      call(prevRec, 'leave', [prevRec.root, prevRec.api]);
    }
    const changedSpeaker = !prevRec || prevRec.speaker !== recs[i].speaker;
    cur = i;
    const rec = recs[i];
    if (!rec.active) {
      rec.active = true;
      rec.root.classList.add('is-active');
      videos(rec, true);
      call(rec, 'enter', [rec.root, rec.api]);
    }
    if (changedSpeaker) timerSpeakerReset();
    setStep(s, dir);
  }

  function next() {
    const rec = recs[cur];
    if (step < rec.steps - 1) setStep(step + 1, 1);
    else if (cur < recs.length - 1) go(cur + 1, 0, 1);
  }
  function prev() {
    if (step > 0) setStep(step - 1, -1);
    else if (cur > 0) go(cur - 1, recs[cur - 1].steps - 1, 0);
  }

  // ---------- main loop ----------
  let last = 0;
  function frame(now) {
    const t = now / 1000;
    const dt = last ? Math.min(0.1, t - last) : 0;
    last = t;
    const rec = recs[cur];
    if (rec && rec.active) {
      rec.loops.forEach(fn => { try { fn(t, dt); } catch (err) { rec.loops.delete(fn); fail(rec, err); } });
    }
    tickTimer();
    requestAnimationFrame(frame);
  }

  // ---------- layout ----------
  function fit() {
    const box = viewport.firstElementChild;
    const vw = box.clientWidth, vh = box.clientHeight;
    const s = Math.min(vw / W, vh / H);
    stage.style.transform = 'translate(' + (vw - W * s) / 2 + 'px,' + (vh - H * s) / 2 + 'px) scale(' + s + ')';
  }

  // ---------- chrome ----------
  function buildChrome() {
    chrome = el('div', 'chrome', '<div class="chrome-fill"></div>');
    stage.appendChild(chrome);
    if (SHOT) chrome.classList.add('is-hidden');
  }
  // progress over the talk only: full on "Merci", hidden in the annexes
  function updateChrome() {
    chrome.firstChild.style.width = (Math.min(cur + 1, MAIN) / MAIN * 100) + '%';
    chrome.classList.toggle('is-annex', !!recs[cur].annex);
  }

  // ---------- notes ----------
  let notesBox = null;
  function notesFor(rec) {
    const raw = (window.NOTES && window.NOTES[rec.id]) || [];
    const nextSp = SPEAKERS[rec.speaker + 1];
    return raw.map(s => s.replace(/\{next\}/g, nextSp ? nextSp.first : ''));
  }
  function toggleNotes() {
    if (notesBox) { notesBox.remove(); notesBox = null; return; }
    notesBox = el('div', 'overlay notes');
    document.body.appendChild(notesBox);
    updateNotes();
  }
  function updateNotes() {
    if (!notesBox) return;
    const rec = recs[cur];
    const lines = notesFor(rec);
    notesBox.innerHTML = '<div class="notes-head"><span><b>' + SPEAKERS[rec.speaker].first + '</b> · ' + rec.short + '</span><span>clic ' + (step + 1) + ' / ' + rec.steps + '</span></div>' +
      lines.map((l, k) => '<p class="notes-line' + (k === step ? ' is-current' : k < step ? ' is-past' : '') + '">' + l + '</p>').join('');
    const curLine = notesBox.querySelector('.is-current');
    if (curLine) curLine.scrollIntoView({ block: 'nearest' });
  }

  // ---------- timer ----------
  let timerBox = null, tStart = 0, tSpeaker = 0;
  function timerSpeakerReset() { tSpeaker = performance.now(); if (!tStart) tStart = tSpeaker; }
  function fmt(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function toggleTimer() {
    if (timerBox) { timerBox.remove(); timerBox = null; return; }
    timerBox = el('div', 'overlay timer');
    timerBox.innerHTML = '<div class="row"><span>Total</span><span class="total"></span></div><div class="row"><span class="sp"></span><span class="speaker-time"></span></div><div class="bar"><i></i></div><div class="row"><span>R remet à zéro</span><span></span></div>';
    document.body.appendChild(timerBox);
  }
  function tickTimer() {
    if (!timerBox) return;
    const now = performance.now();
    const spT = (now - tSpeaker) / 1000;
    timerBox.querySelector('.total').textContent = fmt((now - tStart) / 1000) + ' / ' + fmt(TOTAL_TARGET);
    timerBox.querySelector('.sp').textContent = SPEAKERS[recs[cur].speaker].first;
    timerBox.querySelector('.speaker-time').textContent = fmt(spT) + ' / ' + fmt(SPEAKER_TARGET);
    timerBox.querySelector('.bar i').style.width = Math.min(100, (spT / SPEAKER_TARGET) * 100) + '%';
    timerBox.classList.toggle('is-late', spT > SPEAKER_TARGET);
  }

  // ---------- menu ----------
  let menuBox = null;
  function toggleMenu() {
    if (menuBox) { menuBox.remove(); menuBox = null; return; }
    menuBox = el('div', 'overlay menu');
    const ol = el('ol');
    recs.forEach(r => {
      const li = el('li');
      const b = el('button', r.i === cur ? 'is-current' : '');
      b.type = 'button';
      b.innerHTML = '<small>' + (r.annex || String(r.i + 1).padStart(2, '0')) + '</small><span>' + r.short + '</span><em>' + SPEAKERS[r.speaker].first + '</em>';
      b.addEventListener('click', ev => { ev.stopPropagation(); toggleMenu(); go(r.i, 0, 0); });
      li.appendChild(b);
      ol.appendChild(li);
    });
    menuBox.appendChild(ol);
    menuBox.addEventListener('click', toggleMenu);
    document.body.appendChild(menuBox);
    const curBtn = menuBox.querySelector('.is-current');
    curBtn && curBtn.focus();
  }

  let blackBox = null;
  function toggleBlack() {
    if (blackBox) { blackBox.remove(); blackBox = null; return; }
    blackBox = el('div', 'overlay blackout');
    blackBox.addEventListener('click', toggleBlack);
    document.body.appendChild(blackBox);
  }
  function toggleFullscreen() {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(() => {});
    } catch (e) { /* not available */ }
  }

  // ---------- hash ----------
  function syncHash() {
    if (SHOT || !started) return;
    const id = recs[cur].id + (step ? '--' + step : '');
    try { history.replaceState(null, '', '#' + id); } catch (e) { /* sandboxed */ }
  }
  function parseHash() {
    const m = (location.hash || '').replace(/^#/, '').match(/^([A-Za-z0-9-]+?)(?:--(\d+))?$/);
    if (!m) return null;
    const i = recs.findIndex(r => r.id === m[1]);
    if (i < 0) return null;
    return { i: i, s: m[2] ? +m[2] : 0 };
  }

  // ---------- input ----------
  function onKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (menuBox && k !== 'Escape' && k !== 'o' && k !== 'O') return;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); prev(); }
    else if (k === 'Home') go(0, 0, 0);
    else if (k === 'End') go(MAIN - 1, 0, 0);   // "Merci"; the annexes follow it
    else if (k === 'n' || k === 'N') toggleNotes();
    else if (k === 't' || k === 'T') toggleTimer();
    else if (k === 'r' || k === 'R') { tStart = performance.now(); tSpeaker = tStart; }
    else if (k === 'f' || k === 'F') toggleFullscreen();
    else if (k === 'h' || k === 'H') chrome.classList.toggle('is-hidden');
    else if (k === 'b' || k === 'B' || k === '.') toggleBlack();
    else if (k === 'o' || k === 'O' || k === 'Escape') { if (k !== 'Escape' || menuBox) toggleMenu(); }
    hideHint();
  }
  function onClick(e) {
    if (e.target.closest('a, button, input, select, textarea, [data-interactive]')) return;
    const r = stage.getBoundingClientRect();
    if (e.clientX < r.left + r.width * 0.25) prev(); else next();
    hideHint();
  }
  let touchX = null;
  function onTouchStart(e) { touchX = e.touches[0].clientX; }
  function onTouchEnd(e) {
    if (touchX == null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 40) { e.preventDefault(); dx < 0 ? next() : prev(); }
  }

  let hint = null;
  function showHint() {
    if (SHOT) return;
    hint = el('div', 'overlay hint', '<kbd>→</kbd> suivant · <kbd>←</kbd> retour · <kbd>F</kbd> plein écran · <kbd>N</kbd> notes · <kbd>T</kbd> minuteur · <kbd>O</kbd> slides');
    document.body.appendChild(hint);
    setTimeout(hideHint, 6000);
  }
  function hideHint() { if (hint) { hint.classList.add('is-gone'); const h = hint; hint = null; setTimeout(() => h.remove(), 900); } }

  // ---------- boot ----------
  function boot() {
    if (SHOT) document.documentElement.classList.add('shot');
    viewport = document.getElementById('viewport');
    stage = document.getElementById('stage');
    const fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    Promise.race([fontsReady, new Promise(r => setTimeout(r, 2500))]).then(start);
  }

  function start() {
    buildSlides();
    buildChrome();
    fit();
    window.addEventListener('resize', fit);
    document.addEventListener('keydown', onKey);
    stage.addEventListener('click', onClick);
    stage.addEventListener('touchstart', onTouchStart, { passive: true });
    stage.addEventListener('touchend', onTouchEnd);
    requestAnimationFrame(frame);
    const h = parseHash();
    if (h) go(h.i, h.s, 0); else go(0, 0, 1);
    started = true;
    showHint();
    window.__deckReady = true;
  }
})();

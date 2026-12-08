/* Small helpers shared by the slides (from the RL_CAR deck): DOM/SVG builders, scales,
   number formatting and tweens, path drawing. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';

  const L = window.L = {
    el(tag, cls, html, parent) {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (html != null) e.innerHTML = html;
      if (parent) parent.appendChild(e);
      return e;
    },
    /** Absolutely placed element at x, y (stage px), optional width. */
    at(tag, cls, html, parent, x, y, w) {
      const e = L.el(tag, cls, html, parent);
      e.style.position = 'absolute';
      e.style.left = x + 'px';
      e.style.top = y + 'px';
      if (w != null) e.style.width = w + 'px';
      return e;
    },
    svg(tag, attrs, parent) {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(e);
      return e;
    },
    /** Full-stage SVG layer with an arrow marker #<id>-head. */
    layer(root, id, cls) {
      const s = L.svg('svg', { class: 'layer ' + (cls || ''), viewBox: '0 0 1920 1080' }, root);
      const defs = L.svg('defs', {}, s);
      const mk = L.svg('marker', { id: id + '-head', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 14, markerHeight: 14, markerUnits: 'userSpaceOnUse', orient: 'auto' }, defs);
      L.svg('path', { d: 'M1,1 L9,5 L1,9', class: 'arrow-head' }, mk);
      return s;
    },
    arrow(parent, d, id, cls) {
      return L.svg('path', { d: d, class: 'arrow ' + (cls || ''), 'marker-end': 'url(#' + id + '-head)' }, parent);
    },
    scale(d0, d1, r0, r1) { return v => r0 + (v - d0) / (d1 - d0) * (r1 - r0); },
    fmt(v, dec) { return v.toFixed(dec || 0).replace('.', ','); },
    /** An integer with thin-space thousands: 2 642, 135 000. */
    int(v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009'); },
    /** A share (0-1) as a French percentage with sensible precision: 29 %, 6,6 %, 0,30 %, 0. */
    pct(v) {
      const p = v * 100;
      if (p === 0) return '0';
      if (p >= 10) return Math.round(p) + '\u202f%';
      if (p >= 1) return L.fmt(p, 1) + '\u202f%';
      if (p >= 0.01) return L.fmt(p, 2) + '\u202f%';
      return '&lt;\u202f0,01\u202f%';
    },
    /** Tween the number shown in `e` from `from` to `to` on timeline `tl` at `at`. */
    count(tl, e, from, to, at, dur, dec, suffix) {
      const o = { v: from };
      e.textContent = L.fmt(from, dec) + (suffix || '');
      tl.to(o, { v: to, duration: dur || 1.2, ease: 'power2.out', onUpdate: () => { e.textContent = L.fmt(o.v, dec) + (suffix || ''); } }, at);
    },
    /** Prepare a path for drawing with stroke-dashoffset; returns its length. */
    prep(path) {
      const len = path.getTotalLength();
      path.style.strokeDasharray = len + ' ' + len;
      path.style.strokeDashoffset = len;
      // the dash hides the stroke but not an arrow head: take it off until the path is drawn
      const mk = path.getAttribute('marker-end');
      if (mk) { path.dataset.marker = mk; path.removeAttribute('marker-end'); }
      return len;
    },
    draw(tl, path, at, dur, ease) {
      const len = L.prep(path);
      tl.to(path, { strokeDashoffset: 0, duration: dur || 1, ease: ease || 'power2.inOut', onComplete: () => L.shown(path) }, at);
      return len;
    },
    shown(path) {
      path.style.strokeDashoffset = 0;
      if (path.dataset.marker) path.setAttribute('marker-end', path.dataset.marker);
    },
    /** Polyline 'M x,y L ...' from points. */
    poly(pts) { return pts.map((p, k) => (k ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '); },
    /** Fit points [[x,y]] into a box (x, y, w, h), keeping proportions; flipY for maths frames. */
    fit(pts, box, flipY) {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      pts.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      const s = Math.min(box.w / (x1 - x0), box.h / (y1 - y0));
      const ox = box.x + (box.w - (x1 - x0) * s) / 2, oy = box.y + (box.h - (y1 - y0) * s) / 2;
      const f = p => [ox + (p[0] - x0) * s, flipY ? oy + (y1 - p[1]) * s : oy + (p[1] - y0) * s];
      f.s = s;
      return f;
    },
    /** Proof band under a management message: a row of [label, html] cells (model, load,
        sample, verdict), placed at y on the 1640-px content width. */
    proof(root, items, y, h) {
      const box = L.at('div', 'proof', '<p class="pf-tag">Preuve</p>' + items.map(([k, v]) => '<div class="pf-cell"><p class="pf-k">' + k + '</p><p class="pf-v">' + v + '</p></div>').join(''), root, 140, y, 1640);
      box.style.gridTemplateColumns = 'auto ' + items.map(() => 'minmax(0, 1fr)').join(' ');
      if (h) box.style.height = h + 'px';
      return box;
    },
    /** A looping muted video, or an image. */
    video(src, parent, x, y, w, h, cls) {
      const v = L.at('video', 'media ' + (cls || ''), null, parent, x, y, w);
      v.style.height = h + 'px';
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.dataset.autoplay = '';
      v.src = src;
      return v;
    },
    image(src, parent, x, y, w, h, cls) {
      const i = L.at('img', 'media ' + (cls || ''), null, parent, x, y, w);
      i.style.height = h + 'px';
      i.alt = '';
      i.src = src;
      return i;
    },
  };
})();

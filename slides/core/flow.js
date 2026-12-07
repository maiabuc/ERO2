/* A live miniature of the moulinette: tags arrive (Poisson), wait in the execution queue,
   run on K test servers, wait in the send queue, then go through the single send server.
   It is a small event-driven simulation of the same model as qsim, drawn in SVG; finite
   queues lose tags in red (refused before the run, blank page after it).

   Flow(root, api, g, p): g = geometry in stage px { cy, src, q1: [x0, x1], srv, q2: [x0, x1],
   snd, out, drop }, p = parameters { lam, K, mu, muSend, ks, kf, speed }. Returns { svg }. */
(function () {
  'use strict';

  const R = 11, GAP = 27, SRV = 58, SRV_DY = 72;

  window.Flow = function (root, api, g, p) {
    const s = L.svg('svg', { class: 'layer flow', viewBox: '0 0 1920 1080' }, root);
    const K = p.K;
    const srvY = k => g.cy + (k - (K - 1) / 2) * SRV_DY;
    const qh = 52;

    // static drawing: the two queues and the servers
    L.svg('path', { d: 'M' + (g.src + 24) + ',' + g.cy + ' H' + g.q1[0], class: 'fl-wire' }, s);
    L.svg('rect', { x: g.q1[0], y: g.cy - qh / 2, width: g.q1[1] - g.q1[0], height: qh, rx: 10, class: 'fl-queue' }, s);
    L.svg('rect', { x: g.q2[0], y: g.cy - qh / 2, width: g.q2[1] - g.q2[0], height: qh, rx: 10, class: 'fl-queue' }, s);
    for (let k = 0; k < K; k++) {
      L.svg('path', { d: 'M' + g.q1[1] + ',' + g.cy + ' C' + (g.q1[1] + 30) + ',' + g.cy + ' ' + (g.srv - SRV / 2 - 30) + ',' + srvY(k) + ' ' + (g.srv - SRV / 2) + ',' + srvY(k), class: 'fl-wire' }, s);
      L.svg('path', { d: 'M' + (g.srv + SRV / 2) + ',' + srvY(k) + ' C' + (g.srv + SRV / 2 + 30) + ',' + srvY(k) + ' ' + (g.q2[0] - 30) + ',' + g.cy + ' ' + g.q2[0] + ',' + g.cy, class: 'fl-wire' }, s);
      L.svg('rect', { x: g.srv - SRV / 2, y: srvY(k) - SRV / 2, width: SRV, height: SRV, rx: 10, class: 'fl-server' }, s);
    }
    L.svg('path', { d: 'M' + g.q2[1] + ',' + g.cy + ' H' + (g.snd - SRV / 2), class: 'fl-wire' }, s);
    L.svg('rect', { x: g.snd - SRV / 2, y: g.cy - SRV / 2, width: SRV, height: SRV, rx: 10, class: 'fl-server is-send' }, s);
    L.svg('path', { d: 'M' + (g.snd + SRV / 2) + ',' + g.cy + ' H' + g.out, class: 'fl-wire' }, s);
    const dots = L.svg('g', {}, s);

    // ---------- the simulation ----------
    const exp = rate => -Math.log(1 - Math.random()) / rate;
    const cap1 = Math.max(1, Math.floor((g.q1[1] - g.q1[0] - 8) / GAP));
    const cap2 = Math.max(1, Math.floor((g.q2[1] - g.q2[0] - 8) / GAP));
    let t = 0, nextArr = exp(p.lam);
    const q1 = [], q2 = [], srv = new Array(K).fill(null), live = new Set();
    let snd = null;

    function tag() {
      const c = L.svg('circle', { r: R, cx: 0, cy: 0, class: 'fl-tag' }, dots);
      const o = { el: c, x: g.src, y: g.cy, tx: g.src, ty: g.cy, die: 0, end: 0 };
      live.add(o);
      return o;
    }
    function lose(o, cls) {
      o.el.classList.add(cls);
      o.ty = g.cy + (g.drop || 170);
      o.die = t + 1.6;
    }
    function startRun(o, k) { srv[k] = o; o.end = t + exp(p.mu); o.tx = g.srv; o.ty = srvY(k); o.el.classList.add('is-run'); }
    function startSend(o) { snd = o; o.end = t + exp(p.muSend); o.tx = g.snd; o.ty = g.cy; }
    function toSend(o) {
      o.el.classList.remove('is-run');
      if (!snd && !q2.length) startSend(o);
      else if (q2.length >= p.kf) { o.tx = g.q2[0] - 10; lose(o, 'is-blank'); }
      else q2.push(o);
    }
    function arrive() {
      const o = tag();
      o.x = g.src - 30;
      const free = srv.indexOf(null);
      if (free >= 0 && !q1.length) startRun(o, free);
      else if (q1.length >= p.ks) { o.tx = g.q1[0] - 10; lose(o, 'is-refused'); }
      else q1.push(o);
    }
    function sim(T) {
      for (;;) {
        let ev = nextArr, kind = 'a', who = -1;
        srv.forEach((o, k) => { if (o && o.end < ev) { ev = o.end; kind = 's'; who = k; } });
        if (snd && snd.end < ev) { ev = snd.end; kind = 'f'; }
        if (ev > T) break;
        t = ev;
        if (kind === 'a') { arrive(); nextArr = t + exp(p.lam); }
        else if (kind === 's') {
          const o = srv[who]; srv[who] = null;
          toSend(o);
          if (q1.length) startRun(q1.shift(), who);
        } else {
          const o = snd; snd = null;
          o.el.classList.add('is-done'); o.tx = g.out + 40; o.die = t + 0.8;
          if (q2.length) startSend(q2.shift());
        }
      }
      t = T;
      // targets of the waiting tags: packed against the end of their queue
      q1.forEach((o, i) => { o.tx = g.q1[1] - 4 - R - i * GAP; o.ty = g.cy; o.el.style.opacity = i < cap1 ? 1 : 0; });
      q2.forEach((o, i) => { o.tx = g.q2[1] - 4 - R - i * GAP; o.ty = g.cy; o.el.style.opacity = i < cap2 ? 1 : 0; });
    }
    function place(snap, dt) {
      const a = snap ? 1 : Math.min(1, dt * 9);
      live.forEach(o => {
        o.x += (o.tx - o.x) * a;
        o.y += (o.ty - o.y) * a;
        o.el.setAttribute('cx', o.x.toFixed(1));
        o.el.setAttribute('cy', o.y.toFixed(1));
        if (o.die && t > o.die) { o.el.remove(); live.delete(o); }
        else if (o.die) o.el.style.opacity = Math.max(0, Math.min(1, (o.die - t) / 0.6));
      });
    }

    sim(8);            // start with a system already running
    place(true, 0);
    api.raf((now, dt) => { sim(t + dt * p.speed); place(false, dt); });
    return { svg: s };
  };
})();

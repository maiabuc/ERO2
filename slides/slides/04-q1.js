/* 04 · Q1 (E1): size of the two queues over time, one panel per case (stable, test servers
   overloaded, send server overloaded), one click each; then the rule. */
(function () {
  'use strict';
  const PW = 500, PH = 340, PX = [140, 710, 1280], PY = 420;
  const CASES = [
    ['stable', 'Cas stable'],
    ['exec_overload', 'Serveurs de test surchargés'],
    ['send_overload', 'Serveur d\'envoi surchargé'],
  ];

  function nice(v) {
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const m = v / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
  }

  Deck.slide({
    id: 'q1',
    mount(root, api) {
      const E = window.DATA.e1;
      root.innerHTML = '<h2 class="headline">Q1 · Avec des files infinies, quel étage sature ?</h2>';
      L.at('p', 'q1-model', 'Files infinies : M/M/4 → M/M/1, stable si <span class="math">ρ<sub>exec</sub></span> &lt; 1 et <span class="math">ρ<sub>send</sub></span> &lt; 1', root, 140, 216, 1100);
      L.at('div', 'q1-leg', '<span><i class="is-exec"></i>file d\'exécution</span><span><i class="is-send"></i>file d\'envoi</span>', root, 1240, 222, 540);

      this.panels = CASES.map(([key, title], k) => {
        const C = E.cases[key];
        const wrap = L.at('div', 'q1-panel', '', root, 0, 0);
        wrap.dataset.step = k;
        const x0 = PX[k] + 70, x1 = PX[k] + PW, y0 = PY + PH, y1 = PY;
        const top = nice(Math.max(C.peak.exec, C.peak.send) * 1.05);
        const sx = L.scale(0, E.horizon, x0, x1), sy = L.scale(0, top, y0, y1);
        const over = C.rhoExec > 1 ? 'exec' : C.rhoSend > 1 ? 'send' : null;
        L.at('p', 'q1-title' + (over ? ' danger' : ''), title, wrap, PX[k], 285, PW);
        L.at('p', 'q1-rho num', '<span class="math">ρ<sub>exec</sub></span> = ' + L.fmt(C.rhoExec, 2).replace(/0$/, '') + ' · <span class="math">ρ<sub>send</sub></span> = ' + L.fmt(C.rhoSend, 2).replace(/0$/, ''), wrap, PX[k], 330, PW);
        const s = L.layer(wrap, 'q1' + k);
        [0, top / 2, top].forEach(v => {
          L.svg('line', { x1: x0, x2: x1, y1: sy(v), y2: sy(v), class: 'grid' }, s);
          L.at('p', 'tick right num', L.int(v), wrap, x0 - 100, sy(v) - 16, 88);
        });
        [0, 1500, 3000].forEach(v => L.at('p', 'tick center num', L.int(v), wrap, sx(v) - 50, y0 + 10, 100));
        L.at('p', 'q1-unit', 'tags en attente', wrap, PX[k], PY - 46, PW);
        L.at('p', 'q1-unit center', 'temps', wrap, x0, y0 + 42, x1 - x0);
        const line = q => L.svg('path', { d: L.poly(C.series[q].map(([t, n]) => [sx(t), sy(n)])), class: 'q1-line is-' + q }, s);
        const lines = [line('exec'), line('send')];
        let note;
        if (!over) note = 'Les deux files reviennent à zéro (pics : <b>' + C.peak.exec + '</b> et <b>' + C.peak.send + '</b>).';
        else {
          const drift = over === 'exec' ? C.lam - E.K * 1 : C.lam - C.muSend;
          const name = over === 'exec' ? 'File d\'exécution' : 'File d\'envoi';
          const law = over === 'exec' ? 'λ − K μ<sub>s</sub>' : 'λ − μ<sub>f</sub>';
          note = name + ' : <b class="danger">' + L.int(C.last[over]) + '</b> tags à la fin. Dérive prévue <span class="math">' + law + '</span> = ' + L.fmt(drift, 1) + ', soit ' + L.int(drift * E.horizon) + '.';
        }
        L.at('p', 'q1-note', note, wrap, PX[k], y0 + 96, PW);
        return lines;
      });
    },
    step(root, i, dir, api) {
      const quick = dir !== 1 || api.reduced;
      const tl = api.tl();
      this.panels.forEach((lines, k) => {
        if (k > i) return;
        if (quick || k < i) lines.forEach(p => { L.prep(p); L.shown(p); });
        else lines.forEach((p, j) => L.draw(tl, p, 0.3 + j * 0.15, 1.6, 'power1.inOut'));
      });
    },
  });
})();

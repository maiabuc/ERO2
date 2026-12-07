/* 06 · Q2 (E2 part D): ks x kf at fixed K, two heatmaps. Left: refused tags / submitted
   tags; right: blank pages / finished corrections. Click 2 switches from the case where the
   test servers are near saturation to the case where the send server is, and outlines the
   kf = 20 column, where a larger ks gives more blank pages. */
(function () {
  'use strict';
  const C = 72, N = 6, GY = 350, GX = [380, 1200];
  const CASE_TXT = {
    exec_bound: 'Cas 1 : tests proches de la saturation',
    send_bound: 'Cas 2 : envoi proche de la saturation',
  };

  function tint(v) {
    const t = Math.min(1, Math.sqrt(v / 0.5));
    // white to --danger (#D7263D)
    const mix = (a, b) => Math.round(a + (b - a) * t);
    return { fill: 'rgb(' + mix(255, 215) + ',' + mix(255, 38) + ',' + mix(255, 61) + ')', dark: t > 0.62 };
  }

  Deck.slide({
    id: 'q2',
    mount(root, api) {
      const E0 = window.DATA.e2;
      root.innerHTML = '<h2 class="headline">Q2 · Avec des files limitées, quelle file agrandir ?</h2>';
      this.cells = [[], []];
      ['Tags refusés / tags soumis', 'Pages blanches / corrections terminées'].forEach((title, g) => {
        const wrap = L.at('div', 'q2-grid', '', root, 0, 0);
        if (g === 1) wrap.dataset.step = 1;
        const x0 = GX[g];
        L.at('p', 'q2-title', title, wrap, x0 - 110, 238, 700);
        L.at('p', 'tick', '<span class="math">k<sub>f</sub></span> →', wrap, x0 - 80, GY - 44, 80);
        L.at('p', 'tick', '<span class="math">k<sub>s</sub></span> ↓', wrap, x0 - 100, GY - 6, 80);
        E0.kf.forEach((v, j) => L.at('p', 'tick center num', v, wrap, x0 + j * C, GY - 44, C));
        E0.ks.forEach((v, i) => L.at('p', 'tick right num', v, wrap, x0 - 70, GY + i * C + C / 2 - 16, 56));
        for (let i = 0; i < N; i++) {
          for (let j = 0; j < N; j++) {
            const cell = L.at('div', 'q2-cell num', '', wrap, x0 + j * C, GY + i * C, C);
            cell.style.height = C + 'px';
            this.cells[g].push(cell);
          }
        }
      });
      // outline of the kf = 20 column in the blank-page grid, shown with case 2 (layer drawn above the cells)
      const s = L.layer(root, 'q2');
      const col = L.svg('rect', { x: GX[1] + (N - 1) * C - 3, y: GY - 3, width: C + 6, height: N * C + 6, rx: 6, class: 'q2-col' }, s);
      col.dataset.step = 2;
      this.cap = L.at('p', 'q2-case', '', root, 140, GY + N * C + 22, 1640);
      const E = window.DATA.e2, D1 = E.cases.exec_bound;
      const KS = window.DATA.e5.ks, KF = window.DATA.e5.kf, ksMax = E.ks[E.ks.length - 1];
      const keep = D1.grid.find(r => r[0] === KS && r[1] === KF), wide = D1.grid.find(r => r[0] === ksMax && r[1] === KF);
      const co = L.at('div', 'callout is-accent', '<div class="callout-h">À retenir</div><div class="callout-b">Trop de refus : augmenter <span class="math">k<sub>s</sub></span>. Trop de pages blanches : augmenter <span class="math">k<sub>f</sub></span>, et ne pas grossir <span class="math">k<sub>s</sub></span> si l\'envoi ne suit pas. ' +
        'Retenu pour la suite : <b><span class="math">k<sub>s</sub></span> = ' + KS + ', <span class="math">k<sub>f</sub></span> = ' + KF + '</b> (cas 1 : p95 ' + L.fmt(keep[4], 2) + ' min, contre ' + L.fmt(wide[4], 2) + ' avec <span class="math">k<sub>s</sub></span> = ' + ksMax + ').</div>', root, 140, 862, 1640);
      co.dataset.step = 3;
    },
    show(key) {
      const E = window.DATA.e2, D = E.cases[key];
      const at = (ks, kf) => D.grid.find(r => r[0] === ks && r[1] === kf);
      E.ks.forEach((ks, i) => E.kf.forEach((kf, j) => {
        const r = at(ks, kf);
        [r[2], r[3]].forEach((v, g) => {
          const c = this.cells[g][i * N + j], t = tint(v);
          c.innerHTML = L.pct(v).replace(' %', '');
          c.style.background = t.fill;
          c.classList.toggle('is-dark', t.dark);
        });
      }));
      this.cap.innerHTML = '<b>' + CASE_TXT[key] + '</b> · K = ' + E.K + ', λ = ' + L.fmt(D.lam, 1) + ' /min, μ<sub>s</sub> = ' + E.muS + ' /min, μ<sub>f</sub> = ' + L.fmt(D.muSend, 1) + ' /min, <span class="math">ρ<sub>s</sub></span> = ' + L.fmt(D.rhoExec, 2) + ', <span class="math">ρ<sub>f</sub></span> = ' + L.fmt(D.rhoSend, 2) + ' · en %, ' + E.reps + ' rép. × ' + L.int(E.jobs) + ' tags';
    },
    step(root, i) { this.show(i >= 2 ? 'send_bound' : 'exec_bound'); },
  });
})();

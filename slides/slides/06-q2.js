/* 06 · Q2 (E2 part D): ks x kf at fixed K, two heatmaps (cartes de chaleur), rows = ks,
   columns = kf, colour = the value of the cell, white (0) to full red (DATA.e2.heatMax). Left:
   refused tags / submitted tags; right: blank pages / finished corrections. Click 2 switches from the case where the
   test servers are near saturation to the case where the send server is, and outlines the
   kf = 20 column, where a larger ks gives more blank pages. Management message first,
   technical proof (model, load, sample, verdict) underneath. */
(function () {
  'use strict';
  const C = 56, N = 6, GY = 392, GX = [400, 1200];
  const CASE_TXT = {
    exec_bound: 'Cas 1 : tests proches de la saturation',
    send_bound: 'Cas 2 : envoi proche de la saturation',
  };

  function tint(v) {
    const t = Math.min(1, Math.sqrt(v / window.DATA.e2.heatMax));
    // white to --danger (#D7263D)
    const mix = (a, b) => Math.round(a + (b - a) * t);
    return { fill: 'rgb(' + mix(255, 215) + ',' + mix(255, 38) + ',' + mix(255, 61) + ')', dark: t > 0.62 };
  }

  Deck.slide({
    id: 'q2',
    mount(root, api) {
      const E = window.DATA.e2, G = window.DATA.goal;
      const KS = window.DATA.e5.ks, KF = window.DATA.e5.kf, ksMax = E.ks[E.ks.length - 1];
      const keep = E.keep.exec_bound[String(KS)], wide = E.keep.exec_bound[String(ksMax)];
      const D1 = E.cases.exec_bound, D2 = E.cases.send_bound;
      root.innerHTML = '<h2 class="headline is-msg">Files de ' + KS + ' places : <em>p95 ' + L.fmt(keep.p95, 1) + ' min</em> et ' + (keep.blank < 0.0001 ? 'moins de 0,01\u202f%' : L.pct(keep.blank)) + ' de pages blanches, même près de la saturation</h2>';
      this.cells = [[], []];
      const M = t => '<span class="math">' + t + '</span>';
      const hot = L.fmt(E.heatMax * 100, 0) + '\u202f%';
      const GRIDS = [
        ['refus', 'tags refusés / tags soumis'],
        ['pages blanches', 'pages blanches / corrections terminées'],
      ];
      GRIDS.forEach(([what, ratio], g) => {
        const wrap = L.at('div', 'q2-grid', '', root, 0, 0);
        if (g === 1) wrap.dataset.step = 1;
        const x0 = GX[g], tx = x0 - 140, tw = g ? 1780 - tx : GX[1] - 150 - tx;
        L.at('p', 'q2-title', 'Carte de chaleur (heatmap) ' + M('k<sub>s</sub> × k<sub>f</sub>') + ' : ' + what + ' (%)', wrap, tx, 246, tw);
        L.at('p', 'q2-sub', 'couleur = ' + ratio + ' : blanc 0\u202f%, rouge ≥ ' + hot, wrap, tx, 286, tw);
        L.at('p', 'q2-ax center', 'colonnes : ' + M('k<sub>f</sub>') + ' (places dans la file d\'envoi) →', wrap, x0 - 60, GY - 74, N * C + 120);
        const ro = L.at('p', 'q2-ax q2-ax-v', 'lignes : ' + M('k<sub>s</sub>') + ' (places d\'exécution) →', wrap, x0 - 116, GY, 34);
        ro.style.height = N * C + 'px';
        E.kf.forEach((v, j) => L.at('p', 'tick center num', v, wrap, x0 + j * C, GY - 38, C));
        E.ks.forEach((v, i) => L.at('p', 'tick right num', v, wrap, x0 - 70, GY + i * C + C / 2 - 16, 56));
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

      // caption and rule of thumb flow in one column: a longer line (wider font) pushes the next one down, never over it
      const foot = L.at('div', 'q2-foot', '', root, 140, GY + N * C + 14, 1640);
      this.cap = L.el('p', 'q2-case', '', foot);
      L.el('p', 'q2-rule', '<b>Règle :</b> trop de refus → agrandir l\'entrée (<span class="math">k<sub>s</sub></span>) ; trop de pages blanches → agrandir la sortie (<span class="math">k<sub>f</sub></span>), et ne pas grossir l\'entrée si l\'envoi ne suit pas.', foot).dataset.step = 3;

      const pf = L.proof(root, [
        ['Modèle', 'M/M/4/(4+<span class="math">k<sub>s</sub></span>) → M/M/1/(1+<span class="math">k<sub>f</sub></span>) · refus : formule d\'Erlang ' + L.pct(D1.thRefused[String(KS)]) + ', simulé ' + L.pct(keep.refused)],
        ['Charge', 'cas 1 : <span class="math">ρ<sub>s</sub></span> = ' + L.fmt(D1.rhoExec, 2) + ', <span class="math">ρ<sub>f</sub></span> = ' + L.fmt(D1.rhoSend, 1) + ' · cas 2 : <span class="math">ρ<sub>s</sub></span> = ' + L.fmt(D2.rhoExec, 1) + ', <span class="math">ρ<sub>f</sub></span> = ' + L.fmt(D2.rhoSend, 2)],
        ['Mesure', 'n = ' + E.reps + ' rép. × ' + L.int(E.jobs) + ' tags · p95 ' + L.fmt(keep.p95, 2) + ' ± ' + L.fmt(keep.p95Ci, 2) + ' min (IC 95 %)'],
        ['Verdict', '<span class="math">k<sub>s</sub></span> = ' + ksMax + ' : p95 ' + L.fmt(wide.p95, 2) + ' min &gt; ' + G.sla + ' → rejeté · retenu : <b><span class="math">k<sub>s</sub></span> = <span class="math">k<sub>f</sub></span> = ' + KS + '</b>'],
      ], 868);
      pf.dataset.step = 3;
    },
    show(key) {
      const E = window.DATA.e2, D = E.cases[key];
      const at = (ks, kf) => D.grid.find(r => r[0] === ks && r[1] === kf);
      E.ks.forEach((ks, i) => E.kf.forEach((kf, j) => {
        const r = at(ks, kf);
        [r[2], r[3]].forEach((v, g) => {
          const c = this.cells[g][i * N + j], t = tint(v);
          c.innerHTML = L.pct(v).replace(/\u202f%$/, '').replace('&lt;\u202f', '&lt;');
          c.style.background = t.fill;
          c.classList.toggle('is-dark', t.dark);
        });
      }));
      this.cap.innerHTML = '<b>' + CASE_TXT[key] + '</b> · K = ' + E.K + ', λ = ' + L.fmt(D.lam, 1) + ' /min, μ<sub>s</sub> = ' + E.muS + ' /min, μ<sub>f</sub> = ' + L.fmt(D.muSend, 1) + ' /min, <span class="math">ρ<sub>s</sub></span> = ' + L.fmt(D.rhoExec, 2) + ', <span class="math">ρ<sub>f</sub></span> = ' + L.fmt(D.rhoSend, 2);
    },
    step(root, i) { this.show(i >= 2 ? 'send_bound' : 'exec_bound'); },
  });
})();

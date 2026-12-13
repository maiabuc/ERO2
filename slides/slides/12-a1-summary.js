/* A1 · summary table (issue #16, short version; moved from the talk to the annexes): one line per retained configuration, with
   its load, the formula where one exists, the simulation, the relative error, the
   performance on the client criteria and the decision. The table and its footnote flow in one
   column, so a wider fallback font pushes the footnote down instead of over the table. */
(function () {
  'use strict';

  // a share as a percentage with 3 significant digits: 5,43 %, 0,0108 %
  const pctS = v => {
    if (v === 0) return '0';
    const p = v * 100, d = Math.max(0, 2 - Math.floor(Math.log10(Math.abs(p))));
    return L.fmt(p, Math.min(d, 4)) + '\u202f%';
  };
  const err = (sim, th) => {
    const e = (sim - th) / th * 100;
    return (e >= 0 ? '+' : '−') + L.fmt(Math.abs(e), Math.abs(e) < 1 ? 2 : 1) + ' %';
  };

  Deck.slide({
    id: 'a1-summary',
    mount(root) {
      const D = window.DATA;
      root.innerHTML = '<h2 class="headline is-msg">Chaque recommandation repose sur un modèle <em>validé par la théorie</em></h2>';

      const e0 = D.e0;
      const maxE = Math.max.apply(null, e0.maxErr.map(x => x.err));
      const w = D.e1.load.find(p => p.rho === 0.8);
      const e2 = D.e2.cases.exec_bound, KS = D.e5.ks, KF = D.e5.kf, g2 = e2.grid.find(r => r[0] === KS && r[1] === KF);
      const dec = D.e5.decisions.find(d => d.case === 'reference'), hi = D.e5.decisions.find(d => d.case.startsWith('high'));
      const k6 = D.e5.cases.reference.find(x => x.K === dec.Krec);
      const b6 = D.e3b.scenarios.find(c => c.rhoSend === D.e3b.sysOkMax);
      const okP = D.e4.rows.filter(r => r.rec.system === 'priority_ing' && r.priority_ing.ING.sojourn_p95.v <= D.goal.sla);
      const r8 = okP[okP.length - 1];

      const rows = [
        ['Modèles du cours<br><small>M/M/1, M/M/1/k, M/M/4, tandem</small>', L.fmt(e0.rhos[0], 1) + ' à ' + L.fmt(e0.rhos[e0.rhos.length - 1], 1), e0.n + ' valeurs', e0.inCi + ' / ' + e0.n + ' dans l\'IC', '≤ ' + L.fmt(maxE * 100, 1) + ' %', '—', 'Simulateur validé'],
        ['Waterfall, files infinies<br><small>K = ' + D.e1.K + ', λ = ' + L.fmt(w.lam, 1) + ' /min</small>', L.fmt(w.rho, 1) + ' / ' + L.fmt(w.rhoF, 2), '<span class="math">W</span> = ' + L.fmt(w.th, 2) + ' min', L.fmt(w.sim, 2) + ' ± ' + L.fmt(w.ci, 2), err(w.sim, w.th), 'p95 ' + L.fmt(w.p95, 2) + ' min', 'Stable : ρ &lt; 1 partout'],
        ['Buffers <span class="math">k<sub>s</sub></span> = ' + KS + ', <span class="math">k<sub>f</sub></span> = ' + KF + '<br><small>tests proches de la saturation</small>', L.fmt(e2.rhoExec, 2) + ' / ' + L.fmt(e2.rhoSend, 1), 'refus ' + pctS(e2.thRefused[String(KS)]), pctS(g2[2]), err(g2[2], e2.thRefused[String(KS)]), 'p95 ' + L.fmt(g2[4], 2) + ' min, ' + pctS(g2[3]) + ' pages blanches', 'Buffers retenus'],
        ['K = ' + dec.Krec + ' serveurs de test<br><small>λ = ' + L.fmt(dec.lam, 1) + ' /min, <span class="math">k<sub>s</sub></span> = ' + KS + ', <span class="math">k<sub>f</sub></span> = ' + KF + '</small>', L.fmt(k6.rho, 2) + ' / ' + L.fmt(k6.rhoSend, 2), 'refus ' + pctS(D.e5.thRefusedK6), pctS(k6.refused), err(k6.refused, D.e5.thRefusedK6), 'p95 ' + L.fmt(k6.p95, 2) + ' min, ' + L.pct(k6.qos) + ' ≤ ' + D.goal.sla + ' min', 'K = ' + dec.Krec + ' (' + hi.Krec + ' si +20 %)'],
        ['Backup systématique, renvoi ' + L.fmt(b6.sys.delay * 60, 0) + '\u00a0s<br><small>K = ' + D.e3b.K + ', <span class="math">k<sub>f</sub></span> = ' + D.e3b.kf + ', λ = ' + L.fmt(b6.lam, 1) + ' /min</small>', L.fmt(b6.rhoExec, 1) + ' / ' + L.fmt(b6.rhoSend, 1), 'pertes sans backup ' + pctS(b6.thLost), pctS(b6.none.lost), err(b6.none.lost, b6.thLost), '0 perte, ' + L.pct(b6.sys.qos) + ' ≤ ' + D.goal.sla + ' min', 'Si charge d\'envoi ≤ ' + L.fmt(D.e3b.sysOkMax, 1)],
        ['Priorité ING, sans préemption<br><small>K = ' + D.e4.K + ', deux populations</small>', L.fmt(r8.rho, 1), 'pas de formule fermée', 'simulation seule', '—', 'ING p95 ' + L.fmt(r8.priority_ing.ING.sojourn_p95.v, 2) + ' min, ' + L.pct(r8.priority_ing.ING.share_le5.v / 100) + ' ≤ ' + D.goal.sla + ' min', 'Si ρ entre ' + L.fmt(okP[0].rho, 1) + ' et ' + L.fmt(r8.rho, 1)],
      ];
      const head = ['Configuration', '<span class="math">ρ<sub>s</sub></span> / <span class="math">ρ<sub>f</sub></span>', 'Théorie', 'Simulation', 'Écart', 'Performance', 'Décision'];
      const wrap = L.at('div', 'sm-wrap', '', root, 140, 240, 1640);
      const t = L.el('table', 'sm-table num', '<thead><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' +
        rows.map(r => '<tr>' + r.map((c, j) => '<td class="c' + j + '">' + c + '</td>').join('') + '</tr>').join('') + '</tbody>', wrap);
      L.el('p', 'fine', 'Théorie = référence · écart = (simulation − théorie) / théorie · ' + D.meta.reps + ' répétitions par point, IC 95 % · 1 unité = ' + D.goal.unitMin + ' min (hypothèse)', wrap);
      const co = L.at('div', 'callout is-accent', '<div class="callout-h">À retenir</div><div class="callout-b">Uniquement des cas stables : la théorie valide la simulation, puis la simulation décide.</div>', root, 140, 900, 1640);
    },
  });
})();

/* 09 · ING / PREPA (E4 v2): p95 of each population against the load, shared FIFO against
   priority to ING (short runs); then the recommendation per load range and its fairness cost.
   Loads 0.5 to 0.9 only (stable for both populations under these two rules). */
(function () {
  'use strict';
  const LC = { x0: 270, x1: 880, y0: 650, y1: 410 };
  const RC = { x0: 1150, x1: 1760, y0: 650, y1: 410 };

  function chart(root, s, B, rows, pop, ymax, step, title, sla) {
    const wrap = L.at('div', '', '', root, 0, 0);
    if (step) wrap.dataset.step = step;
    const g = L.svg('g', {}, s);
    if (step) g.dataset.step = step;
    const sx = L.scale(0.5, 0.9, B.x0, B.x1), sy = L.scale(0, ymax, B.y0, B.y1);
    L.at('p', 'q1-title', title, wrap, B.x0 - 130, 280, 760);
    for (let v = 0; v <= ymax; v += ymax / 4) {
      L.svg('line', { x1: B.x0, x2: B.x1, y1: sy(v), y2: sy(v), class: 'grid' }, g);
      L.at('p', 'tick right num', v, wrap, B.x0 - 96, sy(v) - 16, 84);
    }
    rows.forEach(r => L.at('p', 'tick center num', L.fmt(r.rho, 1), wrap, sx(r.rho) - 40, B.y0 + 10, 80));
    L.at('p', 'q1-unit center', 'charge <span class="math">ρ</span> = λ / (K μ)', wrap, B.x0, B.y0 + 40, B.x1 - B.x0);
    if (sla) {
      L.svg('line', { x1: B.x0, x2: B.x1, y1: sy(sla), y2: sy(sla), class: 'sz-sla' }, g);
      L.at('p', 'sz-sla-lab', 'critère : ' + sla + ' min', wrap, B.x0 + 8, sy(sla) - 34, 220);
    }
    const line = (pts, cls) => {
      L.svg('path', { d: L.poly(pts.map(p => [sx(p[0]), sy(p[1])])), class: 'ch-line ' + cls }, g);
      pts.forEach(p => L.svg('circle', { cx: sx(p[0]), cy: sy(p[1]), r: 8, class: 'ch-dot ' + cls }, g));
    };
    const fifo = rows.map(r => [r.rho, r.fifo[pop].sojourn_p95]);
    const prio = rows.map(r => [r.rho, r.priority_ing[pop].sojourn_p95.v]);
    line(fifo, 'is-fifo');
    line(prio, 'is-prio');
    const last = rows[rows.length - 1];
    L.at('p', 'ch-end num', L.fmt(last.fifo[pop].sojourn_p95, 1), wrap, sx(0.9) + 14, sy(last.fifo[pop].sojourn_p95) - 18, 100);
    L.at('p', 'ch-end num accent', L.fmt(last.priority_ing[pop].sojourn_p95.v, 1), wrap, sx(0.9) + 14, sy(last.priority_ing[pop].sojourn_p95.v) - 18, 100);
    return { sx, sy };
  }

  Deck.slide({
    id: 'channels',
    mount(root, api) {
      const E = window.DATA.e4;
      root.innerHTML = '<h2 class="headline">ING / PREPA : FIFO, puis priorité aux runs courts</h2>';
      L.at('p', 'q1-rho', 'K = ' + E.K + ' · run ING ' + L.fmt(1 / E.muIng, 0) + ' min, run PREPA ' + L.fmt(1 / E.muPrepa, 0) + ' min en moyenne, ING tague ' + E.ratio + '× plus (hypothèse H7) · ' + E.reps + ' rép. appariées × ' + L.int(E.jobs) + ' tags, IC 95 %', root, 140, 216, 1640);
      L.at('div', 'va-leg ch-leg', '<span><i class="ln is-fifo"></i>FIFO partagée</span><span><i class="ln is-prio"></i>priorité ING, sans préemption</span>', root, 140, 330, 1640);
      const s = L.layer(root, 'ch');
      chart(root, s, LC, E.rows, 'ING', 20, 0, 'p95 ING (min)', 5);
      chart(root, s, RC, E.rows, 'PREPA', 60, 1, 'p95 PREPA (min) : le coût', 0);

      // recommendation per load range
      const band = L.at('div', 'ch-band', '', root, 140, 748, 1640);
      band.dataset.step = 2;
      const byRho = {};
      E.rows.forEach(r => { byRho[L.fmt(r.rho, 1)] = r; });
      // load ranges of the recommendation (recommendation.csv): FIFO, then priority to ING, then the last load where ING still misses the SLA
      const fifoR = E.rows.filter(r => r.rec.system === 'fifo'), prioR = E.rows.filter(r => r.rec.system === 'priority_ing');
      const miss = prioR.filter(r => r.priority_ing.ING.sojourn_p95.v > 5), okP = prioR.filter(r => r.priority_ing.ING.sojourn_p95.v <= 5);
      const r6 = fifoR[fifoR.length - 1], r7 = okP[0], r8 = okP[okP.length - 1], r9 = miss[0];
      const f = r => L.fmt(r.rho, 1);
      const gain = Math.round(E.minGain.pp) + ' pts / ' + Math.round(E.minGain.min * 60) + ' s';
      band.innerHTML =
        '<div class="ch-seg"><b>ρ ≤ ' + f(r6) + ' : FIFO partagée</b><span>ING p95 ' + L.fmt(r6.fifo.ING.sojourn_p95, 2) + ' min, rien ne gagne ≥ ' + gain + '</span></div>' +
        '<div class="ch-seg is-accent"><b>ρ ' + f(r7) + '–' + f(r8) + ' : priorité ING</b><span>ING p95 ' + L.fmt(r7.priority_ing.ING.sojourn_p95.v, 2) + ' et ' + L.fmt(r8.priority_ing.ING.sojourn_p95.v, 2) + ' min (d<sub>z</sub> ' + L.fmt(r8.priority_ing.ING.share_le5.d, 1) + ' sur ≤ 5 min à ' + f(r8) + ')</span></div>' +
        '<div class="ch-seg is-danger"><b>ρ ' + f(r9) + ' : priorité ING + serveurs</b><span>ING encore à ' + L.pct(r9.priority_ing.ING.share_le5.v / 100) + ' en ≤ 5 min</span></div>';

      const co = L.at('div', 'callout', '<div class="callout-h">Le prix : l\'équité</div><div class="callout-b">PREPA (1 tag sur ' + (E.ratio + 1) + ') paie : p95 ' + L.fmt(r8.fifo.PREPA.sojourn_p95, 1) + ' → ' + L.fmt(r8.priority_ing.PREPA.sojourn_p95.v, 1) + ' min à ' + f(r8) + '. ' + (r7.rec.equalPop === 'priority_prepa' && r8.rec.equalPop === 'priority_prepa' ? 'Si ING et PREPA pèsent autant, le choix bascule vers la priorité PREPA à ' + f(r7) + '–' + f(r8) + '.' : 'Le choix ne dépend pas du poids des populations.') + '</div>', root, 140, 884, 1640);
      co.dataset.step = 2;
    },
  });
})();

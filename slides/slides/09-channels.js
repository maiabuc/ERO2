/* 09 · ING / PREPA (E4 v2): p95 of each population against the load, shared FIFO against
   priority to ING (short runs); then the recommendation per load range; management message first, proof (with the fairness
   cost) underneath.
   Loads 0.5 to 0.9 only (stable for both populations under these two rules). */
(function () {
  'use strict';
  const LC = { x0: 270, x1: 880, y0: 640, y1: 420 };
  const RC = { x0: 1150, x1: 1760, y0: 640, y1: 420 };

  function chart(root, s, B, rows, pop, ymax, step, title, sla) {
    const wrap = L.at('div', '', '', root, 0, 0);
    if (step) wrap.dataset.step = step;
    const g = L.svg('g', {}, s);
    if (step) g.dataset.step = step;
    const sx = L.scale(0.5, 0.9, B.x0, B.x1), sy = L.scale(0, ymax, B.y0, B.y1);
    L.at('p', 'q1-title', title, wrap, B.x0 - 130, 318, 760);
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
      const E = window.DATA.e4, G = window.DATA.goal;
      const fifoR = E.rows.filter(r => r.rec.system === 'fifo'), prioR = E.rows.filter(r => r.rec.system === 'priority_ing');
      const miss = prioR.filter(r => r.priority_ing.ING.sojourn_p95.v > G.sla), okP = prioR.filter(r => r.priority_ing.ING.sojourn_p95.v <= G.sla);
      const r6 = fifoR[fifoR.length - 1], r7 = okP[0], r8 = okP[okP.length - 1], r9 = miss[0];
      const f = r => L.fmt(r.rho, 1);
      root.innerHTML = '<h2 class="headline is-msg">Sous forte charge, <em>priorité aux ING</em> : leur p95 passe de ' + L.fmt(r8.fifo.ING.sojourn_p95, 1) + ' à ' + L.fmt(r8.priority_ing.ING.sojourn_p95.v, 1) + ' min ; les PREPA attendent plus</h2>';
      L.at('div', 'va-leg ch-leg', '<span><i class="ln is-fifo"></i>FIFO partagée (aujourd\'hui)</span><span><i class="ln is-prio"></i>priorité ING, sans préemption</span>', root, 140, 262, 1640);
      const s = L.layer(root, 'ch');
      chart(root, s, LC, E.rows, 'ING', 20, 0, 'p95 ING (min)', G.sla);
      chart(root, s, RC, E.rows, 'PREPA', 60, 1, 'p95 PREPA (min) : le coût', 0);

      // recommendation per load range (recommendation.csv): FIFO, then priority to ING, then the first load where ING still misses the SLA
      const band = L.at('div', 'ch-band', '', root, 140, 728, 1640);
      band.dataset.step = 2;
      const gain = Math.round(E.minGain.pp) + ' pts / ' + Math.round(E.minGain.min * 60) + ' s';
      band.innerHTML =
        '<div class="ch-seg"><b>ρ ≤ ' + f(r6) + ' : rien ne change</b><span>FIFO : ING p95 ' + L.fmt(r6.fifo.ING.sojourn_p95, 2) + ' min, aucune règle ne gagne ≥ ' + gain + '</span></div>' +
        '<div class="ch-seg is-accent"><b>ρ ' + f(r7) + '–' + f(r8) + ' : priorité ING</b><span>ING p95 ' + L.fmt(r7.priority_ing.ING.sojourn_p95.v, 2) + ' et ' + L.fmt(r8.priority_ing.ING.sojourn_p95.v, 2) + ' min : de nouveau sous ' + G.sla + '\u00a0min</span></div>' +
        '<div class="ch-seg is-danger"><b>ρ ' + f(r9) + ' : priorité + serveurs</b><span>ING encore à ' + L.pct(r9.priority_ing.ING.share_le5.v / 100) + ' en ≤ ' + G.sla + ' min</span></div>';

      const p = r8.priority_ing.ING.sojourn_p95;
      const equal = r7.rec.equalPop === 'priority_prepa' && r8.rec.equalPop === 'priority_prepa';
      const pf = L.proof(root, [
        ['Modèle', '2 classes, M/M/' + E.K + ' partagé, priorité non préemptive · sans formule : simulateur validé'],
        ['Charge', '<span class="math">ρ</span> = λ / (K μ) de 0,5 à 0,9 · run ING ' + L.fmt(1 / E.muIng, 0) + ' min, PREPA ' + L.fmt(1 / E.muPrepa, 0) + ' min, ING tague ' + E.ratio + '× plus (H7)'],
        ['Mesure', 'n = ' + E.reps + ' rép. appariées × ' + L.int(E.jobs) + ' tags · à ' + f(r8) + ' : p95 ING d<sub>z</sub> = ' + L.fmt(p.d, 1) + ' [' + L.fmt(p.lo, 1) + ' ; ' + L.fmt(p.hi, 1) + '], gain ' + L.fmt(p.gain, 1) + ' min'],
        ['Verdict', 'PREPA (1 tag sur ' + (E.ratio + 1) + ') : p95 ' + L.fmt(r8.fifo.PREPA.sojourn_p95, 1) + ' → ' + L.fmt(r8.priority_ing.PREPA.sojourn_p95.v, 1) + ' min · ' + (equal ? '<b>choix d\'équité</b> : à poids égaux, priorité PREPA' : 'robuste au poids des populations')],
      ], 868);
      pf.dataset.step = 2;
    },
  });
})();

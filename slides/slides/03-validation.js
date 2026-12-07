/* 03 · validation (E0): refusal rate of the M/M/1/k against the load, the exact formula as
   curves, the simulation as dots; then the count of points inside the 95 % interval. */
(function () {
  'use strict';
  const B = { x0: 280, x1: 1100, y0: 770, y1: 300 };
  const RX = [0.4, 1.6], RY = [0, 0.65];
  const KS = [1, 2, 3, 5, 10, 20];

  function theory(k, rho) {
    if (Math.abs(rho - 1) < 1e-9) return 1 / (k + 1);
    return (1 - rho) * Math.pow(rho, k) / (1 - Math.pow(rho, k + 1));
  }

  Deck.slide({
    id: 'validation',
    mount(root, api) {
      const E = window.DATA.e0;
      root.innerHTML = '<h2 class="headline">Validation du simulateur</h2>';      const sx = L.scale(RX[0], RX[1], B.x0, B.x1), sy = L.scale(RY[0], RY[1], B.y0, B.y1);
      const s = L.layer(root, 'va');
      for (let v = 0; v <= 0.6 + 1e-9; v += 0.1) {
        L.svg('line', { x1: B.x0, x2: B.x1, y1: sy(v), y2: sy(v), class: 'grid' }, s);
        L.at('p', 'tick right', Math.round(v * 100) + ' %', root, B.x0 - 110, sy(v) - 16, 90);
      }
      [[0.5, '0,5'], [0.75, '0,75'], [1, '1'], [1.25, '1,25'], [1.5, '1,5']].forEach(([v, t]) => L.at('p', 'tick center', t, root, sx(v) - 50, B.y0 + 14, 100));
      L.svg('line', { x1: sx(1), x2: sx(1), y1: B.y0, y2: B.y1, class: 'grid-strong' }, s);
      L.at('p', 'axis-title center', 'Charge <span class="math">ρ = λ / μ</span>', root, B.x0, B.y0 + 56, B.x1 - B.x0);
      L.at('p', 'axis-title', 'Taux de refus (tags refusés / tags soumis)', root, B.x0 - 110, B.y1 - 60, 800);

      this.curves = KS.map(k => {
        const pts = [];
        for (let r = 0.45; r <= 1.55 + 1e-9; r += 0.01) pts.push([sx(r), sy(theory(k, r))]);
        return L.svg('path', { d: L.poly(pts), class: 'va-th' }, s);
      });
      const lab = (txt, k) => L.at('p', 'va-k', txt, root, sx(1.55) + 14, sy(theory(k, 1.55)) - 17, 200);
      lab('k = 1', 1); lab('k = 2', 2); lab('k = 3', 3);
      L.at('p', 'va-k', 'k = 5, 10, 20', root, sx(1.55) + 14, sy(theory(10, 1.55)) - 4, 220);

      const dots = L.svg('g', { class: 'va-dots' }, s);
      E.rows.forEach(r => L.svg('circle', { cx: sx(r.rho), cy: sy(r.sim), r: 9, class: 'va-dot' }, dots));
      const gap = Math.max.apply(null, E.rows.map(r => Math.abs(r.sim - r.th))) * 100;
      dots.dataset.step = 1;

      const leg = L.at('div', 'va-leg', '<span><i class="ln"></i>formule exacte</span><span><i class="dt"></i>simulation</span>', root, 760, 250, 700);
      leg.dataset.step = 1;
      const P = L.at('div', 'va-panel', '<p class="big-n num"><span class="accent">' + L.fmt(gap, 2) + ' %</span></p>' +
        '<p class="lead">d\'écart maximal entre la simulation et la formule, sur ' + E.points + ' configurations</p>' +
        '<p class="small">k de 1 à 20 places, <span class="math">ρ</span> de 0,5 à 1,5 · ' + E.reps + ' répétitions de ' + L.int(E.arrivals) + ' arrivées par point</p>', root, 1300, 330, 480);
      P.dataset.step = 1;
      const co = L.at('div', 'callout is-accent', '<div class="callout-h">À retenir</div><div class="callout-b">Le simulateur reproduit la formule exacte : on peut lui faire confiance pour la suite.</div>', root, 140, 890, 1640);
      co.dataset.step = 2;
    },
    step(root, i, dir, api) {
      if (i !== 0) return;
      if (dir !== 1 || api.reduced) { this.curves.forEach(p => { L.prep(p); L.shown(p); }); return; }
      const tl = api.tl();
      this.curves.forEach((p, k) => L.draw(tl, p, 0.2 + k * 0.12, 1.1));
    },
  });
})();

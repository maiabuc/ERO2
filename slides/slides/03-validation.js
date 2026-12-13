/* 03 · validation (E0, table_theory_vs_sim): stable loads only, the formula as the reference.
   Left: M/M/1 mean sojourn time against the load, formula as a curve, simulation as dots.
   Right: largest relative error |sim - theory| / theory per model and load (4 models x 4 loads),
   then the convergence check (issue #22): first 30 seeds vs all 50, same run length. */
(function () {
  'use strict';
  const B = { x0: 250, x1: 900, y0: 730, y1: 370 };
  const RX = [0, 1], RY = [0, 12];
  // Kendall name and a short descriptor per model of E0 (K servers, k places from the run)
  const MODEL_NAME = {
    'M/M/1': () => ['M/M/1', 'une file, un serveur'],
    'M/M/1/k': r => ['M/M/1/k', 'file limitée à k = ' + r.k],
    'M/M/K': r => ['M/M/' + r.K, r.K + ' serveurs'],
    'M/M/K -> M/M/1': r => ['M/M/' + r.K + ' → M/M/1', 'tandem'],
  };
  const RX0 = 1000, MX = 1310, MY = 396, CW = 117, CH = 62;

  Deck.slide({
    id: 'validation',
    mount(root, api) {
      const E = window.DATA.e0;
      root.innerHTML = '<h2 class="headline">La simulation retrouve la théorie</h2>';
      const sx = L.scale(RX[0], RX[1], B.x0, B.x1), sy = L.scale(RY[0], RY[1], B.y0, B.y1);
      const s = L.layer(root, 'va');
      L.at('p', 'va-h', 'M/M/1 : une seule file, un serveur, file infinie', root, B.x0 - 110, 228, 820);
      L.at('p', 'va-sub', 'Modèle de référence du cours (c\'est aussi le modèle de l\'étage d\'envoi)', root, B.x0 - 110, 274, 820);
      L.at('p', 'va-axis', 'temps de séjour moyen <span class="math">W</span> (min) = attente + service', root, B.x0 - 110, 318, 820);
      for (let v = 0; v <= RY[1]; v += 3) {
        L.svg('line', { x1: B.x0, x2: B.x1, y1: sy(v), y2: sy(v), class: 'grid' }, s);
        L.at('p', 'tick right num', v, root, B.x0 - 100, sy(v) - 16, 84);
      }
      [0, 0.25, 0.5, 0.75, 1].forEach(v => L.at('p', 'tick center num', L.fmt(v, v % 0.5 ? 2 : v === 1 || v === 0 ? 0 : 1), root, sx(v) - 50, B.y0 + 12, 100));
      L.svg('line', { x1: sx(1), x2: sx(1), y1: B.y0, y2: B.y1, class: 'grid-strong' }, s);
      L.at('p', 'va-k', 'ρ = 1 : instable,<br>hors périmètre', root, sx(1) - 230, B.y0 - 70, 216).classList.add('right');
      L.at('p', 'axis-title center', 'charge <span class="math">ρ = λ / μ</span> (sans unité)', root, B.x0, B.y0 + 46, B.x1 - B.x0);

      const pts = [];
      for (let r = 0; r <= 0.917; r += 0.005) pts.push([sx(r), sy(1 / (1 - r))]);
      this.curve = L.svg('path', { d: L.poly(pts), class: 'va-th' }, s);

      const mm1 = E.rows.filter(r => r.model === 'M/M/1' && r.metric === 'mean_sojourn');
      const dots = L.svg('g', { class: 'va-dots' }, s);
      mm1.forEach(r => {
        L.svg('line', { x1: sx(r.rho), x2: sx(r.rho), y1: sy(r.sim - r.ci), y2: sy(r.sim + r.ci), class: 'va-ci' }, dots);
        L.svg('circle', { cx: sx(r.rho), cy: sy(r.sim), r: 10, class: 'va-dot' }, dots);
      });
      dots.dataset.step = 1;
      const tags = L.at('div', '', '', root, 0, 0);
      tags.dataset.step = 1;
      mm1.forEach(r => L.at('p', 'va-tag num', (r.err >= 0 ? '+' : '−') + L.fmt(Math.abs(r.err) * 100, 2) + ' %', tags, sx(r.rho) + 16, sy(r.sim) + 4, 140));
      L.at('div', 'va-leg', '<span><i class="ln"></i>formule <span class="math">W</span> = 1 / (μ − λ)</span><span><i class="dt"></i>simulation, IC 95 %</span>', root, B.x0 + 24, B.y1 + 10, 600);

      // right: error matrix, smallest error of each row in bold, smallest of the table starred
      const M = L.at('div', 'va-mat', '', root, 0, 0);
      M.dataset.step = 1;
      const BD = E.bands;
      L.at('p', 'va-h is-r', 'Écart entre simulation et formule (%) — plus petit = meilleur', M, RX0, 228, 780);
      L.at('p', 'va-sub', 'Écart relatif max |sim − théorie| / théorie, sur <span class="math">L</span> (nombre moyen de tags dans le système), <span class="math">W</span> (temps de séjour moyen) et le taux de refus', M, RX0, 274, 780);
      L.at('p', 'tick right', 'charge <span class="math">ρ</span>', M, RX0, MY - 38, MX - RX0 - 16);
      E.rhos.forEach((rho, j) => L.at('p', 'tick center num', L.fmt(rho, 1), M, MX + j * CW, MY - 38, CW));
      const errOf = (m, rho) => E.maxErr.find(x => x.model === m && x.rho === rho).err;
      const top = Math.min.apply(null, E.maxErr.map(x => x.err));
      E.models.forEach((m, i) => {
        const [name, what] = (MODEL_NAME[m] || (() => [m, '']))(E.rows.find(r => r.model === m));
        L.at('p', 'va-model right', name + '<small>' + what + '</small>', M, RX0, MY + i * CH + 4, MX - RX0 - 16);
        const best = Math.min.apply(null, E.rhos.map(rho => errOf(m, rho)));
        E.rhos.forEach((rho, j) => {
          const e = errOf(m, rho);
          const cls = (e > BD.good ? ' is-hi' : '') + (e === top ? ' is-top' : e === best ? ' is-best' : '');
          const c = L.at('div', 'va-cell num' + cls, (e === top ? '★ ' : '') + L.fmt(e * 100, 2) + ' %', M, MX + j * CW, MY + i * CH, CW);
          c.style.height = CH + 'px';
        });
      });
      const pb = v => L.fmt(v * 100, 1) + '\u202f%';
      L.at('p', 'va-leg2', '<span><i class="is-lo"></i>vert : écart &lt; ' + pb(BD.good) + '</span><span><i class="is-hi"></i>orange : ' + pb(BD.good).replace('\u202f%', '') + '–' + L.fmt(BD.warn * 100, 0) + '\u202f%</span><span><b>gras</b> : meilleur de la ligne</span><span><i class="is-top"></i>★ meilleur</span>', M, RX0, MY + 4 * CH + 10, 780);
      L.at('p', 'va-n', '<b class="accent">' + E.inCi + ' / ' + E.n + '</b> valeurs théoriques dans l\'IC 95 %', M, RX0, MY + 4 * CH + 48, 780);
      if (E.conv && E.conv.length) {
        const pc = v => L.fmt(v * 100, 2) + ' %';
        const head = '<tr><th>Même longueur de run</th><th>écart moyen</th><th>écart max</th><th>½ IC 95 % / théorie</th><th>dans l\'IC</th></tr>';
        const body = E.conv.map(c => '<tr><td>' + c.reps + ' répétitions</td><td>' + pc(c.meanErr) + '</td><td>' + pc(c.maxErr) + '</td><td>' + pc(c.ci) + '</td><td>' + Math.round(c.inCi * c.n) + ' / ' + c.n + '</td></tr>').join('');
        L.at('table', 'va-conv num', head + body, M, RX0, MY + 4 * CH + 98, 780);
      }

      L.at('p', 'small', 'Points stables uniquement · ' + E.reps + ' répétitions × ' + L.int(E.jobs) + ' tags par point · IC 95 % de Student · 1 unité = 1 min', root, 140, 836, 1640);
      const W = E.worst;
      const co = L.at('div', 'callout is-accent', '<div class="callout-h">À retenir</div><div class="callout-b">Théorie = référence. Écart max <b>' + L.fmt(Math.abs(W.err) * 100, 1) + ' %</b> (tandem, ρ = ' + L.fmt(W.rho, 1) + ', dans l\'IC) : simulateur fiable là où la formule manque.</div>', root, 140, 892, 1640);
      co.dataset.step = 2;
    },
    step(root, i, dir, api) {
      if (i !== 0) return;
      if (dir !== 1 || api.reduced) { L.prep(this.curve); L.shown(this.curve); return; }
      L.draw(api.tl(), this.curve, 0.2, 1.4);
    },
  });
})();

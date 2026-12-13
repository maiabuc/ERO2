/* 04 · Q1 (E1): infinite queues, stable cases only (coaching 1: the overloaded panels where
   the queue explodes, ρ > 1, are removed). Left: size of the two queues over time at the
   reference load. Right: mean sojourn time against the load for K = 4, Jackson formula as a
   curve, simulation as dots. Under each chart, a "Lecture" line says how to read it. */
(function () {
  'use strict';
  const L1 = { x0: 230, x1: 880, y0: 630, y1: 405 };
  const R1 = { x0: 1110, x1: 1780, y0: 630, y1: 405 };

  Deck.slide({
    id: 'q1',
    mount(root, api) {
      const E = window.DATA.e1, T = E.traj;
      root.innerHTML = '<h2 class="headline">Q1 · Stable tant que ρ &lt; 1 à chaque étage</h2>';
      L.at('p', 'q1-model', 'Files infinies : M/M/4 → M/M/1 (réseau de Jackson), stable si <span class="math">ρ<sub>s</sub></span> = λ / (4 μ<sub>s</sub>) &lt; 1 et <span class="math">ρ<sub>f</sub></span> = λ / μ<sub>f</sub> &lt; 1', root, 140, 214, 1640);

      // ---- left: queues over time (one run)
      const s = L.layer(root, 'q1');
      const top = 30;
      const sx = L.scale(0, T.horizon, L1.x0, L1.x1), sy = L.scale(0, top, L1.y0, L1.y1);
      L.at('p', 'q1-title', 'Taille des files dans le temps', root, 140, 278, 800);
      L.at('p', 'q1-rho', 'λ = ' + L.fmt(T.lam, 1) + ' /min, μ<sub>s</sub> = ' + E.muS + ' /min, μ<sub>f</sub> = ' + E.muF + ' /min · <span class="math">ρ<sub>s</sub></span> = ' + L.fmt(T.rhoExec, 1) + ', <span class="math">ρ<sub>f</sub></span> = ' + L.fmt(T.rhoSend, 2) + ' · 1 run', root, 140, 326, 800);
      [0, 10, 20, 30].forEach(v => {
        L.svg('line', { x1: L1.x0, x2: L1.x1, y1: sy(v), y2: sy(v), class: 'grid' }, s);
        L.at('p', 'tick right num', v, root, L1.x0 - 96, sy(v) - 16, 84);
      });
      [0, T.horizon / 2, T.horizon].forEach(v => L.at('p', 'tick center num', L.int(v), root, sx(v) - 60, L1.y0 + 10, 120));
      L.at('p', 'q1-unit center', 'temps (min)', root, L1.x0, L1.y0 + 46, L1.x1 - L1.x0);
      L.at('p', 'q1-unit', 'tags en attente (nombre)', root, L1.x0 - 90, L1.y1 - 44, 300);
      L.at('div', 'q1-leg', '<span><i class="is-exec"></i>file d\'exécution</span><span><i class="is-send"></i>file d\'envoi</span>', root, 140 + 380, L1.y1 - 44, 520);
      const line = q => L.svg('path', { d: L.poly(T.series[q].map(([t, n]) => [sx(t), sy(n)])), class: 'q1-line is-' + q }, s);
      this.lines = [line('exec'), line('send')];
      const f1 = L.at('div', 'q1-foot', '', root, 140, L1.y0 + 80, 800);
      L.el('p', 'q1-read', '<b>Lecture :</b> une seule simulation de ' + L.int(T.horizon) + ' min à <span class="math">ρ<sub>s</sub></span> = ' + L.fmt(T.rhoExec, 1) + ' : nombre de tags en attente dans chaque file au cours du temps ; les files montent puis redescendent à 0 → <b>le système est stable</b>.', f1);
      L.el('p', 'q1-note', 'Pics : <b>' + T.peak.exec + '</b> tags (exécution) et <b>' + T.peak.send + '</b> (envoi).', f1);

      // ---- right: W against the load
      const W = L.at('div', '', '', root, 0, 0);
      W.dataset.step = 1;
      const s2 = L.layer(W, 'q1b');
      const ymax = 6;
      const tx = L.scale(0, 1, R1.x0, R1.x1), ty = L.scale(0, ymax, R1.y0, R1.y1);
      L.at('p', 'q1-title', 'Temps de séjour moyen <span class="math">W</span> (min)', W, 1010, 278, 800);
      L.at('p', 'q1-rho', 'K = ' + E.K + ', μ<sub>s</sub> = ' + E.muS + ' /min, μ<sub>f</sub> = ' + E.muF + ' /min · ' + E.reps + ' rép. × ' + L.int(E.jobs) + ' tags, IC 95 %', W, 1010, 326, 800);
      [0, 2, 4, 6].forEach(v => {
        L.svg('line', { x1: R1.x0, x2: R1.x1, y1: ty(v), y2: ty(v), class: 'grid' }, s2);
        L.at('p', 'tick right num', v, W, R1.x0 - 96, ty(v) - 16, 84);
      });
      [0, 0.25, 0.5, 0.75, 1].forEach(v => L.at('p', 'tick center num', v === 0 || v === 1 ? v : L.fmt(v, v === 0.5 ? 1 : 2), W, tx(v) - 50, R1.y0 + 10, 100));
      L.svg('line', { x1: tx(1), x2: tx(1), y1: R1.y0, y2: R1.y1, class: 'grid-strong' }, s2);
      L.at('p', 'q1-unit center', 'charge des serveurs de test <span class="math">ρ<sub>s</sub> = λ / (' + E.K + ' μ<sub>s</sub>)</span> (sans unité)', W, R1.x0, R1.y0 + 46, R1.x1 - R1.x0);
      this.curve = L.svg('path', { d: L.poly(E.dense.filter(p => p[1] <= ymax).map(p => [tx(p[0]), ty(p[1])])), class: 'va-th' }, s2);
      E.load.forEach(p => {
        L.svg('line', { x1: tx(p.rho), x2: tx(p.rho), y1: ty(p.sim - p.ci), y2: ty(p.sim + p.ci), class: 'va-ci' }, s2);
        L.svg('circle', { cx: tx(p.rho), cy: ty(p.sim), r: 9, class: 'va-dot' }, s2);
      });
      L.at('div', 'va-leg', '<span><i class="ln"></i>formule (Jackson)</span><span><i class="dt"></i>simulation</span>', W, R1.x0 + 10, R1.y1 - 44, 640);
      const maxErr = Math.max.apply(null, E.load.map(p => Math.abs(p.err)));
      const f2 = L.at('div', 'q1-foot', '', W, 1010, R1.y0 + 80, 770);
      L.el('p', 'q1-read', '<b>Lecture :</b> pour chaque charge des serveurs de test <span class="math">ρ<sub>s</sub></span>, temps de séjour moyen : la courbe = formule du réseau de Jackson, les points = simulation (' + E.reps + ' répétitions) ; les points sont sur la courbe → <b>la simulation reproduit la théorie</b>.', f2);
      L.el('p', 'q1-note', '<b>' + E.inCi + ' / ' + E.n + '</b> points : formule dans l\'IC 95 %, écart max ' + L.fmt(maxErr * 100, 1) + ' %.', f2);

      const co = L.at('div', 'callout is-accent', '<div class="callout-h">À retenir</div><div class="callout-b">On sait <b>avant de simuler</b> si le système tient : il faut ρ &lt; 1 à chaque étage. Dans ce cas, la simulation colle à la formule.</div>', root, 140, 884, 1640);
      co.dataset.step = 2;
    },
    step(root, i, dir, api) {
      const quick = dir !== 1 || api.reduced;
      if (i === 0) {
        if (quick) this.lines.forEach(p => { L.prep(p); L.shown(p); });
        else { const tl = api.tl(); this.lines.forEach((p, j) => L.draw(tl, p, 0.3 + j * 0.15, 1.6, 'power1.inOut')); }
      } else if (i === 1) {
        if (quick) { L.prep(this.curve); L.shown(this.curve); }
        else L.draw(api.tl(), this.curve, 0.3, 1.2);
      }
    },
  });
})();

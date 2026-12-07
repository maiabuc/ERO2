/* 08 · backup against the 5-min target (E3b): five stable scenarios (send load 0.6 to 0.95),
   share of finished corrections returned within 5 min without backup, then with a systematic
   backup and a short re-send delay; lost results on the right. The 95 % line is the hard
   criterion. */
(function () {
  'use strict';
  const X0 = 640, X1 = 1300, Y0 = 396, RH = 78;
  const QX = [0.45, 1];

  Deck.slide({
    id: 'backup',
    mount(root, api) {
      const E = window.DATA.e3b;
      const sc = E.scenarios.slice().sort((a, b) => a.lam - b.lam || a.rhoSend - b.rhoSend);
      const sys = sc[0].sys;
      root.innerHTML = '<h2 class="headline">Backup : tenir 5 min est une question de capacité</h2>';
      L.at('p', 'q1-rho', 'K = ' + E.K + ', <span class="math">k<sub>s</sub></span> = ∞, <span class="math">k<sub>f</sub></span> = ' + E.kf + ' · backup systématique : un résultat refusé à l\'envoi est sauvegardé puis renvoyé après ' + L.fmt(sys.delay * 60, 0) + ' s en moyenne · ' + E.reps + ' rép. × ' + L.int(E.jobs) + ' tags, IC 95 %', root, 140, 216, 1640);

      const sx = L.scale(QX[0], QX[1], X0, X1);
      const s = L.layer(root, 'bk');
      const yEnd = Y0 + sc.length * RH - 20;
      L.at('p', 'q1-title', 'Livrés en ≤ 5 min', root, X0, 290, 600);
      L.at('p', 'q1-title', 'Résultats perdus', root, 1400, 290, 400);
      L.at('p', 'sz-th', 'charge envoi · tests', root, 140, 338, 440);
      [0.5, 0.6, 0.7, 0.8, 0.9, 1].forEach(v => {
        L.svg('line', { x1: sx(v), x2: sx(v), y1: Y0 - 30, y2: yEnd, class: 'grid' }, s);
        L.at('p', 'tick center num', Math.round(v * 100) + ' %', root, sx(v) - 50, yEnd + 8, 100);
      });
      L.svg('line', { x1: sx(0.95), x2: sx(0.95), y1: Y0 - 44, y2: yEnd, class: 'sz-sla' }, s);
      L.at('p', 'sz-sla-lab center', '95 %', root, sx(0.95) - 50, Y0 - 82, 100);

      this.after = [];
      sc.forEach((c, k) => {
        const y = Y0 + k * RH + 10;
        L.at('p', 'bk-name right', '<span class="math">ρ<sub>f</sub></span> = ' + L.fmt(c.rhoSend, 2).replace(/0$/, '') + ' · <span class="math">ρ<sub>s</sub></span> = ' + L.fmt(c.rhoExec, 1), root, 140, y - 20, 440);
        L.svg('circle', { cx: sx(c.none.qos), cy: y, r: 12, class: 'bk-none' }, s);
        const g = L.svg('g', { class: 'bk-after' }, s);
        g.dataset.step = 1;
        const worse = c.sys.qos < c.none.qos;
        L.svg('line', { x1: sx(c.none.qos), x2: sx(c.sys.qos), y1: y, y2: y, class: 'bk-link' + (worse ? ' is-worse' : '') }, g);
        L.svg('circle', { cx: sx(c.sys.qos), cy: y, r: 12, class: 'bk-sys' + (worse ? ' is-worse' : '') }, g);
        const lab = L.at('p', 'bk-val num' + (worse ? ' danger' : ''), L.pct(c.sys.qos), root, sx(c.sys.qos) + (worse ? -150 : 20), y - 20, 130);
        if (worse) lab.classList.add('right');
        lab.dataset.step = 1;
        L.at('p', 'bk-val num', L.pct(c.none.lost), root, 1400, y - 20, 140);
        const lost = L.at('p', 'bk-val num accent', '→ ' + L.pct(c.sys.lost), root, 1530, y - 20, 200);
        lost.dataset.step = 1;
      });
      L.at('div', 'va-leg', '<span><i class="dt is-none"></i>sans backup</span><span><i class="dt"></i>backup systématique, renvoi court</span><span><i class="dt is-worse"></i>pire qu\'avant</span>', root, X0, yEnd + 52, 1200);

      const best = sc.find(c => c.rhoSend === E.sysOkMax && c.lam === sc[0].lam);
      const hot = sc[sc.length - 1];
      const co = L.at('div', 'callout is-accent', '<div class="callout-h">Décision</div><div class="callout-b">Le backup n\'ajoute pas de capacité. Charge d\'envoi ≤ ' + L.fmt(best.rhoSend, 1) + ' : <b>backup systématique, renvoi court</b> → 0 perte, ' + L.pct(best.sys.qos) + ' en ≤ 5 min. ' +
        'Charge ≥ ' + L.fmt(E.sysHarmMin, 1) + ' : <b>jamais systématique</b> (à ' + L.fmt(hot.rhoSend, 2) + ' : ' + L.pct(hot.none.qos) + ' → ' + L.pct(hot.sys.qos) + ').</div>', root, 140, 884, 1640);
      co.dataset.step = 2;
    },
  });
})();

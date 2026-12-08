/* 08 · backup against the 5-min target (E3b): five stable scenarios (send load 0.6 to 0.95),
   share of finished corrections returned within 5 min without backup, then with a systematic
   backup and a short re-send delay; lost results on the right. The 95 % line is the hard
   criterion. Management message: what the backup buys where the send server has spare
   capacity; technical proof underneath. */
(function () {
  'use strict';
  const X0 = 640, X1 = 1300, Y0 = 368, RH = 70;
  const QX = [0.45, 1];

  Deck.slide({
    id: 'backup',
    mount(root, api) {
      const E = window.DATA.e3b, G = window.DATA.goal;
      const sc = E.scenarios.slice().sort((a, b) => a.lam - b.lam || a.rhoSend - b.rhoSend);
      const best = sc.find(c => c.rhoSend === E.sysOkMax && c.lam === sc[0].lam);
      const hot = sc[sc.length - 1];
      root.innerHTML = '<h2 class="headline is-msg">Backup systématique : <em>0 résultat perdu</em> au lieu de ' + L.pct(best.none.lost) + ', tant que l\'envoi a de la marge</h2>';

      const sx = L.scale(QX[0], QX[1], X0, X1);
      const s = L.layer(root, 'bk');
      const yEnd = Y0 + sc.length * RH - 20;
      L.at('p', 'q1-title', 'Livrés en ≤ ' + G.sla + ' min', root, X0, 262, 400);
      L.at('p', 'q1-title', 'Résultats perdus', root, 1400, 262, 400);
      L.at('p', 'sz-th', 'charge envoi · tests', root, 140, 306, 440).classList.add('right');
      [0.5, 0.6, 0.7, 0.8, 0.9, 1].forEach(v => {
        L.svg('line', { x1: sx(v), x2: sx(v), y1: Y0 - 30, y2: yEnd, class: 'grid' }, s);
        L.at('p', 'tick center num', Math.round(v * 100) + ' %', root, sx(v) - 50, yEnd + 8, 100);
      });
      L.svg('line', { x1: sx(G.qosMin), x2: sx(G.qosMin), y1: Y0 - 44, y2: yEnd, class: 'sz-sla' }, s);
      L.at('p', 'sz-sla-lab center', Math.round(G.qosMin * 100) + ' %', root, sx(G.qosMin) - 50, Y0 - 78, 100);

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
      L.at('div', 'va-leg', '<span><i class="dt is-none"></i>sans backup</span><span><i class="dt"></i>backup systématique, renvoi ≈ ' + L.fmt(best.sys.delay * 60, 0) + ' s</span><span><i class="dt is-worse"></i>pire qu\'avant</span>', root, X0 - 100, yEnd + 50, 1180);

      const ef = best.sysEff, hf = hot.sysEff;
      const pf = L.proof(root, [
        ['Modèle', 'tandem borné + serveur de backup + renvoi (H6), K = ' + E.K + ', <span class="math">k<sub>f</sub></span> = ' + E.kf + ' · pas de formule : simulateur validé'],
        ['Charge', 'λ = ' + L.fmt(best.lam, 1) + ' /min · <span class="math">ρ<sub>s</sub></span> = ' + L.fmt(best.rhoExec, 1) + ', <span class="math">ρ<sub>f</sub></span> = ' + L.fmt(best.rhoSend, 1) + ' (marge) à ' + L.fmt(hot.rhoSend, 2) + ' (saturé)'],
        ['Mesure', 'n = ' + E.reps + ' rép. appariées × ' + L.int(E.jobs) + ' tags · à ' + L.fmt(best.rhoSend, 1) + ' : pertes d = ' + L.fmt(ef.p_unavailable_exec.d, 0) + ' [' + L.fmt(ef.p_unavailable_exec.lo, 0) + ' ; ' + L.fmt(ef.p_unavailable_exec.hi, 0) + '], p95 +' + L.fmt(-ef.sojourn_p95.gain * 60, 0) + ' s'],
        ['Verdict', 'gain ' + L.fmt(best.none.lost * 100, 1) + ' pt &lt; ' + Math.round(G.minGain.share * 100) + ' : <b>exception exigence 2</b> (zéro page blanche) · à ' + L.fmt(hot.rhoSend, 2) + ' : ' + L.pct(hot.none.qos) + ' → ' + L.pct(hot.sys.qos) + ' (d = ' + L.fmt(hf.qos5_exec.d, 0) + ') → jamais'],
      ], 868);
      pf.dataset.step = 2;
    },
  });
})();

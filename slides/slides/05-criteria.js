/* 05 · client criteria (docs/GOAL.md), each backed by the field survey
   (reponse-a-notre-enquete.xlsx): what first-year students want, in order, with the threshold
   we test; then the rule that decides whether a change is worth it. */
(function () {
  'use strict';
  const Y0 = 318, RH = 124;

  // count of the answers whose label starts with one of the prefixes
  function count(list, prefixes) {
    return list.filter(([k]) => prefixes.some(p => k.startsWith(p))).reduce((a, [, n]) => a + n, 0);
  }

  Deck.slide({
    id: 'criteria',
    mount(root) {
      const S = window.DATA.survey, G = window.DATA.e5;
      root.innerHTML = '<h2 class="headline">Ce que veulent les étudiants : 4 critères, dans l\'ordre</h2>';
      const cur = Object.fromEntries(S.cursus);
      const day = d => +d.slice(8, 10);
      L.at('p', 'cr-src', 'Enquête de terrain, du ' + day(S.dates[0]) + ' au ' + day(S.dates[1]) + ' décembre : <b>' + S.n + '</b> réponses (' + (cur.ING || 0) + ' ING, ' + (cur.PREPA || 0) + ' PREPA) · critères de <span class="mono">docs/GOAL.md</span>', root, 140, 226, 1640);

      const lt5 = count(S.acceptable, ['De 1 à moins de 3', 'De 3 à moins de 5']);
      const lt3 = count(S.acceptable, ['De 1 à moins de 3']);
      const longW = count(S.improve, ['Réduire les attentes exceptionnellement']);
      const recov = count(S.improve, ['Garantir un résultat']);
      const quota = count(S.overload, ['Limiter temporairement']);
      const ROWS = [
        ['Résultat en moins de 5 min', '<b>critère dur</b> · p95 du temps de séjour ≤ ' + G.sla + ' min, ≥ ' + Math.round(G.qosMin * 100) + ' % livrés en ≤ 5 min',
          [lt5, S.acceptableN, 'jugent acceptable un délai &lt; 5 min hors rush'], [longW, S.improveN, 'veulent d\'abord moins d\'attentes très longues → on suit le <b>p95</b>']],
        ['Pas de page blanche', 'pages blanches / corrections terminées, idéalement 0',
          [recov, S.improveN, 'demandent un résultat récupérable pour chaque tag accepté'], null],
        ['Refus clairs, le moins possible', 'tags refusés / tags soumis, refus explicite à l\'entrée',
          [quota, S.overloadN, 'préfèrent un quota avec refus et délai conseillé'], null],
        ['Idéalement moins de 1 min', 'part des résultats livrés en ≤ 1 min, médiane',
          [lt3, S.acceptableN, 'visent 1 à 3 min, le choix le plus court proposé'], null],
      ];
      ROWS.forEach(([name, rule, ev1, ev2], k) => {
        const y = Y0 + k * RH;
        const row = L.at('div', 'cr-row', '', root, 0, 0);
        if (k > 0) row.dataset.step = 1;
        L.at('p', 'cr-num' + (k === 0 ? ' is-hard' : ''), k + 1, row, 140, y, 64);
        L.at('p', 'cr-name', name, row, 230, y - 4, 760);
        L.at('p', 'cr-rule', rule, row, 230, y + 46, 760);
        const ev = [ev1, ev2].filter(Boolean);
        ev.forEach(([n, N, txt], j) => {
          L.at('p', 'cr-ev', '<b class="num">' + n + '&#8239;/&#8239;' + N + '</b> ' + txt, row, 1030, y - 2 + j * 46, 750);
        });
      });
      L.at('p', 'cr-note', 'Une page blanche coûte un run entier : <b>mieux vaut refuser à l\'entrée</b> que perdre le résultat.', root, 230, Y0 + 4 * RH - 18, 1500).dataset.step = 1;

      const co = L.at('div', 'callout is-accent', '<div class="callout-h">Un changement « vaut le coup » si…</div><div class="callout-b">' +
        'il améliore un critère sans casser le critère 1, avec un <b>d de Cohen ≥ ' + L.fmt(G.dMin, 1) + '</b> (IC 95 % sans 0) <b>et</b> un gain ≥ ' + Math.round(G.minGain.share * 100) + ' points ou ' + Math.round(G.minGain.minutes * 60) + ' s, sur ' + G.reps + ' répétitions appariées.</div>', root, 140, 884, 1640);
      co.dataset.step = 2;
    },
  });
})();

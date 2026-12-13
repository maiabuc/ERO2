/* 05 · the need: the first-year student is the client. Their four criteria, in order
   (docs/GOAL.md, DATA.goal), each backed by the field survey (reponse-a-notre-enquete.xlsx);
   then the decision rule in plain words (ADR-002): real (Cohen's d) and useful (minimum gain). */
(function () {
  'use strict';
  const Y0 = 334, RH = 116;

  // count of the answers whose label starts with one of the prefixes
  function count(list, prefixes) {
    return list.filter(([k]) => prefixes.some(p => k.startsWith(p))).reduce((a, [, n]) => a + n, 0);
  }

  Deck.slide({
    id: 'need',
    mount(root) {
      const S = window.DATA.survey, G = window.DATA.goal;
      root.innerHTML = '<h2 class="headline is-msg">Le besoin : l\'étudiant est notre client, il attend <em>4 choses</em>, dans cet ordre</h2>';
      const cur = Object.fromEntries(S.cursus);
      const day = d => +d.slice(8, 10);
      L.at('p', 'cr-src', 'Enquête auprès des premières années, du ' + day(S.dates[0]) + ' au ' + day(S.dates[1]) + ' décembre : <b>' + S.n + '</b> réponses (' + (cur.ING || 0) + ' ING, ' + (cur.PREPA || 0) + ' PREPA)', root, 140, 254, 1640);

      const lt5 = count(S.acceptable, ['De 1 à moins de 3', 'De 3 à moins de 5']);
      const lt3 = count(S.acceptable, ['De 1 à moins de 3']);
      const longW = count(S.improve, ['Réduire les attentes exceptionnellement']);
      const recov = count(S.improve, ['Garantir un résultat']);
      const quota = count(S.overload, ['Limiter temporairement']);
      const ROWS = [
        ['Résultat en moins de ' + G.sla + ' min, même en rush', '<b>éliminatoire</b> · 95 % des résultats en ≤ ' + G.sla + ' min (p95 ≤ ' + G.sla + ' min)',
          [lt5, S.acceptableN, 'jugent acceptable un délai &lt; ' + G.sla + ' min'], [longW, S.improveN, 'veulent d\'abord supprimer les attentes très longues']],
        ['Jamais de page blanche', 'aucun résultat perdu après un run, idéalement 0',
          [recov, S.improveN, 'demandent un résultat garanti pour chaque tag accepté'], null],
        ['Des refus clairs, et rares', 'si la moulinette est pleine : refus explicite à l\'entrée',
          [quota, S.overloadN, 'préfèrent un refus avec délai conseillé à une attente'], null],
        ['Idéalement, moins d\'' + G.target + ' min', 'part des résultats livrés en ≤ ' + G.target + ' min',
          [lt3, S.acceptableN, 'visent 1 à 3 min, le choix le plus court proposé'], null],
      ];
      ROWS.forEach(([name, rule, ev1, ev2], k) => {
        const y = Y0 + k * RH;
        const row = L.at('div', 'cr-row', '', root, 0, 0);
        if (k > 0) row.dataset.step = 1;
        L.at('p', 'cr-num' + (k === 0 ? ' is-hard' : ''), k + 1, row, 140, y, 64);
        L.at('p', 'cr-name', name, row, 230, y - 4, 780);
        L.at('p', 'cr-rule', rule, row, 230, y + 46, 780);
        [ev1, ev2].filter(Boolean).forEach(([n, N, txt], j) => {
          L.at('p', 'cr-ev', '<b class="num">' + n + '&#8239;/&#8239;' + N + '</b> ' + txt, row, 1050, y - 2 + j * 46, 730);
        });
      });
      L.at('p', 'cr-note', 'Une page blanche coûte un run entier : <b>mieux vaut refuser à l\'entrée</b> que perdre le résultat.', root, 230, Y0 + 4 * RH - 8, 1550).dataset.step = 1;

      const co = L.at('div', 'callout is-accent', '<div class="callout-h">Notre règle pour changer la moulinette</div><div class="callout-b">' +
        'On change <b>seulement si le gain est réel</b> : taille d\'effet standardisée (d de Cohen) ≥ ' + L.fmt(G.dMin, 1) + ', <b>et utile</b> (≥ ' + Math.round(G.minGain.share * 100) + ' points ou ' + Math.round(G.minGain.minutes * 60) + ' s), sans dégrader l\'exigence 1.</div>', root, 140, 870, 1640);
      co.dataset.step = 2;
    },
  });
})();

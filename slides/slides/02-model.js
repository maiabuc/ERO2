/* 02 · model: the tandem, live, with finite queues so that both losses show, named in Kendall
   notation, with a legend of its symbols; then our conventions (why 1 time unit = 1 min, load,
   replications), from DATA.meta and DATA.goal. */
(function () {
  'use strict';
  const GAP = 27, KS = 8, KF = 4;
  const CY = 455, SRC = 170, Q1E = 700, SRV = 820, Q2E = 1210, SND = 1330, OUT = 1460;
  const G = { cy: CY, src: SRC, q1: [Q1E - KS * GAP - 8, Q1E], srv: SRV, q2: [Q2E - KF * GAP - 8, Q2E], snd: SND, out: OUT, drop: 110 };

  Deck.slide({
    id: 'model',
    mount(root, api) {
      const D = window.DATA.meta, GL = window.DATA.goal, K = window.DATA.e1.K, muS = window.DATA.e5.muS;
      const M = t => '<span class="math">' + t + '</span>';
      root.innerHTML = '<h2 class="headline">Modélisation de la moulinette</h2>';
      L.at('p', 'md-name', 'Réseau de files en tandem (Waterfall) : ' + M('M/M/K/(K+k<sub>s</sub>) → M/M/1/(1+k<sub>f</sub>)'), root, 140, 206, 1640);
      window.Flow(root, api, G, { lam: 3.6, K: 4, mu: 1, muSend: 4.2, ks: KS, kf: KF, speed: 1 });

      const lab = (x, y, w, html, cls) => L.at('p', 'md-lab center ' + (cls || ''), html, root, x - w / 2, y, w);
      lab(SRC + 10, CY - 106, 220, 'Tags<br><span class="math">λ</span>');
      lab((G.q1[0] + G.q1[1]) / 2, CY - 106, 300, 'File d\'exécution<br><span class="math">k<sub>s</sub></span> places');
      lab(SRV, CY - 188, 560, '<span class="math">K</span> = 4 serveurs de test, <span class="math">μ<sub>s</sub></span>');
      lab((G.q2[0] + G.q2[1]) / 2, CY - 106, 260, 'File d\'envoi<br><span class="math">k<sub>f</sub></span> places');
      lab(SND, CY - 106, 220, 'Envoi<br><span class="math">μ<sub>f</sub></span>');
      lab(OUT + 130, CY - 22, 220, 'Résultat', 'accent');
      lab((G.q1[0] + G.q1[1]) / 2, CY + 140, 560, 'File pleine : tag refusé', 'danger');
      lab((G.q2[0] + G.q2[1]) / 2, CY + 140, 600, 'File pleine : page blanche', 'danger');

      // symbol legend: what each letter of the diagram means, with its unit
      const SYM = [
        ['λ', 'taux d\'arrivée des tags (tags/min), <b>pas</b> un nombre de tags'],
        ['K', 'nombre de serveurs de test (' + K + ' en référence)'],
        ['μ<sub>s</sub>', 'vitesse d\'un serveur de test (runs/min)'],
        ['k<sub>s</sub>', 'places dans la file d\'exécution'],
        ['k<sub>f</sub>', 'places dans la file d\'envoi'],
        ['μ<sub>f</sub>', 'vitesse d\'envoi (résultats/min)'],
        ['ρ', 'charge = λ / capacité : ' + M('ρ<sub>s</sub> = λ/(Kμ<sub>s</sub>)') + ', ' + M('ρ<sub>f</sub> = λ/μ<sub>f</sub>') + ' ; <b>stable si &lt; 1</b>', ' is-wide'],
      ];
      // legend and conventions flow in one column: a wider fallback font pushes the box down, never over the legend
      const foot = L.at('div', 'md-foot', '', root, 140, 660, 1640);
      L.el('div', 'md-leg', SYM.map(([k, v, cls]) => '<p class="md-sym' + (cls || '') + '">' + M(k) + '<span>' + v + '</span></p>').join(''), foot);

      const co = L.el('div', 'callout md-callout', '<div class="callout-h">Nos conventions, sur toutes les slides</div><div class="callout-b md-conv">' +
        '<p><b>Pourquoi « 1 unité de temps = ' + D.unitMin + ' min » ?</b> Le simulateur compte le temps en <b>durée moyenne d\'un run</b>. Pour parler en minutes (critère étudiant : ' + GL.sla + '\u00a0min), on suppose qu\'un run dure ' + D.unitMin + ' min en moyenne (' + M('μ<sub>s</sub>') + ' = ' + muS + ' /min), faute de données réelles de la moulinette.</p>' +
        '<p>On ne montre que des cas <b>stables</b> (' + M('ρ<sub>s</sub>') + ' &lt; 1 et ' + M('ρ<sub>f</sub>') + ' &lt; 1). Chaque point : <b>' + D.reps + ' répétitions</b>, moyenne et <b>IC à ' + Math.round(D.ci * 100) + ' %</b>.</p></div>', foot);
      co.dataset.step = 1;
    },
  });
})();

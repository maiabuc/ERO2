/* 02 · model: the tandem, live, with finite queues so that both losses show; then our
   conventions (units, load, replications), from DATA.meta. */
(function () {
  'use strict';
  const GAP = 27, KS = 8, KF = 4;
  const CY = 420, SRC = 170, Q1E = 700, SRV = 820, Q2E = 1210, SND = 1330, OUT = 1460;
  const G = { cy: CY, src: SRC, q1: [Q1E - KS * GAP - 8, Q1E], srv: SRV, q2: [Q2E - KF * GAP - 8, Q2E], snd: SND, out: OUT, drop: 110 };

  Deck.slide({
    id: 'model',
    mount(root, api) {
      root.innerHTML = '<h2 class="headline">Modélisation de la moulinette</h2>';
      window.Flow(root, api, G, { lam: 3.6, K: 4, mu: 1, muSend: 4.2, ks: KS, kf: KF, speed: 1 });

      const lab = (x, y, w, html, cls) => L.at('p', 'md-lab center ' + (cls || ''), html, root, x - w / 2, y, w);
      lab(SRC + 10, CY - 106, 220, 'Tags<br><span class="math">λ</span>');
      lab((G.q1[0] + G.q1[1]) / 2, CY - 106, 300, 'File d\'exécution<br><span class="math">k<sub>s</sub></span> places');
      lab(SRV, CY - 200, 560, '<span class="math">K</span> = 4 serveurs de test, <span class="math">μ<sub>s</sub></span>');
      lab((G.q2[0] + G.q2[1]) / 2, CY - 106, 260, 'File d\'envoi<br><span class="math">k<sub>f</sub></span> places');
      lab(SND, CY - 106, 220, 'Envoi<br><span class="math">μ<sub>f</sub></span>');
      lab(OUT + 130, CY - 22, 220, 'Résultat', 'accent');
      lab((G.q1[0] + G.q1[1]) / 2, CY + 140, 560, 'File pleine : tag refusé', 'danger');
      lab((G.q2[0] + G.q2[1]) / 2, CY + 140, 600, 'File pleine : page blanche', 'danger');

      const D = window.DATA.meta;
      const co = L.at('div', 'callout', '<div class="callout-h">Nos conventions, sur toutes les slides</div><div class="callout-b md-conv">' +
        '<p><b>1 unité de temps = ' + D.unitMin + ' min</b> : hypothèse, faute de données réelles. Un run de test dure 1 min en moyenne (<span class="math">μ<sub>s</sub></span> = 1 /min).</p>' +
        '<p>Charge <span class="math">ρ<sub>s</sub></span> = λ / (K μ<sub>s</sub>) à l\'exécution, <span class="math">ρ<sub>f</sub></span> = λ / μ<sub>f</sub> à l\'envoi : on ne montre que des cas <b>stables</b>, les deux &lt; 1.</p>' +
        '<p>Chaque point : <b>' + D.reps + ' répétitions</b>, moyenne et <b>IC à ' + Math.round(D.ci * 100) + ' %</b>. K = 4 serveurs en référence, puis dimensionné.</p></div>', root, 140, 680, 1640);
      co.dataset.step = 1;
    },
  });
})();

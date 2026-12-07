/* 02 · model: the tandem, live, with finite queues so that both losses show; then the
   standard model and its stability condition; then our conventions. */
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

      const co = L.at('div', 'callout', '<div class="callout-h">Nos conventions</div><div class="callout-b md-conv">' +
        '<p>Unité de temps : la durée moyenne d\'un run de test, faute de chiffres réels.</p>' +
        '<p>On garde toujours K = 4 serveurs de test et on fait varier λ, <span class="math">k<sub>s</sub></span>, <span class="math">k<sub>f</sub></span> et le backup.</p>' +
        '<p>Chaque résultat est une moyenne sur 30 simulations de 150 000 tags, avec un IC à 95 %.</p></div>', root, 140, 680, 1640);
      co.dataset.step = 1;
    },
  });
})();

/* 01 · title: what the talk is about, and the model running live on the right. */
(function () {
  'use strict';

  Deck.slide({
    id: 'title',
    mount(root, api) {
      root.innerHTML =
        '<p class="tt-kicker">ERO2 · Recherche opérationnelle 2 · EPITA</p>' +
        '<h1 class="tt-hero">La moulinette, un système de files d\'attente</h1>' +
        '<p class="tt-names">' + ['Nathan', 'Maia', 'Adrien', 'Erwan', 'Brieuc'].join('&ensp;·&ensp;') + '</p>';
      window.Flow(root, api, { cy: 540, src: 1010, q1: [1040, 1300], srv: 1385, q2: [1470, 1610], snd: 1690, out: 1790 },
        { lam: 3.4, K: 4, mu: 1, muSend: 5, ks: Infinity, kf: Infinity, speed: 2.2 });
    },
  });
})();

/* 08 · next: where each part of the subject stands, as stops on a line (done, in progress,
   to do); then what we do before the next coaching. */
(function () {
  'use strict';
  const Y = 430, X0 = 240, DX = 206;
  const ITEMS = [
    ['Simulateur validé', 'E0, M/M/1/k', 'done'],
    ['Q1 · Waterfall sans limite', 'E1', 'done'],
    ['Q2 · Files limitées', 'E2, priorité', 'done'],
    ['Q3.1 · Backup sur Q2', 'E3, priorité', 'done'],
    ['Q3 · Systématique ou aléatoire', 'simulé, à mettre en forme', 'half'],
    ['Enquête de terrain', '14 réponses, à élargir', 'half'],
    ['Q4 · Channels and dams', 'à relancer après vos réponses', 'todo'],
    ['Rapport', 'plan prêt', 'todo'],
  ];

  Deck.slide({
    id: 'next',
    mount(root) {
      root.innerHTML = '<h2 class="headline">Où on en est</h2>';
      const s = L.layer(root, 'nx');
      L.svg('line', { x1: X0 - 60, x2: X0 + DX * (ITEMS.length - 1) + 60, y1: Y, y2: Y, class: 'nx-line' }, s);
      ITEMS.forEach(([h, b, st], k) => {
        const x = X0 + k * DX;
        L.svg('circle', { cx: x, cy: Y, r: 20, class: 'nx-stop is-' + st }, s);
        if (st === 'done') L.svg('path', { d: 'M' + (x - 8) + ',' + Y + ' l6,6 l11,-12', class: 'nx-tick' }, s);
        L.at('p', 'nx-h center', h, root, x - 100, Y + 44, 200);
        L.at('p', 'nx-b center', b, root, x - 100, Y + 150, 200);
      });
      L.at('div', 'nx-keys', '<span><i class="is-done"></i>fait</span><span><i class="is-half"></i>en cours</span><span><i class="is-todo"></i>à faire</span>', root, 140, 262, 900);
      const co = L.at('div', 'callout', '<div class="callout-h">D\'ici le prochain coaching</div><div class="callout-b nx-todo">' +
        '<p>Élargir l\'enquête aux PREPA et interroger l\'équipe qui gère la moulinette.</p>' +
        '<p>Finir Q3 : comparer la sauvegarde systématique et la sauvegarde aléatoire sur le temps d\'attente.</p>' +
        '<p>Relancer Q4 quand le fonctionnement du barrage sera confirmé, et commencer le rapport.</p></div>', root, 140, 720, 1640);
      co.dataset.step = 1;
    },
  });
})();

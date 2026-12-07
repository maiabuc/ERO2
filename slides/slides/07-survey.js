/* 07 · survey: who answered, then four questions as bar charts (counts out of the people who
   answered each), then what it changes in the model and the metrics. */
(function () {
  'use strict';
  const W = 800, BAR = 260, LABW = 420;
  // the acceptable delay is read in the order of the delays, with shorter labels
  const DELAY = [
    ['De 1 à moins de 3 minutes', '1 à 3 min'],
    ['De 3 à moins de 5 minutes', '3 à 5 min'],
    ['De 5 à moins de 10 minutes', '5 à 10 min'],
    ['De 10 à moins de 20 minutes', '10 à 20 min'],
    ['20 minutes ou plus', '20 min ou plus'],
  ];

  function chart(root, x, y, title, items, n, stepN) {
    const box = L.at('div', 'sv-chart', '<p class="sv-h">' + title + ' <span class="sv-n">' + n + ' réponses</span></p>', root, x, y, W);
    box.dataset.step = stepN;
    const top = Math.max.apply(null, items.map(it => it[1]));
    items.forEach(([lab, c], k) => {
      const r = L.el('div', 'sv-row' + (k === 0 ? ' is-top' : ''), '<p class="sv-lab">' + lab + '</p><div class="sv-track"><i></i><b class="sv-c num">' + c + '</b></div>', box);
      r.querySelector('i').style.width = (c / n * BAR) + 'px';
      if (c === top && k !== 0) r.classList.add('is-top');
    });
    return box;
  }

  Deck.slide({
    id: 'survey',
    mount(root) {
      const S = window.DATA.survey;
      root.innerHTML = '<h2 class="headline">Enquête de terrain : ce qui compte pour les étudiants</h2>';
      const cur = Object.fromEntries(S.cursus);
      const chips = [
        ['<b>' + S.n + '</b> réponses, les 1er et 2 décembre', 'chip-accent'],
        ['<b>' + (cur.ING || 0) + '</b> ING · <b>' + (cur.PREPA || 0) + '</b> PREPA · ' + (S.n - (cur.ING || 0) - (cur.PREPA || 0)) + ' sans réponse', ''],
        ['médiane : <b>' + L.fmt(S.tagsMedian, 0) + '</b> tags par heure de travail', ''],
      ];
      let cx = 140;
      chips.forEach(([h, cls]) => {
        const c = L.at('div', 'chip ' + cls, h, root, cx, 226);
        cx += c.offsetWidth || 0;
      });
      this.chips = root.querySelectorAll('.chip');

      const acc = Object.fromEntries(S.acceptable);
      chart(root, 140, 312, 'Une seule amélioration ?', S.improve, S.improveN, 1);
      chart(root, 980, 312, 'Délai acceptable hors rush', DELAY.filter(([k]) => acc[k]).map(([k, s]) => [s, acc[k]]), S.acceptableN, 1);
      chart(root, 140, 560, 'Si la demande dépasse la capacité', S.overload, S.overloadN, 2);
      chart(root, 980, 560, 'Sans retour, je renvoie un tag…', S.resend, S.resendN, 2);

      const co = L.at('div', 'callout is-accent sv-co', '<div class="callout-h">Ce que ça change</div><div class="callout-b"><ul class="bullets">' +
        '<li>Métrique n°1 : le <b>p95 du temps de séjour</b>, avec un seuil de 1 à 5 min.</li>' +
        '<li>Un <span class="math">k<sub>s</sub></span> borné, avec refus et délai conseillé, est accepté ; le re-tag reste minoritaire (H2 tient).</li>' +
        '<li>Un seul PREPA : Channels and dams ne peut pas encore être calibré.</li></ul></div>', root, 140, 812, 1640);
      co.dataset.step = 3;
    },
    enter(root) {
      // lay the chips out once they have a size (fonts loaded, slide visible)
      let x = 140;
      this.chips.forEach(c => { c.style.left = x + 'px'; x += c.offsetWidth + 16; });
    },
  });
})();

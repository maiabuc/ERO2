/* 09 · end: thanks, with the model still running on the right, as on the title slide.
   The questions for the staff are asked orally; they are in the speaker notes. */
(function () {
  'use strict';

  Deck.slide({
    id: 'end',
    mount(root, api) {
      root.innerHTML =
        '<h1 class="en-hero">Merci !</h1>' +
        '<p class="en-sub">Place à vos retours.</p>';
      window.Flow(root, api, { cy: 540, src: 1010, q1: [1040, 1300], srv: 1385, q2: [1470, 1610], snd: 1690, out: 1790 },
        { lam: 3.4, K: 4, mu: 1, muSend: 5, ks: Infinity, kf: Infinity, speed: 2.2 });
    },
  });
})();

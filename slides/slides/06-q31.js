/* 06 · Q3.1 (E3 part C): two scenarios of Q2 with blank pages (send load 0.8 and 0.95),
   rerun with backup probability 0, 0.5 and 1. Per row: finished corrections whose result is
   refused at the send queue (seen blank first), split into recovered by the backup and
   never delivered. The sojourn times are in the speaker notes. */
(function () {
  'use strict';
  const BX = 560, BW = 580, MAXP = 0.6, RH = 58, NAME_W = 380;

  Deck.slide({
    id: 'q31',
    mount(root, api) {
      const E = window.DATA.e3;
      root.innerHTML = '<h2 class="headline">Q3.1 · Ce que change le backup</h2>';
      const sx = v => v / MAXP * BW;
      L.at('div', 'q31-leg', '<span class="q31-lh">Corrections terminées dont le résultat est refusé à l\'envoi</span>' +
        '<span><i class="is-rec"></i>récupéré plus tard grâce au backup</span><span><i class="is-lost"></i>jamais livré</span>', root, BX, 232, 880);
      const name = p => p === 0 ? 'sans backup' : p === 1 ? 'backup systématique' : 'backup, <span class="math">p</span> = ' + L.fmt(p, 1);

      let y = 320;
      this.bars = [];
      [0.8, 0.95].forEach(load => {
        L.at('p', 'q31-group', 'Charge d\'envoi ' + L.fmt(load, load === 0.8 ? 1 : 2) + ' · K = 4, <span class="math">k<sub>f</sub></span> = 5', root, 140, y, 1000);
        y += 52;
        E.rows.filter(r => r.rhoSend === load).forEach(r => {
          const row = L.at('div', 'q31-row', '', root, 0, 0);
          if (r.p > 0) row.dataset.step = 1;
          L.at('p', 'q31-name right', name(r.p), row, 140, y + 8, NAME_W);
          const track = L.at('div', 'q31-track', '', row, BX, y, BW);
          const rec = L.el('i', 'is-rec', '', track), lost = L.el('i', 'is-lost', '', track);
          rec.style.width = sx(r.recovered) + 'px';
          lost.style.width = sx(r.lost) + 'px';
          lost.style.left = sx(r.recovered) + 'px';
          let lab = '<b>' + L.pct(r.seen) + '</b>';
          if (r.p === 0) lab += ' <span class="mute">formule : ' + L.pct(r.theory) + '</span>';
          else lab += ' <span class="dim">' + (r.lost > 0 ? 'dont ' + L.pct(r.lost) + ' perdus' : 'aucun perdu') + '</span>';
          L.at('p', 'q31-val num', lab, row, BX + sx(r.seen) + 16, y + 6, 520);
          this.bars.push([rec, lost]);
          y += RH;
        });
        y += 30;
      });
      L.at('p', 'small', E.reps + ' répétitions d\'environ ' + L.int(E.corrections) + ' corrections, mêmes graines', root, 140, y - 6, 1640);
      const co = L.at('div', 'callout is-accent', '<div class="callout-h">À retenir</div><div class="callout-b">Le backup supprime les pertes, mais plus d\'étudiants voient d\'abord une page blanche, et l\'attente s\'allonge. On rapporte trois chiffres : pages blanches vues, récupérées, perdues.</div>', root, 140, 880, 1640);
      co.dataset.step = 2;
    },
    step(root, i, dir, api) {
      if (i > 1) return;
      const bars = this.bars.flat();
      if (dir !== 1 || api.reduced) { api.gsap.set(bars, { scaleX: 1 }); return; }
      const fresh = i === 0 ? [this.bars[0], this.bars[3]] : [this.bars[1], this.bars[2], this.bars[4], this.bars[5]];
      api.tl().fromTo(fresh.flat(), { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: 'power3.out', stagger: 0.08 }, 0.2);
    },
  });
})();

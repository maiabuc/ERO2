/* 07 · sizing K (E5): bounded Waterfall at the reference load, K = 4 to 8 (K = 2 and 3 have
   ρ_s ≥ 1 and are left out of the chart). Left: p95 of the sojourn time per K against the
   5-min hard criterion, with the load and the share under 1 min. Right: is K + 1 worth it?
   Cohen's d and the minimum gain, step by step; then the sensitivity to the load. */
(function () {
  'use strict';
  const B = { x0: 330, x1: 980, y0: 650, y1: 380 };
  const KS = [4, 5, 6, 7, 8];
  const TX = 1090;

  Deck.slide({
    id: 'sizing',
    mount(root, api) {
      const E = window.DATA.e5;
      const rows = E.cases.reference;
      const dec = E.decisions.find(d => d.case === 'reference');
      root.innerHTML = '<h2 class="headline">' + dec.Kmin + ' serveurs suffisent, ' + dec.Krec + ' sont recommandés</h2>';
      L.at('p', 'q1-rho', 'Waterfall borné · λ = ' + L.fmt(E.lamRef, 1) + ' /min, μ<sub>s</sub> = ' + E.muS + ' /min, μ<sub>f</sub> = ' + E.muF + ' /min, <span class="math">k<sub>s</sub></span> = ' + E.ks + ', <span class="math">k<sub>f</sub></span> = ' + E.kf + ' · ' + E.reps + ' rép. appariées × ' + L.int(E.jobs) + ' tags, IC 95 %', root, 140, 216, 1640);

      // ---- left: p95 per K
      const s = L.layer(root, 'sz');
      const ymax = 6;
      const sy = L.scale(0, ymax, B.y0, B.y1);
      const slot = (B.x1 - B.x0) / KS.length, bw = 84;
      L.at('p', 'q1-title', 'p95 du temps de séjour (min)', root, 140, 278, 840);
      [0, 2, 4, 6].forEach(v => {
        L.svg('line', { x1: B.x0, x2: B.x1, y1: sy(v), y2: sy(v), class: 'grid' }, s);
        L.at('p', 'tick right num', v, root, B.x0 - 96, sy(v) - 16, 84);
      });
      L.svg('line', { x1: B.x0, x2: B.x1 + 10, y1: sy(E.sla), y2: sy(E.sla), class: 'sz-sla' }, s);
      L.at('p', 'sz-sla-lab', 'critère dur : ' + E.sla + ' min', root, B.x1 - 300, sy(E.sla) - 42, 300).classList.add('right');
      L.at('p', 'sz-rowlab right', 'K', root, 140, B.y0 + 10, 170);
      L.at('p', 'sz-rowlab right', '<span class="math">ρ<sub>s</sub></span>', root, 140, B.y0 + 50, 170);
      L.at('p', 'sz-rowlab right', 'livrés ≤ 1 min', root, 140, B.y0 + 90, 170);
      L.at('p', 'sz-rowlab right', 'refusés', root, 140, B.y0 + 130, 170);
      this.bars = [];
      KS.forEach((K, k) => {
        const r = rows.find(x => x.K === K);
        const cx = B.x0 + slot * (k + 0.5);
        const cls = K === dec.Krec ? 'is-rec' : K === dec.Kmin ? 'is-min' : '';
        const bar = L.svg('rect', { x: cx - bw / 2, y: sy(r.p95), width: bw, height: B.y0 - sy(r.p95), rx: 4, class: 'sz-bar ' + cls }, s);
        this.bars.push(bar);
        L.at('p', 'sz-val center num', L.fmt(r.p95, 2), root, cx - 70, sy(r.p95) - 40, 140);
        L.at('p', 'sz-k center num ' + cls, K, root, cx - 60, B.y0 + 10, 120);
        L.at('p', 'sz-cell center num', L.fmt(r.rho, 2), root, cx - 70, B.y0 + 50, 140);
        L.at('p', 'sz-cell center num', L.pct(r.le1), root, cx - 70, B.y0 + 90, 140);
        L.at('p', 'sz-cell center num', L.pct(r.refused), root, cx - 70, B.y0 + 130, 140);
      });
      const excl = rows.filter(x => x.rho >= 1).map(x => 'K = ' + x.K + ' (ρ<sub>s</sub> = ' + L.fmt(x.rho, 2) + ')');
      if (excl.length) L.at('p', 'small', excl.join(', ') + ' : surchargés, non montrés.', root, 140, B.y0 + 182, 900);

      // ---- right: is K + 1 worth it?
      const T = L.at('div', 'sz-tab', '', root, 0, 0);
      T.dataset.step = 1;
      L.at('p', 'q1-title', 'Un serveur de plus vaut-il le coup ?', T, TX, 278, 700);
      L.at('p', 'sz-th', 'gain p95', T, TX + 140, 336, 200);
      L.at('p', 'sz-th', 'gain ≤ 1 min', T, TX + 340, 336, 200);
      L.at('p', 'sz-th', 'd de Cohen', T, TX + 540, 336, 150);
      E.steps.filter(st => st.K >= dec.Kmin).forEach((st, k) => {
        const y = 386 + k * 64;
        const p = st.crit.sojourn_p95, q = st.crit.sojourn_le_1;
        const main = p.worth ? p : q;
        L.at('p', 'sz-step num' + (st.worth ? '' : ' is-no'), (st.worth ? '✓ ' : '✗ ') + st.K + ' → ' + st.next, T, TX, y, 140);
        L.at('p', 'sz-td num' + (p.worth ? ' is-ok' : ''), '−' + L.fmt(p.gain * 60, 0) + ' s', T, TX + 140, y, 200);
        L.at('p', 'sz-td num' + (q.worth ? ' is-ok' : ''), '+' + L.fmt(q.gain * 100, 1) + ' pts', T, TX + 340, y, 200);
        L.at('p', 'sz-td num', L.fmt(main.d, 1), T, TX + 540, y, 150);
      });
      L.at('p', 'sz-note', 'Seuil : gain ≥ ' + Math.round(E.minGain.share * 100) + ' pts ou ' + Math.round(E.minGain.minutes * 60) + ' s par serveur ajouté. Avec ' + E.reps + ' longues répétitions, d dépasse 10 dès 1,6 pt : <b>d seul accepterait tout</b>.', T, TX, 386 + 4 * 64 + 8, 690);
      const lo = E.decisions.find(d => d.case.startsWith('low')), hi = E.decisions.find(d => d.case.startsWith('high'));
      L.at('p', 'sz-note', 'Charge −20 % : K = ' + lo.Krec + ' · charge +20 % : <b>K = ' + hi.Krec + '</b> (K<sub>min</sub> = ' + hi.Kmin + ' partout).', T, TX, 386 + 4 * 64 + 120, 690);

      const r6 = rows.find(x => x.K === dec.Krec);
      const co = L.at('div', 'callout is-accent', '<div class="callout-h">Décision</div><div class="callout-b"><b>K = ' + dec.Krec + '</b> : p95 ' + L.fmt(r6.p95, 2) + ' min, ' + L.pct(r6.qos) + ' livrés en ≤ 5 min, ' + L.pct(r6.le1) + ' en ≤ 1 min. Au-delà, un serveur de plus n\'achète presque rien.</div>', root, 140, 884, 1640);
      co.dataset.step = 2;
    },
    step(root, i, dir, api) {
      if (i !== 0) return;
      if (dir !== 1 || api.reduced) { api.gsap.set(this.bars, { scaleY: 1, transformOrigin: '50% 100%' }); return; }
      api.tl().fromTo(this.bars, { scaleY: 0, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 0.8, ease: 'power3.out', stagger: 0.08 }, 0.2);
    },
  });
})();

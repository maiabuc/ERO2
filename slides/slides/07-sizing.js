/* 07 · sizing K (E5): bounded Waterfall at the reference load, K = 4 to 8 (K = 2 and 3 have
   ρ_s ≥ 1 and are left out of the chart). Management message: what the 2 extra servers buy.
   Left: p95 of the sojourn time per K against the 5-min criterion, with the load and the
   share under 1 min. Right: is K + 1 worth it? Cohen's d and the minimum gain, step by step.
   Proof band underneath. */
(function () {
  'use strict';
  const B = { x0: 330, x1: 980, y0: 630, y1: 380 };
  const KS = [4, 5, 6, 7, 8];
  const TX = 1090;

  Deck.slide({
    id: 'sizing',
    mount(root, api) {
      const E = window.DATA.e5;
      const rows = E.cases.reference;
      const dec = E.decisions.find(d => d.case === 'reference');
      const r4 = rows.find(x => x.K === dec.Kmin), r6 = rows.find(x => x.K === dec.Krec);
      const extra = dec.Krec - dec.Kmin;
      root.innerHTML = '<h2 class="headline is-msg"><em>' + extra + ' serveurs de plus</em> : ' + L.pct(r6.le1) + ' des résultats en moins d\'1 min au lieu de ' + L.pct(r4.le1) + '</h2>';

      // ---- left: p95 per K
      const s = L.layer(root, 'sz');
      const ymax = 6;
      const sy = L.scale(0, ymax, B.y0, B.y1);
      const slot = (B.x1 - B.x0) / KS.length, bw = 84;
      L.at('p', 'q1-title', 'Temps pour 95 % des résultats (p95, min)', root, 140, 262, 860);
      [0, 2, 4, 6].forEach(v => {
        L.svg('line', { x1: B.x0, x2: B.x1, y1: sy(v), y2: sy(v), class: 'grid' }, s);
        L.at('p', 'tick right num', v, root, B.x0 - 96, sy(v) - 16, 84);
      });
      L.svg('line', { x1: B.x0, x2: B.x1 + 10, y1: sy(E.sla), y2: sy(E.sla), class: 'sz-sla' }, s);
      L.at('p', 'sz-sla-lab', 'exigence 1 : ' + E.sla + ' min', root, B.x1 - 300, sy(E.sla) - 42, 300).classList.add('right');
      L.at('p', 'sz-rowlab right', 'serveurs K', root, 140, B.y0 + 10, 170);
      L.at('p', 'sz-rowlab right', '<span class="math">ρ<sub>s</sub></span>', root, 140, B.y0 + 48, 170);
      L.at('p', 'sz-rowlab right', 'livrés ≤ 1 min', root, 140, B.y0 + 86, 170);
      L.at('p', 'sz-rowlab right', 'refusés', root, 140, B.y0 + 124, 170);
      this.bars = [];
      KS.forEach((K, k) => {
        const r = rows.find(x => x.K === K);
        const cx = B.x0 + slot * (k + 0.5);
        const cls = K === dec.Krec ? 'is-rec' : K === dec.Kmin ? 'is-min' : '';
        const bar = L.svg('rect', { x: cx - bw / 2, y: sy(r.p95), width: bw, height: B.y0 - sy(r.p95), rx: 4, class: 'sz-bar ' + cls }, s);
        this.bars.push(bar);
        L.at('p', 'sz-val center num', L.fmt(r.p95, 2), root, cx - 70, sy(r.p95) - 40, 140);
        L.at('p', 'sz-k center num ' + cls, K, root, cx - 60, B.y0 + 10, 120);
        L.at('p', 'sz-cell center num', L.fmt(r.rho, 2), root, cx - 70, B.y0 + 48, 140);
        L.at('p', 'sz-cell center num' + (cls ? ' ' + cls : ''), L.pct(r.le1), root, cx - 70, B.y0 + 86, 140);
        L.at('p', 'sz-cell center num', L.pct(r.refused), root, cx - 70, B.y0 + 124, 140);
      });
      const excl = rows.filter(x => x.rho >= 1).map(x => 'K = ' + x.K + ' (ρ<sub>s</sub> = ' + L.fmt(x.rho, 2) + ')');
      if (excl.length) L.at('p', 'fine', excl.join(', ') + ' : surchargés, non montrés.', root, 330, B.y0 + 172, 680);

      // ---- right: is K + 1 worth it?
      const T = L.at('div', 'sz-tab', '', root, 0, 0);
      T.dataset.step = 1;
      L.at('p', 'q1-title', 'Un serveur de plus vaut-il le coup ?', T, TX, 262, 700);
      L.at('p', 'sz-th', 'gain p95', T, TX + 140, 322, 200);
      L.at('p', 'sz-th', 'gain ≤ 1 min', T, TX + 340, 322, 200);
      L.at('p', 'sz-th', 'd de Cohen', T, TX + 540, 322, 150);
      const shown = E.steps.filter(st => st.K >= dec.Kmin && st.K < KS[KS.length - 1]);
      shown.forEach((st, k) => {
        const y = 366 + k * 60;
        const p = st.crit.sojourn_p95, q = st.crit.sojourn_le_1;
        const main = p.worth ? p : q;
        L.at('p', 'sz-step num' + (st.worth ? '' : ' is-no'), (st.worth ? '✓ ' : '✗ ') + st.K + ' → ' + st.next, T, TX, y, 140);
        L.at('p', 'sz-td num' + (p.worth ? ' is-ok' : ''), '−' + L.fmt(p.gain * 60, 0) + ' s', T, TX + 140, y, 200);
        L.at('p', 'sz-td num' + (q.worth ? ' is-ok' : ''), '+' + L.fmt(q.gain * 100, 1) + ' pts', T, TX + 340, y, 200);
        L.at('p', 'sz-td num', L.fmt(main.d, 1), T, TX + 540, y, 150);
      });
      const s45 = E.steps.find(st => st.K === dec.Kmin), s56 = E.steps.find(st => st.K === dec.Kmin + 1), s67 = E.steps.find(st => st.K === dec.Krec);
      const lo = E.decisions.find(d => d.case.startsWith('low')), hi = E.decisions.find(d => d.case.startsWith('high'));
      L.at('p', 'sz-note', 'Gras = gain utile (≥ ' + Math.round(E.minGain.share * 100) + ' pts ou ' + Math.round(E.minGain.minutes * 60) + ' s). d = ' + L.fmt(s67.crit.sojourn_le_1.d, 1) + ' pour +' + L.fmt(s67.crit.sojourn_le_1.gain * 100, 1) + ' pt : <b>d seul accepterait tout</b>.<br>Charge −20 % : K = ' + lo.Krec + ' · charge +20 % : <b>K = ' + hi.Krec + '</b>.', T, TX, 366 + shown.length * 60 + 14, 690);

      const pf = L.proof(root, [
        ['Modèle', 'M/M/K/(K+' + E.ks + ') → M/M/1/(1+' + E.kf + '), K = 4 à 8 · coût = K × coût unitaire'],
        ['Charge', 'λ = ' + L.fmt(E.lamRef, 1) + ' /min · <span class="math">ρ<sub>s</sub></span> = ' + L.fmt(r4.rho, 2) + ' (K = ' + dec.Kmin + ') → ' + L.fmt(r6.rho, 2) + ' (K = ' + dec.Krec + ') · <span class="math">ρ<sub>f</sub></span> = ' + L.fmt(r6.rhoSend, 2)],
        ['Mesure', 'n = ' + E.reps + ' rép. appariées × ' + L.int(E.jobs) + ' tags · ≤ 1 min à K = ' + dec.Krec + ' : ' + L.fmt(r6.le1 * 100, 1) + ' ± ' + L.fmt(r6.le1Ci * 100, 2) + ' pts (IC 95 %)'],
        ['Verdict', dec.Kmin + '→' + (dec.Kmin + 1) + ' : d = ' + L.fmt(s45.crit.sojourn_p95.d, 1) + ' ✓ · ' + (dec.Kmin + 1) + '→' + dec.Krec + ' : d = ' + L.fmt(s56.crit.sojourn_le_1.d, 1) + ' ✓ · ' + dec.Krec + '→' + (dec.Krec + 1) + ' : +' + L.fmt(s67.crit.sojourn_le_1.gain * 100, 1) + ' pt &lt; ' + Math.round(E.minGain.share * 100) + ' ✗'],
      ], 868);
      pf.dataset.step = 2;
    },
    step(root, i, dir, api) {
      if (i !== 0) return;
      if (dir !== 1 || api.reduced) { api.gsap.set(this.bars, { scaleY: 1, transformOrigin: '50% 100%' }); return; }
      api.tl().fromTo(this.bars, { scaleY: 0, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 0.8, ease: 'power3.out', stagger: 0.08 }, 0.2);
    },
  });
})();

/* A1 · method (docs/RESULTS.md §1, ADR-001, ADR-002): the four steps as a flow, theory as the
   reference, then the same four steps followed on one decision (E5, K = 5 → 6 → 7). */
(function () {
  'use strict';
  const X0 = 140, BW = 370, GAP = (1640 - 4 * BW) / 3, Y = 280, BH = 350;

  Deck.slide({
    id: 'a1-method',
    mount(root) {
      const D = window.DATA, G = D.goal, E5 = D.e5;
      const dec = E5.decisions.find(d => d.case === 'reference');
      const k6 = E5.cases.reference.find(x => x.K === dec.Krec);
      const s56 = E5.steps.find(s => s.K === dec.Krec - 1).crit.sojourn_le_1;
      const s67 = E5.steps.find(s => s.K === dec.Krec).crit.sojourn_le_1;
      const pts = v => L.fmt(v * 100, 1) + ' pt' + (v * 100 >= 2 ? 's' : '');
      const M = t => '<span class="math">' + t + '</span>';
      root.innerHTML = '<h2 class="headline is-msg">Notre démarche en 4 étapes : <em>la théorie valide</em>, puis la simulation décide sur les critères étudiants</h2>';

      const STEPS = [
        ['Nommer le modèle', 'En notation de Kendall, ex. ' + M('M/M/K/(K+k<sub>s</sub>) → M/M/1/(1+k<sub>f</sub>)') + ', avec ses hypothèses H1–H10 (annexe A3).', 'qsim/scenarios.py', ''],
        ['Vérifier la stabilité', M('ρ<sub>s</sub> = λ/(Kμ<sub>s</sub>)') + ' &lt; 1 et ' + M('ρ<sub>f</sub> = λ/μ<sub>f</sub>') + ' &lt; 1 à chaque étage, avant toute comparaison. Sinon : pas de formule, cas écarté.', 'qsim.theory.stability', ''],
        ['Théorie = référence', D.meta.reps + ' répétitions par point, IC 95\u202f%, écart relatif à la formule. Résultat : ' + D.e0.inCi + ' / ' + D.e0.n + ' valeurs dans l\'IC.', 'compare_to_theory · E0–E2', ' is-ref'],
        ['Décider pour le client', 'Sur les 4 critères étudiants : d de Cohen ≥ ' + L.fmt(G.dMin, 1) + ' (IC sans 0) <b>et</b> gain ≥ ' + Math.round(G.minGain.share * 100) + ' pts ou ' + Math.round(G.minGain.minutes * 60) + ' s, sans dégrader le p95.', 'cohen_d · effect_size.py', ' is-ref'],
      ];
      const lay = L.layer(root, 'a1');
      STEPS.forEach(([h, rule, tool, cls], k) => {
        const x = X0 + k * (BW + GAP);
        const b = L.at('div', 'm-step' + cls, '<p class="m-n">' + (k + 1) + '</p><p class="ax-h">' + h + '</p><p class="m-rule">' + rule + '</p><p class="m-tool mono">' + tool + '</p>', root, x, Y, BW);
        b.style.height = BH + 'px';
        if (k < 3) L.arrow(lay, 'M' + (x + BW + 8) + ',' + (Y + 60) + ' L' + (x + BW + GAP - 8) + ',' + (Y + 60), 'a1');
      });
      L.at('p', 'm-back', 'Là où il n\'y a pas de formule fermée (backup, priorité ING / PREPA), c\'est le simulateur validé à l\'étape 3 qui décide.', root, X0, Y + BH + 20, 1640);

      const ex = L.at('div', 'm-ex', '<p class="m-ex-h">Les 4 étapes sur une décision : combien de serveurs de test ? (E5)</p>' +
        '<p class="ax-t">' + M('M/M/K/(K+' + E5.ks + ') → M/M/1/' + (1 + E5.kf)) + ', λ = ' + L.fmt(E5.lamRef, 1) + ' /min, K = 2 à 8.</p>' +
        '<p class="ax-t">K = ' + dec.Krec + ' : ' + M('ρ<sub>s</sub>') + ' = ' + L.fmt(k6.rho, 2) + ', ' + M('ρ<sub>f</sub>') + ' = ' + L.fmt(k6.rhoSend, 2) + ' : stable.</p>' +
        '<p class="ax-t">Refus K = ' + dec.Krec + ' : formule ' + L.pct(E5.thRefusedK6) + ', simulation ' + L.pct(k6.refused) + '.</p>' +
        '<p class="ax-t">' + (dec.Krec - 1) + ' → ' + dec.Krec + ' : +' + pts(s56.gain) + ' en ≤ ' + G.target + ' min, d = ' + L.fmt(s56.d, 1) + ' : <b>oui</b>. ' + dec.Krec + ' → ' + (dec.Krec + 1) + ' : +' + pts(s67.gain) + ', d = ' + L.fmt(s67.d, 1) + ' : <b>non</b>.</p>', root, X0, 730, 1640);
      ex.style.alignContent = 'start';
    },
  });
})();

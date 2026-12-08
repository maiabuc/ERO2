/* A5 · statistical method (docs/MODEL.md H10 and denominators, docs/GOAL.md, ADR-001, ADR-002,
   ITERATIONS §5 bis and §11): protocol, effect size, and which tag enters which metric. */
(function () {
  'use strict';
  const CW = (1640 - 2 * 28) / 3, Y = 250, H = 660;

  Deck.slide({
    id: 'a5-stats',
    mount(root) {
      const D = window.DATA, A = D.annex, G = D.goal;
      const n = D.meta.reps, counted = D.e0.conv.find(x => x.reps === n).tags;
      const I = t => '<i>' + t + '</i>';
      const frac = (a, b) => '<span class="st-frac"><span>' + a + '</span><span>' + b + '</span></span>';
      root.innerHTML = '<h2 class="headline is-msg">Méthode statistique : <em>une répétition = une observation</em>, des graines choisies selon la question</h2>';

      const c1 = L.at('div', 'st-col', '<p class="ax-h">Protocole</p><ul class="bullets">' +
        '<li><b>' + n + ' répétitions</b> indépendantes par point (ADR-001 ; 30 avant).</li>' +
        '<li><b>' + L.int(A.jobsPerRep) + ' tags</b> par répétition ; les premiers ' + Math.round(A.warmup * 100) + ' % (chauffe) sont écartés : ' + L.int(counted) + ' comptés.</li>' +
        '<li><b>IC 95 % de Student</b> sur les ' + n + ' moyennes de répétition :</li></ul>' +
        '<p class="st-f">' + I('x̄') + ' ± ' + I('t') + '<sub>0,975 ; ' + I('n') + '−1</sub> · ' + frac(I('s'), '√' + I('n')) + '</p>' +
        '<ul class="bullets"><li><b>Face à une formule</b> : graines propres à chaque point, sinon toute la courbe bouge d\'un bloc.</li>' +
        '<li class="is-accent"><b>Entre deux configurations</b> : mêmes graines, donc mêmes arrivées : comparaison appariée.</li></ul>', root, 140, Y, CW);
      c1.style.height = H + 'px';

      const c2 = L.at('div', 'st-col is-acc', '<p class="ax-h">Un gain réel et utile</p>' +
        '<p class="st-f">' + I('d') + ' = ' + frac(I('x̄') + '<sub>B</sub> − ' + I('x̄') + '<sub>A</sub>', I('s') + '<sub>poolée</sub>') + '</p>' +
        '<p class="st-f">' + I('d') + '<sub>z</sub> = ' + frac(I('moyenne') + '(Δ)', I('s') + '<sub>Δ</sub>') + ' &nbsp;<span style="font-family:var(--font-sans);font-size:20px">appariés</span></p>' +
        '<ul class="bullets">' +
        '<li>IC de d : bootstrap ' + L.int(A.nBoot) + ' tirages (E5), loi t non centrale exacte (E4).</li>' +
        '<li class="is-accent"><b>Règle :</b> d ≥ ' + L.fmt(G.dMin, 1) + ', IC sans 0, <b>et</b> gain ≥ ' + Math.round(G.minGain.share * 100) + ' pts ou ' + L.fmt(G.minGain.minutes, 1) + ' min, p95 non dégradé.</li>' +
        '<li>Exception assumée : critère 2 (zéro page blanche), backup recommandé sous le seuil.</li></ul>', root, 140 + CW + 28, Y, CW);
      c2.style.height = H + 'px';

      const ROWS = [
        ['Refus', 'tags soumis'],
        ['Pages blanches', 'runs terminés'],
        ['Séjour moyen, p95', 'résultats livrés, renvoyés compris'],
        ['QoS ≤ ' + G.sla + ' min (E3b, E4)', 'runs terminés ou tags sortis : non livré = en retard'],
        ['QoS ≤ ' + G.sla + ' min (E5)', 'livrés seulement ; <span class="mono">qos_submitted</span> à côté'],
        ['Théorie vs simulation', 'configurations stables seulement (ρ &lt; 1)'],
      ];
      const c3 = L.at('div', 'st-col', '<p class="ax-h">Quel tag entre dans quelle mesure</p>' +
        '<table class="ax-table"><colgroup><col style="width:46%"><col></colgroup><thead><tr><th>Mesure</th><th>Compté sur</th></tr></thead><tbody>' +
        ROWS.map(([k, v]) => '<tr><td class="k">' + k + '</td><td class="v">' + v + '</td></tr>').join('') + '</tbody></table>' +
        '<p class="ax-t">Le dénominateur de la QoS reste <b>à unifier</b> : nous recommandons de compter refus et non-livrés comme en retard.</p>', root, 140 + 2 * (CW + 28), Y, CW);
      c3.style.height = H + 'px';
    },
  });
})();

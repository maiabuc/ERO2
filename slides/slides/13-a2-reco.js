/* A2 · recommendation in one sentence (the recommended system of docs/RESULTS.md), the three
   next steps we ask management to take, then the limits. Moved from the talk to the annexes:
   the notes of slide 10 now end with the one-sentence recommendation. */
(function () {
  'use strict';
  const CW = 528, GAP = 28;

  Deck.slide({
    id: 'a2-reco',
    mount(root) {
      const D = window.DATA, G = D.goal;
      const dec = D.e5.decisions.find(d => d.case === 'reference');
      const k4 = D.e5.cases.reference.find(x => x.K === dec.Kmin), k6 = D.e5.cases.reference.find(x => x.K === dec.Krec);
      const okP = D.e4.rows.filter(r => r.rec.system === 'priority_ing' && r.priority_ing.ING.sojourn_p95.v <= G.sla);
      const f = v => L.fmt(v, 1);
      root.innerHTML = '<h2 class="headline is-msg">Recommandation : passer à <em>' + dec.Krec + ' serveurs</em>, files de ' + D.e5.ks + ', backup tant que l\'envoi suit, priorité ING en rush</h2>';
      L.at('p', 'rc-lead', 'Pour l\'étudiant : ' + L.pct(k6.le1) + ' des résultats en moins d\'' + G.target + ' min au lieu de ' + L.pct(k4.le1) + ', 95 % en ' + L.fmt(k6.p95, 1) + ' min, plus aucun résultat perdu là où l\'envoi a de la marge.', root, 140, 262, 1640);

      L.at('p', 'sz-th', 'Trois décisions pour la direction', root, 140, 390, 900);
      const STEPS = [
        ['Valider sur les vraies données', 'Mesurer sur la moulinette réelle le débit de tags λ, la durée des runs et le ratio ING / PREPA, puis relancer les mêmes expériences (scripts prêts).'],
        ['Choisir la règle d\'équité', 'Priorité ING entre ρ = ' + f(okP[0].rho) + ' et ' + f(okP[okP.length - 1].rho) + ' : les PREPA attendent plus. À poids égaux, le choix bascule. C\'est une décision politique, pas technique.'],
        ['Piloter avant de généraliser', 'Ajouter ' + (k6.cost - k4.cost) + ' serveurs sur une période de rendu ; suivre le p95, la part en ≤ ' + G.target + ' min, les refus et les pages blanches ; garder si le gain mesuré passe notre règle.'],
      ];
      STEPS.forEach(([h, b], k) => {
        const c = L.at('div', 'rc-card', '<p class="rc-n">' + (k + 1) + '</p><p class="rc-h">' + h + '</p><p class="rc-b">' + b + '</p>', root, 140 + k * (CW + GAP), 440, CW);
        c.style.minHeight = '330px';
      });

      L.at('p', 'rc-lim', '<b>Limites.</b> 1 unité = ' + G.unitMin + ' min, λ et le ratio ING / PREPA sont des hypothèses ; durées exponentielles : près de la saturation, la forme réelle des runs change le p95. Les scénarios de référence du dimensionnement et du backup restent à unifier.', root, 140, 850, 1640);
    },
  });
})();

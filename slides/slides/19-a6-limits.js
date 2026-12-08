/* A6 · limits and next steps (docs/RESULTS.md §5, docs/STATUS.md, ADR-002, slide 12). */
(function () {
  'use strict';

  Deck.slide({
    id: 'a6-limits',
    mount(root) {
      const D = window.DATA, A = D.annex;
      const M = t => '<span class="math">' + t + '</span>';
      const sh = A.shapes.filter(x => x.rho === 0.95).map(x => x.ratio);
      const flip = D.e4.rows.filter(r => r.rec.system === 'priority_ing' && !r.rec.robust);
      root.innerHTML = '<h2 class="headline is-msg">Limites : des <em>gains relatifs</em>, à confirmer sur la vraie moulinette</h2>';
      const ROWS = [
        ['Paramètres provisoires', 'λ, durée d\'un run, ' + M('μ<sub>f</sub>') + ', ratio ING / PREPA : pas de chiffres réels (H4, H7)', 'Mesurer sur la moulinette réelle, <b>relancer les mêmes scripts</b> (issue #9)'],
        ['Durées exponentielles', 'Près de la saturation, ' + L.fmt(Math.min.apply(null, sh), 1) + ' à ' + L.fmt(Math.max.apply(null, sh), 1) + ' × le séjour prédit selon la forme (E1-C)', 'Obtenir la <b>distribution réelle</b> des durées de run'],
        ['Scénarios non unifiés', 'E5 : ' + M('k<sub>s</sub>') + ' = ' + M('k<sub>f</sub>') + ' = ' + D.e5.ks + ', envoi rapide ; E3b : ' + M('k<sub>f</sub>') + ' = ' + D.e3b.kf + ', envoi chargé', 'Décision d\'équipe, puis <b>relance commune</b>'],
        ['Dénominateur de la QoS', 'E3b, E4 : refus et non-livrés en retard ; E5 : livrés seulement', '<b>Unifier</b> : les compter en retard'],
        ['Équité ING / PREPA', 'Pondération par tags ; à poids égaux, la reco bascule à ρ = ' + flip.map(r => L.fmt(r.rho, 1)).join('–'), 'Décision d\'équipe ; tester une <b>priorité gardée</b> (vieillissement)'],
        ['Règle de décision', 'ADR-002 appliquée, en attente de validation ; trois implémentations du d', 'Valider le seuil, <b>fusionner</b> en un seul helper'],
        ['Comportement des étudiants', 'Arrivées indépendantes de l\'état (H2) ; enquête : ' + D.survey.n + ' réponses', 'Modéliser re-tag et rush avant rendu ; <b>entretiens</b>'],
      ];
      const cols = '<colgroup><col style="width:330px"><col><col style="width:560px"></colgroup>';
      const t = L.at('table', 'ax-table', cols + '<thead><tr><th>Limite</th><th>État</th><th>Prochaine étape</th></tr></thead><tbody>' +
        ROWS.map(([k, s, x]) => '<tr><td class="k">' + k + '</td><td class="st">' + s + '</td><td class="nx">' + x + '</td></tr>').join('') + '</tbody>', root, 140, 250, 1640);
      t.style.width = '1640px';
    },
  });
})();

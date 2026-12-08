/* A3 · model hypotheses H1-H10 (docs/MODEL.md), condensed: what is assumed, the value used,
   and its status (convention, placeholder, our reading of the subject to confirm, tested...). */
(function () {
  'use strict';

  Deck.slide({
    id: 'a3-hyp',
    mount(root) {
      const D = window.DATA, A = D.annex;
      const M = t => '<span class="math">' + t + '</span>';
      const sh = A.shapes.filter(x => x.rho === 0.95).map(x => x.ratio);
      const ST = {
        conv: ['Convention', 'is-conv'], ph: ['Provisoire', 'is-ph'], read: ['Notre lecture', 'is-read'],
        ok: ['Testée', 'is-ok'], simp: ['Simplification', ''], meth: ['Méthode', 'is-conv'], rev: ['À revoir (enquête)', 'is-ph'],
      };
      const ROWS = [
        ['H1', 'Unité de temps', '1 unité = durée moyenne d\'un run ING = ' + D.goal.unitMin + ' min ; débits en runs par serveur', 'conv'],
        ['H2', 'Arrivées', 'Poisson, λ constant, population infinie ; pas de re-tag après un échec ni de rush avant un rendu', 'rev'],
        ['H3', 'Durée d\'un run', 'Exponentielle ; constante, Erlang et log-normale testées (E1-C) : ' + L.fmt(Math.min.apply(null, sh), 2) + ' à ' + L.fmt(Math.max.apply(null, sh), 2) + ' × la formule à ρ = 0,95', 'ok'],
        ['H4', 'Envoi d\'un résultat', '1/10 d\'un run en moyenne, un serveur : ' + M('μ<sub>f</sub>') + ' = ' + D.e5.muF, 'ph'],
        ['H5', 'Files finies', M('k<sub>s</sub>') + ', ' + M('k<sub>f</sub>') + ' = places d\'attente ; file pleine : refus à l\'entrée, page blanche à l\'envoi', 'read'],
        ['H6', 'Backup', 'Sauvegarde avec probabilité p ; refusé à l\'envoi, renvoyé après un délai exponentiel ; ' + M('μ<sub>b</sub>') + ' = ' + D.e3b.muBackup + ', stockage illimité', 'read'],
        ['H7', 'Populations', 'ING tague ' + D.e4.ratio + ' × plus que PREPA ; un run PREPA est ' + L.fmt(D.e4.muIng / D.e4.muPrepa, 0) + ' × plus long', 'ph'],
        ['H8', 'Barrage', 'Périodique : fermé ' + M('t<sub>b</sub>') + ', ouvert ' + M('t<sub>b</sub>') + '/2 ; tags ING retenus (variante : refusés) ; PREPA jamais bloqué', 'read'],
        ['H9', 'Ce qu\'on ignore', 'Pas de préemption, de panne, de timeout, ni de quota de tags par étudiant', 'simp'],
        ['H10', 'Statistique', D.meta.reps + ' répétitions × ' + L.int(A.jobsPerRep) + ' tags, ' + Math.round(A.warmup * 100) + ' % de chauffe écartés, IC 95 % de Student (annexe A5)', 'meth'],
      ];
      root.innerHTML = '<h2 class="headline is-msg">Hypothèses : <em>des valeurs provisoires</em> et trois lectures du sujet à confirmer</h2>';
      const cols = '<colgroup><col style="width:90px"><col style="width:270px"><col><col style="width:250px"></colgroup>';
      const head = '<tr><th>#</th><th>Sujet</th><th>Ce qu\'on suppose</th><th>Statut</th></tr>';
      const body = ROWS.map(([k, s, v, st]) => '<tr><td class="k">' + k + '</td><td><b>' + s + '</b></td><td class="v">' + v + '</td><td><span class="ax-chip ' + ST[st][1] + '">' + ST[st][0] + '</span></td></tr>').join('');
      // table and legend in one column: a wider fallback font pushes the legend down, not over the table
      const wrap = L.at('div', 'ax-wrap', '', root, 140, 262, 1640);
      const t = L.el('table', 'ax-table', cols + '<thead>' + head + '</thead><tbody>' + body + '</tbody>', wrap);
      t.style.width = '1640px';
      L.el('div', 'ax-leg', '<span><span class="ax-chip is-ph">Provisoire</span> pas de donnée réelle : résultats relatifs</span><span><span class="ax-chip is-read">Notre lecture</span> à confirmer par l\'équipe pédagogique</span><span><span class="ax-chip is-ok">Testée</span> effet mesuré par simulation</span>', wrap);
    },
  });
})();

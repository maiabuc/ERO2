/* 10 · what management gains: today's system against the recommended one, on the four client
   criteria (docs/GOAL.md), each line from the run that proves it (E5: K = 4 against K = 6;
   E3b: no backup against systematic backup where the send server has spare capacity; E4: FIFO
   against priority to ING at ρ = 0.8). Then the cost side, and what stays a team decision.
   Scenarios and assumptions in small print: the runs do not share one reference scenario. */
(function () {
  'use strict';

  Deck.slide({
    id: 'gains',
    mount(root) {
      const D = window.DATA, G = D.goal;
      const dec = D.e5.decisions.find(d => d.case === 'reference');
      const rows = D.e5.cases.reference;
      const k4 = rows.find(x => x.K === dec.Kmin), k6 = rows.find(x => x.K === dec.Krec);
      const b6 = D.e3b.scenarios.find(c => c.rhoSend === D.e3b.sysOkMax);
      const okP = D.e4.rows.filter(r => r.rec.system === 'priority_ing' && r.priority_ing.ING.sojourn_p95.v <= G.sla);
      const r8 = okP[okP.length - 1];
      const extra = k6.cost - k4.cost;
      root.innerHTML = '<h2 class="headline is-msg">Ce que la direction gagne : plus vite, sans perte, sans refus, pour <em>' + extra + ' serveurs de plus</em></h2>';

      const m = v => L.fmt(v, 1) + ' min';
      const LINES = [
        ['1', 'Résultat en ≤ ' + G.sla + ' min', '95 % des résultats en (p95)', m(k4.p95), m(k6.p95), 'K = ' + dec.Kmin + ' → ' + dec.Krec],
        ['1', '', 'part livrée en ≤ ' + G.sla + ' min', L.fmt(k4.qos * 100, 1) + '\u202f%', L.fmt(k6.qos * 100, 1) + ' %', 'K = ' + dec.Kmin + ' → ' + dec.Krec],
        ['2', 'Pas de page blanche', 'résultats perdus après le run', L.pct(b6.none.lost), '0', 'backup systématique'],
        ['3', 'Refus rares', 'tags refusés à l\'entrée', L.pct(k4.refused), L.pct(k6.refused), 'K = ' + dec.Kmin + ' → ' + dec.Krec],
        ['4', 'Idéalement ≤ ' + G.target + ' min', 'part livrée en ≤ ' + G.target + ' min', L.pct(k4.le1), L.pct(k6.le1), 'K = ' + dec.Kmin + ' → ' + dec.Krec],
        ['1', 'ING en rush', 'p95 des ING à ρ = ' + L.fmt(r8.rho, 1), m(r8.fifo.ING.sojourn_p95), m(r8.priority_ing.ING.sojourn_p95.v), 'priorité ING'],
      ];
      const head = '<tr><th></th><th>Exigence étudiant</th><th>Mesure</th><th class="r">Aujourd\'hui</th><th class="r">Recommandé</th><th>Levier</th></tr>';
      const body = LINES.map(([n, name, metric, a, b, lever]) => '<tr' + (name ? '' : ' class="is-cont"') + '><td class="n">' + (name ? '<span class="cr-num' + (n === '1' ? ' is-hard' : '') + '">' + n + '</span>' : '') + '</td><td class="name">' + name + '</td><td class="metric">' + metric + '</td><td class="r a num">' + a + '</td><td class="r b num">' + b + '</td><td class="lever">' + lever + '</td></tr>').join('');
      L.at('table', 'gn-table', head + body, root, 140, 262, 1150);

      const cost = L.at('div', 'gn-cost', '<p class="gn-h">Ce que ça coûte</p><ul class="bullets">' +
        '<li><b>+' + extra + ' serveurs de test</b> (' + dec.Kmin + ' → ' + dec.Krec + ', +' + Math.round(extra / k4.cost * 100) + '\u202f%), au coût unitaire ; ' + (D.e5.decisions.find(d => d.case.startsWith('high')).Krec) + ' si la charge monte de 20 %.</li>' +
        '<li><b>Backup :</b> stocker chaque résultat jusqu\'à sa livraison ; p95 +' + L.fmt(-b6.sysEff.sojourn_p95.gain * 60, 0) + ' s. Seulement si l\'envoi a de la marge (<span class="math">ρ<sub>f</sub></span> ≤ ' + L.fmt(D.e3b.sysOkMax, 1) + ').</li>' +
        '<li class="is-danger"><b>Décision d\'équipe :</b> la priorité ING fait passer le p95 PREPA de ' + m(r8.fifo.PREPA.sojourn_p95) + ' à ' + m(r8.priority_ing.PREPA.sojourn_p95.v) + '. Quelle équité ING / PREPA ?</li>' +
        '</ul>', root, 1340, 262, 440);
      cost.dataset.step = 1;

      L.at('p', 'fine', '<b>Scénarios.</b> K = ' + dec.Kmin + ' → ' + dec.Krec + ' : λ = ' + L.fmt(D.e5.lamRef, 1) + ' /min, <span class="math">k<sub>s</sub></span> = <span class="math">k<sub>f</sub></span> = ' + D.e5.ks + ', envoi rapide (E5). Backup : λ = ' + L.fmt(b6.lam, 1) + ' /min, <span class="math">k<sub>f</sub></span> = ' + D.e3b.kf + ', <span class="math">ρ<sub>f</sub></span> = ' + L.fmt(b6.rhoSend, 1) + ' (E3b). ING : K = ' + D.e4.K + ', deux populations (E4). ' +
        'Les trois scénarios ne sont pas encore unifiés. <b>Hypothèses :</b> 1 unité = ' + G.unitMin + ' min, λ et ratio ING / PREPA provisoires, faute de données réelles : des gains relatifs, pas le dimensionnement de la vraie moulinette. ' + G.reps + ' répétitions par point, IC 95 %.', root, 140, 820, 1640);
    },
  });
})();

/* 11 · conclusion: the four claims of the talk (stable, consistent with theory, performant,
   justified), each with its proof; then our recommendations; then the limits. Replaces the
   "next steps" slide of coaching 1. */
(function () {
  'use strict';
  const CW = 392, GAP = 24;

  Deck.slide({
    id: 'reco',
    mount(root) {
      const D = window.DATA;
      const dec = D.e5.decisions.find(d => d.case === 'reference'), hi = D.e5.decisions.find(d => d.case.startsWith('high'));
      const k6 = D.e5.cases.reference.find(x => x.K === dec.Krec);
      const maxE = Math.max.apply(null, D.e0.maxErr.map(x => x.err));
      root.innerHTML = '<h2 class="headline">Un modèle stable, cohérent, performant, justifié</h2>';
      const P = [
        ['Stable', 'Chaque cas présenté a <span class="math">ρ</span> &lt; 1 à chaque étage.'],
        ['Cohérent', D.e0.inCi + ' / ' + D.e0.n + ' valeurs théoriques dans l\'IC 95 %, écart ≤ ' + L.fmt(maxE * 100, 1) + ' %.'],
        ['Performant', 'K = ' + dec.Krec + ' : p95 ' + L.fmt(k6.p95, 2) + ' min, ' + L.pct(k6.qos) + ' en ≤ 5 min, ' + L.pct(k6.le1) + ' en ≤ 1 min.'],
        ['Justifié', 'Chaque choix : d ≥ ' + L.fmt(D.e5.dMin, 1) + ' <b>et</b> gain ≥ ' + Math.round(D.e5.minGain.share * 100) + ' pts ou ' + Math.round(D.e5.minGain.minutes * 60) + ' s, sur ' + D.meta.reps + ' répétitions.'],
      ];
      P.forEach(([h, b], k) => {
        const c = L.at('div', 'rc-card', '<p class="rc-h">' + h + '</p><p class="rc-b">' + b + '</p>', root, 140 + k * (CW + GAP), 228, CW);
        c.style.height = '196px';
      });

      const b6 = D.e3b.scenarios.find(c => c.rhoSend === D.e3b.sysOkMax);
      const fifoR = D.e4.rows.filter(r => r.rec.system === 'fifo');
      const okP = D.e4.rows.filter(r => r.rec.system === 'priority_ing' && r.priority_ing.ING.sojourn_p95.v <= 5);
      const miss = D.e4.rows.filter(r => r.rec.system === 'priority_ing' && r.priority_ing.ING.sojourn_p95.v > 5);
      const f = v => L.fmt(v, 1);
      const co = L.at('div', 'callout is-accent', '<div class="callout-h">Nos recommandations pour la moulinette</div><div class="callout-b"><ul class="bullets">' +
        '<li class="is-accent"><b>K = ' + dec.Krec + ' serveurs de test</b> (' + hi.Krec + ' si la charge monte de 20 %), <span class="math">k<sub>s</sub></span> = <span class="math">k<sub>f</sub></span> = ' + D.e5.ks + ' : refus et pages blanches quasi nuls.</li>' +
        '<li class="is-accent"><b>Backup systématique avec renvoi court</b> (≈ ' + L.fmt(b6.sys.delay * 60, 0) + ' s) si la charge d\'envoi reste ≤ ' + f(D.e3b.sysOkMax) + ' ; jamais systématique à partir de ' + f(D.e3b.sysHarmMin) + '.</li>' +
        '<li class="is-accent"><b>FIFO partagée</b> jusqu\'à ρ = ' + f(fifoR[fifoR.length - 1].rho) + ', <b>priorité ING</b> à ' + f(okP[0].rho) + '–' + f(okP[okP.length - 1].rho) + ' (coût pour PREPA), <b>des serveurs en plus</b> à ' + f(miss[0].rho) + '.</li>' +
        '<li class="is-accent">Refuser à l\'entrée avec un message clair plutôt que perdre un résultat.</li></ul></div>', root, 140, 456, 1640);
      co.dataset.step = 1;

      const lim = L.at('p', 'rc-lim', '<b>Limites.</b> 1 unité = 1 min et le ratio ING / PREPA sont des hypothèses : il faut des chiffres réels de la moulinette. Durées exponentielles : près de la saturation, la forme réelle des durées change le p95.', root, 140, 790, 1640);
      lim.dataset.step = 2;
    },
  });
})();

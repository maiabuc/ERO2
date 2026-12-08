/* A4 · findings, including the surprising ones (docs/ITERATIONS.md §5 bis, §10-§12, ADR-002).
   One card per finding: the number, the lesson, the source. */
(function () {
  'use strict';
  const CW = (1640 - 3 * 24) / 4, CH = 344;

  Deck.slide({
    id: 'a4-findings',
    mount(root) {
      const D = window.DATA, A = D.annex, G = D.goal;
      const M = t => '<span class="math">' + t + '</span>';
      const f1 = v => L.fmt(v, 1), f2 = v => L.fmt(v, 2);
      // 1 · Cohen's d with long runs
      const s67 = D.e5.steps.find(s => s.K === 6).crit.sojourn_le_1;
      // 2 · precision follows total tags
      const short = A.mm1kConv.find(x => x.run.indexOf('short') >= 0);
      const full = A.mm1kConv.filter(x => x.run.indexOf('short') < 0 && x.reps === 50).slice(-1)[0];
      const c30 = D.e0.conv.find(x => x.reps === 30), c50 = D.e0.conv.find(x => x.reps === 50);
      // 3, 4 · backup
      const sc = D.e3b.scenarios;
      const busy = sc.filter(c => c.rhoSend >= 0.7), ok = sc.find(c => c.rhoSend === D.e3b.sysOkMax);
      const busyMeets = Math.max.apply(null, busy.map(c => c.nMeets));
      const sat = sc.reduce((a, c) => (c.rhoSend > a.rhoSend ? c : a), sc[0]);
      // 5 · p95 floor
      const ref = D.e5.cases.reference, hiK = ref.filter(x => x.K >= 6);
      // 6 · shapes of the execution time
      const sh95 = A.shapes.filter(x => x.rho === 0.95).map(x => x.ratio), sh50 = A.shapes.filter(x => x.rho === 0.5).map(x => Math.abs(x.ratio - 1));
      // 7 · fairness flip
      const flip = D.e4.rows.filter(r => r.rec.system === 'priority_ing' && !r.rec.robust);
      // 8 · refusing dam
      const rej = A.damRejectIng;

      root.innerHTML = '<h2 class="headline is-msg">Ce que les simulations nous ont appris, <em>y compris ce qu\'on n\'attendait pas</em></h2>';
      const CARDS = [
        ['|d| ≈ ' + L.fmt(A.e3bMedianAbsD, 0), 'Le d de Cohen explose avec des runs longs',
          'Médiane sur les ' + A.e3bNComp + ' comparaisons de E3b. K 6 → 7 : +' + f1(s67.gain * 100) + ' pt sous ' + G.target + ' min, d = ' + f1(s67.d) + ' : réel, mais invisible. <b>D\'où le gain minimum.</b>', 'E3b, E5 · ADR-002', ''],
        [f1(short.ci / full.ci) + ' ×', 'La précision suit le total de tags, pas le nombre de répétitions',
          'IC du run court (' + short.reps + ' × ' + L.int(short.tags) + ') ' + f1(short.ci / full.ci) + ' × plus large qu\'à ' + full.reps + ' × ' + L.int(full.tags) + '. À longueur égale, ' + c30.reps + ' → ' + c50.reps + ' répétitions : IC × ' + f2(c50.ci / c30.ci) + ' seulement.', 'E0 convergence · §12', ''],
        [busyMeets + ' / ' + busy[0].nConfig, 'Tenir 5 min : un problème de capacité, pas de backup',
          'Envoi chargé à ' + Math.round(Math.min.apply(null, busy.map(c => c.rhoSend)) * 100) + ' % ou plus : aucune règle de backup ne tient 5 min. À ' + Math.round(ok.rhoSend * 100) + ' % : ' + ok.nMeets + ' / ' + ok.nConfig + ', <b>même sans backup</b>.', 'E3b · §11', ''],
        [Math.round(sat.none.qos * 100) + ' → ' + Math.round(sat.sys.qos * 100) + ' %', 'Le backup systématique nuit quand l\'envoi sature',
          'À ' + M('ρ<sub>f</sub>') + ' = ' + f2(sat.rhoSend) + ', part livrée en ' + G.sla + ' min sans puis avec backup. Les renvois reprennent des places dans la file d\'envoi.', 'E3b · §11', 'is-warn'],
        [f2(hiK[hiK.length - 1].p95) + ' min', 'Le p95 plafonne, quel que soit K',
          'K = ' + hiK.map(x => x.K).join(', ') + ' : p95 ' + hiK.map(x => f2(x.p95)).join(' / ') + ' min. C\'est le p95 d\'un run exponentiel (ln 20 ≈ ' + f1(Math.log(20)) + ') plus l\'envoi.', 'E5 · §10', ''],
        [f2(Math.min.apply(null, sh95)) + '–' + f2(Math.max.apply(null, sh95)) + ' ×', 'Des durées non exponentielles changent tout près de la saturation',
          'Séjour simulé / formule à ρ = 0,95, de durées constantes à log-normales (cv 2). À ρ = 0,5 : écart ≤ ' + Math.round(Math.max.apply(null, sh50) * 100) + ' %.', 'E1-C · §2, §12', 'is-warn'],
        [Math.round(D.e4.popWeights.ING * 100) + ' % ↔ 50 %', 'Le poids des PREPA retourne la recommandation',
          'Poids des ING au prorata des tags : priorité ING à ρ = ' + flip.map(r => f1(r.rho)).join('–') + '. À poids égaux : priorité PREPA. <b>Choix d\'équité.</b>', 'E4 v2 · §5 bis', ''],
        [f1(rej.max * 100) + ' %', 'Le barrage qui refuse rejette deux tiers des tags ING',
          'Fermé ' + M('t<sub>b</sub>') + ', ouvert ' + M('t<sub>b</sub>') + '/2 : fermé 2/3 du temps, à toutes les charges. Le barrage qui retient fait attendre les ING. Écarté.', 'E4 v2 · §5 bis', 'is-warn'],
      ];
      CARDS.forEach(([n, h, t, src, cls], k) => {
        const c = L.at('div', 'f-card' + (cls ? ' ' + cls : ''), '<p class="f-n num">' + n + '</p><p class="f-h">' + h + '</p><p class="f-t">' + t + '</p><p class="ax-src">' + src + '</p>', root, 140 + (k % 4) * (CW + 24), 250 + Math.floor(k / 4) * (CH + 24), CW);
        c.style.height = CH + 'px';
      });
    },
  });
})();

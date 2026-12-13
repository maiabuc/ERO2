/* A4 · project steps: dates from the stamped run folders (results/<exp>/<UTC time>_<rev>)
   and from the commits of main (DATA.annex.runs, DATA.annex.commits); content from
   docs/ITERATIONS.md, the ADRs and the issues. Not to scale. */
(function () {
  'use strict';
  const COLS = [260, 290, 210, 560, 230], GAP = (1640 - 1550) / 4, LY = 330;
  const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const day = iso => +iso.slice(8, 10) + ' ' + MONTHS[+iso.slice(5, 7) - 1];

  Deck.slide({
    id: 'a4-steps',
    mount(root) {
      const D = window.DATA, A = D.annex, C = A.commits;
      const runs = A.runs;
      const first = runs.reduce((a, r) => (r.date < a ? r.date : a), runs[0].date);
      const r0 = runs.filter(r => r.date === first);
      const nov = runs.filter(r => r.date > first && r.date < C.adr001.date);
      const dec7 = runs.filter(r => r.date === C.adr001.date);
      const short = A.mm1kConv.find(x => x.run.indexOf('short') >= 0);
      const v2 = dec7.filter(r => r.time < '18:00'), re = dec7.filter(r => r.time >= '18:00');
      const span = rs => rs.map(r => r.time).sort()[0] + '–' + rs.map(r => r.time).sort().slice(-1)[0] + ' UTC';
      const cv = D.e0.conv, c30 = cv.find(x => x.reps === 30), c50 = cv.find(x => x.reps === 50);
      const S = D.survey;
      root.innerHTML = '<h2 class="headline is-msg">Du TD à la soutenance : un retour du coaching a <em>recadré l\'objectif</em>, puis tout a été relancé</h2>';

      const card = (h, t, src, cls) => '<div class="tl-card' + (cls ? ' ' + cls : '') + '"><p class="ax-h">' + h + '</p><p class="ax-t">' + t + '</p>' + (src ? '<p class="ax-src">' + src + '</p>' : '') + '</div>';
      const COL = [
        [day(first), 'base du TD', '', [
          card('Simulateur qsim', 'Moteur à événements : plusieurs étages, files finies, deux populations, priorités, barrage, backup.', ''),
          card(r0.map(r => r.exp).join(', '), 'Premiers runs : validation, Waterfall, files finies, backup, ING / PREPA (30 répétitions).', 'runs ' + r0[0].rev, 'is-acc'),
        ]],
        [day(nov[0].date), 'plan du projet', '', [
          card('10 issues (#1–#10)', 'Questions du sujet, comparaison au d de Cohen, rapport, deck.', ''),
          card('Compléments', 'Taille des deux files dans le temps, grille <span class="math">k<sub>s</sub></span> × <span class="math">k<sub>f</sub></span>, backup sur un scénario de Q2, M/M/1/k du TD.', nov.map(r => r.exp).filter((v, i, a) => a.indexOf(v) === i).join(', '), 'is-acc'),
        ]],
        [(S.dates[0].slice(0, 7) === S.dates[1].slice(0, 7) ? +S.dates[0].slice(8, 10) : day(S.dates[0])) + '–' + day(S.dates[1]), 'terrain', ' is-ext', [
          card('Enquête', S.n + ' réponses de premières années : critères et ordre des priorités.', '', 'is-ext'),
        ]],
        [day(C.adr001.date), 'coaching 1 → tout relancer', '', [
          card('ADR-001', 'Objectif et critères client, 1 unité = ' + D.goal.unitMin + ' min, ' + D.goal.reps + ' répétitions (au lieu de 30), dimensionner K entre dans le périmètre.', 'commit ' + C.adr001.rev),
          card('Expériences v2', 'E5 dimensionnement K, E3b backup vs 5 min, E4 v2 appariée, E0–E2 théorie vs simulation (run court ' + short.reps + ' × ' + L.int(short.tags) + ').', span(v2), 'is-acc'),
          card('ADR-002', 'd de Cohen seul accepte tout : on ajoute un gain minimum. <span class="mono">docs/RESULTS.md</span> devient l\'entrée unique.', 'commit ' + C.adr002.rev),
          card('Relance pleine longueur', 'E0–E2 à ' + c50.reps + ' × ' + L.int(c50.tags) + ' tags. ' + c30.reps + ' vs ' + c50.reps + ' répétitions : IC × ' + L.fmt(c50.ci / c30.ci, 2) + '.', span(re), 'is-acc'),
        ]],
        [day(C.deck.date), 'soutenance', '', [
          card('Deck pour la direction', 'Slides 5–10 et annexes A1–A2 refaites : une décision et son effet pour l\'étudiant, la preuve technique dessous.', 'commit ' + C.deck.rev),
        ]],
      ];
      const lay = L.layer(root, 'a4');
      L.svg('line', { x1: 140, y1: LY, x2: 1780, y2: LY, class: 'tl-line' }, lay);
      let x = 140;
      COL.forEach(([d, sub, cls, cards], k) => {
        const w = COLS[k];
        L.svg('circle', { cx: x + 14, cy: LY, r: 13, class: 'tl-dot' + cls }, lay);
        L.at('p', 'tl-date', d + '<small>' + sub + '</small>', root, x, LY + 26, w);
        const col = L.at('div', 'tl-col', cards.join(''), root, x, LY + 110, w);
        if (k === 3) { col.style.gridTemplateColumns = '1fr 1fr'; }
        x += w + GAP;
      });
    },
  });
})();

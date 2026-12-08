/* Speaker notes: one entry per click (step) of each slide. The number of entries IS the
   slide's step count. Talk target: 15 min (TOTAL_TARGET in core/deck.js); the time in
   the comment above each slide is its budget (about 14 min in all, 1 min of margin). Numbers on the slides come from core/data.js
   (slides/build_data.py); the few numbers quoted below are the same values, rounded.
   Annexes A1-A6 (after "Merci") are shown only if the jury asks: no time budget, one click each. */
window.NOTES = {
  // ~0:30
  title: [
    "Bonjour. La moulinette, c'est un système de files d'attente : des tags arrivent, attendent, passent sur des serveurs de test, puis sur un serveur qui renvoie le résultat. À droite, notre modèle tourne en direct. En quinze minutes, on veut vous montrer pourquoi changer ces files vaut le coup pour les étudiants : d'abord un modèle stable et validé par la théorie, puis, pour chaque changement, ce qu'il apporte et sa preuve.",
  ],
  // ~1:15
  model: [
    "Le modèle. Les tags arrivent au rythme lambda. Ils attendent dans la file d'exécution, ks places, puis passent sur l'un des K serveurs de test. Le résultat attend dans la file d'envoi, kf places, puis passe par le serveur d'envoi. File d'exécution pleine : le tag est refusé, l'étudiant a un message. File d'envoi pleine : le run a eu lieu mais rien ne revient, c'est une page blanche. Avec des arrivées de Poisson et des durées exponentielles, c'est une chaîne de Markov : une M/M/4 suivie d'une M/M/1.",
    "Nos conventions, valables pour tout ce qui suit. Une unité de temps vaut une minute : c'est une hypothèse, on n'a pas de chiffres réels. On ne montre que des configurations stables : charge sous 1 à chaque étage. Chaque point est une moyenne sur 50 répétitions, avec un intervalle de confiance à 95 %.",
  ],
  // ~1:30
  validation: [
    "Avant de s'appuyer sur la simulation, on la confronte à la théorie, qui reste la référence. À gauche, la file la plus simple, la M/M/1 : en trait, la formule du temps de séjour moyen, 1 sur mu moins lambda. Elle explose quand rho approche 1 : c'est pour ça qu'on s'arrête à 0,9.",
    "Les points, c'est la simulation, avec leur intervalle de confiance : ils tombent sur la courbe, à moins de 0,7 % près. À droite, le même exercice pour les quatre modèles du cours, à quatre charges stables : l'écart relatif maximal par case. Tout est sous 1 % ; les cases les plus hautes sont à 0,9, près de la saturation, et le taux de refus de la M/M/1/k à 0,1, un événement rare.",
    "Ces écarts restent tous dans l'intervalle de confiance : 36 valeurs théoriques sur 36. Sous le tableau, la convergence : à longueur de run égale, passer de 30 à 50 répétitions resserre l'intervalle d'un quart environ, racine de 30 sur 50, et l'écart moyen passe de 0,35 à 0,20 %. Ce qui fait la précision, c'est le nombre total de tags simulés, pas seulement le nombre de répétitions. On peut donc faire confiance au simulateur là où il n'y a plus de formule : files limitées, backup, deux populations.",
  ],
  // ~1:15
  q1: [
    "Question 1 : files infinies. Le système est stable si la charge est sous 1 à chaque étage. Exemple à la charge de référence, lambda 3,2 par minute, 4 serveurs : 0,8 à l'exécution, 0,32 à l'envoi. Les deux files montent puis redescendent à zéro ; la file d'exécution culmine à 29 tags.",
    "À droite, le temps de séjour moyen en fonction de la charge, toujours avec 4 serveurs : en trait la formule du réseau de Jackson, en points la simulation. Les 7 points sont dans l'intervalle de confiance. Le temps reste autour d'une minute jusqu'à 0,5, puis grimpe vite après 0,8.",
    "Le message : on sait avant de simuler si le système tient. Et dans ce cas, la simulation retrouve la formule. On a retiré les cas surchargés : ils ne servent qu'à montrer une file qui explose.",
  ],
  // ~1:15
  need: [
    "Avant de parler solutions, le besoin. Notre client, c'est l'étudiant de première année qui attend le résultat de son tag. On l'a interrogé : 14 réponses. Exigence 1, la seule éliminatoire : un résultat en moins de 5 minutes, même en rush, mesuré sur 95 % des résultats. 11 sur 13 jugent acceptable un délai sous 5 minutes, et 8 sur 14 veulent d'abord supprimer les attentes très longues : c'est pour ça qu'on suit le p95 et pas la moyenne.",
    "Exigence 2 : jamais de page blanche, c'est-à-dire un run fait mais un résultat perdu. Exigence 3 : des refus clairs et rares ; 9 sur 14 préfèrent un refus avec un délai conseillé plutôt qu'attendre. Exigence 4 : idéalement moins d'une minute. Quand il faut arbitrer, on préfère refuser à l'entrée que perdre un résultat après un run complet.",
    "Et notre règle pour toute la suite : on ne change la moulinette que si le gain est réel, un d de Cohen d'au moins 0,5, ET utile, au moins 2 points ou 30 secondes. Le d seul ne suffit pas : avec 50 longues répétitions, il dépasse 10 même pour un gain que personne ne remarquerait.",
  ],
  // ~1:15
  q2: [
    "Premier levier : la taille des files. Le message : avec 10 places de chaque côté, 95 % des résultats arrivent en 4,8 minutes et il n'y a quasiment plus de page blanche, même quand les serveurs de test sont presque saturés. La preuve : on croise ks et kf, de 0 à 20 places, à K égal 4. À gauche, les refus : chaque ligne est constante, le refus ne dépend que de l'entrée ; de 29 % sans place d'attente à 2,3 % avec 20.",
    "À droite, les pages blanches. Elles chutent très vite avec la taille de la file d'envoi : avec ks égal 5, de 31 % sans place à 0,3 % avec 5 places.",
    "Deuxième cas : c'est l'envoi qui sature. Colonne kf égal 20 : plus on agrandit l'entrée, plus on a de pages blanches, de quasiment 0 à 2,5 %. Les tags acceptés en plus sont testés, puis perdus à la sortie.",
    "La règle simple pour l'exploitation : trop de refus, on agrandit l'entrée ; trop de pages blanches, on agrandit la sortie ; et on n'agrandit pas l'entrée si l'envoi ne suit pas. En bas, la preuve : le modèle M/M/4/(4+ks) suivi d'une M/M/1/(1+kf), la formule d'Erlang retrouvée par la simulation, 50 répétitions. Avec 20 places en entrée, le p95 monte à 6,7 minutes : rejeté. On retient 10 et 10.",
  ],
  // ~1:30
  sizing: [
    "Deuxième levier, le plus visible pour la direction : le nombre de serveurs. Le message : deux serveurs de plus, de 4 à 6, et 55 % des résultats arrivent en moins d'une minute au lieu de 36 %. Les barres, c'est le temps pour 95 % des résultats ; la ligne rouge, l'exigence des 5 minutes. 4 serveurs, c'est le minimum qui passe : 4,1 minutes. 2 et 3 serveurs sont surchargés.",
    "Faut-il aller plus loin ? On applique la règle, serveur par serveur. De 4 à 5 : moins 43 secondes sur le p95, d de 31,6 : oui. De 5 à 6 : plus 5 points de résultats en moins d'une minute, d de 23 : oui. De 6 à 7 : plus 1,6 point, d proche de 11, donc réel, mais sous nos 2 points : pas utile, non. Si la charge monte de 20 %, on va jusqu'à 7.",
    "La preuve en bas : le modèle M/M/K/(K+10) suivi d'une M/M/1/11, la charge des tests passe de 0,8 à 0,53, 50 répétitions appariées, intervalle à 95 %. Au-delà de 6, le p95 plafonne vers 3,1 minutes : c'est la durée d'un run lui-même, un serveur de plus n'y change rien.",
  ],
  // ~1:15
  backup: [
    "Troisième levier : sauvegarder les résultats refusés à l'envoi et les renvoyer. Le message : avec un backup systématique, zéro résultat perdu au lieu de 1,9 %, à une condition : que le serveur d'envoi ait de la marge. Cinq scénarios, du plus léger au plus chargé côté envoi. En gris, la part livrée en moins de 5 minutes sans backup ; la ligne rouge, 95 %.",
    "En vert, avec le backup, renvoi après 15 secondes en moyenne : plus aucune perte, colonne de droite. Mais les résultats renvoyés reprennent des places dans la file d'envoi : quand l'envoi est saturé, à 0,95, la part livrée à temps s'effondre de 79 à 50 %. Le backup protège le résultat, il n'ajoute pas de capacité.",
    "La preuve : pas de formule ici, c'est le simulateur validé tout à l'heure qui décide. À charge d'envoi 0,6, la baisse des pertes a un d de 45, pour 16 secondes de p95 en plus. Le gain fait moins de 2 points, puisqu'il n'y a que 1,9 % à récupérer : on le recommande quand même, c'est l'exception assumée pour l'exigence 2, zéro page blanche. À partir de 0,8 : jamais de backup systématique.",
  ],
  // ~1:15
  channels: [
    "Quatrième levier : l'ordre de passage entre ING et PREPA. Le message : sous forte charge, donner la priorité aux runs courts des ING ramène leur p95 de 8,7 à 5 minutes. Hypothèse à confirmer : les ING taguent dix fois plus, les runs PREPA sont cinq fois plus longs. À gauche, le p95 ING : en FIFO, ils tiennent les 5 minutes jusqu'à une charge de 0,6 ; avec la priorité, jusqu'à 0,8.",
    "À droite, le prix : les PREPA paient. À 0,8, leur p95 passe de 18 à 25 minutes. Et les PREPA ne peuvent de toute façon pas tenir 5 minutes : un run PREPA seul dure 5 minutes en moyenne.",
    "La recommandation par charge : en dessous de 0,6, on ne change rien, aucune règle ne gagne assez ; entre 0,7 et 0,8, priorité ING ; à 0,9, priorité et des serveurs en plus. Preuve : deux classes sur une M/M/4 partagée, priorité non préemptive, d de 11,4 sur le p95 ING, gain de 3,7 minutes. Mais c'est un choix d'équité : si ING et PREPA pèsent autant, la recommandation bascule vers la priorité PREPA. On a écarté le barrage et les canaux dédiés, qui dégradent l'une ou l'autre population.",
  ],
  // ~1:30
  gains: [
    "Ce que la direction gagne, en une slide. À gauche, aujourd'hui contre le système recommandé, exigence par exigence. 95 % des résultats en 3,2 minutes au lieu de 4,1. 99,2 % livrés en moins de 5 minutes au lieu de 97,9. Les résultats perdus : de 1,9 % à zéro avec le backup. Les refus : de 1,3 % à quasiment zéro. Moins d'une minute : 55 % au lieu de 36. Et en rush, le p95 des ING de 8,7 à 5 minutes avec la priorité.",
    "À droite, ce que ça coûte : deux serveurs de test, soit 50 % de capacité de test en plus, au coût unitaire. Le backup : stocker chaque résultat jusqu'à sa livraison, 16 secondes de p95. Et une décision qui n'est pas technique : la priorité ING fait attendre les PREPA, de 18 à 25 minutes de p95. En petit, les conditions : chaque ligne vient de son propre scénario, l'unité d'une minute et le débit de tags sont des hypothèses. Ce sont des gains relatifs, pas un dimensionnement de la vraie moulinette.",
  ],
  // ~0:45
  summary: [
    "Pour ceux qui veulent la preuve complète : une ligne par configuration retenue, sa charge, la formule quand elle existe, la simulation et l'écart. Là où il y a une formule, l'écart reste de l'ordre du pourcent. Pour le backup et la priorité ING, il n'y a pas de formule fermée : le simulateur validé prend le relais.",
    "Le fil conducteur : uniquement des cas stables, la théorie valide la simulation, puis la simulation décide.",
  ],
  // ~1:15
  reco: [
    "Notre recommandation, en une phrase : passer à 6 serveurs de test, des files de 10 places, un backup systématique tant que l'envoi a de la marge, et la priorité ING en rush. Pour l'étudiant : plus de la moitié des résultats en moins d'une minute, et plus de résultat perdu.",
    "Trois décisions pour la direction. Un : valider sur les vraies données : le débit de tags, la durée des runs et le ratio ING/PREPA, puis relancer les mêmes expériences. Deux : choisir la règle d'équité entre ING et PREPA ; c'est un choix politique. Trois : piloter, deux serveurs de plus sur une période de rendu, en suivant le p95, la part sous une minute, les refus et les pages blanches, et ne garder que si le gain mesuré passe notre règle.",
    "Les limites : l'unité d'une minute et le ratio ING/PREPA sont des hypothèses. Nos durées sont exponentielles : près de la saturation, la forme réelle des runs change le p95. Et les scénarios du dimensionnement et du backup restent à unifier.",
  ],
  // ~0:15
  end: [
    "Merci, on prend vos questions. Réponses préparées : 1) Pourquoi le p95 ? L'enquête : 8 sur 14 veulent supprimer les attentes très longues. 2) Pourquoi d plus un gain minimal ? Avec 50 longues répétitions, d dépasse 10 pour des gains de quelques secondes. 3) Durées non exponentielles ? Près de la saturation, le séjour vaut 0,6 à 2,2 fois la prédiction exponentielle selon la forme (E1) ; nos conclusions sont pour des runs exponentiels. 4) Pourquoi ks égal kf égal 10 ? Plus grande file d'exécution testée qui garde le p95 sous 5 min quand les tests saturent. 5) E5 et E3b n'ont pas le même scénario de référence (E5 : ks égal kf égal 10, envoi rapide ; E3b : scénario Q2, kf égal 5, envoi chargé) : décision en cours dans l'équipe, une relance commune est prévue. 6) Barrage : notre lecture est périodique, tags ING retenus ; la variante qui refuse rejette deux tiers des tags ING. 7) Combien coûtent deux serveurs ? Notre coût est en unités (K fois le coût d'un serveur) : +50 % de serveurs de test ; le prix réel dépend de l'infrastructure de l'école. 8) Pourquoi pas 7 serveurs ? +1,6 point sous une minute : réel, mais sous notre seuil de 2 points ; 7 seulement si la charge monte de 20 %. 9) Et si nos hypothèses sont fausses ? Les gains sont relatifs ; c'est pour ça que la première étape est de mesurer la vraie moulinette et de relancer les scripts.",
  ],
  // ---------- annexes: only if the jury asks, outside the 15 min ----------
  'a1-method': [
    "Notre démarche, toujours la même, en quatre étapes. Un : on nomme le modèle en notation de Kendall et on écrit ses hypothèses. Deux : on vérifie la stabilité, rho sous 1 à chaque étage, avant toute comparaison ; un cas instable n'a pas de formule et sort du périmètre. Trois : la théorie est la référence ; 50 répétitions par point, intervalle à 95 %, écart relatif ; 36 valeurs sur 36 dans l'intervalle. Quatre : on décide sur les critères de l'étudiant, avec le d de Cohen et un gain minimal. En bas, les quatre étapes sur une décision réelle : le nombre de serveurs. Le modèle M/M/K/(K+10) suivi d'une M/M/1/11 ; à 6 serveurs, charges 0,53 et 0,32, stable ; le taux de refus simulé retrouve la formule ; de 5 à 6, plus 5 points sous une minute, on garde ; de 6 à 7, plus 1,6 point, réel mais sous 2 points, on s'arrête. Pour le backup et la priorité, pas de formule : le simulateur validé décide.",
  ],
  'a2-steps': [
    "Les étapes. Mi-octobre, la base du TD : le simulateur qsim et les premiers runs E0 à E4, à 30 répétitions. Mi-novembre, le plan en dix issues et les compléments : taille des files dans le temps, grille ks fois kf, backup sur un scénario de Q2, M/M/1/k du TD. Début décembre, l'enquête : 14 réponses. Le 7 décembre, les retours du coaching 1 nous ont fait recadrer, c'est l'ADR-001 : un objectif et des critères client, une minute par unité, 50 répétitions, et le dimensionnement de K dans le périmètre. On a tout relancé : E5, E3b, E4 v2, théorie contre simulation. Le d de Cohen acceptait tout, d'où l'ADR-002 et le gain minimum. Puis la relance pleine longueur d'E0 à E2, avec la convergence 30 contre 50. Le 8, le deck orienté direction.",
  ],
  'a3-hyp': [
    "Nos hypothèses, H1 à H10. En gris foncé, les conventions : une unité vaut un run, soit une minute, et la méthode statistique. En jaune, les valeurs provisoires : la vitesse d'envoi et le ratio ING / PREPA ; avec les arrivées, à revoir avec l'enquête. En rouge, notre lecture du sujet, à faire confirmer : ce qu'est une file pleine, ce que fait le backup, et le barrage périodique qui retient les tags ING. En vert, la forme exponentielle des durées : on a testé d'autres formes, elle compte près de la saturation. D'où le message : nos gains sont relatifs.",
  ],
  'a4-findings': [
    "Ce qu'on a appris, y compris ce qu'on n'attendait pas. Un : avec des runs longs, le d de Cohen vaut 10 en médiane : il ne suffit plus, d'où le gain minimum. Deux : la précision suit le nombre total de tags ; le run court avait un intervalle 2,4 fois plus large ; 30 contre 50 répétitions à longueur égale ne resserre que d'un quart. Trois : tenir 5 minutes est une question de capacité ; dès 70 % de charge d'envoi, aucune règle de backup n'y arrive. Quatre : près de la saturation, le backup systématique fait chuter la part livrée à temps de 79 à 50 %. Cinq : le p95 plafonne vers 3,2 minutes, la durée d'un run lui-même. Six : avec d'autres formes de durées, le séjour varie de 0,6 à 2,2 fois la formule près de la saturation. Sept : à poids égaux entre ING et PREPA, la recommandation bascule. Huit : le barrage qui refuse rejette deux tiers des tags ING.",
  ],
  'a5-stats': [
    "La méthode statistique. Une répétition est une observation : 50 par point, 150 000 tags chacune, les 10 % du début écartés comme chauffe, intervalle de Student à 95 % sur les 50 moyennes. Les graines : propres à chaque point quand on compare à une formule, sinon toute la courbe se décale d'un bloc ; communes quand on compare deux configurations, pour que les deux voient les mêmes arrivées. L'effet : d de Cohen, ou d z en apparié, avec son intervalle, bootstrap ou t non centrale. La règle : d au moins 0,5, intervalle sans zéro, et un gain d'au moins 2 points ou 30 secondes. À droite, qui entre dans quelle mesure : les refus sur les tags soumis, les pages blanches sur les runs terminés, le temps de séjour sur les résultats livrés. La QoS n'a pas encore le même dénominateur partout : à unifier.",
  ],
  'a6-limits': [
    "Les limites et la suite. Les paramètres sont provisoires : nos gains sont relatifs ; on mesure la vraie moulinette et on relance les mêmes scripts. Les durées exponentielles : il faut la vraie distribution des runs. Le dimensionnement et le backup n'ont pas le même scénario de référence, ni le même dénominateur de QoS : à unifier. L'équité ING / PREPA est un choix d'équipe ; la variante naturelle est une priorité gardée. La règle de décision attend sa validation. Et le comportement des étudiants, re-tag et rush avant un rendu, n'est pas modélisé.",
  ],
};

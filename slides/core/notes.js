/* Speaker notes: one entry per click (step) of each slide. The number of entries IS the
   slide's step count. Talk target: 15 min (TOTAL_TARGET in core/deck.js); the time in
   brackets is the budget of each slide. Numbers on the slides come from core/data.js
   (slides/build_data.py); the few numbers quoted below are the same values, rounded. */
window.NOTES = {
  // ~0:30
  title: [
    "Bonjour. La moulinette, c'est un système de files d'attente : des tags arrivent, attendent, passent sur des serveurs de test, puis sur un serveur qui renvoie le résultat. À droite, notre modèle tourne en direct. En quinze minutes : on montre que le modèle est stable et cohérent avec la théorie, puis on s'en sert pour justifier des choix concrets de dimensionnement et d'organisation.",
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
  // ~1:30
  criteria: [
    "À partir d'ici, on se sert du modèle pour décider. D'abord : décider selon quoi ? On a interrogé les premières années, 14 réponses. Critère 1, le seul éliminatoire : un résultat en moins de 5 minutes, mesuré au 95e percentile. 11 sur 13 trouvent qu'un délai de moins de 5 minutes est acceptable, et 8 sur 14 veulent d'abord supprimer les attentes exceptionnellement longues : c'est pour ça qu'on regarde le p95 et pas la moyenne.",
    "Critère 2 : pas de page blanche. Critère 3 : des refus clairs, le moins possible ; 9 sur 14 préfèrent un quota avec refus et un délai conseillé plutôt qu'une attente plus longue. Critère 4 : idéalement moins d'une minute. Et quand il faut arbitrer, on préfère refuser à l'entrée que perdre un résultat après un run complet.",
    "Dernière règle, valable pour toute la suite : un changement vaut le coup s'il a un d de Cohen d'au moins 0,5, avec un intervalle qui exclut 0, et un gain d'au moins 2 points ou 30 secondes. Pourquoi les deux ? Avec 50 longues répétitions, d est énorme même pour un gain de quelques secondes : d seul accepterait tout.",
  ],
  // ~1:30
  q2: [
    "Question 2 : les files limitées, à K égal 4. On croise ks et kf, de 0 à 20 places. Premier cas, serveurs de test proches de la saturation, charge 0,95, stable. À gauche, les refus : chaque ligne est constante, le refus ne dépend que de ks. De 29 % sans place d'attente à 2,3 % avec 20 places.",
    "À droite, les pages blanches sur les corrections terminées. Elles chutent très vite avec kf : avec ks égal 5, de 31 % sans place à 0,3 % avec 5 places.",
    "Deuxième cas : c'est le serveur d'envoi qui est proche de la saturation. Colonne kf égal 20 : plus on augmente ks, plus il y a de pages blanches, de quasiment 0 à 2,5 %. Les tags acceptés en plus sont testés, puis perdus à l'envoi.",
    "La règle : trop de refus, on augmente ks ; trop de pages blanches, on augmente kf ; et on ne grossit pas ks si l'envoi ne suit pas. Pour la suite on retient ks égal kf égal 10 : c'est la plus grande file d'exécution testée qui garde le p95 sous 5 minutes dans le cas difficile, 4,8 minutes, contre 6,7 avec 20 places.",
  ],
  // ~1:45
  sizing: [
    "K valait 4 sans justification : le coach nous a demandé de le dimensionner. Même charge de référence, buffers à 10, K de 4 à 8. Les barres, c'est le p95 ; la ligne rouge, le critère de 5 minutes. K égal 4 est le plus petit K qui passe : 4,1 minutes, 97,9 % des résultats en moins de 5 minutes. K égal 2 et 3 sont surchargés, rho au-dessus de 1, donc hors du graphique.",
    "Un serveur de plus vaut-il le coup ? De 4 à 5 : moins 43 secondes de p95, oui. De 5 à 6 : plus 5 points de résultats en moins d'une minute, oui. De 6 à 7 : plus 1,6 point, significatif, d proche de 11, mais sous notre seuil de 2 points : non. Si la charge monte de 20 %, on va jusqu'à 7.",
    "Décision : K égal 6. p95 à 3,2 minutes, 99,2 % en moins de 5 minutes, plus de la moitié en moins d'une minute, quasiment aucun refus. Au-delà, le p95 plafonne vers 3,1 minutes : c'est la durée d'un run lui-même, plus de serveurs n'y changent rien. Pour être transparents : ce dimensionnement utilise un serveur d'envoi rapide et kf égal 10 ; la slide suivante, sur le backup, part du scénario de la question 2, avec kf égal 5 et un envoi chargé. Les deux scénarios de référence ne sont pas encore alignés ; la décision est en cours dans l'équipe.",
  ],
  // ~1:45
  backup: [
    "Question 3 : le backup peut-il tenir l'objectif des 5 minutes ? Cinq scénarios stables, du plus léger au plus chargé côté envoi. En gris, la part des résultats livrés en moins de 5 minutes sans backup ; la ligne rouge, c'est 95 %. Seul le scénario avec une charge d'envoi de 0,6 passe, et il passe déjà sans backup.",
    "En vert, avec un backup systématique : chaque résultat refusé à l'envoi est sauvegardé puis renvoyé après 15 secondes en moyenne. Plus aucune perte, à droite. Mais les résultats renvoyés reprennent des places dans la file d'envoi : à 0,95, la part livrée à temps s'effondre de 79 à 50 %. Le backup protège le résultat, il n'ajoute pas de capacité. Sur les 13 règles testées, aucune ne tient 5 minutes là où la capacité manque.",
    "Donc : les 5 minutes, c'est une question de capacité. Là où la charge d'envoi est sous 0,6, backup systématique avec renvoi court : zéro perte, 97 % à l'heure. Entre 0,6 et 0,8, plutôt agrandir kf ou accélérer l'envoi. À partir de 0,8, jamais de backup systématique. Note : à 0,6, le gain fait moins de 2 points, puisqu'il n'y a que 1,9 % à récupérer ; on le recommande quand même parce que le critère 2 dit zéro page blanche, et que ça ne casse aucun autre critère.",
  ],
  // ~1:45
  channels: [
    "Question 4 : deux populations. Les ING taguent dix fois plus, les PREPA ont des runs cinq fois plus longs ; c'est une hypothèse à confirmer. À gauche, le p95 des ING. En FIFO partagée, ils tiennent les 5 minutes jusqu'à 0,6. Avec une priorité aux runs courts, sans préemption, ils les tiennent jusqu'à 0,8 : 4,2 puis 5,0 minutes. Effet énorme, d supérieur à 10, et gain de 4 à 11 points.",
    "À droite, le prix : c'est PREPA qui paie. À 0,8, leur p95 passe de 18 à 25 minutes. Et PREPA ne peut de toute façon pas tenir 5 minutes : un run PREPA seul dure 5 minutes en moyenne, son p95 dépasse 15 minutes. Pour eux, le critère 1 est noté, pas éliminatoire.",
    "Recommandation par plage de charge : FIFO jusqu'à 0,6, aucune alternative ne gagne assez ; priorité ING à 0,7–0,8, seule règle qui ramène ING dans les 5 minutes ; à 0,9, priorité ING et des serveurs en plus. C'est un choix d'équité : notre score pondère par le nombre de tags, donc ING pèse 10 sur 11. Si on donne le même poids aux deux populations, la recommandation bascule vers la priorité PREPA à 0,7–0,8. On a écarté le barrage, qui dégrade ING à toutes les charges, et les canaux dédiés, instables pour l'une ou l'autre population.",
  ],
  // ~1:00
  summary: [
    "La synthèse, en version courte. Une ligne par configuration retenue : sa charge, la formule quand elle existe, la simulation, l'écart, la performance sur les critères client, et la décision. Là où une formule existe, l'écart reste sous quelques pourcents, souvent sous 1 %. Pour la priorité ING, il n'y a pas de formule fermée à 4 serveurs : la simulation validée prend le relais.",
    "Le fil conducteur : uniquement des cas stables, la théorie confirme la simulation, puis la simulation justifie les choix.",
  ],
  // ~1:00
  reco: [
    "Pour conclure, quatre affirmations, chacune avec sa preuve : stable, chaque cas a une charge sous 1 ; cohérent, 36 valeurs sur 36 dans l'intervalle ; performant, avec 6 serveurs, un p95 de 3,2 minutes ; justifié, chaque choix passe à la fois le d de Cohen et le gain minimal.",
    "Nos recommandations : 6 serveurs de test, 7 si la charge monte de 20 %, et des buffers de 10. Un backup systématique avec renvoi court tant que l'envoi reste sous 0,6, jamais au-delà de 0,8. FIFO jusqu'à 0,6, priorité ING entre 0,7 et 0,8, des serveurs à 0,9. Et refuser proprement à l'entrée plutôt que perdre un résultat.",
    "Les limites : l'unité d'une minute et le ratio ING/PREPA sont des hypothèses ; il nous faut des chiffres réels. Et près de la saturation, la forme réelle des durées de run change le p95 : nos durées sont exponentielles.",
  ],
  // ~0:15
  end: [
    "Merci, on prend vos questions. Réponses préparées : 1) Pourquoi le p95 ? L'enquête : 8 sur 14 veulent supprimer les attentes très longues. 2) Pourquoi d plus un gain minimal ? Avec 50 longues répétitions, d dépasse 10 pour des gains de quelques secondes. 3) Durées non exponentielles ? Près de la saturation, le séjour vaut 0,6 à 2,2 fois la prédiction exponentielle selon la forme (E1) ; nos conclusions sont pour des runs exponentiels. 4) Pourquoi ks égal kf égal 10 ? Plus grande file d'exécution testée qui garde le p95 sous 5 min quand les tests saturent. 5) E5 et E3b n'ont pas le même scénario de référence (E5 : ks égal kf égal 10, envoi rapide ; E3b : scénario Q2, kf égal 5, envoi chargé) : décision en cours dans l'équipe, une relance commune est prévue. 6) Barrage : notre lecture est périodique, tags ING retenus ; la variante qui refuse rejette deux tiers des tags ING.",
  ],
};

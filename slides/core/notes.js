/* Speaker notes: one entry per click (step) of each slide. The number of entries IS the
   slide's step count. Every number comes from core/data.js. */
window.NOTES = {
  title: [
    "Bonjour. On modélise la moulinette comme un système de files d'attente : les tags arrivent, attendent, passent sur des serveurs de test, puis sur un serveur qui renvoie le résultat. Ce que vous voyez à droite, c'est notre modèle qui tourne en direct. On va vous montrer ce qui est fait, ce que dit déjà l'enquête de terrain, et surtout vous poser nos questions.",
  ],
  model: [
    "Le modèle. Les tags arrivent au rythme lambda. Ils attendent dans la file d'exécution, qui a ks places, puis passent sur l'un des K serveurs de test : K vaut 4 et ne bouge pas entre nos comparaisons. Le résultat attend ensuite dans la file d'envoi, kf places, puis passe par le serveur d'envoi. Quand la première file est pleine, le tag est refusé : l'étudiant a un message d'erreur. Quand la deuxième est pleine, le run a eu lieu mais rien ne revient : c'est une page blanche.",
    "Nos conventions : le temps est compté en durées moyennes de run, faute de chiffres réels, on y revient dans les questions. K est fixé à 4. Chaque point, c'est 30 répétitions d'environ 150 000 tags, avec un intervalle de confiance à 95 %.",
  ],
  validation: [
    "Avant de croire le simulateur, on l'a comparé à une file dont on connaît la formule : la M/M/1/k du TD. En trait fin, le taux de refus théorique, pour k de 1 à 20 places, en fonction de la charge.",
    "Les points, c'est la simulation : ils tombent sur les courbes. Sur les 36 configurations, le plus grand écart entre la simulation et la formule est de 0,08 point de pourcentage. Si on nous le demande : la formule est dans l'intervalle de confiance à 95 % de la simulation pour 35 points sur 36, ce qu'on attend d'un intervalle à 95 %.",
    "Le simulateur reproduit les formules. On peut donc s'appuyer sur lui là où il n'y a plus de formule : les deux files limitées à la fois, le backup, les deux populations.",
  ],
  q1: [
    "Question 1 : Waterfall sans limite de file. Avec des arrivées de Poisson et des durées exponentielles, c'est un tandem M/M/4 puis M/M/1, stable si les deux charges sont sous 1 : lambda sur K fois mu s pour l'exécution, lambda sur mu f pour l'envoi. Même graine, K égal 4, 3 000 unités de temps. Cas stable : charge 0,8 à l'exécution, 0,32 à l'envoi. Les deux files montent et redescendent à zéro ; la file d'exécution culmine à 29.",
    "On surcharge les serveurs de test : lambda égal 4,8, charge 1,2. La file d'exécution grandit sans arrêt : 2 642 tags à la fin. La théorie prévoit une dérive de lambda moins K mu, soit 0,8 par unité, donc 2 400 : on est à 1,5 écart-type. La file d'envoi, elle, reste sous 8.",
    "Maintenant on surcharge l'envoi : mu f égal 2,8, charge 1,14. C'est l'inverse : la file d'envoi grandit, 1 358 pour 1 200 prévus, et la file d'exécution se comporte comme dans le cas stable. Donc on repère le goulot avant même de simuler : c'est l'étage dont la charge dépasse 1. Sa file grandit au rythme lambda moins sa capacité, l'autre étage n'est pas touché.",
  ],
  q2: [
    "Question 2, notre priorité : les files limitées, toujours à K égal 4. On croise ks et kf, de 0 à 20 places. Premier cas : serveurs de test proches de la saturation. À gauche, les tags refusés sur les tags soumis. Chaque ligne est constante : le refus ne dépend que de ks. Il passe de 29 % sans place d'attente à 2,3 % avec 20 places.",
    "À droite, les pages blanches sur les corrections terminées. Elles chutent très vite avec kf : avec ks égal 5, de 31 % sans place à 0,3 % avec 5 places.",
    "Deuxième cas : c'est le serveur d'envoi qui est proche de la saturation. Regardez la colonne kf égal 20 : plus on augmente ks, plus il y a de pages blanches, de 0,004 % à 2,5 %. Les tags qu'on accepte en plus sont testés, puis perdus à l'envoi.",
    "La règle qu'on en tire : trop de refus, on augmente ks. Trop de pages blanches, on augmente kf. Et on n'augmente pas ks sans regarder l'envoi : un message d'erreur immédiat devient une page blanche après un run complet.",
  ],
  q31: [
    "Question 3.1 : on reprend deux scénarios de la question 2 où il y a des pages blanches, charge d'envoi 0,8 et 0,95, et on ajoute un backup. D'abord sans backup : 6,6 % et 12,2 % des corrections finissent en page blanche, exactement ce que donne la formule de la M/M/1 à capacité finie.",
    "Avec un backup, un résultat refusé à l'envoi est sauvegardé et renvoyé plus tard. Avec une sauvegarde systématique, plus rien n'est perdu. Mais il y a plus de pages blanches vues d'abord : les résultats renvoyés reprennent des places dans la file d'envoi. À charge 0,95, on passe de 12 % à 58 %. Avec p égal 0,5, les pertes baissent moins qu'on ne croit : 9,3 %, pas 6,1. Et l'attente augmente : à charge 0,95, le séjour moyen est multiplié par 2,9, et le 95e percentile passe de 6 à 25 durées de run.",
    "Le backup protège le résultat, pas l'expérience de l'étudiant. C'est pour ça qu'on rapporte trois chiffres et pas un : pages blanches vues, récupérées, perdues.",
  ],
  survey: [
    "L'enquête de terrain auprès des premières années. Elle est ouverte depuis le 1er décembre : 14 réponses, dont 12 ING et un seul PREPA. En médiane, 3 tags par heure de travail.",
    "Ce qui compte le plus pour eux : réduire les attentes très longues, 8 sur 14, loin devant le délai moyen. Et le délai acceptable hors rush est court : 11 sur 13 disent moins de 5 minutes.",
    "En cas de surcharge, 9 sur 14 préfèrent un quota avec refus et un délai conseillé, plutôt que tout accepter et attendre plus. Et sans retour, la plupart ne renvoient pas leur tag tout de suite : 5 ne renverraient pas, 4 renverraient dans les 10 minutes.",
    "Ce que ça change pour nous : le 95e percentile du temps de séjour reste notre métrique numéro un, avec un seuil entre 1 et 5 minutes. Un ks borné est acceptable pour les étudiants. Les re-tags sont minoritaires, donc notre hypothèse d'arrivées indépendantes tient en première approche. Et avec un seul PREPA, on ne peut pas encore calibrer Channels and dams.",
  ],
  next: [
    "Où on en est. Le simulateur est validé, les questions 1, 2 et 3.1 sont faites. La suite du backup, sauvegarde systématique ou aléatoire, est simulée et reste à mettre en forme. L'enquête est lancée. Channels and dams a été simulé en octobre, mais sous notre lecture du barrage : on attend vos réponses pour le relancer.",
    "D'ici le prochain coaching : relancer l'enquête chez les PREPA et avoir un entretien avec l'équipe de la moulinette, finir la question 3, refaire la question 4, et commencer le rapport.",
  ],
  end: [
    "Merci. On a quelques questions pour vous. 1) Le barrage : est-il périodique, fermé tb puis ouvert tb/2, et les tags ING sont-ils retenus ou refusés pendant la fermeture ? Nous supposons périodique, tags retenus. 2) Le backup : un résultat sauvegardé est-il renvoyé plus tard, ou seulement stocké ? Nous supposons renvoyé. 3) Validez-vous notre ordre de métriques : p95 du séjour, pages blanches, tags refusés ? 4) Avez-vous des chiffres réels, serveurs, durée d'un run, pics, ou les ratios de charge suffisent-ils ? 5) 14 réponses dont un PREPA, est-ce suffisant, faut-il des entretiens ? 6) Date et format du rapport cette année ?",
  ],
};

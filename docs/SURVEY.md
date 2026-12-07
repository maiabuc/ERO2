# Enquête de terrain

Objectif : remplacer les valeurs arbitraires du modèle par des ordres de grandeur réels, et
classer les métriques selon ce qui compte pour les étudiants de première année. Chaque
question indique ce qu'elle alimente dans le modèle (`MODEL.md`).

À faire avant diffusion : choisir l'outil (formulaire en ligne), le canal (délégués,
assistants, canal de promo), et annoncer que les réponses sont anonymes.

## Questionnaire étudiants (5 minutes)

| # | Question | Réponses proposées | Alimente |
|---|---|---|---|
| 1 | Dans quel cycle es-tu ? | Prépa (SUP/SPÉ) / Ingénieur (ING1) / autre | Populations (H7) |
| 2 | Sur quel type d'activité as-tu utilisé la moulinette récemment ? | Atelier / projet / TP | Contexte |
| 3 | Un jour normal, combien de tags pousses-tu ? | 0 / 1–2 / 3–5 / 6–10 / plus de 10 | Taux d'arrivée λ (H2) |
| 4 | Et dans les dernières heures avant un rendu ? | mêmes tranches | Pics de charge (H2) |
| 5 | En général, combien de temps attends-tu le retour ? | moins d'1 min / 1–5 / 5–15 / 15–60 / plus d'1 h | Temps de séjour réel |
| 6 | Quelle a été ta pire attente ? | réponse libre | Queue de distribution (métrique 1) |
| 7 | À partir de quelle attente est-ce gênant ? Et bloquant ? | deux durées | Seuils « acceptable » |
| 8 | Que fais-tu pendant l'attente ? | je continue à coder / j'attends le retour / je re-tague | Réaction à l'attente (H2) |
| 9 | Quand un tag est refusé, que fais-tu ? | je re-tague tout de suite / j'attends quelques minutes / j'abandonne | Re-tentatives (H2) |
| 10 | As-tu déjà reçu un retour vide ou aucun retour ? | jamais / une fois / plusieurs fois | Pages blanches (métrique 2) |
| 11 | Qu'est-ce qui est le pire ? Classe de 1 (pire) à 3 | refus immédiat avec message / retour vide après attente / retour correct mais très tardif | Ordre des métriques 1–3 |
| 12 | Le nombre de tags autorisés te limite-t-il ? | jamais / parfois / souvent | Hypothèse H9 |
| 13 | As-tu l'impression que certains attendent moins que d'autres ? | oui / non, précise | Équité (métrique 4) |
| 14 | Une remarque sur la moulinette ? | réponse libre | Facteurs non prévus |

## Entretiens (15 minutes, 2 ou 3 personnes)

Avec deux étudiants de première année aux profils différents : reprendre les questions 6 à
11 en demandant un exemple précis à chaque fois (quel rendu, quelle heure, ce qu'ils ont
fait ensuite).

Avec une personne qui exploite ou conçoit des activités moulinettées (assistant, équipe
infrastructure) :

- Combien de serveurs exécutent les tests ? Sont-ils partagés entre activités ?
- Combien de temps dure une test-suite, selon l'activité ? Y a-t-il un délai maximal ?
- Les files sont-elles bornées ? Que se passe-t-il quand elles sont pleines ?
- À quoi ressemble un pic de charge (heure, durée, ampleur) ?
- Existe-t-il déjà des priorités, des quotas ou des blocages par population ?
- Quels incidents ont marqué l'histoire de la moulinette, et qu'est-ce qui a été changé ensuite ?
- Les résultats sont-ils sauvegardés avant d'être envoyés ?

## Exploitation

Chaque réponse chiffrée devient un paramètre ou un seuil ; les réponses 8, 9 et 11 décident
si l'hypothèse H2 (arrivées indépendantes de l'état du système) tient encore. Noter dans
`ITERATIONS.md` ce que l'enquête a changé.

# ERO2 — Priorités, étapes et livrables

**Priorité actuelle** — terminer Q2 (buffers limités), puis reprendre les mêmes scénarios en Q3.1 (effet du backup sur les pages blanches). Cette numérotation reprend celle utilisée par le groupe.

## Démarrage du TP

- **Python dans un notebook Jupyter.** On commence par simuler Waterfall sans limite et tracer la taille des deux files dans un cas stable et un cas de surcharge. Le notebook est notre format de travail de départ. Le format de dépôt reste à confirmer.
- **Serveurs simulés.** Le programme représente K serveurs de correction et un serveur d’envoi sur une horloge virtuelle. Il mémorise quand chacun se libère. La simulation tourne sur un ordinateur ordinaire, sans serveur physique ni accès à la moulinette. On fixe K au départ et on le garde identique entre les scénarios Waterfall comparés.

## Priorités du projet

| Priorité | Travail à réaliser | Livrables et preuves |
|---|---|---|
| **Must have** | Traiter **Waterfall sans limite, avec limites et avec backup**, puis **Channels and dams** avec ING/PREPA, blocage périodique et une autre organisation des files. Nommer les modèles, expliciter les hypothèses, présenter la stabilité au début de l’oral et garder le nombre de serveurs fixe. | **Code exécutable**, **résultats bruts** de plusieurs simulations, **analyse et recommandations**, **support de soutenance**. Le sujet prévoit 15 min maximum de présentation. |
| **Must have** | **Enquête de terrain** auprès des étudiants de première année : le sujet impose que le travail « se base sur une enquête de terrain que vous ne pouvez ignorer ». Envoyer le questionnaire (`docs/SURVEY.md`), mener quelques entretiens et s’en servir pour choisir et classer les métriques (temps de séjour, refus, pages blanches) et fixer des seuils acceptables. | Questionnaire, nombre de répondants, synthèse des réponses et ce qu’elles changent dans le choix des métriques et dans les recommandations. |
| **Should have** | Vérifier le simulateur sur une file du TD, par exemple en comparant le taux de refus simulé d’une M/M/1/k au taux théorique. Pour chaque comparaison, garder les mêmes conditions de départ et faire varier le paramètre étudié. | Un tableau **théorie vs simulation**, des graphiques comparables et un court mode d’emploi pour relancer les expériences. |
| **Could have** | Exploiter des données réelles si l’école les fournit. Comparer une configuration supplémentaire ou tester un pic de rendus avant une deadline. | Une slide bonus ou une annexe avec la provenance des données et ce qu’elles changent dans vos conclusions. |
| **Won’t have** | Déploiement sur la vraie moulinette, interface web, pipeline GitLab CI/CD. (Le dimensionnement par variation de K est passé en Must have, voir docs/adr/ADR-001.) | Aucun livrable d’infrastructure. GitLab peut servir à partager et versionner le travail. |

## Must do pour chaque étape

| Étape | Actions indispensables | Étape terminée quand… |
|---|---|---|
| **1. Waterfall sans limite** | Fixer K serveurs de correction et un serveur d’envoi. Décrire les arrivées et les durées de service. Sous les hypothèses du TD, annoncer le tandem M/M/K → M/M/1. Simuler un cas stable et un cas de surcharge. | Vous pouvez expliquer **quel étage sature** et le montrer avec la taille de ses files au cours du temps. |
| **2. Waterfall avec limites · votre priorité** | Ajouter k_s places d’attente en correction et k_f à l’envoi. Comparer plusieurs tailles de buffer en gardant K fixe. Compter séparément **les tags refusés avant correction** et **les pages blanches après correction**. | Vous avez un tableau ou graphique avec les deux taux, leurs dénominateurs et les résultats de plusieurs répétitions. Vous pouvez expliquer **quel buffer changer selon le problème observé**. |
| **3.1. Effet du backup · votre priorité** | Reprendre un scénario de Q2 où il y a des pages blanches. Définir comment et quand un résultat sauvegardé est récupéré. Comparer le scénario **avec et sans backup**, à paramètres identiques. | Vous pouvez distinguer **les résultats refusés à l’envoi**, **ceux récupérés grâce au backup** et **ceux qui restent indisponibles**. Une sauvegarde peut éviter une perte définitive même si l’étudiant voit d’abord une page blanche. |
| **3. Suite du backup** | Comparer la sauvegarde systématique à la sauvegarde aléatoire. Calculer la **moyenne et la variance empirique du temps de séjour**, en précisant quels rendus entrent dans le calcul et comment sont comptés les résultats récupérés. Discuter les risques de stockage et de délai. | Vous pouvez recommander une règle de backup en expliquant son effet sur **la disponibilité du résultat et le délai côté étudiant**. |
| **4. Channels and dams** | Simuler ING, qui soumet plus souvent, et PREPA, dont les corrections durent plus longtemps. Comparer le scénario de base, le blocage d’ING (t_b fermé, puis t_b/2 ouvert) et une autre règle, par exemple deux files qui partagent les mêmes serveurs. | Vous avez un comparatif du **temps de séjour moyen pour ING et pour PREPA** dans les trois scénarios, avec une recommandation qui tient compte des deux groupes. |
| **5. Rendu et soutenance** | Regrouper le code, les résultats bruts et l’analyse. Sélectionner les graphiques qui répondent directement aux questions du sujet. | Une autre personne peut relancer vos simulations, et chaque recommandation de l’oral renvoie à un résultat mesuré. |

## Must have du rapport

Le rapport suit l’ordre des simulations. Pour chaque cas, indiquez le modèle, les hypothèses, les paramètres testés et la conclusion que les résultats permettent de tirer. La grille mentionne un rapport. Le dépôt d’un fichier séparé reste à confirmer.

| Section du rapport | Ce qu’il faut écrire | Preuve à inclure |
|---|---|---|
| **0. Enquête de terrain** | Méthode, répondants, résultats. Expliquer quelles métriques en découlent et dans quel ordre. | Questionnaire en annexe, nombre de répondants, synthèse chiffrée des réponses. |
| **1. Waterfall sans limite** | Décrire les deux files FIFO, le modèle M/M/K → M/M/1 et les hypothèses qui le justifient. Donner la condition de stabilité aux deux étages et identifier le goulot d’étranglement. | Courbes de la taille des deux files au cours du temps, pour un cas stable et un cas en surcharge. |
| **2. Waterfall avec limites** | Distinguer les places d’attente des places en service. Préciser les valeurs de k_s et k_f comparées à K fixe et expliquer l’effet de chaque buffer. | Comparatif des **tags refusés / tags soumis** et des **résultats refusés à l’envoi / corrections terminées**, calculés sur plusieurs répétitions. |
| **3.1. Effet du backup** | Reprendre un scénario de Q2 à paramètres identiques. Décrire quand le résultat est sauvegardé et comment il est récupéré. | Comparatif avec et sans backup qui distingue **pages blanches initiales**, **résultats récupérés** et **résultats encore indisponibles**. |
| **3. Suite du backup** | Comparer les sauvegardes systématique et aléatoire. Préciser quels rendus entrent dans le calcul du temps de séjour et discuter des compromis de stockage et de délai. | Tableau par stratégie avec **moyenne et variance empirique du temps de séjour** et proportion de résultats encore indisponibles. |
| **4. Channels and dams** | Expliquer les différences entre ING et PREPA. Décrire le scénario de base, le blocage périodique d’ING et la règle alternative, avec le même nombre de serveurs. | Comparatif du **temps de séjour moyen par population** pour les trois scénarios. Indiquer qui gagne ou perd du temps avec chaque règle. |
| **5. Synthèse et reproduction** | Recommander des plages de réglages et préciser leurs limites et les risques côté étudiant. Donner les unités, la durée simulée, le nombre de répétitions et la procédure pour relancer les expériences. | Liens vers le **code exécutable** et les **résultats bruts** qui soutiennent les recommandations. |

La validation sur M/M/1/k relève du **Should have**. Si elle est réalisée, placez le comparatif théorie/simulation avec la section Waterfall. Les données réelles relèvent du **Could have**. Si vous en obtenez, indiquez leur provenance et les paramètres qu’elles ont permis de calibrer.

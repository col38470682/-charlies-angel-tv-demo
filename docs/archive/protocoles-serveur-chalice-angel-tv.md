# Charlie’s Angel TV — Protocoles de configuration serveur

Ce dossier traduit le [règlement consolidé](reglement-consolide-chalice-angel-tv.md) et les décisions suivantes en lots serveur. Les noms de données ci-dessous désignent des responsabilités à rattacher au schéma existant. La présence d’une entrée dans ce dossier ne confirme ni son déploiement ni son activation.

## 1. Socle commun

- Identifier le compte principal côté serveur. Rattacher pages, rôles, vérification et ancienneté à ce compte. Vérifier la propriété et le rôle sur chaque opération.
- Cloudflare D1 porte les données métier et migrations. R2 accueille les médias et, lorsqu’autorisé, les extraits de modération. LiveKit transporte les pistes des séances. Déployer dans un environnement de test séparé, avec des secrets configurés hors du dépôt.
- Utiliser l’heure serveur pour les délais, un identifiant stable par opération rejouable et une journalisation des changements sensibles. Limiter les accès aux pièces et médias privés par rôle et durée. Les tests utilisent des comptes et contenus fictifs.

## 2. Comptes, invitations et messagerie

**Données et règles.** Compte, page, adhésion et destinataire. L’objectif simulé est de dix destinataires distincts, toutes plateformes confondues. Un groupe vaut une invitation. L’envoi réel est confirmé par l’utilisateur. Confirmer si l’étape devient obligatoire. Éviter de compter comme confirmée une invitation dont l’envoi externe ne peut pas être attesté.

**Messages.** Garder archives et accès aux conversations associés au compte. Le cadenas à six chiffres publié masque la boîte sur le navigateur. Si le produit exige un verrou serveur, l’étendre à toutes les lectures et écritures concernées, y compris les aperçus et liens directs. Définir les tentatives, la récupération et la portée par appareil avant cette extension.

**Recette.** Un autre compte ne peut pas accéder à une archive privée. Deux sélections du même destinataire ne doublent pas le total. Un groupe de trente membres compte une fois.

## 3. Groupes, découverte et promotion

**Données et règles.** Visibilité de la fiche, accès aux publications et mode d’adhésion sont trois réglages distincts. Recherche par nom, thème et intérêts. Une fiche publique peut être recommandée sans filtre géographique automatique. La fiche privée et les échanges réservés aux membres sont filtrés côté serveur.

**Promotion.** Un administrateur soumet une fiche publique et accepte les conditions. L’examen porte sur les éléments publics utilisés pour le boost. Après validation, afficher « Sponsorisé ». Un changement du matériel public déclenche un nouvel examen avant sa diffusion.

**Recette.** Une fiche publique peut apparaître dans Explorer alors qu’un appel direct aux publications privées est refusé. Vérifier validation, refus et resoumission du boost.

## 4. Publications, signalements et décisions

**Données et règles.** Conserver les déclarations facultatives de contexte, style, cadrage et environnement. Le tri des substances distingue présence, consommation, incitation et vente. Les indices culturels et éditoriaux éclairent l’examen. Vérifier le passage et son contexte avant toute mesure prévue par le règlement.

**Signalement.** Appliquer l’ancienneté, les fenêtres des points rouges, la vérification, la consultation de contexte et le visionnage prévu au règlement. Les rapports de danger immédiat suivent le circuit prioritaire. L’acceptation du rapport et la progression des points se font ensemble. Les consultations de contexte sont exclues des statistiques, gains et conditions caméra.

**Vagues de rapports.** Dédupliquer par contenu, motif et compte principal, conserver les faits distincts, puis prioriser l’urgence et le volume des motifs. L’IA rapproche le motif du passage. Envoyer à la modération les dossiers incertains, coordonnés ou sans extrait exploitable. Les décisions notifient la règle, la mesure et le recours.

**Réutilisation par un compte vérifié qui signale.** Examiner les publications des pages rattachées qui peuvent reprendre les images, le visage, la voix ou un effet propre au créateur signalé. Documenter le passage repris, la source, le contexte positif, neutre ou négatif et les éléments d’autorisation ou d’infraction. Le ton, un effet générique ou une similarité automatique ne suffit pas à établir l’infraction. Le rapport initial suit son examen indépendant. Une décision humaine confirmée peut exclure les vues et likes du post de reprise dans les compteurs concernés et déclencher un ajustement financier. Le post original garde ses compteurs.

**Recette.** Tester un doublon concurrent, un signalement urgent d’un compte récent, une critique légitime, un faux rapprochement de voix, une reprise validée comme abusive, puis une décision annulée en recours.

## 5. Lives, caméra principale, challenges et tournois

**Session.** Le serveur porte l’identité de la séance, l’hôte, les rôles et les invitations temporaires liées à la session. Distinguer spectateurs, participants autorisés et caméras secondaires. Les droits de publication et leur révocation sont appliqués côté serveur. Pour l’ouverture de la caméra après campagne, utiliser la cohorte et les conditions du règlement. Le minimum total reste à fixer.

**Régie mobile.** Un téléphone hôte contrôle le plan à l’écran et peut publier la caméra principale. Les téléphones secondaires rejoignent la même salle via une invitation QR ou code à durée limitée. Après approbation de l’hôte, chacun reçoit une identité de session distincte et des droits limités à sa piste autorisée. Les micros secondaires restent muets par défaut. Prévoir aperçu, changement de plan, retrait, reconnexion et expiration à la fin de la séance.

**Compétitions.** L’heure de séance et le score validé sont la référence. Conserver format, invitations, rôles d’arbitrage, résultats et progression de tournoi. Si un angle indispensable disparaît, appliquer le règlement de pause ou de reprise de la manche. La synchronisation des angles pour l’arbitrage et la composition d’un replay sont à tester explicitement.

**Recette.** Sur iPhone et un second appareil, créer, rejoindre et terminer un live. Vérifier qu’un spectateur ne peut pas publier, qu’une invitation expirée est refusée, qu’un angle secondaire revient après une reconnexion et qu’un résultat validé ne se duplique pas.

## 6. Jeux et accessoires

**Client.** Clavier, tactile, trackpad et manette passent par les mêmes actions de jeu. Flèches et Entrée pour les plateaux, 1 à 4 pour le quiz, Espace pour les réflexes. Échap annule lorsque le jeu le permet. Les raccourcis ne capturent pas la saisie dans le chat. Une déconnexion libère les commandes maintenues. L’option VR apparaît uniquement dans un jeu prévu pour la VR et sur un appareil compatible.

**Serveur.** En multijoueur, valider l’adhésion, le tour, la légalité de l’action et sa version avant de modifier la partie. Conserver un état récupérable à la reconnexion. Tester une action en double, hors tour et après changement de périphérique.

## 7. Cadeaux, rémunération, paiements et ajustements

Garder distincts le portefeuille de cadeaux, le fonds de rémunération plafonné, les revenus en attente et les versements. Calculer les engagements admissibles côté serveur et exclure les consultations de contexte. Pour un post de reprise dont l’infraction est confirmée, annuler ses gains en attente. Si le post a été payé, créer un ajustement plafonné au montant effectivement payé pour ce post. Appliquer l’ajustement aux commissions disponibles, garder le solde éventuel et éviter la double déduction. Un recours accepté produit une écriture inverse liée à la décision. Le titulaire reçoit le post, le motif, les statistiques affectées et le détail du montant.

Tester les paiements et retraits en simulation ou environnement de test. Vérifier que les opérations peuvent être relancées sans doublon, puis tester le rapprochement des écritures, le fonds nul, l’ajustement partiel et l’annulation après un recours. Les seuils, moyens de paiement par zone et modalités de retenue restent à valider avant activation en argent réel.

## Ordre de configuration

| Lot | Résultat à vérifier |
|---|---|
| 1. Socle | Migrations, accès, D1/R2, comptes de test et une session LiveKit créée et terminée |
| 2. Parcours pilote | Publication, messagerie, groupes et signalement manuel de bout en bout |
| 3. Modération et régie | Files, points, recours et essai d’un téléphone hôte avec deux caméras |
| 4. Extensions | Tournois, commandes de jeu, découverte et promotion des groupes |
| 5. Finance | Grand livre et paiements de test, puis décision d’activation |

**Décisions ouvertes.** Minimum total d’abonnés pour la caméra. Seuil proposé de trois pages avant le premier point rouge. Conditions des dix invitations. Périmètre d’un cadenas serveur. Conditions de boost. Barèmes et modalités d’argent réel. Les critères de sept et quinze jours pour la caméra suivent le statut indiqué au règlement.

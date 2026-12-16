# Charlie’s Angel TV — Étape 2 : maquillage artistique et partage rémunéré

Archive de développement séparée des looks rapides validés. Aucun changement de la branche main, aucun déploiement du Worker public ni de mutation de la base en production.

## Aperçu validable
Le dossier `apercu/` conserve le prototype privé : 12 looks artistiques et 32 masques animaux regroupés par catégorie, trois teintes et intensité personnalisables, rendu local du visage, création, soumission et redirection au catalogue, vérification simulée des cas douteux et simulation des droits photo/vidéo/direct. Les masques animaux utilisent les points faciaux pour leur position, leur échelle et leur orientation, en conservant des ouvertures pour les yeux. Ils peuvent être personnalisés et proposés au catalogue. Les créations et l'historique du prototype restent dans le stockage local du navigateur. Les liens et les autorisations de la caméra dépendent du navigateur. Aucun transfert d'argent.

Pour lancer une copie locale : depuis ce dossier, `python -m http.server 8080 --directory apercu`, puis ouvrir `http://localhost:8080`. L'accès caméra nécessite localhost ou HTTPS.

`presets.mjs` et `build_bundle.py` permettent de reconstruire le moteur artistique autonome à partir des fichiers existants `../maquillage-worker-test/effets.mjs` et `montures.mjs` :
`python build_bundle.py > apercu/artistique.mjs`.

## Module serveur et test
- `serveur/001_maquillage_artistique.sql` : migration additive SQLite/D1, indépendante des tables existantes.
- `serveur/artistique-api.mjs` : recettes validées, identités dérivées de la session vérifiée, catalogue des seuls looks approuvés, file de modération, API des revenus personnels, hooks internes des usages, des recettes confirmées et des remboursements.
- `test-animal-masks.mjs` : contrôle des 32 rendus, de la rotation et de la perte simulée du visage ; lancer `node test-animal-masks.mjs`.
- `serveur/test.mjs` : tests locaux avec le moteur SQLite natif de Node.js 24. Exécuter `node serveur/test.mjs`.

Aucun taux n'est présélectionné ou injecté dans la migration. Les recettes sans politique active ou sans assiette confirmée ont le statut `awaiting_policy`, sans commission calculée. Les taux, enregistrés en points de base, sont versionnés et indépendants par type de contenu. Les montants sont en centimes entiers. Les événements sont idempotents; les remboursements sont plafonnés au montant original et enregistrés séparément. Le registre n'accorde pas de droit de retrait ni de paiement.

## Raccordement restant au Worker de test
Ce module (incluant la liste des 32 identifiants de masques animaux autorisés) est testé en local et archivé, mais **n'est pas encore raccordé au Worker Cloudflare actif**. Le Worker complet n'est pas présent dans cette branche; les scripts existants téléchargent et modifient le Worker déployé. Avant tout déploiement :

1. Sauvegarder le Worker de test et contrôler le schéma effectif de sa D1. Appliquer la migration sur cette base de test uniquement, après vérification de compatibilité.
2. Monter `artisticRoutes(request, env.DATABASE, {authenticate, verifyMutation, screen})` à partir du véritable binding D1 et des helpers d'authentification, anti-CSRF et modération de Charlie’s Angel TV. Le nom `DATABASE` est un exemple à remplacer par le binding confirmé. Le moteur de modération doit recevoir uniquement les données autorisées; en cas d'absence ou d'erreur, le module place le look en attente plutôt que de publier sans contrôle.
3. Relier les onglets de l'interface au catalogue et à la soumission réelle : le serveur répond avec `redirectSection` (community ou submissions). L'interface doit router vers le vrai écran correspondant sans supprimer les looks classiques. Utiliser l'identité de session; aucun champ d'identité saisi par le client ne doit être considéré comme fiable.
4. Les services de publication et LiveKit appellent `beginUsage`/ `endUsage` seulement après autorisation de l'utilisateur et vérification du look effectivement sélectionné. Pour le direct, un changement de look ferme le segment antérieur avant le suivant. L'horodatage d'un événement confirmé doit être dans le segment actif; une seule attribution active par contenu est autorisée dans cette première version.
5. Le service financier authentifié, après confirmation de la recette admissible et vérification des doublons, appelle `recordConfirmedRevenue`; les remboursements confirmés appellent `recordConfirmedReversal`. Aucun de ces hooks n'est exposé dans les routes HTTP publiques. La politique et l'assiette doivent être approuvées avant configuration, par une autorisation comptable explicite.
6. Tester les migrations, l'intégration des contrôles Photo/Vidéo/Direct, la compatibilité iPhone/Android et la conservation des contrôles précédents. Ne pas activer de retraits ni de paiements avant validation des règles de commission.

Les décisions encore ouvertes : taux par type, assiette des revenus admissibles, attribution à plusieurs looks simultanés, prorata ou durée minimale dans un direct, seuil de retrait, gestion du solde et règles antifraude. Les recettes en attente ne sont pas rétroactivement créditées automatiquement.

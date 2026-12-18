# Angel Live Engine 1.2 — Fermeture sécurisée et intelligente du Live

18 décembre 2026 — environnement de test uniquement.

## Installation et archivage
- Base : version 1.1, Worker d66e221f, branche codex/angel-live-engine-v1-1.
- Migration additive : migrations/angel-live-close-v1-2.sql. Confirmée sur charlies-angel-tv-test-db : table, index et deux déclencheurs.
- Ajouter patches/angel-live-engine-v1-2.js à la fin du bundle Worker 1.1, après vérification de son contenu. Le fichier client séparé sert de source lisible ; il est déjà intégré au patch.
- Cloudflare : version b0428333 active, « Version saved » ; contenu avant déploiement identique au candidat, préfixe 1.1 conservé intégralement. Le déploiement ne modifie ni main ni la branche Angel Shield.
- Retour arrière applicatif : version précédente d66e221f. La migration est additive et n'a pas besoin d'être supprimée pour un retour arrière du Worker.

## Comportement
Confirmation hôte, arrêt local immédiat, enregistrement serveur durable (fin logique), fermeture des salles LiveKit principale, test payant le cas échéant, caméras Studio liées et salles de partage d'écran. Réessai après erreur, séparation des états « closing », « verifying », « closed ». Une seconde fermeture est requise après environ 70 secondes pour les anciens jetons de connexion (le traitement peut être plus tardif). Le bilan 1.1 est ouvert automatiquement après le premier arrêt média confirmé ; son bandeau indique qu'il est provisoire tant que la vérification finale n'est pas achevée.
La fermeture active est réservée au propriétaire d'un Live ordinaire démarré ; les appels directs/de groupe restent isolés. La fin logique empêche l'émission de nouvelles autorisations normales ; les studios liés sont marqués fermés. Le serveur reprend une fermeture échouée via le cron existant, avec une file limitée à un traitement par passage, et expire les Lives ordinaires suivis ayant perdu le heartbeat. Un départ du navigateur ne déclenche pas une fin explicite : arrêt local puis expiration du bail. La demande déjà confirmée est conservée dans la session du navigateur pour reprise à la reconnexion/rechargement ; le serveur peut terminer le travail sans le client. Il ne s'agit pas d'une reconnexion transparente au même flux. Un créateur en attente dans cet onglet ne peut pas lancer un nouveau Live ordinaire. Une limite de 24 salles par opération laisse les cas excédentaires en attente, sans faux succès.
La version 1.3 complétera le bilan, ses métriques et ses restrictions.

## Validation
- node --check du bundle et import du module : réussis.
- node tests/test-live-v1-2.cjs : réussi (SQLite réel en mémoire, LiveKit simulé, autorisation, idempotence, échec/reprise et expiration, isolation appels).
- node tests/test-live-close-client-v1-2.cjs : réussi (confirmation annulée, arrêt confirmé, coupure simulée, rapport provisoire puis confirmation, notification Studio).
- Vérification D1 : quatre objets effectivement présents.
- Cloudflare : version active confirmée. L'éditeur signale 481 diagnostics contre 480 avant le patch ; le nouveau diagnostic statique n'a pas été analysé individuellement. La syntaxe et l'import local passent.
- Limite : aperçu protégé par Cloudflare Access. Aucun vrai Live multi-appareils ni arrêt réel des caméras/micros distants n'a été observé pendant ce déploiement; les tests de fournisseur sont simulés. Tester TV et Studio, annuler, confirmer, vérifier caméra/micro sur chaque appareil, puis réseau coupé/rétabli et affichage du bilan. Ne pas promouvoir en production avant cette validation.

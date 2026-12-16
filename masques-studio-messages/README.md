# Étape 2 — masques animaux dans Messages et Studio

**État : correctif de reprise préparé ; pas de déploiement Cloudflare.** Le Worker
de test précédemment validé (version 6f02b813-8a69-4bdc-bb36-75261119b00c) possède
déjà les masques dans Créer et dans la préparation du direct. L'observation réelle
des menus a confirmé que les trois outils suivants ont des interfaces distinctes.

- Caméra Messages : bouton Masques animaux à côté des commandes de capture, même
  composite existant que Créer, sélection, retrait et personnalisation.
- Studio maquillage Photo/Vidéo : bouton à côté de la caméra ; le masque est peint
  sur le canvas qui fournit la photo et la vidéo. Le maquillage est conservé et
  redevient visible après retrait du masque.
- Studio multicaméra : adaptateur de flux local/LiveKit et panneau indépendant ;
  pas de seconde acquisition caméra, audio conservé ; transfert temporaire du
  choix de masque à la préparation du direct de la même régie.
  Si l'enregistreur local est présent, son ancrage doit être reconnu et le flux
  traité doit être utilisé. Toute structure inconnue bloque la construction.

Le catalogue et la personnalisation utilisent le module déjà déployé
`/studio/maquillage-direct.mjs` (32 masques). Pas de nouvelle route serveur, de
migration D1, de modification du paiement ni de transfert de données faciales.

## Vérifications effectuées

- Test des 32 formes, intensité, couleurs et suivi simulé.
- Test unitaire Node de l'adaptateur multicaméra (flux simulés, retrait, audio,
  publication simulée et préférence par régie).
- Ancrages de Messages et de Studio multicaméra sur l'archive locale du 14 décembre
  2026 ; Studio photo/vidéo sur le HTML de la version maquillage sauvegardée.
- Syntaxe des scripts et refus d'une intégration en double.
- Les tests navigateur complets sont fournis dans `verifier.py`, mais n'ont pas
  pu être exécutés ici : le binaire Chromium de l'environnement était absent.
  Ni le module Worker actif complet ni une caméra réelle n'ont été vérifiés
  après le correctif. La structure actuelle de la régie, notamment l'enregistreur,
  peut avoir changé depuis l'archive.

## Reprise sécurisée

1. Exporter **la version active** du Worker de test uniquement, dans un environnement
   autorisé et privé, sous le nom `cloudflare-entry.js`. Ne pas exporter les
   variables d'environnement, secrets, jetons, données D1 ou identifiants.
2. Conserver la sauvegarde intacte. Depuis ce dépôt, exécuter localement :
   `python masques-studio-messages/integrer.py cloudflare-entry.js cloudflare-entry-masques.js`.
   Un ancrage inattendu stoppe la construction sans modifier le fichier original.
3. Vérifier la syntaxe JavaScript et les trois parcours avec un navigateur de
   test, notamment capture photo/vidéo, changement de caméra, démarrage et arrêt
   du live, sélection et retrait de masque, enregistrement local et son.
   Ne pas déployer si un test échoue ou si la version active a changé.
4. Publier uniquement sur `charlies-angel-tv-test`, depuis l'environnement privé
   autorisé, puis vérifier les trois menus sur mobile. Ne jamais substituer
   l'ancienne archive au Worker actif.

Ce dossier ne contient ni code serveur privé exporté, ni workflow de récupération
ou de déploiement automatique. La production demeure inchangée.

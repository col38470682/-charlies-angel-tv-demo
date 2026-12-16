# Étape 2 — masques animaux dans Messages et Studio

**16 décembre 2026 : déployé directement chez Cloudflare sur le Worker de test
`charlies-angel-tv-test`. Nouvelle version active affichée : `82f4baa6`.
Version précédente : `6f02b813-8a69-4bdc-bb36-75261119b00c`.**

- Caméra Messages : bouton Masques animaux à côté des commandes de capture,
  même composite que Créer, sélection, retrait et personnalisation.
- Studio maquillage Photo/Vidéo : bouton à côté de la caméra ; le masque est
  prévu dans le canvas qui fournit la photo et la vidéo. Le maquillage reste
  disponible après retrait du masque.
- Studio multicaméra : adaptateur de flux local/LiveKit et panneau indépendant ;
  pas de seconde acquisition caméra, audio conservé ; transfert temporaire du
  choix de masque à la préparation du direct de la même régie. L'enregistreur
  local utilise le flux traité et le microphone indépendant.

Le catalogue partage le module existant `/studio/maquillage-direct.mjs`, inchangé
(32 masques). Pas de migration D1 ni de modification du paiement. La production
n'a pas été modifiée.

## Vérifications

- Tests Node : 32 formes, intensité, couleurs et transformations simulées ;
  adaptateur multicaméra, retrait, audio, publication simulée et préférence par
  régie. Tests réussis.
- Construit à partir du module Worker actif exact ; génération locale des six
  réponses HTTP 200, syntaxe de chaque script vérifiée. Le suffixe Cloudflare
  génère les mêmes six réponses, octet par octet, que le correctif direct.
- Le module partagé et la page d'accueil de Studio sont identiques avant/après.
- Environnement Cloudflare : la réinsertion de tout le fichier et l'import
  échouant, un suffixe de 30 266 octets, qui n'altère que les quatre réponses
  HTTP ciblées, a été ajouté à la version existante. Le fichier relu dans
  l'éditeur correspondait exactement au candidat validé. Cloudflare a confirmé
  la nouvelle version active.
- Navigateur en ligne : bouton et catalogue ouverts dans les trois outils ;
  choix Lapin (photo/vidéo et Messages) et Koala (Studio multicaméra). Le
  Studio multicaméra a été ouvert dans une régie de test existante, sans lancer
  de live. Les contrôles photo/vidéo restent présents.
- **Limite :** le navigateur distant ne disposait pas d'une vraie caméra.
  Rendu sur un visage réel, enregistrement final et flux LiveKit à plusieurs
  appareils doivent être validés sur le téléphone de l'utilisateur. Les tests
  complets de pixels avec Playwright (`verifier.py`) n'ont pas été exécutés ici
  faute de Chromium local. Ne pas assimiler la simulation à un véritable direct.

## Reproduction sécurisée

Le dépôt ne contient ni export du Worker, ni suffixe généré avec ses ancrages
privés, ni données utilisateur, ni secrets, ni workflow de déploiement.

Dans un environnement local, privé et explicitement autorisé, conserver
l'export exact de la version précédente ci-dessus sous `cloudflare-entry.js`.
Puis :
```sh
python masques-studio-messages/verifier_worker.py cloudflare-entry.js ./resultats-prives
node masques-studio-messages/test-multicamera.mjs
```

L'outil construit les deux variantes, compare les six réponses et crée deux
fichiers privés (suffixe et module complet). Ne pas les publier dans GitHub.
Le suffixe est propre à la base validée ; l'ajout en double ou des ancrages
non reconnus bloquent la construction. Ne jamais réappliquer sur la version
82f4baa6 ni remplacer la version courante par une ancienne sauvegarde.
Toute nouvelle base nécessite une intégration et validation distinctes.

# Charlie’s Angel TV — Pays et drapeaux (test)
16 décembre 2026 — Version test active **69f48ef4** après ajout de la licence.
Version de base : **82f4baa6** (masques animaux). Version intermédiaire : 5e2c7e5e.
Le Worker de production n'a pas changé.

## Catalogue
236 pays et territoires avec contours géographiques simplifiés, noms
français/anglais et drapeaux. Les contours utilisent Natural Earth
1:50m Admin 0 Countries (domaine public, frontières de facto), et les drapeaux
flag-icons (MIT, voir LICENSE-flag-icons.txt). Les drapeaux les plus complexes
sont rasterisés pour limiter la taille, Haïti conserve son SVG d'origine et
les armoiries sont mises en valeur sur sa silhouette. Les contours ne
constituent pas une représentation politique officielle.

Quatre modes : carte remplie du drapeau, maquillage sur les joues, drapeau
flottant, cadre patriotique. Taille et opacité ajustables ; position pour carte
et drapeau ; recherche par pays. La composition utilise les flux de création
et Studio qui existaient déjà, sans migration D1 ni modification des revenus.

## Vérifications
- Node : 236 entrées, quatre modes, réglages bornés, rendu algorithmique,
  absence de visage pour les effets fixes (contexte canvas simulé).
- Réponses HTTP 200 et scripts JavaScript vérifiés sur la base active exacte.
- Les 32 masques et l'adaptateur multicaméra passent leurs tests existants.
- Navigateur : quatre aperçus Haïti observés dans Studio photo/vidéo ; catalogue
  ouvert dans Messages, Créer, Studio multicaméra ; menu visible lors de la
  préparation du direct. Caméra indisponible dans le navigateur de test :
  rendu vidéo réel, enregistrement photo/vidéo, publication LiveKit et
  caméra secondaire doivent être essayés sur un téléphone. Aucun live démarré.

## Reproduction (environnement autorisé et privé uniquement)
Préparer les six fixtures de la version de base via le vérificateur de
l'étape précédente (fichiers append-*.generated) ; conserver ses sources
localement. Puis, depuis le dossier parent :
```sh
python pays-drapeaux/integrer.py /chemin/fixtures pays-drapeaux/catalogue-optimized.json /chemin/worker-base.js /chemin/resultats-prives
python pays-drapeaux/verifier.py /chemin/resultats-prives pays-drapeaux/catalogue-optimized.json
node pays-drapeaux/test-country.mjs /chemin/resultats-prives/actual-shared-masks.generated pays-drapeaux/catalogue-optimized.json
```
Le suffixe généré doit ensuite être suivi d'attribution.js. Vérifier
la syntaxe du module complet avant tout déploiement. Le correctif ne doit
pas être appliqué une deuxième fois sur la version 69f48ef4.
Ce paquet contient le moteur et les ressources publiques, pas le code
privé du Worker, les données D1, les secrets ou les clés. Archivage GitHub autorisé par l'utilisateur ; la validation sur une caméra
physique reste à effectuer. La production n'a pas été modifiée.

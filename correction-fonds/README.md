# Charlie’s Angel TV — correction de l’étape 2 (test, 16 décembre 2026)

**Version active du Worker de test : 419cd876 (100 %, Ready).** La production distincte n’est pas modifiée. Archivage du code source demandé par le propriétaire le 16 décembre 2026, sur une branche dédiée sans fusion dans main.

- Correction de la segmentation SelfieSegmenter (un ou deux masques, masque catégoriel en secours). Les images source et le masque partagent le même instant.
- Bureau au premier plan, personne au plan intermédiaire, décor au fond. Zoom 30–135 %, hauteur ajustable, titre personnel de 140 caractères (bandeau inférieur défilant), logo optionnel.
- Drapeaux du catalogue en arrière-plan, maquillage patriotique avec quatre placements, carte et drapeau, drapeau fixe ou flottant déplaçable.
- Point d'entrée : https://charlies-angel-tv-test.col38470682.workers.dev/
- Outils : https://charlies-angel-tv-test.col38470682.workers.dev/studio/maquillage-photo-video
- Diagnostic : https://charlies-angel-tv-test.col38470682.workers.dev/studio/diagnostic-fonds

## Contrôles
Tests Node : test-background.mjs, test-flags.mjs (réussis). Comparaison exacte des six routes transformées avec les fixtures locales (réussie).
Diagnostic dans un navigateur : vrai modèle, format single, zone personne 54 %, état ready. Nouvelle vérification du 16 décembre : version 419cd876 à 100 % (Ready), diagnostic réussi et commandes du plateau présentes (zoom 30–135 %, titre et logo). L'aperçu a affiché le sujet devant le décor et derrière le bureau, avec titre et logo. Le portrait est un gros plan, non un vrai présentateur en live. Le test physique iPhone, la caméra de messages et le flux distant LiveKit restent à valider. Le titre est conservé pour la sélection courante, pas comme paramètre permanent de compte.

## Fichiers
Les modules source et les tests sont autonomes avec Node. Le script d’intégration produit un suffixe append-correction.js à utiliser uniquement sur le Worker de base a273a62c, et **ne doit pas être ajouté au-dessus d'une version déjà corrigée**. Le suffixe compilé n’est pas publié dans ce dépôt public ; il est conservé séparément dans la sauvegarde privée du propriétaire. Le script est un correctif de test, et non un Worker complet. Pour reconstruire, integrer.py exige les fixtures locales de la base autorisée et le générateur pays-drapeaux/integrer.py de la branche précédente. Le Worker compilé complet, les fixtures privées, le suffixe compilé et les secrets ne font pas partie de l’archive GitHub. Le portrait de démonstration est fourni par les fixtures privées lors de la reconstruction.

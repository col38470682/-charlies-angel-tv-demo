# Charlie’s Angel TV — Arrière-plans virtuels (aperçu test)
Version Worker test : a273a62c. Base exacte : 69f48ef4. Ne pas appliquer à la production.
Archivage GitHub demandé et autorisé par le propriétaire le 16 décembre 2026. La validation matérielle du direct reste à faire.

## Fonctions
- Catalogue de six décors WebP originaux générés (salon, plage, plateau TV, bureau, scène, forteresse générique), trois couleurs, flou, retour au fond naturel, image personnelle de galerie (20 Mo, format décodable par le navigateur).
- Détourage local MediaPipe ImageSegmenter (modèle Selfie Segmenter, CPU, 0.10.21), masque de confiance, cadence réduite et traitement vidéo sur canvas. Aucune image de galerie n'est téléversée séparément. Un fond uni ou le décor seul remplace la vidéo brute durant le chargement ou l'échec du modèle ; le détourage peut rester imparfait, ce n'est pas une garantie de confidentialité.
- Créer, caméra Messages, Studio photo/vidéo, régie multicaméra (par appareil), préparation et commandes du direct (flux LiveKit, même processeur que les effets visage).
- Sélection personnelle temporaire, à refaire si changement d'écran ou passage de l'aperçu local Studio au direct. Dans Créer/Messages, une caméra à la fois pour le détourage. Les modes natifs hors navigateur ne prennent pas en charge ce rendu.
- Le catalogue est indépendant du maquillage et des masques/drapeaux.

## Vérification
- Syntaxe de toutes les réponses JavaScript/HTML concernées, corps des réponses Worker exacts, six fichiers WebP servis, requête POST refusée sur module.
- Tests unitaires avec faux segmenter : désactivation, alpha masque personne, nouvelle caméra, chargement et échec du modèle (fond de secours).
- Déploiement Cloudflare Worker de test exclusivement, code comparé byte à byte avant déploiement (version active a273a62c).
- Interface en ligne : catalogue et sélection Plage tropicale vérifiés ; accès Créer, Messages, Studio multicaméra et outils avant live vérifiés.
- À valider sur téléphone/PC réels : segmentation réelle, capture photo/vidéo, combinaison maquillage/effets, transmission du flux à un deuxième appareil, changement avant et pendant diffusion, performance. Le navigateur cloud ne disposait pas de caméra utilisable ; aucun live n'a été lancé.

## Fichiers
- backgrounds.mjs : moteur, menu et catalogue.
- fonds/ : six WebP générés via ImageGen, issus d'une planche de 6 photographies de décors, sans personnes ni logos.
- integrer.py : intégration à partir des fixtures privées exactes de la version 69f48ef4 ; dépend de pays-drapeaux/integrer.py.
- verifier.py : vérification locale Worker et fixtures.
- test-background.mjs : tests du compositeur avec mocks.
- Le suffixe exact déployé est conservé dans l’archive privée ZIP de l’utilisateur, pas dans le dépôt public (il contient des fragments issus du Worker privé). Le dépôt contient les sources nécessaires à sa reconstruction, aucun secret, clé, données D1 ou copie du Worker.

## Reproduction en environnement privé autorisé
Récupérer les fixtures exactes `actual-*.generated` de la version de base 69f48ef4 et le fichier privé `cloudflare-entry-pays-licensed.js` dans le même dossier. Le dépôt contient les six décors et le générateur partagé de l’étape pays/drapeaux.

```sh
mkdir -p /chemin/resultats-prives
python arriere-plans/integrer.py /chemin/fixtures-privees /chemin/resultats-prives
python arriere-plans/verifier.py /chemin/resultats-prives
node arriere-plans/test-background.mjs
```

Ne pas déployer une deuxième fois le suffixe sur la version a273a62c. Ne pas transmettre le Worker complet ni les fixtures privées à GitHub.


SHA-256 du suffixe privé déployé : `b5e71686f160e9297b687b9b62db94d14e8fdda8786673e0b12558c89910e20d`.

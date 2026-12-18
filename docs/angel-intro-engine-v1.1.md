# Angel Intro Engine 1.1 — intégration Worker de test

Branche isolée de la branche Angel Shield. Module archivé et testé localement; activation dans le générateur du Worker confirmée sur cette branche (commit e3024e609f4cc6a1248785cd518dbefeeb9a54bc). Après compilation et déploiement, l'introduction s'affichera au premier chargement complet de la page principale réellement servie par le Worker; l'interface existante continuera de s'initialiser derrière l'animation. Aucun changement de route, API, authentification, compte, migration D1, live ou Studio.

- Logo officiel fourni, sans les éléments de la capture d'écran; ressources WebP locales embarquées à la compilation.
- C en auréole, ailes articulées, T/V en rotations indépendantes décélérées; immobilisation avant l'éclat de l'étoile.
- Durée normale 3 s; mode mouvement réduit 850 ms. Bouton Passer et touche Échap; annulation si l'application passe en arrière-plan. En cas d'erreur de décodage, délai maximal de sécurité.
- Thème automatique selon le calendrier local (signature noir/or par défaut). Anniversaire reste disponible dans le prototype, pas d'accès aux données personnelles depuis le module de démarrage.

Vérification locale: `cd worker-test && node --test worker/tests/angel-intro.test.mjs`.
Build usuel: `npm ci && node worker/build.mjs` depuis worker-test. Activation effectuée dans le fichier existant worker/build.mjs : ajout de l'import `import { injectAngelIntro } from './angel-intro-build.mjs';` et encapsulation de la lecture de `web/index.html` par `injectAngelIntro(...)`, avant les remplacements déjà existants. Aucune modification de web/index.html nécessaire. Les deux changements du fichier de compilation sont archivés sur cette branche uniquement. Le build Cloudflare complet et la recette sur téléphone restent à exécuter sur la branche de livraison avant fusion/déploiement.

## Déploiement du Worker de test — 17 décembre 2026

- Worker : `charlies-angel-tv-test`, version active précédente `386ad526`, nouvelle version active `942cf533` (Cloudflare « Version saved »).
- Déploiement réalisé à partir du code réellement actif : préfixe original conservé à l'identique, ajout du module de présentation compilé uniquement. Syntaxe Node vérifiée; quatre tests locaux réussis. Aucun changement aux bindings, secrets, D1, routes, branche main ou Angel Shield.
- Vérification sur iPhone à effectuer par le propriétaire : l'accès direct à l'application depuis le navigateur distant est protégé par Cloudflare Access.

# Parcours Créer, En direct et Studio

Ce point de reprise prolonge [l’archive Studio](2026-12-14-fenetre-et-volets-studio.md) à partir du module de test `4e2379e9-92ea-4991-8d2a-dd60eca847bd`.

| Correctif, dans l’ordre d’application | Version Cloudflare | Comportement |
| --- | --- | --- |
| [Premier accès au Studio](2026-12-14-premier-studio.patch) | `597eefab-94d1-41cc-af7c-f87e9cf0346a` | Le lien d’ouverture du Studio est visible dans les réglages du direct. Le Studio indique comment préparer son premier direct et signale une liste de contacts en direct vide. |
| [Accès direct aux réglages du live](2026-12-14-fusion-direct.patch) | `754064e3-30ec-410f-afb4-8d3969e31c74` | Mon Live et les directs à découvrir sont sur le même écran. Configurer mon direct ouvre les réglages en un appui. |
| [Caméra et outils de création réunis](2026-12-14-creation-fusionnee.patch) | `ba9b15da-7278-4332-bb1a-13d742ac0a1f` | Retour à Créer ouvre l’écran caméra. Outils de création déplie les raccourcis, les brouillons, les modèles et l’importation sur cet écran. |

Appliquer chaque correctif avec `git apply --binary` sur le module exporté sous le nom `worker.mjs`. Le SHA-256 de départ est `5edf18d73b421926e5181686a751e064fa0628a9ea98cf03c025d5b9539c02c0`. Le SHA-256 final est `c5b0a6513621a64097469269716e206b0e606d920b57b6f73abf29caf84b103b`.

Les trois correctifs ont été réappliqués localement. Chaque module obtenu correspond octet pour octet à son point de reprise. Les vérifications locales couvrent l’accès au Studio, la navigation vers les réglages du direct et le retour sur l’écran caméra avec les outils regroupés.

# Retrait de la page Statuts en double du profil

Déployé et confirmé le 14 décembre 2026 sur `charlies-angel-tv-test`.

- Le raccourci rond du Profil et la page Statuts en double ont été retirés.
- Le lecteur plein écran reste accessible depuis Accueil. Les statuts restent accessibles depuis Messages.
- Si les contacts n’ont aucun statut disponible, l’icône Groupe affiche un message dans Accueil.

| | Version Cloudflare | SHA-256 du module |
| --- | --- | --- |
| Avant le correctif | `ea7363f0-abda-4f7a-b003-22dd4fa4d212` | `ea8a1b33e7a1777498fa1f82eeaf4ff3a79ce51232258d2a13a17617c531287e` |
| Après le correctif | `7f910cb4-d86a-42f9-a9af-4018a671ccf6` | `6641033f8fe8cb664c629c6b47ff2e37cf504ebd803b7d7f9c3bc58c3be6e9a6` |

Le [correctif](2026-12-14-suppression-page-statuts-profil.patch) s’applique au module du Worker de la version de départ exporté sous le nom `worker.mjs`. Cette archive enregistre les changements du module déployé.

Vérifications locales effectuées sur le JavaScript servi, le retrait du raccourci et de la page, l’accès depuis Messages et le parcours Groupe sans statut disponible.

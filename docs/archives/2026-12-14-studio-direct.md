# Point de reprise des statuts, du Studio et du direct

Le Worker `charlies-angel-tv-test` sert la version `317c232f-7c1b-42e5-ab44-b47511821169`, confirmée le 14 décembre 2026. Cette archive enregistre les corrections de code de la session et reprend la branche de l’[archive de la page Statuts du profil](2026-12-14-suppression-page-statuts-profil.md).

| Parcours | Corrections archivées |
| --- | --- |
| Accueil et statuts | Accès depuis l’avatar et l’icône Groupe, anneaux or et gris, lecture successive par personne, passage d’une personne à la suivante par les côtés de l’écran et suppression de la page redondante du profil. |
| Accès au Studio | Raccourci dans Créer, accès à Charlie’s Angel Studio, application web installable et titre « En direct » aligné dans sa barre. |
| Commandes et permissions | Icônes caméra et micro, enregistrement, invitation du co-hôte par code, droits par caméra et main levée pour les demandes d’accès. L’or et le gris indiquent l’état, avec un cercle doré après acceptation. |
| Régie multicaméra | Vignettes sur le moniteur principal, agrandissement privé par double appui et commande des caméras secondaires près de + et −, avec délégation au co-hôte. |
| Direct depuis le Studio | Fenêtre flottante déplaçable par sa barre, vignettes pendant le direct, aperçu plein écran et menu de réglages repliable. |
| Préparation du direct | Raccourcis en icônes, formulaires regroupés par menus repliables et bouton de lancement visible. |
| Écran de l’hôte | Vidéo plein écran, menu compact et bouton rouge avec confirmation. Annuler maintient la diffusion en cours. |

## Reconstituer le module

| Point de reprise | Version Cloudflare | SHA-256 |
| --- | --- | --- |
| Base avant les corrections du lecteur de statuts | Module de référence exporté | `f3d83be84cb5c855494402cc462a6077ef208143874ff692ebeec3028500e14d` |
| Après les statuts, le Studio et le menu du direct flottant | `abc118a4-fcea-49ba-9237-ab6bd0a09360` | `74fb99228f966f0e91836b192b2ae7f6be12e21418a5787d070f8a8d2c962227` |
| Après la préparation compacte | `337c6def-c9e0-4709-a6f9-d476faf30f1a` | `546b39727100fbc25c4959086a285fe238debe5210410a9e96ce8065a93df120` |
| Version active après le plein écran de l’hôte et la confirmation | `317c232f-7c1b-42e5-ab44-b47511821169` | `021ed32ae152cb4609e69b45ae3943c7f98e7b8b592a5cc155a762fff4caee92` |

Dans un dossier de travail, nommer le module de référence `worker.mjs`, puis appliquer le [correctif cumulatif des statuts et du Studio](2026-12-14-statuts-studio.patch) avec `git apply --binary`. Appliquer ensuite le [correctif des menus et de la confirmation](2026-12-14-menus-direct.patch) avec `git apply`. Le premier utilise le format binaire de Git pour conserver les longues chaînes du module généré. La dernière empreinte permet aussi de vérifier un export direct du module actif depuis Cloudflare.

Les deux correctifs ont été appliqués à une copie de la base. Le résultat est identique octet pour octet au module de test. Le JavaScript servi et les interactions de préparation, d’ouverture du menu et de confirmation ont été vérifiés localement. Le rendu final sur iPhone reste à vérifier.

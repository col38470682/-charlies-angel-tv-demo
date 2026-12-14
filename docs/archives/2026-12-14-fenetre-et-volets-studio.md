# Fenêtre flottante, aperçus des contacts et volets Studio

Ce point de reprise prolonge [l’archive du Studio et du direct](2026-12-14-studio-direct.md) à partir du module Cloudflare `317c232f-7c1b-42e5-ab44-b47511821169`.

| Correctif à appliquer dans l’ordre | Version de test obtenue | Comportement |
| --- | --- | --- |
| [Parcours flottant](2026-12-14-parcours-flottant.patch) | `0b4bb15b-7ab8-4ffa-8099-8870a3dc68f9` | La préparation, le décompte et le direct restent dans la même fenêtre. L’agrandissement est manuel. |
| [Directs des contacts et demandes d’écoute](2026-12-14-ecoute-studio.patch) | `3cc51045-b827-4695-a800-387aa2726bd7` | Les pastilles ouvrent un aperçu muet sur un quart de l’écran, extensible à la moitié. Une demande d’écoute peut être acceptée ou refusée par l’hôte. |
| [Volets Caméra 1 et Équipe du direct](2026-12-14-volets-studio.patch) | `4e2379e9-92ea-4991-8d2a-dd60eca847bd` | Les deux sections sont repliées au départ et s’ouvrent indépendamment par leur titre ou leur flèche. |

La [migration D1 des demandes d’écoute](0111_studio_listen_requests.sql) s’applique avant le deuxième correctif lors d’une reconstitution sur une base de test. La table a déjà été vérifiée sur la base du Worker de test.

Appliquer les correctifs avec `git apply --binary` sur le module exporté sous le nom `worker.mjs`. L’empreinte SHA-256 initiale est `021ed32ae152cb4609e69b45ae3943c7f98e7b8b592a5cc155a762fff4caee92`. L’empreinte finale est `5edf18d73b421926e5181686a751e064fa0628a9ea98cf03c025d5b9539c02c0`.

Les trois correctifs ont été appliqués localement et chaque résultat a été comparé octet pour octet au module de sa version. Les vérifications locales couvrent le maintien du direct dans la fenêtre flottante, l’autorisation d’écoute et la conservation de l’état des deux volets lors de l’actualisation.

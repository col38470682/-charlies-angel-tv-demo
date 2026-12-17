# Consolidation live Angel — 16 décembre 2026
## Décisions
- Haut : identité du créateur, audience, objectif, fermeture. Participants : nom, + pour suivre, deux compteurs lisibles (cadeaux reçus et nouveaux abonnés de ce live). Valeur des jetons en détails, pas dans le compteur de cadeaux.
- + disparaît après abonnement accepté; coche possible dans le prototype. Notifier le destinataire; une attribution par abonné distinct et par live. Pour les comptes privés, ne compter qu'après acceptation.
- Bas : commentaire, cadeaux, partage, menu contextuel. Garder les autres outils existants selon le rôle (hôte/co-hôte/modérateur/spectateur).
- Vote : communications en OFF avant publication, résultat séparé des cadeaux/abonnements, restaurer l'état antérieur. Le prototype suspend les commentaires; définir avec l'hôte la portée audio/vidéo avant intégration réelle. Vote unique par spectateur proposé.
- Cadeaux : hériter des tarifs, animations et règles existants d'Angel. Sélection du destinataire, catégories classiques, culturelles (Afrique, Grèce, Égypte, Caraïbes), saisonnières, effets visage; éviter les doublons. Collection saisonnière avec progression distincte et échéance. Recharge et valeur des jetons dans un sous-panneau, hors de la vidéo.
- Bouclier : comme observé, avatar du créateur agrandi et fortement flouté à la place du direct dans une capture protégée. Le web ne peut garantir l'interception des captures système; le prototype montre seulement le rendu de remplacement. Prévoir la validation native par OS, permissions et limites. Aucune promesse de blocage des photos prises avec un autre appareil.
## Prototype autonome
Ouvrir web/live-interactions-preview.html via un serveur HTTP statique de test. Cadeaux, notifications et solde fictifs, changement de compteur et vote local. Les participants sont des exemples. Illustrations temporaires originales par symboles; aucun visuel propriétaire reproduit. Les fonctions de partage, collecte saisonnière complète, suivi réel et paiement ne sont pas implémentées ici.
## Raccordement réel à réaliser
- Enregistrer les compteurs sur le serveur, par roomId et participantId stable. Éviter de les déduire du flux éphémère live_interactions qui est nettoyé. Clé unique (roomId, followerId, recipientId) contre les réabonnements artificiels; distinguer demandes en attente. Transactions/idempotence pour les cadeaux confirmés et débit existant. Autorisations serveur et notifications réelles après confirmation, pas depuis un clic non vérifié.
- Vote : état autoritaire côté serveur, heure de clôture, unicité (voteId, viewerId), permissions hôte, diffusion et rétablissement des communications. Ne pas couper la vidéo par défaut sans décision produit.
- Réutiliser les composants et routes de la version de test; contrôler le rendu mobile, le clavier, les panneaux et les rôles. Ne pas modifier la production ou les migrations sans validation.
- Tests : `node --test worker-test/web/live-interactions-state.test.mjs`.

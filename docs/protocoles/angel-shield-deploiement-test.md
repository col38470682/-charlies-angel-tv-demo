# Angel Shield — validation et livraison du Worker de test

## État
La migration 0070 ajoute des primitives directionnelles, le choix de visibilité (fermé par défaut), et des restrictions d'appareil vérifié de 30 jours à compter du blocage. Elle ne constitue pas une protection d'appareil ou de média active en production. Aucun identifiant fourni librement par le client ou dérivé de son adresse IP ne doit servir à faire appliquer la restriction.

## Étapes bloquantes avant activation
- Enregistrer côté serveur une identité d'appareil vérifiée, pseudonymisée, avec preuve de possession et une procédure de révocation/transfert; ne jamais exposer les clés d'appareil à l'autre utilisateur. Les anciens blocages ne sont pas antidatés.
- Vérifier chaque admission au live et chaque renouvellement; empêcher le contournement par un compte nouveau sur un appareil identifié. La durée n'est pas renouvelée par connexion, changement de page ou revente; prévoir recours pour le nouvel acquéreur.
- Pour l'option B, permettre la présence commune dans un live tiers, mais contrôler la réception de l'audio/vidéo de la personne protégée au niveau du serveur média. Une interface masquée seule ne suffit pas. Recalculer le droit pendant le live et révoquer les abonnements média existants. Ne pas mélanger un flux protégé dans un flux composite accessible à la personne bloquée.
- Contrôler commentaires, notifications, cadeaux, abonnements et invitations sur le serveur, y compris les interactions pendant le live. Ne pas divulguer la raison du refus. Les cadeaux et abonnés reçus restent deux compteurs distincts.
- Tester les changements de visibilité et les blocages bilatéraux indépendants, ainsi que les sessions déjà ouvertes. N'afficher le réglage utilisateur qu'après ces contrôles.

## Livraison depuis iPhone/iPad
Le workflow GitHub Actions de validation est prévu pour les pull requests et une exécution manuelle. Le job de publication échoue volontairement tant que les points bloquants ci-dessus ne sont pas résolus. Après revue, configurer l'environnement GitHub `angel-shield-test`, les secrets `CLOUDFLARE_API_TOKEN` (permissions minimales de déploiement sur le compte de test) et `CLOUDFLARE_ACCOUNT_ID`, et autoriser uniquement une branche de test approuvée. Ne jamais coller les secrets dans un chat, un fichier ou le dépôt.

La commande de migration et celle de publication devront cibler explicitement la configuration test de `worker-test/wrangler.toml`, après vérification du Worker et de la base D1 de test, puis vérification réelle avec deux comptes/appareils. Les identifiants de production ne doivent pas être utilisés. Prévoir sauvegarde D1 et stratégie de retour arrière avant toute migration distante. La publication reste bloquée dans le présent correctif.

## Installation navigateur (0071)

Identifiant aléatoire délivré par le serveur, empreinte SHA-256 conservée dans D1, cookie HttpOnly/Secure/SameSite. Activation explicite ANGEL_SHIELD_INSTALLATION=on. Durée du cookie 90 jours renouvelable, distincte de la restriction fixe de 30 jours. Cette méthode identifie une installation navigateur, non un appareil physique : effacement du cookie, autre navigateur ou réinitialisation peuvent rompre le lien; matériel partagé et revente doivent être pris en compte. Aucun contrôle des flux live ni déploiement en production n’est garanti à ce stade.

# Angel Shield 1.4 — Protection individuelle, option B

## Règle
A bloque B. Dans le live de C, A et B peuvent rester présents. Si A choisit de ne pas être visible, B (y compris les pages liées et les installations sous restriction) ne doit pas recevoir les pistes audio/vidéo publiées par A. C et les autres participants ne sont pas concernés. Si A autorise la visibilité, la restriction individuelle est levée, sans lever le blocage du compte ni l'exclusion des lives dont A est l'hôte. Le réglage est directionnel. La restriction d'installation reste limitée à 30 jours et à la personne protégée.

## Fondations ajoutées
- Migration D1 0072 : registre des identités de participants par salle, compte et installation vérifiée.
- Action live `shield-individual` : liste d'identités autorisées, déterminée côté serveur à partir du blocage et du réglage de visibilité, pour un membre de la salle.
- Enregistrement des identités à l'émission de jetons live lorsque la fonction est activée.
- Adaptateur LiveKit `angel-shield-live-client.mjs` : verrouillage initial avant publication, autorisation ciblée des abonnés connus, actualisation périodique et aux changements de participants; refus par défaut lorsque le service échoue.
- Tests SQLite et client simulé; pas de déploiement.

## Limites et critères avant activation
La fonctionnalité reste derrière les drapeaux existants et son adaptateur doit être raccordé à tous les clients qui publient. Une décision côté client n'est pas une barrière de sécurité suffisante contre un client modifié ou ancien. Une garantie de confidentialité requiert une application des permissions auprès du serveur média/SFU ou un mécanisme éditeur de confiance vérifié, y compris la révocation des permissions en session. Le rafraîchissement est périodique et non instantané. Il faut vérifier les chemins Studio multicaméra, partage d'écran, co-hôtes, pistes composites, enregistrements et rediffusions (une composition globale ne doit pas réintroduire le flux protégé). Les commentaires, cadeaux, notifications et compteurs ne sont pas filtrés par cet incrément. La restriction d'installation ne constitue pas une identification matérielle et la suppression du cookie peut contourner cette restriction. Ne pas activer en production tant que ces critères ne sont pas validés.

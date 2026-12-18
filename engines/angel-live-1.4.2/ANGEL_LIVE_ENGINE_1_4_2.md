# Angel Live Engine 1.4.2 — capture multicaméra (cœur serveur, non activé)

## État
Les artefacts 1.4.1 (autorisations REC) sont archivés séparément. Cette branche ajoute une bibliothèque serveur ESM, une migration D1 préparatoire et des tests. Aucun changement de branche Angel Shield, aucun merge, aucun déploiement Worker et aucune capture facturée. Le bouton REC du candidat 1.4.1 doit continuer de refuser la capture tant que les conditions ci-dessous ne sont pas vérifiées.

## Fonctionnement prévu
- Les quatre caméras Studio peuvent appartenir à des salons LiveKit distincts. Résoudre côté serveur chaque emplacement, salon, piste et identité, à partir de D1 et de ListParticipants. Ne jamais utiliser une identité/piste fournie par un client sans vérification.
- Un rush vidéo par piste; une piste master distincte, publiée par une source de mixage consentie et vérifiée. Aucun enregistrement extensif du salon. Une caméra dont le micro est coupé reste enregistrable en vidéo avec la piste master au montage, mais ne peut pas réintroduire le son d'un microphone coupé.
- Les destinataires obtiennent des manifestes séparés (identifiants privés uniquement), non une duplication de tous les rushes. Le co-hôte limité à cam1 n'obtient jamais cam2. Aucun droit audio si le grant ne le permet pas ET si tous les contributeurs ne l'autorisent pas. Les vues « personnelle » et « programme » ne sont pas encore prises en charge; elles demandent un journal des changements de disposition réellement affichée.
- Horodatage Egress en nanosecondes et offset par rapport au début du job. L'alignement précis reste à vérifier dans les médias (PTS, décalages, dérive); ne pas présenter cet offset comme une synchronisation image parfaite.
- Changement de piste/reconnexion: arrêter l'ancien segment, créer un nouveau plan validé et un nouvel identifiant. Conserver les lacunes; ne pas inventer de contenu.
- Durée maximale par piste, plafond estimatif d'octets et de secondes-piste. Le coût fournisseur dépend des tarifs et limites du compte. Ce n'est pas encore un plafond de facturation garanti.
- Permissions de téléchargement et partage distinctes. Conservation par destinataire, expiration vérifiée dans les manifestes; la purge effective des objets et des copies sauvegardées reste à implémenter. Partage authentifié; une copie déjà téléchargée ne peut pas être rappelée.

## Conditions d'activation réelles
1. Vérifier le déploiement de 1.4.1 et son schéma test; établir les identités de confiance et le registre de consentement explicite révocable, dont toutes les voix du master, et un indicateur d'enregistrement visible. Angel Shield 1.5 reste en pause, donc refuser tout état de protection non déterminé. Vérifier changements de rôle, admission, caméra et révocation sans dépendre du client.
2. Créer/valider un stockage objet privé dédié, un accès S3 à privilèges minimaux et les limites de facturation LiveKit; ne jamais enregistrer les secrets ni les réponses brutes du fournisseur dans des logs ou renvoyer ces données au navigateur. L'assertion private de l'adaptateur n'est pas une preuve de configuration.
3. Raccorder le moteur au Worker via un service durable (lease, alarmes, transaction de réservation, états idempotents, rapprochement des appels incertains par chemin, arrêt et vérification de l'état provider, aucun redémarrage aveugle). Les déclencheurs SQL demandent seulement l'arrêt, pas un arrêt réel. Contrôler le budget global et la limite du fournisseur même après interruption du navigateur/Worker. Sur perte de vérification, demander l'arrêt, interdire tout nouveau segment et tout accès aux résultats.
4. Construire le master audio isolé avec exclusion effective des voix/pistes non consenties; renouveler les consentements pour tout changement de contributeur et interrompre avant toute modification du mix. Vérifier la source lors de chaque changement; ne pas capturer des écrans en se fondant seulement sur le type caméra.
5. Confirmer les sorties privées à partir des statuts authentifiés Egress et d'un HEAD/lecture du stockage, tester la correspondance fichier/piste et les timecodes, réaliser les tests réels TV + Studio sur plusieurs appareils. Ajouter accès, purge et métriques. Activer seulement après validation réelle.

## Suite
1.4.3 archivage et suppression sélective des rushes (sans effacer un montage final déjà rendu);
1.4.4 montage non destructif multi-angle avec audio master;
1.4.5 transcription originale et texte révisable (diff historique, sous-titres, export);
1.4.6 distribution sécurisée aux étudiants.

## Documents techniques
LiveKit Egress API https://docs.livekit.io/reference/other/egress/api/
Exemples https://docs.livekit.io/reference/other/egress/examples/
Tests: node engines/angel-live-1.4.2/test-capture-v1-4-2.mjs depuis le dépôt GitHub.

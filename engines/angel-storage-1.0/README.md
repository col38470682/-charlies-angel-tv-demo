# Angel Storage Engine 1.0 — fondation indépendante

## Portée
Bibliothèque de planification et schéma SQL préparatoire, aucune activation d'enregistrement, aucun appel LiveKit/R2, aucune facturation, aucune migration distante. Angel Shield et Angel Live Engine restent inchangés. Ne pas confondre cette fondation avec un enregistreur opérationnel ou un plafond réel de facturation.

## Modes
- Local : pistes autorisées sur l'appareil; pas de capture serveur ni de stockage cloud par ce mode. La diffusion Live demeure facturable selon le fournisseur. Il faut encore implémenter le recorder et tester espace disque, interruption, iOS, reprise, permissions, pistes et export.
- Cloud : rushes indépendants, audio commun et éventuellement montage final privé. Réservation estimative avant admission; autorisation et consentements vérifiés indépendamment. Les estimations utilisent des débits et 10 % de marge, pas un plafond physique garanti.
- Hybride : rushes et montage sur l'appareil; téléversement du montage final uniquement, si autorisé. Pas de track egress pour cette opération locale; téléversements/lecture et stockage éventuels payants.
- Institution : administrateur, enseignants et étudiants. Quotas mutualisés au niveau du compte; autorisations de lecture individuelles, un seul objet pour les destinataires. Pas de déduplication par empreinte globale inter-comptes; pas de copie par étudiant. Calendrier et interfaces d'organisation à intégrer plus tard.

## Plans (propositions, non activés)
Basic gratuit local; Plus 6 ou 9 USD/mois à décider; Pro tarif et quotas à déterminer; Education devis/quotas mutualisés. Aucune facturation, tarification ou souscription automatique. Les droits et quotas sont configurables côté serveur, jamais déterminés par une demande client.

## Intégration et garanties à construire
1. Authentifier acteur et institution, contrôler permissions, consentements, Shield; établir mois comptable et heures UTC côté serveur. Aucun accès public au SQL ni aux objets.
2. Réservation atomique avant opération cloud, réconciliation durable de l'état fournisseur, débit réel et quota global, arrêt confirmé. Libération seulement si absence d'opération prouvée. Toute dépense réelle doit être contrôlée par rapport aux quotas et tarifs du fournisseur. Le plafond fournisseur de 5 USD pour le premier essai reste à vérifier.
3. Une réservation par objet; réservations disjointes par piste, ou agrégation atomique à implementer. Les origines de pistes doivent rester liées au live et aux autorisations. Ne pas utiliser ce schéma directement pour démarrer les captures.
4. Confirmation des fichiers par fournisseur et lecture privée, tailles réelles; en cas de dépassement ou échec, mise en quarantaine et rapprochement, jamais fausse confirmation. Droits d'accès à vérifier à chaque requête, expiration UTC et révocation; ACL limitée aux participants approuvés et vérification Shield/consentement. L'ACL SQL ne remplace pas ces contrôles.
5. Gestion de conservation, purge durable et vérifiée: état delete_pending compte encore pour le quota jusqu'à preuve de suppression; garder les montages rendus indépendants des sources. Le serveur seul autorise la transition deleted. Ne pas libérer les minutes déjà consommées lors de suppression du fichier; pas de DELETE direct des registres.
6. Alertes de seuil (80 %, 100 % proposés), métriques réelles, politique de conservation par plan et options payantes après validation du modèle économique. Développer ensuite la sélection dans Studio et les tests E2E sur iPhone/iPad.

## Tests
`node --test test-storage-policy.mjs` (5 tests)
`python3 test-storage-schema.py` (7 tests SQLite).
Scénario illustratif: 6 h x 20 jours = 120 h, 2 caméras + 1 piste audio = 360 heures-pistes. Le nombre d'étudiants influe sur le transport et les connexions, pas sur la taille de l'objet archivé partagé. Les valeurs de débit sont hypothétiques.

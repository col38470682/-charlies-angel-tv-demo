# Protocole de vérification d’identité et de comparaison faciale

Référence produit et modération pour Charlie’s Angel TV. Les niveaux ci-dessous sont propres à l’application. Ils servent à vérifier l’accès à une fonction précise et à expliquer les décisions au titulaire du compte.

## 1. Trois informations indépendantes

| Information | Valeurs ou exemples | Utilité |
|---|---|---|
| Statut du compte | Membre, créateur, hôte, co-hôte, équipe habilitée. Compte actif, en pause, restreint ou suspendu. | Détermine le rôle et les restrictions en cours. Les rôles d’hôte et de co-hôte sont liés à une session. |
| Niveau de vérification | N0 à N3, selon la preuve effectivement validée. | Indique quelles exigences d’identité sont satisfaites. |
| État du dossier et des contrôles | À commencer, en examen, complément requis, confirmé, expiré, refusé, annulé ou révoqué. | Indique ce qui est acquis et la prochaine étape. Chaque contrôle possède son propre résultat. |

Les catégories de créateurs **Indépendant**, **Hybride** et **Géré** décrivent la relation avec Charlie’s Angel. Elles suivent la même matrice de vérification. La visibilité d’une photo de profil dans Messages relève du protocole d’échange réciproque des codes de contact. Un code de contact et une invitation privée servent à autoriser un accès relationnel ou à une session.

## 2. Niveaux et droits par fonction

| Niveau | Vérification attendue | Application proposée |
|---|---|---|
| **N0 · Compte ouvert** | Compte créé, adresse de connexion à confirmer. | Parcours d’inscription et fonctionnalités accessibles avec ce statut. |
| **N1 · E-mail confirmé** | Contrôle de l’adresse e-mail effectué. | Usage courant de Messages selon les règles d’âge, du compte et des contacts. |
| **N2 · Pièce validée** | Authenticité, lisibilité, émetteur, validité et champs nécessaires contrôlés selon les pièces acceptées pour la région. | Étape documentaire. La confirmation du lien entre la pièce et son titulaire reste à effectuer si la fonction l’exige. |
| **N3 · Identité confirmée** | N2 et lien entre la pièce et son titulaire confirmé par une comparaison faciale avec capture en direct, ou par une méthode accompagnée approuvée offrant une assurance équivalente. | Niveau à exiger pour les actions à identité renforcée retenues par le produit. L’âge, les paiements, la modération et les permissions de session conservent leurs propres contrôles. |

### Première matrice à valider avant activation

| Fonction | Niveau minimal proposé | Autres conditions |
|---|---|---|
| Échanger des messages | N1 | Règles de messagerie, blocages, âge et restrictions applicables. |
| Créer ou rejoindre un appel temporaire | N1 | Motif admissible pour l’hôte, invitation valide pour l’invité, permissions d’appel et de média. Une exigence renforcée peut s’appliquer à une action précise de la session. |
| Animer un live public avec caméra | N3 | Conditions d’accès au live, âge, restrictions et règles concernant la caméra. |
| Organiser une collecte d’aide ou demander un retrait | N3 pour le compte responsable | Examen de la collecte ou contrôle de paiement selon le cas. Pour un tiers, vérifier aussi le mandat ou l’accord pertinent. |
| Accéder à un espace réservé aux adultes | Contrôle d’âge applicable à cet espace | Traiter l’éligibilité d’âge comme une décision distincte. Préférer un résultat de seuil d’âge lorsque cela suffit. |

Avant d’ouvrir une fonction soumise à ces contrôles, enregistrer son niveau requis et les conditions complémentaires dans la politique d’accès côté serveur. Si plusieurs conditions s’appliquent, toutes doivent être satisfaites. Le système affiche à la personne la condition qui manque et l’action possible. Un rôle de créateur, une pièce envoyée ou une identité confirmée ne lève aucune sanction de modération.

## 3. Parcours de vérification et états

1. **Orienter.** Afficher la fonction demandée, le niveau requis, les pièces reconnues pour la région et les méthodes disponibles. Avant une capture biométrique, informer la personne des données utilisées, de leur finalité et de leur conservation, puis recueillir et journaliser son consentement explicite. Proposer un parcours accompagné si la personne ne souhaite pas utiliser la comparaison automatisée ou a besoin d’une adaptation.
2. **Vérifier la pièce.** Contrôler l’émetteur, les éléments d’authenticité et les attributs utiles. Prévoir un référentiel versionné par région et type de document. Lorsqu’une pièce est illisible, expirée ou non prise en charge, expliquer ce qu’il faut remplacer et proposer les pièces acceptées. Gérer les écarts de nom et de translittération par clarification ou revue humaine.
3. **Relier le titulaire à la pièce.** Effectuer une comparaison **un à un** entre la capture faite pendant la session et l’image du document présenté. Vérifier la présence réelle lors d’une capture à distance et envoyer les résultats ambigus en revue humaine. Dans le parcours accompagné, appliquer une méthode validée pour le niveau demandé et consigner la décision. La procédure exclut la recherche d’un visage parmi les autres comptes et l’utilisation de photos publiques ou privées de Messages.
4. **Décider.** Le serveur enregistre les résultats individuels et le niveau en vigueur. Un mauvais éclairage, une panne, un document illisible ou une comparaison incertaine déclenche une correction ciblée ou un examen. Ces signaux ne constituent pas à eux seuls une preuve de fraude.
5. **Notifier et permettre le réexamen.** Informer la personne dans **Réglages → Vérification d’identité**. Donner le motif compréhensible, le contrôle qui doit être repris et le moyen de transmettre un complément ou de faire un recours. Un refus définitif ou une révocation ayant un effet important doit être confirmé par une personne habilitée. Si possible, le recours est examiné par une autre personne.

| État affiché | Effet |
|---|---|
| **À commencer** | Afficher les documents ou démarches à préparer. |
| **En cours / En examen** | Maintenir le dernier niveau encore valide. L’accès qui demande un niveau supérieur reste en attente. |
| **Complément requis** | Identifier la pièce ou l’étape à reprendre. |
| **Confirmé** | Appliquer le nouveau niveau aux fonctions dont toutes les conditions sont satisfaites. |
| **Expiré / À renouveler** | Réévaluer le niveau selon les preuves encore valides et bloquer uniquement les actions dont les exigences ne sont plus satisfaites. |
| **Refusé / Révoqué** | Expliquer la conséquence et proposer un recours. Réévaluer le niveau à partir des contrôles encore valides. |
| **Annulé** | Fermer la demande en cours. Les décisions précédentes encore valides continuent de s’appliquer selon la politique du compte. |

Conserver des états distincts pour la **pièce**, la **capture**, le **contrôle de présence réelle**, la **comparaison**, la **décision humaine** et, si nécessaire, le **contrôle d’âge**. Afficher le résultat et la prochaine étape dans l’application. Réserver les scores techniques et les seuils de contrôle à l’équipe habilitée.

## 4. Renouvellement, restrictions et vie privée

- **Renouvellement ciblé.** Demander uniquement les contrôles touchés par une expiration, un changement d’identité déclaré, une récupération de compte à risque ou un incident justifiant une revue. Un changement de téléphone, de photo de profil ou d’apparence ne suffit pas à lui seul à invalider une identité confirmée.
- **Protection des données.** Utiliser un espace de dépôt dédié. Séparer les pièces et captures des messages, des justificatifs médicaux et des journaux applicatifs. Chiffrer les données en transit et au repos, limiter et journaliser les accès. Interdire leur réutilisation pour la publicité, l’entraînement de modèles et la recherche de personnes dans l’application.
- **Données conservées.** Garder les informations de décision nécessaires à l’accès, au recours et à l’audit. Supprimer par défaut les pièces, captures et données biométriques intermédiaires dès la fin de leur période utile. Fixer et publier avant activation les durées, les exceptions, la procédure de retrait du consentement et l’effacement chez les prestataires. Une demande d’effacement ne modifie pas une sanction active. Les fonctions qui ont besoin d’une preuve encore valide sont réévaluées.
- **Demandes d’aide.** La vérification de l’identité du responsable, la validité du justificatif d’aide et l’autorisation d’activer les cadeaux sont trois décisions distinctes. Pour une collecte médicale, suivre aussi le [protocole des groupes temporaires](groupes-temporaires.md).
- **Information publique.** Afficher uniquement les mentions de vérification que le produit a choisies et expliquées. Les contacts, invités, co-hôtes et créateurs n’ont pas accès aux documents ou aux motifs du dossier d’un autre compte.

## 5. Contrôles avant mise en production

| Scénario | Résultat attendu |
|---|---|
| E-mail confirmé mais aucune pièce | N1. Les opérations exigeant un niveau supérieur restent verrouillées. |
| Pièce validée et comparaison en attente | N2. La confirmation d’identité n’est pas encore prononcée. |
| Capture inaccessible, échec technique ou score ambigu | Nouvelle tentative ciblée ou parcours accompagné. Le compte n’est pas sanctionné sur ce seul signal. |
| Personne confirmée et suspendue de live public | Le live public reste bloqué. L’appel privé dépend de sa propre autorisation. |
| Pièce arrivée à expiration | Demander un renouvellement ciblé. Les accès qui continuent de satisfaire leurs conditions restent disponibles. |
| Examen médical validé mais paiement ou cadeaux restreints | La collecte concernée reste désactivée et la raison est affichée. |
| Événement serveur dupliqué ou reçu hors ordre | Aucune double décision et aucune réactivation d’un dossier clôturé. |
| Accès non habilité, retrait du consentement ou échéance de conservation | Refus d’accès ou traitement de l’effacement selon la politique publiée, y compris chez les prestataires. |

Avant d’activer la capture, valider le référentiel des pièces, le parcours accompagné, les durées de conservation et les critères d’acceptation. Tester la fiabilité du processus sur des conditions d’usage réalistes, incluant plusieurs types d’appareils et d’éclairage, les besoins d’accessibilité et les écarts de performance entre populations. Vérifier le traitement des recours ainsi que l’application des décisions côté serveur.

Référence technique : [NIST SP 800-63A-4, Digital Identity Guidelines — Identity Proofing and Enrollment](https://pages.nist.gov/800-63-4/sp800-63a.html). Le protocole s’en inspire pour la validation des pièces, la comparaison faciale et la protection des données.

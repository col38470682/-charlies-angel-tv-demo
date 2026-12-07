# Protocole des groupes temporaires dans Messages

Ce document définit le fonctionnement des appels privés temporaires de Charlie’s Angel TV et les règles applicables aux demandes d’aide. Il sert de référence pour l’interface, le serveur et la modération.

## 1. Créer un appel temporaire

Parcours proposé dans l’application : **Messages → + doré → Appel de groupe temporaire**. L’hôte choisit le motif, sélectionne ses contacts, règle les permissions et envoie les invitations. Une invitation indique le motif et les modalités de participation. Elle est visible uniquement par le destinataire et les personnes habilitées à gérer la session.

| Motif | Exemples |
|---|---|
| Rencontre familiale ou amicale | Prendre des nouvelles, retrouver des proches |
| Célébration | Anniversaire, mariage, remise de diplôme |
| Commémoration | Funérailles, hommage en mémoire d’un proche |
| Travail ou projet | Réunion, préparation d’une activité |
| Création ou répétition | Répétition, préparation d’un tournage |
| Jeux ou loisirs | Partie entre contacts, discussion d’un match |
| Entraide ou apprentissage | Soutien entre proches, étude en groupe |
| Logement | Arrivée à terme d’un bail, situation d’expulsion |
| Demande d’aide avec collecte | Aide médicale ou autre besoin précis |
| Autre | Motif expliqué en une phrase |

Le motif est obligatoire pour chaque session. L’hôte choisit une catégorie et décrit la raison réelle de l’appel en une courte phrase. Une raison trop vague doit être précisée avant l’envoi des invitations. Un motif classé dans **Autre** peut être accepté s’il respecte les mêmes règles. Une diffusion ouverte au public relève du parcours **Live public**.

### Champs obligatoires

| Champ | Condition de validation |
|---|---|
| Catégorie et raison | Choisir le motif et expliquer l’objet de l’appel en une phrase. |
| Personne concernée | Indiquer si l’hôte agit pour lui-même ou pour un proche. Pour un tiers, obtenir son accord avant de transmettre ses informations privées. |
| Invités et lien avec l’hôte | Choisir au moins un contact enregistré admissible. Indiquer le lien familial ou amical pour chaque invité concerné, ou utiliser la vérification d’échange mutuel des codes de contact. |
| Permissions de l’appel | Confirmer qui peut utiliser la caméra et le micro. Un choix proposé par défaut doit être visible avant la validation. |
| Justificatifs et champs propres au motif | Remplir les champs conditionnels lorsqu’ils s’appliquent. Pour le logement, indiquer la date de début d’occupation et fournir la preuve décrite ci-dessous. Pour une collecte, préciser son but et son bénéficiaire et fournir la preuve adaptée. |

Le formulaire peut être préparé avant la vérification. Le serveur autorise la création de la session et l’envoi des invitations lorsque les champs sont complets, le motif est admissible et ses justificatifs obligatoires sont validés. Si une condition manque, l’interface indique laquelle.

### Fin de bail ou expulsion

- Ce motif permet de demander un appel temporaire de soutien. Il couvre un bail qui arrive à son terme et une situation d’expulsion.
- Le demandeur fournit un **justificatif d’adresse qui établit au moins trois mois d’occupation du logement concerné**. Le document doit permettre de relier la personne concernée à l’adresse et à une période d’occupation suffisante. Un bail daté qui établit cette période ou une attestation d’occupation datée et vérifiable peuvent convenir. Si le document montre seulement une adresse ou une date d’émission, demander un complément qui établit la durée.
- L’équipe habilitée vérifie le justificatif avant l’ouverture de l’appel pour ce motif. Un dossier en attente, incomplet ou refusé ne permet pas encore d’ouvrir l’appel. Le demandeur peut corriger son dossier ou demander un réexamen.
- L’invitation affiche uniquement le motif utile aux proches. L’adresse, la pièce et les détails sensibles restent dans l’espace de vérification. Si l’appel comprend une collecte, appliquer en plus les règles de la section **Cadeaux et demandes d’aide**.

## 2. Accès et permissions

- Le groupe temporaire est réservé à un **cercle restreint**. L’hôte choisit parmi ses contacts enregistrés les membres de sa famille, ses amis proches et les personnes avec qui il a échangé et confirmé réciproquement les codes de contact. Le lien familial ou amical est déclaré par l’hôte. L’échange mutuel de codes est vérifié par le système lorsqu’il sert à établir l’admissibilité.
- Chaque invité accepte ou refuse personnellement. Un contact admissible doit recevoir sa propre invitation, y compris s’il a manifesté son intérêt ailleurs. L’appel reste hors des espaces publics et des recommandations.
- Le cercle restreint repose sur la connaissance du motif par les proches. Le groupe temporaire ne comporte pas de procédure particulière de riposte. Les mécanismes ordinaires de signalement, de blocage et de modération s’appliquent.
- L’accès repose sur une invitation liée au compte et à la session. Lorsqu’un code est utilisé, il est individuel, à usage unique et lié à l’appareil autorisé. Il expire au plus tard à la fin de l’appel. Un changement d’appareil invalide l’accès précédent avant d’en ouvrir un nouveau.
- L’hôte peut choisir **vidéo pour l’hôte, audio pour les invités**. Dans ce mode, les invités peuvent parler ou couper leur micro. Le serveur leur refuse la publication vidéo.
- L’hôte peut déléguer certains droits à des co-hôtes et les retirer pendant l’appel. Cette délégation respecte les restrictions de chaque compte et les permissions de la session.
- Les réglages d’activité et les règles de visibilité des photos dans Messages restent applicables. L’invitation n’accorde aucune visibilité supplémentaire.

| Situation | Application de la règle |
|---|---|
| Suspension du live public | L’appel privé peut être créé si cette fonction reste autorisée pour le compte. Le motif donne le contexte de l’appel. |
| Restriction des appels privés | La création ou la participation concernée est bloquée, même si le motif est valable. |
| Restriction de la caméra ou du micro | Le média concerné est indisponible. L’appel peut continuer si les autres permissions le permettent. |
| Restriction des cadeaux | Les cadeaux et leur objectif sont indisponibles. L’appel peut continuer si ses propres permissions le permettent. |

Le serveur vérifie les restrictions lors de la création, de l’acceptation, de l’accès à la session et de chaque opération soumise à permission. L’interface explique pourquoi une commande est indisponible et refait la vérification avant de l’activer.

## 3. Cadeaux et demandes d’aide

L’objectif est facultatif. L’hôte choisit un seuil et son unité : **nombre de cadeaux confirmés** ou **total de points des cadeaux confirmés**. Le serveur comptabilise chaque cadeau confirmé une seule fois. Lorsque le seuil est atteint pour la première fois, les personnes présentes voient une animation de célébration. Une reconnexion ou une nouvelle notification du même cadeau ne relance pas la célébration.

Lorsqu’un objectif ou un appel aux cadeaux sert à financer un besoin présenté aux invités, l’hôte déclare une **demande d’aide avec collecte**. Il précise le but de la collecte et indique s’il agit pour lui-même ou pour une autre personne. La collecte et ses cadeaux restent désactivés jusqu’à validation. Un appel privé de soutien peut avoir lieu si les permissions le permettent.

### Aide médicale

1. **Justificatif.** Demander une attestation récente d’un médecin ou d’un centre de santé reconnu dont l’identité est vérifiable. L’attestation doit étayer le besoin annoncé. Si la demande concerne une dépense précise, un devis du centre ou un autre document ciblé peut compléter l’attestation.
2. **Accord.** Si l’hôte agit pour un tiers, obtenir l’accord de la personne concernée ou de son représentant autorisé. L’équipe demande un accord avant de contacter l’émetteur et utilise des coordonnées qu’elle peut vérifier indépendamment.
3. **Dépôt privé.** Le justificatif est transmis par un espace réservé à la vérification. Demander uniquement les éléments nécessaires. Le dossier médical complet et les détails du diagnostic ne sont pas requis. Les informations sans rapport avec la demande peuvent être masquées.
4. **Décision.** L’équipe habilitée vérifie l’émetteur et le lien entre la preuve et la demande. Elle peut valider, demander un complément ou refuser avec un motif communiqué en privé. Le demandeur peut fournir un complément et demander un réexamen.
5. **Activation.** Les invités voient le but de la collecte et son état de vérification. La validation du justificatif et l’autorisation de recevoir des cadeaux sont toutes deux nécessaires pour activer la collecte.

Pour les autres demandes d’aide, l’équipe peut demander une preuve adaptée au besoin annoncé, comme un devis pour un achat précis ou une attestation de l’organisme concerné. Un document médical est requis seulement pour une demande qui repose sur un besoin médical.

| État de la demande | Effet |
|---|---|
| En attente ou complément requis | Collecte et cadeaux de collecte désactivés. Le demandeur peut compléter sa demande. |
| Validée | Collecte activable si le compte y est autorisé. Un changement de bénéficiaire ou de destination de l’aide déclenche un nouvel examen. |
| Refusée ou validation retirée | Collecte désactivée. Le demandeur reçoit la décision en privé et peut solliciter un réexamen. |

L’accès aux justificatifs est limité aux personnes habilitées et journalisé. Les pièces restent séparées des messages, des invitations et des journaux techniques. Avant l’activation du dépôt en production, définir et afficher la règle de conservation, en incluant le traitement d’un éventuel réexamen et la suppression à échéance.

## 4. Clôturer la session

À la fin de l’appel, révoquer les accès et faire expirer les invitations et les codes. Le groupe disparaît de l’espace des invités, avec son nom et la liste des participants. Un récapitulatif peut rester dans l’espace réservé à l’hôte. Si la session a été enregistrée avec information des participants, l’hôte choisit explicitement les invités autorisés à revoir l’enregistrement. Le partage d’un enregistrement ne rouvre pas la session.

Les éléments strictement nécessaires à une demande d’aide, à une décision de modération ou au suivi des cadeaux sont traités selon leur propre règle de conservation, avec accès limité au personnel habilité.

## 5. Vérifications avant activation

| Cas | Résultat attendu |
|---|---|
| Champ obligatoire manquant, motif vague ou usage public | Aucun envoi d’invitation. L’application indique le champ ou la condition à corriger. |
| Fin de bail ou expulsion avec preuve de trois mois d’occupation validée | Appel autorisé si le compte et les invités remplissent aussi les conditions d’accès. |
| Adresse attestée sans durée suffisante | Appel indisponible pour ce motif. L’équipe demande une preuve de la durée d’occupation. |
| Contact enregistré hors du cercle admissible | Le serveur refuse l’invitation. |
| Compte suspendu du live public seulement | Appel privé disponible si autorisé. Le live public reste suspendu. |
| Invitation refusée, expirée, réutilisée ou liée à un autre compte | Aucun accès à la session. |
| Mode vidéo pour l’hôte seulement | Le serveur refuse la caméra des invités. Leur audio reste disponible selon leurs droits. |
| Demande médicale sans preuve validée | Aucun objectif de collecte ni cadeau lié à la collecte. |
| Justificatif consulté par un invité | Accès refusé. Seuls le but déclaré et l’état de vérification sont visibles. |
| Objectif atteint, événement de cadeau reçu en double ou reconnexion | Comptage unique du cadeau et une célébration par session. |
| Appel terminé | Accès fermé, invitations expirées et groupe absent de l’espace des invités. |

## 6. Groupe éphémère avec événement planifié

Depuis **Messages → + doré → Groupe éphémère → Planifier un événement**, l’hôte peut créer le groupe plusieurs jours à l’avance pour un anniversaire, un mariage, des funérailles ou une autre occasion qu’il nomme. Il choisit le début, le fuseau horaire et la fermeture du groupe. La période entre le début et la fermeture permet notamment aux invités absents de participer à distance. Les règles d’invitation et la clôture de ce protocole s’appliquent.

| Emplacement | Comportement prévu |
|---|---|
| Infos du groupe → Ajouter un raccourci | Chaque membre peut épingler le groupe sur l’accueil de Charlie’s Angel TV. Le raccourci ouvre directement la conversation après vérification du compte et de l’accès. Un lien ajouté à l’écran d’accueil du téléphone suit les possibilités de l’appareil. |
| Accueil de Charlie’s Angel TV → Raccourci du groupe | Afficher J−7 à une semaine de l’événement, puis J−6 jusqu’à J−1 la veille, selon la date locale de l’événement. Le jour même, afficher « Aujourd’hui » et l’heure. |
| Événement → Programmer un rappel | Envoi facultatif à l’heure choisie par le membre selon ses préférences de notification. Afficher l’heure de début dans le rappel. Un changement d’horaire recalcule les rappels liés à l’événement ; une annulation, une fermeture ou une perte d’accès annule les rappels restants. |
| À la fermeture ou à l’annulation | Retirer automatiquement la carte de l’accueil interne, révoquer l’accès et annuler les rappels restants. Un ancien raccourci web ouvre un écran générique « Cet événement est terminé » sans exposer les détails du groupe. Sur iPhone, l’icône ajoutée depuis Safari se retire manuellement. |

Vérifier la transition J−1 → Aujourd’hui, un membre avec et sans rappel, un changement d’horaire ou de fuseau, l’expiration alors que l’application est fermée, et un lien ouvert après révocation. Envoyer au plus un rappel par programmation active et revérifier l’accès et l’état du groupe avant envoi. Ces fonctions restent à intégrer dans l’application et côté serveur.

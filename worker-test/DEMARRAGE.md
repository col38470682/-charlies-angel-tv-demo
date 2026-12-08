# Mise à jour cumulée de Charlie’s Angel TV

Cette archive contient le Worker Cloudflare de test compilé et ses 69 migrations D1, de `0000_profiles.sql` à `0068_multicamera_studio.sql`. Elle reprend la mise à jour de la barre latérale compacte et ajoute l’aperçu de la Corbeille.

### Contenu de cette mise à jour

- **Test · Fermeture v2** apparaît sous le titre **Corbeille**. Le script PowerShell affiche également « Mise a jour test publiee - Fermeture v2. » après un déploiement réussi.

- Les croix **X** ferment la Corbeille, le sélecteur de rubriques et les fenêtres de filtres. Fermer un filtre ramène à la Corbeille.

- **Profil → ☰ → Corbeille** ouvre un écran de test. Choisissez Jeux, Médias ou Groupes dans le filtre Type.
- Dans la Corbeille, le sélecteur propose **Tous les éléments**, **Jeux**, **Médias** et **Groupes**. La Corbeille s’ouvre depuis sa propre icône, à côté des autres raccourcis de la barre latérale.
- Les filtres **De**, **À**, **Pièce jointe**, **Date**, **Non lus** et **Exclure les mises à jour du calendrier** sont essayables sur l’écran vide. La date permet une période personnalisée. La recherche et les sélections restent dans l’écran de test.
- Cette mise à jour concerne l’interface. Les éléments supprimés, la restauration et la durée de conservation restent à définir. Aucune migration nouvelle.

### Barre latérale

- **Profil → ☰** ouvre la barre verticale d’icônes à droite. Survolez une icône pour lire son nom sur ordinateur.
- **Groupes** et son chevron ouvrent les groupes rejoints, administrés et les invitations. **+** ouvre la création d’une liste personnalisée. Une liste nommée « Importants » peut être créée avec ce bouton.
- **Toutes les boîtes**, **Principale**, **Favoris**, **Envoyés** et **Tous les messages** accèdent aux vues de la messagerie. **Envoyés** affiche les conversations directes à partir des messages sortants chargés.
- **Achats** ouvre l’historique du portefeuille de test. **Gérer les abonnements** ouvre les options de suivi dans Relations et contacts.
- **Promotions**, **Mis en attente**, **Programmés**, **Boîte d’envoi**, **Brouillons**, **Indésirables** et **Envoyer un avis** affichent « En préparation ». Cette mise à jour n’ajoute aucune migration.

### Fonctions reprises de la version Avatar doré v2

- **Profil → petit avatar → Mon compte → avatar doré** ouvre **Comptes, pages et groupes**. Le panneau affiche le compte connecté et la page active.
- **Changer de compte** ouvre la reconnexion Cloudflare Access. Le navigateur utilise une session à la fois.
- **Changer de page** ouvre les pages du compte actif. **Créer une page** ouvre le formulaire existant. **Gérer mes pages** donne accès aux pages du compte.
- **Créer un groupe** donne accès au formulaire de groupe permanent et au dossier d’appel de groupe temporaire. **Gérer mes groupes** affiche les groupes administrés par le compte.
- Les boutons **Appeler** et **Appeler le groupe** figurent dans les conversations Messages. Les autres fonctions cumulées du Worker incluent les médias de groupe, les messages éphémères et le Studio multicaméra.

Le bouton central **Bibliothèque de médias** et la planification d’événements éphémères restent à intégrer. Les fiches **Médias et liens** des conversations restent disponibles dans le Worker.

## Mise à jour sous Windows

Dans le dossier extrait qui contient `wrangler.toml`, lance le script avec PowerShell après avoir connecté Wrangler à ton compte Cloudflare.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\mise-a-jour-test.ps1
```

Le script vérifie la cible de test, applique les migrations D1 en attente et lance le déploiement après leur réussite. Il utilise `--keep-vars` pour conserver les variables définies sur le Worker.

## Parcours à vérifier

- **Mon compte → avatar doré → Pages → Changer de page** ouvre le sélecteur et permet de créer une page liée au compte principal. Le profil, les publications, les commentaires et les directs utilisent l’identité sélectionnée. Messages et les réglages du compte restent associés à la connexion principale.
- **Live** affiche **Suivre**, le total de cœurs reçus pendant le direct et le nombre de spectateurs. Les trois raccourcis ouvrent **Partages et codes**, **Interactions** et **Cadeaux**. Le bilan de fin signale les tentatives de réutilisation d’un code individuel par un autre compte. Les actions de suivi et les sous-menus détaillés restent à intégrer. **Live** ouvre le carrousel horizontal avec **Mon Live** en tête. Ouvre un direct en plein écran, balaie vers le haut ou le bas sur l’image pour changer de direct, puis touche **Quitter** pour retrouver ta position dans le carrousel. Vérifie l’image, le son et le balayage avec un deuxième compte.
- **Statuts → Choisir un son** permet d’ajouter un son à une photo ou une vidéo. L’aperçu du brouillon permet de vérifier le média, d’écouter le résultat, de changer le son et de le retirer avant publication. Vérifie la lecture synchronisée sur iPhone.
- **Réglages de Messages → Captures d’écran** enregistre la préférence du compte. Les alertes de capture nécessitent une intégration native.
- **Messages** affiche une citation lorsque tu réponds à un message privé ou de groupe. Balaie la bulle vers la droite ou touche **Répondre à ce message**. Vérifie aussi une réponse avec une pièce jointe et l’annulation de la citation.

## Messages éphémères

Avant l’envoi dans une conversation privée ou de groupe, règle **Durée de cet envoi** sur **Permanent**, **1 heure**, **24 heures** ou **7 jours**. Le délai commence à l’envoi et couvre le texte et les pièces jointes. Après expiration, le serveur les retire des vues de messagerie et refuse l’accès aux fichiers. La galerie **Médias et liens** répertorie les éléments permanents. Les fichiers expirés restent stockés et le réglage de capture enregistre une préférence sans détecter les captures dans la version web.

## Décompte de Mon Live

Dans **Mon Live → Configurer le live**, choisis **Caméra** ou **Discussion vocale**, puis **5 secondes** ou **10 secondes**. Après l’autorisation des appareils, l’ardoise **Action, c’est go** affiche le décompte côté hôte. **Annuler le lancement** ferme la préparation. La publication des pistes et l’ouverture aux spectateurs commencent après le décompte. Les appels depuis Messages suivent leur parcours habituel.

## Appels privés et conférences

Dans **Messages**, ouvre une conversation privée ou un groupe, puis touche le bouton d’appel. Choisis **Audio** ou **Vidéo**, puis les autorisations du micro et de la caméra ainsi que les interactions et les cadeaux. Les membres non autorisés et les contacts bloqués ne peuvent pas rejoindre. Un invité rejoint depuis les invitations de Messages et commande les appareils que l’hôte a autorisés. L’appel audio peut autoriser l’activation de la caméra.

## Historique des versions

Les notes ci-dessous décrivent les versions et procédures précédentes. Pour cette archive cumulée, utilise le script indiqué ci-dessus.

## Fiches contact et groupe

Dans **Messages**, ouvre une conversation puis touche son nom. La fiche regroupe la recherche, les liens partagés, les médias partagés et les commandes de la conversation. La recherche de texte interroge tout l’historique de la conversation. Les résultats apparaissent par lots de 30 et ouvrent le message sélectionné. Les médias et liens partagés couvrent les 200 derniers messages d’un contact ou les 100 derniers messages d’un groupe. Les groupes acceptent le texte, les liens, les photos, les vidéos, les vocaux et les documents. Le menu du compte donne directement accès aux **Réglages de Messages**.

La fiche groupe affiche l’administrateur et les membres approuvés. L’administrateur peut modifier la visibilité et traiter les demandes d’adhésion. La sourdine et l’archivage sont propres à chaque compte. Les nouvelles alertes de groupe apparaissent dans le centre de notifications de l’application.

### Partager un média dans un groupe

Ouvre un groupe dans **Messages** et touche **Joindre un fichier** pour choisir une photo, une vidéo ou un fichier audio. Tu peux aussi toucher **Enregistrer un vocal**, puis **Arrêter l’enregistrement**. Écoute ou regarde l’aperçu et confirme avec **Envoyer le média**. Chaque fichier est limité à 25 Mo. Un vocal enregistré dans l’application dure au maximum 60 secondes.

Pour joindre un document, choisis un PDF, DOCX, XLSX, PPTX, TXT ou CSV de 25 Mo maximum. Le nom et la taille s’affichent avant l’envoi. Le destinataire peut télécharger le fichier depuis la conversation ou depuis la section **Documents** dans **Médias et liens**.

Les pièces jointes s’affichent dans la conversation et dans **Nom du groupe → Médias et liens**. Le serveur vérifie l’accès au groupe avant chaque consultation ou envoi.

### Déploiement sur le Worker de test

Depuis le dossier du Worker, applique les migrations D1 jusqu’à `0060_group_message_media.sql`, puis déploie cette version. Le Worker utilise son espace R2 existant pour les pièces jointes.

```powershell
& {
    npx.cmd wrangler d1 migrations apply charlies-angel-tv-test-db --remote --config .\wrangler.toml
    if ($LASTEXITCODE -ne 0) { throw 'La migration D1 a échoué.' }
    npx.cmd wrangler deploy --config .\wrangler.toml --keep-vars
}
```

## Publier une photo

Avec un son sélectionné, le bouton **Publier sans le son** envoie la photo. Pour joindre le son à la publication, remplace la photo par une vidéo avant de publier. En cas d’échec, le brouillon reste disponible et un message s’affiche au-dessus du bouton.

## Fermer « Choisir un son »

Touche la zone sombre à l’extérieur de la fenêtre ou utilise son bouton **Quitter**. Fermer l’écran arrête l’aperçu sonore et laisse en place la sélection précédente. Un glissement démarré sur le contenu de la fenêtre ne la ferme pas.

Cette correction n’ajoute aucune migration. Si la migration 0058 de la version **Sons et crédits** est déjà appliquée, ouvre PowerShell dans le dossier contenant `wrangler.toml` et lance `npx.cmd wrangler deploy --config .\wrangler.toml --keep-vars`.

## Choisir un son et afficher son crédit

Dans **Créer → Choisir un son**, ouvre le catalogue, écoute un extrait et sélectionne **Utiliser ce son**. Trois instrumentaux originaux sont intégrés à cette version. Le catalogue inclut également les sons des publications dont la réutilisation est autorisée. Les statuts texte et photo peuvent aussi utiliser le catalogue.

Le crédit est produit par l’application à partir du son choisi. Il affiche le titre, l’auteur ou le compte ayant publié la source, la date de publication et le lien vers la source. Il apparaît dans le catalogue, dans l’aperçu et dans le détail de la publication ou le lecteur du statut. Une donnée de source absente est indiquée comme non renseignée.

Les liens YouTube et Audiomack ouvrent leurs recherches. Ces services ne font pas partie du catalogue audio de cette version. Le crédit natif vise les sons sélectionnés dans Charlie’s Angel TV.

### Déployer sur le Worker de test

Ouvre PowerShell dans le dossier contenant `wrangler.toml`. Applique d’abord la migration `0058_starter_sounds.sql` à la base D1 de test, puis déploie.

```powershell
& {
    npx.cmd wrangler d1 migrations apply charlies-angel-tv-test-db --remote --config .\wrangler.toml
    if ($LASTEXITCODE -ne 0) { throw 'La migration D1 a échoué.' }
    npx.cmd wrangler deploy --config .\wrangler.toml --keep-vars
}
```

## Menus de choix et conflits

Les choix uniques précèdent les autorisations cumulables. Les options incompatibles restent visibles, grisées et accompagnées d’une explication.

| Écran | Éléments à vérifier |
| --- | --- |
| Confidentialité des publications | Choix de l’audience et des commentaires, puis autorisations de dons, d’enregistrement dans la bibliothèque et de republication. Le son réutilisable se règle ici pour une vidéo originale. |
| Statuts | Pour « Moi uniquement », le groupe des interactions est grisé. Un son supplémentaire est proposé pour un texte ou une photo, avec un contrôle grisé pour l’audio et la vidéo. |
| Préparer un direct | Choisir d’abord le format, le mode et le public dans le formulaire principal. Pour les directs sur invitation, le partage du lien est grisé. |
| Paramètres et confidentialité | Statut d’activité, accès aux autorisations d’une publication, thème système, réduction des animations et lecture automatique. Les interrupteurs et réinitialisations gardent leur rôle. |
| Créer | Le choix d’importation indique s’il ouvre le sélecteur directement ou demande une confirmation. |

Le contrôle a porté sur les écrans et les routes disponibles dans cette version. Les fonctionnalités encore indiquées comme à définir ou à déployer nécessitent des règles métier et une implémentation avant de devenir des réglages utilisables. Exemples : mentions, supervision familiale, gestion des sessions, mises à jour automatiques et économie de données.

Repères de conception : [W3C — interrupteurs](https://www.w3.org/WAI/ARIA/apg/patterns/switch/), [Apple — réduction des animations](https://support.apple.com/en-us/111781), [YouTube — lecture automatique](https://support.google.com/youtube/answer/6327615).

### Déploiement

Cette archive n’ajoute aucune migration. Appliquer les migrations précédentes jusqu’à 0057 si elles sont encore en attente. Dans PowerShell, depuis le dossier du Worker qui contient `wrangler.toml` :

```powershell
npx.cmd wrangler deploy --config .\wrangler.toml --keep-vars
```

## Réglages par fonctionnalité

Les rubriques **Statut d’activité**, **Recherche du profil**, **Prochaines publications**, **Notifications**, **Apparence**, **Langue**, **Jeux** et **Interactions des spectateurs** affichent leurs valeurs par défaut avant l’interrupteur de personnalisation. Lorsque l’interrupteur est désactivé, les options personnalisées sont grisées et la rubrique utilise ses valeurs par défaut. La réinitialisation en bas de chaque rubrique rétablit ses valeurs par défaut.

Le statut d’activité public est indisponible avec un profil privé. La recherche du profil est désactivée en mode privé. Le choix des personnes autorisées à commenter se désactive quand les commentaires sont coupés et tout le groupe est grisé pour une publication « Moi seul ».

Cette mise à jour ne contient aucune nouvelle migration. Le Worker de test doit avoir les migrations de la version précédente jusqu’à `0057_publication_library.sql`. Ouvre PowerShell dans le sous-dossier `charlies-angel-tv-cloudflare-test` contenant `wrangler.toml`.

```powershell
npx.cmd wrangler deploy --config .\wrangler.toml --keep-vars
```

## Tapotements pendant un direct

Si la migration 0057 est déjà appliquée, déploie depuis le dossier contenant `wrangler.toml`.

```powershell
npx.cmd wrangler deploy --keep-vars
```

Avec les réactions activées, le spectateur touche la vidéo pour envoyer des cœurs gratuits. Les appuis rapprochés arrivent groupés dans **Interactions**. Pour vérifier, ouvre le même direct depuis un compte hôte et un compte spectateur.

## Cloche et compteur de notifications dans Messages

Applique les migrations en attente, dont 0047, à la base D1 de test, puis déploie le Worker. Ouvre PowerShell dans le dossier contenant `wrangler.toml` et lance les commandes dans cet ordre.

```powershell
npx.cmd wrangler d1 migrations apply charlies-angel-tv-test-db --remote
npx.cmd wrangler deploy --keep-vars
```

La première migration initialise les notifications d’abonnement à partir des abonnements actifs. La cloche se trouve dans la barre d’outils de Messages.

## Invitation de contact avec ou sans partage du code

Applique les migrations en attente, dont 0046, dans la base D1 de test. Depuis le dossier contenant `wrangler.toml`, lance les commandes suivantes dans cet ordre.

```powershell
npx.cmd wrangler d1 migrations apply charlies-angel-tv-test-db --remote
npx.cmd wrangler deploy --keep-vars
```

## Raccourcis du profil de l’hôte

Dans PowerShell, depuis le dossier qui contient `wrangler.toml`, applique la migration 0045 à la base de test, puis déploie le Worker.

```powershell
npx.cmd wrangler d1 migrations apply charlies-angel-tv-test-db --remote
npx.cmd wrangler deploy --keep-vars
```

# Charlie’s Angel TV sur Cloudflare

## Fenêtre de notifications en bas de l’écran

Sur le profil public de l’hôte, appuie sur la cloche. Le réglage **Alertes de direct** s’ouvre dans un panneau en bas. La croix referme le panneau et ramène à la fiche.

Si la migration 0044 est déjà appliquée, déploie simplement avec `npx.cmd wrangler deploy --keep-vars` depuis ce dossier.

## Libellé J’aime sur le profil

Le total des mentions reçues s’affiche à droite du nom de l’hôte, précédé du libellé **J’aime**. Si la migration 0044 a déjà été appliquée, lance `npx.cmd wrangler deploy --keep-vars` depuis ce dossier.

## Cloche de notification du profil

Sur le profil public d’un hôte, touche la cloche placée juste avant **Partager**, puis active **Alertes de direct**. Le choix est mémorisé sur ce navigateur pour ton compte. Une fois les notifications générales de l’application activées, les prochains directs publics de cet hôte déclenchent une alerte dans l’application.

Si la migration 0044 est déjà appliquée à la base de test, exécute seulement `npx.cmd wrangler deploy --keep-vars` dans ce dossier.

## Raccourcis du profil et compteur de J’aime

Dans PowerShell, depuis le dossier qui contient `wrangler.toml`, applique la migration 0044 puis déploie le Worker de test.

```powershell
npx.cmd wrangler d1 migrations apply charlies-angel-tv-test-db --remote
npx.cmd wrangler deploy --keep-vars
```

La flèche et l’avatar LIVE ramènent au direct. Sur un profil public, le bouton de partage fournit un lien réutilisable après la fin du direct. Le compteur à droite du nom, avec la même typographie que les compteurs d’abonnés et d’abonnements, additionne les mentions J’aime de toutes les publications du compte, indépendamment du nombre de publications affichées dans la grille.

## Profil de l’hôte et indicateur Live

Depuis ce dossier, lance `npx.cmd wrangler deploy --keep-vars` dans PowerShell. Aucune nouvelle migration.

Rejoins un direct comme spectateur. Ouvre la fiche de l’hôte, choisis **Profil**, puis touche son nom ou ses initiales dans le panneau. La page affiche les publications accessibles. L’avatar porte un point rouge, trois ondes du côté droit qui apparaissent successivement et la mention **LIVE**. Appuie sur l’avatar ou sur **Retour au direct** pour retrouver la diffusion.

## Menu latéral de l’hôte

Depuis ce dossier, lance `npx.cmd wrangler deploy --keep-vars` dans PowerShell. Aucune nouvelle migration.

Rejoins un direct comme spectateur et touche le nom de l’hôte. Le menu vertical s’ouvre à droite. **Profil**, **Statistiques** et **Abonnement** ouvrent chacun leur panneau en bas. **Fermer le panneau** revient au menu. La croix ferme le menu et laisse le direct en cours.

## Mise à jour de la fiche de l’hôte

Depuis le dossier `charlies-angel-tv-cloudflare-test`, ouvre PowerShell et lance `npx.cmd wrangler deploy --keep-vars`. La migration 0043 est déjà présente dans la version précédente. Cette mise à jour ne contient aucune nouvelle migration.

Sur un deuxième compte, rejoins un direct et touche le nom ou les initiales de l’hôte au-dessus de la vidéo. La fiche affiche sa bio si elle est accessible. Essaie **Suivre**, puis **Fermer**. Pour un compte privé, vérifie l’état **En attente**. La vidéo reste dans le direct lors de l’ouverture et de la fermeture de la fiche.

Cette version ajoute le carrousel d’accueil Live au Worker de test. Ouvre **En direct** depuis l’accueil ou **Créer → Live**. **Mon Live** apparaît en premier et ouvre ton profil Live. Fais défiler les autres directs horizontalement ou utilise le filtre **Abonnements**. La migration 0043 est celle du test des demandes de participation.

## Déployer la vue spectateur et les demandes de participation

Ouvre PowerShell dans le dossier extrait qui contient `wrangler.toml`. Exécute ces commandes l’une après l’autre.

```powershell
npx.cmd wrangler d1 migrations apply charlies-angel-tv-test-db --remote
npx.cmd wrangler deploy --keep-vars
```

Attends le succès de la première commande avant de lancer la seconde. Le déploiement vise `charlies-angel-tv-test`.

## Essayer avec deux comptes

1. Sur le PC, ouvre **Créer → Live → Mon Live → Configurer le live**, choisis un format avec invités et coche **Autoriser les demandes de participation**. Coche **Commentaires** pour tester le message épinglé.
2. Sur l’iPhone, rejoins le direct avec un deuxième compte. Ouvre **Demander à participer** puis choisis **Micro seulement** ou **Caméra et micro**.
3. Sur le PC, ouvre **Demandes de participation** et accepte ou refuse. L’iPhone doit afficher la réponse. Après acceptation, le spectateur active lui-même ses appareils.
4. Pour tester le message d’accueil, côté hôte ouvre **Message épinglé**. Publie et retire le message. Côté spectateur, replie puis rouvre **Commentaires et interactions**.
5. Pour un essai de refus après une demande acceptée, démarre un nouveau direct. Chaque spectateur peut envoyer une demande par direct.

[Ouvrir Charlie’s Angel TV – test](https://charlies-angel-tv-test.col38470682.workers.dev)

## Notes sur les versions précédentes

Les instructions suivantes décrivent des déploiements antérieurs. Applique la migration 0043 avec la commande ci-dessus pour cette version.

## Activer LiveKit sur le Worker de test

1. Récupère l’URL, la clé API et le secret API du même projet LiveKit.
2. Dans **Cloudflare → Workers & Pages → charlies-angel-tv-test → Settings → Variables and Secrets**, ajoute trois entrées de type **Secret**. Utilise **LIVEKIT_TV_URL** pour l’URL `wss://` du projet, **LIVEKIT_TV_API_KEY** pour la clé API et **LIVEKIT_TV_API_SECRET** pour son secret.
3. Déploie cette archive avec `npx.cmd wrangler deploy --keep-vars` depuis le dossier contenant `wrangler.toml`. Aucune nouvelle migration D1.
4. Dans la préparation du direct, ouvre **Comment activer le direct ?**, puis appuie sur **Revérifier LiveKit**. Le bouton de lancement s’active lorsque les identifiants sont validés.

## Dispositions du direct

Avec les migrations jusqu’à 0042 déjà appliquées, lance `npx.cmd wrangler deploy --keep-vars` dans le dossier extrait qui contient `wrangler.toml`. Cette mise à jour ne contient pas de migration.

Sur un direct en cours, l’hôte choisit **Disposition du direct** puis **Appliquer**. Le mode **Hôte au centre** répartit jusqu’à huit invités caméra allumée de part et d’autre. Les écrans étroits affichent les invités sous l’hôte. L’hôte peut aussi choisir **Hôte en haut** ou **Grille de caméras**. Quand la caméra de l’hôte est coupée, les autres caméras restent visibles en grille.

## Mise à jour de l’isolation des profils

Si les migrations 0041 et 0042 ont déjà réussi, aucune migration supplémentaire n’est requise. Extrais le ZIP et lance `npx.cmd wrangler deploy --keep-vars` dans le dossier qui contient `wrangler.toml`.

Le menu du compte et l’onglet Profil affichent l’adresse de la session Cloudflare Access. Pour vérifier trois comptes simultanément sur un ordinateur, utilise trois profils de navigateur distincts. Vérifie l’adresse avant de modifier chaque nom. Chaque compte doit conserver son propre nom après actualisation.

## Mise à jour du protocole des deux codes

Dans le dossier extrait qui contient `wrangler.toml`, lance les commandes PowerShell une par une.

```powershell
npx.cmd wrangler d1 migrations apply charlies-angel-tv-test-db --remote
npx.cmd wrangler deploy
```

Attends que la migration 0042 soit confirmée avant de déployer. Wrangler applique aussi 0041 si elle est encore en attente.

## Test avec trois comptes

Utilise trois sessions de navigateur séparées pour A, B et C. Active la messagerie sur chaque compte. Assure-toi que B et C sont dans les relations de A pour apparaître dans la recherche.

1. A envoie une invitation à B dans **Messages → Informations et invitations → Invitations de contact**. C ouvre **Voir les invitations reçues** et vérifie que l’invitation de B est absente.
2. B choisit **Accepter seulement**. B devient un contact de A, avec une vérification réciproque toujours en attente.
3. A invite C. C choisit **Accepter et partager mon code**. Les codes sont confirmés pour A et C. La relation A-B reste en attente.
4. B peut terminer l’échange plus tard en choisissant **Partager mon code en retour** dans les invitations reçues tant que l’invitation est valide. Les codes sont alors confirmés pour A et B.

Le statut **Codes confirmés** est visible dans **Relations et contacts**. L’invitation ne contient aucun code visible ou à copier.

## Premier déploiement sous Windows PowerShell

Extrais le ZIP dans un nouveau dossier. Ouvre PowerShell dans le dossier contenant wrangler.toml. Exécute une commande à la fois, en attendant le retour de l’invite.

```powershell
Test-Path .\drizzle\0042_reciprocal_contact_codes.sql
```

Le résultat attendu est True.

```powershell
npx.cmd wrangler d1 migrations list charlies-angel-tv-test-db --remote
```

Vérifie le nom de la base avant la prochaine étape.

```powershell
npx.cmd wrangler d1 migrations apply charlies-angel-tv-test-db --remote
```

Après le succès des migrations, déploie le Worker.

```powershell
npx.cmd wrangler deploy
```

Dans le tableau de bord Cloudflare, ouvre Workers & Pages, sélectionne charlies-angel-tv-test et ouvre Access. Protège le Worker et autorise les adresses des comptes de test. Le Worker refuse les requêtes sans identité authentifiée. Vérifie une connexion sans session, puis les deux comptes autorisés. Utilise une fenêtre privée ou un autre profil de navigateur pour séparer les sessions.

Teste ensuite l’activation des messages, l’envoi d’un texte et d’une photo, les relations, le blocage et le brouillon d’appel temporaire. Le dépôt de documents réels est désactivé.

Si tu veux modifier le code, les commandes de reconstruction sont npm.cmd ci puis node .\worker\build.mjs. La compilation est déjà incluse pour le premier déploiement.

Sources Cloudflare

- https://developers.cloudflare.com/d1/reference/migrations/
- https://developers.cloudflare.com/workers/configuration/cloudflare-access/


## Plafonds des séances

Les limites s’appliquent aux invités, hors hôte. Dans **Préparer le live**, l’organisateur fixe le public et le format. Dans **Messages → Appel de groupe**, il peut choisir Groupe, Famille, Cours, Atelier ou Conférence. Les dossiers d’appel temporaire acceptent jusqu’à 24 invités, ou 16 pour le motif familial. Les places sont vérifiées côté serveur avant l’émission du jeton LiveKit. Un appareil qui reprend la place du même compte demande une confirmation. En cas de salle complète, l’invité peut réessayer. Les demandes de prise de parole continuent à être reçues lorsque la scène est pleine.

Live gratuit sans limite choisie : capacité technique du service. Live privé : 50 par défaut, 100 au maximum. Cours : 20/30 élèves, 6 sur scène. Atelier : 8/12. Conférence : 50/100, 8 sur scène. Appel de groupe : 12/24, 12 sur scène. Famille : 8/16. Les réglages de capacité se font avant le lancement. Le format payant prévoit 100 places par défaut et 300 au maximum. Son lancement reste bloqué en attendant la billetterie et la validation du paiement.

## Studio multicaméra sur cinq appareils

1. Sur l’appareil qui lance le direct, ouvre **Préparer le live**, choisis **Caméra**, active **Studio multicaméra** et appuie sur **Préparer la régie**. La caméra de cet appareil occupe l’emplacement 1.
2. Sur l’appareil réservé à la régie, connecte-toi avec le même compte Cloudflare Access. Ouvre **Accéder à mon studio** dans **Préparer le live** et choisis la session en préparation. Tu peux aussi ouvrir directement la page **/studio-distant** du Worker de test pour lister tes régies.
3. À côté de **Caméra principale**, appuie sur **+** pour créer les emplacements 2, 3 et 4 un à un. **−** retire la caméra secondaire au numéro le plus élevé que tu peux gérer. Sur chacun des appareils caméra, scanne le QR correspondant avec le même compte et confirme **Connecter cette caméra**. Le QR est valable cinq minutes. L’aperçu vidéo prend sa place dès que le flux arrive.
4. Lance le live sur l’appareil hôte. Depuis la régie, utilise **Mettre à l’écran** pour changer l’angle principal ou **Affichage** pour ouvrir un angle en vignette ou sur demande.
5. Dans **Équipe du direct**, indique le code d’un contact enregistré et attribue ses droits, y compris les aperçus qu’il pourra regarder. L’invitation part du compte du créateur. Le co-hôte ouvre **Accéder à mon studio** sur son appareil de régie avec son compte, puis valide le code reçu dans cet espace. Le code est valable dix minutes et active un seul appareil. Il peut rejoindre le live comme spectateur sur un autre appareil sous ce même compte, si ce compte est autorisé par les règles du live. Pour vérifier le rendu avec des droits ordinaires, utilise un compte spectateur distinct.

Les sources sensibles ou signalées pour lumières clignotantes exigent un choix explicite du spectateur. Dans ce Worker de test, les sources **18+** sont réservées à la régie. Le ZIP inclut la migration D1 0068. Le script PowerShell utilise seulement le Worker et la base de test.

## Depuis GitHub

Ouvre PowerShell dans le dossier `worker-test`. La commande `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\mise-a-jour-test.ps1` installe et compile le Worker si le dossier `dist` est absent, puis applique les migrations à la base de test et déploie le Worker de test. Les secrets Cloudflare et LiveKit se configurent dans Cloudflare.

Le panneau de confirmation du direct propose le raccourci **Studio multicaméra**. Il ouvre la régie associée quand elle existe, ou la liste des régies du compte.

## Vérification de Fermeture v2

- Ouvrir **Profil → ☰ → Corbeille** et confirmer le repère **Test · Fermeture v2**.
- Ouvrir le filtre **Date**, toucher **X**, puis vérifier le retour à la Corbeille.
- Fermer la Corbeille avec **X**, puis la rouvrir depuis son icône.
- Tests locaux sur le Worker compilé avec une session simulée, Chromium et WebKit, en modes bureau et tactile. La recherche et les filtres sont testés sur un écran vide.

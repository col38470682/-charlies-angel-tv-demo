# Étape 2 – Maquillage artistique, atelier et attribution

Statut : **aperçu privé à valider**, pas de fusion ni d'archivage GitHub Charlie’s Angel TV réalisé.

## Comportements validables
- 12 looks artistiques existants du moteur de maquillage Charlie’s Angel TV, regroupés pour un accès rapide.
- Personnalisation des trois teintes et de l'intensité, capture photo/vidéo locale lorsque le navigateur la prend en charge.
- Choix distinct d'appliquer ou de soumettre, redirection au catalogue après soumission.
- Vérification locale des données, statut à vérifier si texte suspect ou doublon. Il s'agit d'une simulation, pas d'un service de modération réelle.
- Chaque look communautaire a un identifiant stable et un auteur affiché. La simulation du calcul utilise les centimes et un taux fourni explicitement, pas de taux par défaut.

## Contrat d'intégration serveur à mettre en œuvre après la validation de l'aperçu
1. Associer auteur et version du look à l'identité authentifiée, jamais à un nom envoyé par le client. Stocker une recette structurée (id de modèle, couleurs, intensité) et un statut draft/pending/approved/rejected/withdrawn. Les looks communautaires ne doivent jamais fournir du code à exécuter.
2. Valider le schéma et la plage des valeurs sur le Worker, limiter les abus, vérifier originalité/doublons et envoyer les cas incertains à une file de modération. Ne rendre utilisables par d'autres que les versions approuvées.
3. Lors de la publication photo/vidéo ou du démarrage du direct, enregistrer côté serveur l'identifiant de la version effectivement appliquée et le créateur associé. Dans un direct, enregistrer les périodes d'application et définir la règle de calcul avant activation. La suppression ou modification du look ne doit pas réécrire l'attribution passée.
4. Calculer les droits uniquement sur les recettes admissibles confirmées côté serveur. Le taux est configurable et doit être versionné. Aucune commission active tant que la valeur et l'assiette ne sont pas approuvées. Écritures en centimes, identifiants d'événement uniques, idempotence, contrôle des doublons et des remboursements/annulations. Ne pas fusionner ce registre avec le solde de retrait avant les validations de paiement et antifraude.
5. Afficher à l'auteur le détail des revenus attribuables par contenu, date et statut (en attente/confirmé/annulé). La répartition doit couvrir photo, vidéo et direct.
6. Intégrer avec les menus déjà en place, sans régression sur les 22 looks classiques, les contrôles photo/vidéo, le direct, la désactivation des effets et les rôles du Studio.

Décisions restant ouvertes : assiette admissible, pourcentage par type de contenu, usage de plusieurs looks, durée minimale ou prorata d'un look en direct, seuil de retrait et traitement des remboursements. Pas de paiements réels effectués dans l'aperçu.

## Extension de l’étape 2 : masques animaux (archivage autorisé)
32 modèles Canvas originaux sont intégrés au catalogue séparé. Les yeux sont découpés pour préserver les regards ; les masques utilisent le calcul de position, orientation et échelle depuis les points faciaux. Les variantes personnalisées utilisent les mêmes fonctions de soumission et attribution simulée. Le suivi est vérifié avec points fictifs, pas encore avec la caméra iPhone. La liste serveur des modèles autorisés inclut les 32 identifiants et réutilise les mêmes vérifications et hooks de commission. Raccordement au Worker de test et essais de composition Photo/Vidéo/Direct restant à réaliser. Ne pas activer la rémunération réelle.

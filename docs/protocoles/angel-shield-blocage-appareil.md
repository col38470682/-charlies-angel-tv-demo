# Angel Shield — Blocage des comptes, pages et appareils

Statut : règle de conception, à intégrer et tester côté serveur. Date : 2026-12-17.

## 1. Portée
Un utilisateur A qui bloque B peut protéger l'accès à ses propres pages et directs. Le blocage vise le compte principal de B, ses pages existantes et futures et les autres comptes dont le lien avec B a été établi de manière fiable. Changer de page ne réinitialise pas le blocage. Le blocage de B persiste jusqu'au déblocage par A, indépendamment du délai associé à un appareil.

## 2. Protection temporaire contre le contournement
Les appareils associés à B au moment du blocage et identifiés selon les mécanismes de sécurité autorisés peuvent faire l'objet d'une restriction de 30 jours consécutifs (un mois technique), à compter de la décision de blocage, calculée côté serveur. Sur ces appareils, un compte ou une page nouvellement créé ne permet pas d'accéder aux directs protégés de A pendant le délai. La simple connexion ou création d'un compte ne redémarre pas le délai. Le dispositif ne constitue pas un bannissement général de l'appareil.

Le délai est justifié notamment par la possibilité de revente, don ou transfert d'un appareil à un nouveau propriétaire. À l'expiration, une personne indépendante de B doit pouvoir accéder aux directs selon les règles ordinaires, en l'absence d'autre restriction. Le compte de B et ses comptes/pages liés restent bloqués. Un appareil partagé, une adresse IP commune ou un signal technique isolé ne suffit pas à prouver une identité commune. Prévoir un recours pour changement de propriétaire et une vérification proportionnée permettant de corriger les faux positifs. Ne pas procéder à une recherche biométrique entre comptes : appliquer uniquement les liens d'identité déjà établis par des mécanismes autorisés.

## 3. Direct organisé par un tiers — option B
A et B peuvent participer au direct de C si C les autorise. A choisit dans Angel Shield si B peut voir sa participation dans ce direct. Si la visibilité est désactivée, masquer pour B les flux, messages et éléments permettant d'accéder directement à A, sans révéler la raison du masquage. Si la visibilité est autorisée, elle n'annule pas le blocage direct : pas de message privé, d'abonnement, de cadeau ou d'invitation directe venant de B vers A. Le contrôle de modération de C continue de s'appliquer. Protéger également l'accès aux flux et données par le serveur ; un simple masquage dans l'interface ne suffit pas. La restriction temporaire d'appareil s'applique à ce périmètre selon les mêmes règles de visibilité.

## 4. Interface et confidentialité
Réglages > Angel Shield > Blocage et confidentialité : afficher au bloqueur la règle de visibilité dans les directs de tiers ainsi que le bouclier bleu de protection étendue. Ne pas informer la personne bloquée de l'identité du bloqueur ni exposer aux autres spectateurs des identifiants d'appareil ou des données de sécurité.

## 5. Tests d'acceptation avant déploiement
- B et ses pages liées ne peuvent pas rejoindre un direct de A, même après 30 jours.
- Un nouveau compte non encore lié à B sur un appareil temporairement restreint ne peut pas rejoindre le direct de A avant l'échéance.
- Un nouveau propriétaire indépendant, sans autre restriction, retrouve ses accès à l'échéance ou après validation d'un recours.
- Aucun renouvellement automatique du délai lors d'une simple connexion ou création de page.
- Dans le direct de C, chaque choix de visibilité de A fonctionne sans retirer les droits légitimes de C ni dévoiler les données privées.
- Le déblocage de B par A lève les restrictions issues de ce blocage, sans annuler les autres sanctions éventuelles.
- L'application utilise une décision centrale serveur, avec contrôle lors de l'admission et de la diffusion, y compris après une modification du blocage en cours de direct.

## 6. Historique de décision
La durée d'un mois a été indiquée par le fondateur le 17 décembre 2026. La clause antérieure de revente n'a pas été retrouvée dans les archives consultées ; ce document formalise la règle de remplacement sans modifier les autres protocoles. Le choix de 30 jours consécutifs précise techniquement le mois. Le présent document ne certifie ni une implémentation existante ni un déploiement.

# Étape 3 — Consentement facultatif GVH

Interface d’aperçu validée le 16 décembre 2026. Cette validation concerne la fonctionnalité, pas une autorisation réelle d’utiliser les données d’une personne.

- Case décochée par défaut ; choix réversible.
- Accès aux outils identique avec ou sans participation.
- Choix en mémoire uniquement, réinitialisé au rechargement ou au démontage du composant.
- Aucune collecte, transmission ou conservation des mouvements pour l'entraînement ; `allowTrainingCollection` reste toujours faux.

## Intégration

Importer `consentement.mjs` en tant que module JavaScript, puis insérer l’élément `<catv-gvh-consent>` dans les interfaces concernées (laboratoire GVH, Studio et réglages de confidentialité). Le composant ne doit pas conditionner l’utilisation des effets en temps réel.

## Tests

`node test.mjs`

## Avant une collecte effective

Mettre en place un consentement authentifié, durable, horodaté et versionné, contrôlé côté serveur ; prévoir le retrait, les droits et les modalités de conservation et d’effacement, la minimisation, la gestion des mineurs et des tiers filmés, puis faire valider le dispositif et la politique de confidentialité par un juriste. Ne jamais transformer les choix temporaires de l’aperçu en autorisations de collecte.

Cette archive est limitée aux sources autonomes du composant ; le correctif d'intégration au serveur reste privé.

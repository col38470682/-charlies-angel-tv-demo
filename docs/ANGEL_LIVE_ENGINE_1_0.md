# Angel Live Engine 1.0 — Audit du cycle de vie des directs
Date : 18 décembre 2026 (America/Chicago). Branche indépendante `codex/angel-live-engine-v1-0`, dérivée de `codex/angel-feed-engine-v1-4`. Angel Shield et main restent inchangés.
## Périmètre et preuves
- Version Cloudflare test observée active : 4b62b009. Analyse du candidat local correspondant (sauvegarde de la version 1.4).
- Schéma de charlies-angel-tv-test-db consulté exclusivement par SELECT sur sqlite_master. Aucun contenu privé lu, aucun changement sur D1, aucun direct lancé.
- Tests reproductibles SQLite en mémoire utilisant les deux déclencheurs observés et la véritable fonction liveSessionActivity extraite du Worker. Les tests ne constituent pas un essai LiveKit réel.
## Inventaire
| Phase | Fonction existante | Observation / écart | Priorité |
|---|---|---|---|
| Préparation | livePage, liveDraft, liveModeSettings, openLivePreparation, startLive | Titres, réglages audio/vidéo, caméra, compte à rebours 5/10s, annulation, formats public/payant/cours/atelier/conférence, capacité, match, studio. Tests matériels requis. | P0 recette |
| Admission | reserveLiveAdmission, maintainLiveAdmission | Admission avec appareil et expiration; jetons, invitations, révocation et blocages existants. Coordination Angel Shield future à contractualiser sans toucher sa branche. | P0 recette |
| Pendant | liveInteraction, liveOptionFields | Coeurs, applaudissements, feu, commentaires, cadeaux, objectifs cadeaux, partage, demandes de participation et épinglage. Cadeaux/porte-monnaie/billets de test uniquement. | P0 recette |
| Modération | moderateLive, safety_reports, studioControl | Gestion des invités, caméra/micro, retrait, signalements; ne pas assimiler signalement et sanction. Etat de modération final lié au direct non démontré. | P0 |
| Audience | renderLiveViewerHeader, live_invitations | Comptage instantané et admission; pas de durée par viewer, historique de présence ni maximum historique démontrés. | P1 |
| Arrêt | confirmEndLive, confirmHostedLiveExit, stopLive, liveAction | Confirmation existe. stopLive intercepte silencieusement l'erreur de fin serveur; le client peut revenir à l'accueil sans accusé de réception. Chemins fermeture Studio, retour et stop explicite ne donnent pas tous le même résultat. | P0 |
| Fin serveur | live action=end, studioClose | ended=1, fermeture studio et révocation partages écran. Horodatages d'appel conditionnels ne constituent pas un horodatage de fin du direct ordinaire. Vérifier que le vrai flux spectateur s'arrête et que la clôture est récupérable sur coupure réseau. | P0 |
| Récapitulatif | openLiveSessionActivity, liveSessionActivity | 3 onglets : partages/codes, interactions, cadeaux. Accès hôte après la fin, spectateur uniquement sa contribution pendant la séance (si admission valide). Limite 150 lignes par catégorie. Pas de synthèse globale automatique uniforme Studio/TV. | P0 |
| Conservation | live_session_activity_add, live_count_hearts | Les deux triggers D1 existent. Les événements sont agrégés à l'insertion ; la purge des événements bruts après 10 min ne supprime pas les agrégats. Le FK de l'agrégat cascade si la séance elle-même est supprimée : politique de rétention à définir. | P0 |
| Intégrité | id PK de live_interactions | Le test montre qu'un identifiant supprimé peut être réinséré au niveau SQL; tester l'API réelle et ajouter la déduplication durable avant toute comptabilisation qualifiée. Ne pas remplacer le déclencheur ni doubler les compteurs. | P0 |
| Historique | session-activity sans room | Retrouve le dernier live terminé par expires_at; liste paginée de bilans et dates début/fin fiables non démontrées. | P1 |
| Enregistrements | code de capture locale divers | Pipeline d'enregistrement du Live, archive et rediffusion non établis; ne pas promettre de replay ni activer sans consentement/politiques. | P2 |
## Résultats de la fixture
- PASS coeurs groupés, commentaire, applaudissement, cadeau et doublon tant que l'ID brut existe.
- PASS agrégats conservés après purge des événements bruts.
- PASS hôte seul accès aux agrégats complets après fin, spectateur accès à ses seules entrées pendant la séance, accès interdit au compte tiers, bloqué ou révoqué; partage refusé après fin.
- GAP réinsertion de l'ID brut après purge reproduite au niveau schéma, l'exploitation de l'API n'a pas été testée.
- GAP 151 lignes de partages donnent 150 entrées via le handler ; un total SQL exact est 151. Le futur bilan doit sommer côté serveur sans limite d'affichage.
## Plan de livraison
1. 1.1 : consolider les événements, idempotence durable et statistiques exactes. Conserver les deux triggers historiques. Définir les métriques, distinguer brutes et qualifiées, aucun paiement réel; jeu de tests en mémoire et migration additive test uniquement.
2. 1.2 : fermeture fiable et unique avec états active/closing/closed, accusé réception serveur, idempotence, récupération après échec, même logique TV/Studio. Pas d'arrêt lors de l'annulation par l'hôte, pas de bilan créateur pour le spectateur.
3. 1.3 : page noire et or de synthèse, durée réelle, spectateurs distincts vs pic simultané, réactions, commentaires, partages, cadeaux de test, abonnements attribuables si mesurables. Toute métrique inconnue doit être explicitement indisponible, jamais un zéro inventé. Restrictions : aucun / en cours / confirmé / indisponible, données du moteur de sécurité autorisées, sans identité du signalant. Historique privé hôte.
4. 1.4 : rétention, enregistrement/replay avec autorisation et tests multi-appareils. Ne pas activer stockage coûteux sans budget.
5. 1.5 : intégration contrôlée Angel Shield/Studio et recette réseau, déconnexion, tests multi-utilisateurs, conservation et retour arrière.
## Critères de pré-lancement
- iPhone/iPad : préparer/annuler, démarrer, spectateur rejoint/quitte/rejoint, co-hôte, interactions et restrictions.
- Fermer via TV et Studio; annuler -> live continue; confirmer -> serveurs et caméras fermés, le bilan apparaît une fois et peut être rouvert.
- Vérifier les doublons, les sessions longues >10 min, les >150 lignes, les coupures réseau, le refus d'un compte non autorisé et les cadeaux de test.
- Aucun nouveau déploiement 1.0 : audit uniquement, Worker test 4b62b009 conservé.
## Exécution
`CATV_WORKER_SOURCE=/chemin/vers/worker-autorise.mjs node tests/angel-live-engine-v1-0.test.cjs`
Les scénarios GAP documentent les limitations attendues du point de départ, et devront être remplacés par des assertions de non-régression après correction.

import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { injectAngelIntro } from './angel-intro-build.mjs';
const starterTracks = JSON.parse(readFileSync('worker/starter-audio/catalog.json', 'utf8')).map(({file, ...track}) => ({
  ...track,
  audio: readFileSync('worker/starter-audio/' + file).toString('base64')
}));
const releases = JSON.parse(readFileSync('worker/releases.json', 'utf8'));
const signupSources = JSON.parse(readFileSync('worker/signup-sources.json', 'utf8'));
const languagePacks = JSON.parse(readFileSync('worker/language-packs.json', 'utf8'));
const page = injectAngelIntro(readFileSync('web/index.html', 'utf8')).replace('/*__SIGNUP_SOURCES__*/[]', () => JSON.stringify(signupSources)).replace('/*__BASE_LANGUAGE_TEXT__*/{}', () =>
  JSON.stringify({fr: languagePacks.fr, en: languagePacks.en}));
const layoutTokens = page.match(/<style id="tv-layout-tokens">[\s\S]*?<\/style>/)?.[0];
if (!layoutTokens) throw new Error('Les dimensions communes de Charlie’s Angel TV sont introuvables.');
const standaloneLayout = layoutTokens + `<style>
body{width:var(--tv-frame-width);min-height:100dvh;margin-inline:auto}
body>main{box-sizing:border-box;width:100%;max-width:none;padding-inline:var(--tv-gutter-start) var(--tv-gutter-end)}
body>.game-help-bar{display:flex;justify-content:flex-end;gap:.5rem;padding:.5rem var(--tv-gutter-end) .5rem var(--tv-gutter-start)}
body>.game-help-bar button{min-width:44px;min-height:44px}
</style>`;
function readGamePage(path) {
  const html = readFileSync(path, 'utf8').replace('</head>', () => standaloneLayout + '</head>');
  const rules = /<details\b[^>]*>\s*<summary>[^<]*règles[^<]*<\/summary>/i;
  const match = html.match(rules);
  if (!match) return html;
  const controls = `<nav class="game-help-bar" aria-label="Aide du jeu">
    <button type="button" aria-label="Consulter les règles du jeu" title="Règles du jeu"
      onclick="const rules=document.getElementById('local-game-rules');rules.open=true;rules.querySelector('summary').focus();rules.scrollIntoView({block:'start'})">?</button>
    <a href="/#espace-developpeur-jeux" aria-label="Fermer le jeu" title="Fermer" style="display:grid;place-items:center;min-width:44px;min-height:44px;color:inherit;font-size:1.5rem">×</a>
  </nav>`;
  return html.replace(rules, markup => markup.replace('<details', '<details id="local-game-rules"'))
    .replace(/<body[^>]*>/i, body => body + controls);
}
const dominoPage = readGamePage('web/domino.html');
const ropePage = readGamePage('web/rope.html');
const duelPage = readGamePage('web/duel.html');
const targetPage = readGamePage('web/target.html');
const relayPage = readGamePage('web/relay.html');
const squaresPage = readGamePage('web/squares.html');
const stopPage = readGamePage('web/stop.html');
const contourPage = readGamePage('web/contour.html');
const syncPage = readGamePage('web/sync.html');
const marblesPage = readGamePage('web/marbles.html');
const memoryPage = readGamePage('web/memory.html');
const capturePage = readGamePage('web/capture.html');
const missionPage = readGamePage('web/mission.html');
const tokensPage = readGamePage('web/tokens.html');
const topPage = readGamePage('web/top.html');
const jugglingPage = readGamePage('web/juggling.html');
const expressPage = readGamePage('web/groupes-express.html');
const chessPage = readGamePage('web/chess.html');
const cardsPage = readGamePage('web/cards.html');
const chessEngine = readFileSync('node_modules/chess.js/dist/esm/chess.js', 'utf8');
const damesPage = readGamePage('web/dames.html');
const awalePage = readGamePage('web/awale.html');
const belotePage = readGamePage('web/belote.html');
const checklistPage = readGamePage('web/checklist-organisateur.html');
const appealPage = readGamePage('web/contester-un-resultat.html');
const image = readFileSync('web/visuels.jpg').toString('base64');
const livekitClient = readFileSync('node_modules/livekit-client/dist/livekit-client.umd.js', 'utf8');
const source = readFileSync('worker/pack-pricing.mjs', 'utf8') + '\n' + readFileSync('worker/language.mjs', 'utf8') + '\n' + readFileSync('worker/payment-tests.mjs', 'utf8') + '\n' + readFileSync('worker/stripe-test.mjs', 'utf8') + '\n' + readFileSync('worker/publications.mjs', 'utf8') + '\n' + readFileSync('worker/contact-discovery.mjs', 'utf8') + '\n' + readFileSync('worker/relationships.mjs', 'utf8') + '\n' + readFileSync('worker/messages.mjs', 'utf8') + '\n' + readFileSync('worker/inbox-settings.mjs', 'utf8') + '\n' + readFileSync('worker/temporary-calls.mjs', 'utf8') + '\n' + readFileSync('worker/temporary-proofs.mjs', 'utf8') + '\n' + readFileSync('worker/live.mjs', 'utf8') + '\n' + readFileSync('worker/comments.mjs', 'utf8') + '\n' + readFileSync('worker/promotion.mjs', 'utf8') + '\n' + readFileSync('worker/anniversaries.mjs', 'utf8') + '\n' + readFileSync('worker/groups.mjs', 'utf8') + '\n' + readFileSync('worker/channels.mjs', 'utf8') + '\n' + readFileSync('worker/signup-sources.mjs', 'utf8') + '\n' + readFileSync('worker/statuses.mjs', 'utf8') + '\n' + readFileSync('worker/safety-reports.mjs', 'utf8') + '\n' + readFileSync('worker/studio-live.mjs', 'utf8') + '\n' + readFileSync('worker/studio-distant.mjs', 'utf8') + '\n' + readFileSync('worker/index.mjs', 'utf8');
mkdirSync('dist/server', { recursive: true });
writeFileSync('dist/server/index.js', `const remoteStudioPage = ${JSON.stringify(readFileSync('web/studio-distant.html','utf8'))};\nconst remoteStudioScript = ${JSON.stringify(readFileSync('web/studio-distant.js','utf8'))};\nconst starterTracks = ${JSON.stringify(starterTracks)};\nconst languagePacks = ${JSON.stringify(languagePacks)};\nconst signupSources = ${JSON.stringify(signupSources)};\nconst officialReleases = ${JSON.stringify(releases)};\nconst page = ${JSON.stringify(page)};\nconst dominoPage = ${JSON.stringify(dominoPage)};\nconst ropePage = ${JSON.stringify(ropePage)};\nconst duelPage = ${JSON.stringify(duelPage)};\nconst targetPage = ${JSON.stringify(targetPage)};\nconst relayPage = ${JSON.stringify(relayPage)};\nconst squaresPage = ${JSON.stringify(squaresPage)};\nconst stopPage = ${JSON.stringify(stopPage)};\nconst contourPage = ${JSON.stringify(contourPage)};\nconst syncPage = ${JSON.stringify(syncPage)};\nconst marblesPage = ${JSON.stringify(marblesPage)};\nconst memoryPage = ${JSON.stringify(memoryPage)};\nconst capturePage = ${JSON.stringify(capturePage)};\nconst missionPage = ${JSON.stringify(missionPage)};\nconst tokensPage = ${JSON.stringify(tokensPage)};\nconst topPage = ${JSON.stringify(topPage)};\nconst jugglingPage = ${JSON.stringify(jugglingPage)};\nconst expressPage = ${JSON.stringify(expressPage)};\nconst chessPage = ${JSON.stringify(chessPage)};\nconst cardsPage = ${JSON.stringify(cardsPage)};\nconst chessEngine = ${JSON.stringify(chessEngine)};\nconst damesPage = ${JSON.stringify(damesPage)};\nconst awalePage = ${JSON.stringify(awalePage)};\nconst belotePage = ${JSON.stringify(belotePage)};\nconst checklistPage = ${JSON.stringify(checklistPage)};\nconst appealPage = ${JSON.stringify(appealPage)};\nconst image = ${JSON.stringify(image)};\nconst livekitClient = ${JSON.stringify(livekitClient)};\n${source}`);

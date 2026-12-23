# SPIKE SANDS su telefono e iPhone: piano di correzione (per Haiku)

> Gioco: `games/spike-sands/` (beach volley 2 contro 2, Three.js r160, PWA). Versione attuale `1.0.0`.
> Problema segnalato: «sembra non funzionare da mobile e iPhone».
> Analisi del 2026-12-22. Questo file basta da solo: non serve altro contesto.

---

## 0. Riassunto dell'analisi

### Causa principale (CONFERMATA)

**Il campo non riceve nessun tocco, né da dito né da mouse.** Funziona solo la tastiera.

- `games/spike-sands/index.html:23`: il livello che raccoglie i tocchi è `<div id="court-touch" aria-hidden="true">`.
- `games/spike-sands/index.html:15` carica il foglio condiviso `../_kit/a11y.css`. Alla riga 8 c'è la regola `[aria-hidden="true"]{pointer-events:none!important}`.
- Questa regola vince su `#court-touch{pointer-events:auto}` di `styles.css:35`, perché ha `!important`. Così `pointerdown` e `pointerup` (`js/input.js:10-20`) non arrivano mai. Il tocco cade sul `<canvas>`, che non ha listener.
- Su telefono si vedono gli atleti correre e il cerchio chiudersi, ma ogni tocco è ignorato: tutte le palle sono «Mancato» e la CPU vince ogni punto. Su desktop non ce ne si accorge, perché Spazio e Invio funzionano.
- Il problema c'è dalla prima versione (commit `827f4e6b`, M1 0.1.0, che aggiunge insieme `court-touch` e il link ad `a11y.css`).
- I test e2e esistenti (`tools/quality/e2e/spike-sands.spec.mjs`) usano solo la tastiera o `?bot=`, quindi sono sempre rimasti verdi.

**Prove raccolte** (Playwright 1.x, WebKit 2388 e Chromium, profili `iPhone 13` e `iPhone 13 landscape`, `hasTouch`, tocchi veri con `page.touchscreen.tap`):

| Prova | Risultato |
| --- | --- |
| `getComputedStyle(#court-touch).pointerEvents` durante il gioco | `none` |
| `document.elementFromPoint(195, 400)` durante il gioco | `CANVAS#game`, non `#court-touch` |
| Listener `pointerdown`/`touchstart` aggiunti a `#court-touch`, poi un tap | nessun evento (WebKit e Chromium) |
| Allenamento bagher, 3 tap nel momento giusto (repo, WebKit, verticale e orizzontale) | `miss, miss, miss`, `lastDig.tapped: false` |
| Partita rapida, 12-14 tap sul cerchio | punteggio 0-2 |
| **Stessa prova sul sito pubblicato** `https://lucagandolfi77.github.io/portfolio/games/spike-sands/` (sw.js 1.0.0, build `2d78baf12118`) | stesso identico risultato: `miss` ×3, 0-2 |
| Stessa prova dopo aver tolto `aria-hidden` da `#court-touch` (solo a runtime) | `perfect, perfect, perfect`, `tapped: true`, in verticale e in orizzontale |

### Altri problemi CONFERMATI (misurati o visti negli screenshot)

1. **Schermata «Scegli il tuo atleta» tagliata in alto e in basso, in verticale.** `.screen` (`styles.css:6`) centra con `align-items:center` dentro un contenitore `overflow:auto`. Quando la scheda è più alta dello schermo, la parte sopra finisce fuori e non si raggiunge scorrendo.
   - iPhone 13 (390×664): titolo `h2` a `top = -83px` con `scrollTop = 0`; pulsante **Inizia** a `top = 698px` (sotto il bordo).
   - iPhone SE (375×568): titolo a `-177px`. Sono tagliate anche le schede di Kai e Noa, gli unici due atleti già sbloccati.
   - Anche il titolo su iPhone SE in verticale trabocca (`scrollHeight 624 > 568`).
2. **In verticale le frecce `← ↑ →` (`#swipe`, `styles.css:66`) si sovrappongono al riquadro del suggerimento (`#hint`, `styles.css:49`)**: si vede nello screenshot della partita.
3. **Riquadro centrale del punteggio vuoto** nelle partite a un set: `#score .mid` (`index.html:23`, `styles.css:61`) resta visibile anche quando `s-set` e `s-sets` sono vuoti (`main.js:162-163`).
4. **Chip troppo piccoli in orizzontale**: con `@media (max-height:430px)` (`styles.css:112`) i chip di spiaggia, livello e durata sono alti 32 px (Apple consiglia almeno 44).
5. **Con l'opzione «Riduci movimento» il popup del giudizio non sparisce più**: `body.reduce #pop{animation:none}` (`styles.css:54`). Senza animazione non arriva mai `animationend`, che è l'unica cosa che lo nasconde (`main.js:463`).

### Problemi SOSPETTI (dal codice, non riproducibili in emulazione)

- **Notch in orizzontale**: `#hint` (`styles.css:49`), `#swipe` (`styles.css:66`) e `#rotate` usano `left/right:12px` senza `env(safe-area-inset-left/right)`. Su iPhone in orizzontale il testo può finire sotto il notch o l'isola. In emulazione gli inset valgono sempre 0.
- **Audio dopo un'interruzione iOS** (chiamata, app in background): `sound.js:8` riprende il contesto solo se `state === 'suspended'`. iOS usa anche `'interrupted'`, e la ripresa fuori da un gesto può fallire. L'audio resterebbe muto fino al ricaricamento.
- **Contesto WebGL perso**: nessun gestore `webglcontextlost`/`webglcontextrestored` (`world.js:57`). Dopo un lungo background iOS può liberare la GPU e lasciare il canvas nero.
- **Rotazione**: `main.js:100` usa solo l'evento `resize` con `innerWidth/innerHeight`. Su iOS, subito dopo la rotazione, questi valori a volte sono ancora quelli vecchi. Ne verrebbe un canvas deformato e il cerchio fuori posto (`world.project` usa `size.w/h`).
- **Pressione lunga**: manca `-webkit-touch-callout:none`, quindi su iOS può comparire la lente o il menu.
- **Primo avvio pesante su rete mobile**: `sw.js:14-20` mette in cache all'installazione tutte e tre le spiagge (circa 2,8 MB) più gli atleti (0,9 MB). Non blocca il gioco, ma consuma dati.
- **Interruttore silenzioso**: su iPhone, con l'interruttore su silenzioso, Web Audio è muto. Comportamento di sistema; mitigazione opzionale con `navigator.audioSession.type = 'playback'` (Safari 17+).

### Controllato e a posto

- Nessun errore JS o di console, nessuna richiesta fallita, sia in locale sia sul sito pubblicato (WebKit, iPhone 13).
- Nessuna API JS non supportata da Safari 15+ (cercati `.at(`, `findLast`, `structuredClone`, `??=`, `||=`, `toSorted`).
- Percorsi e maiuscole dei file: tutti gli asset rispondono 200 sul sito pubblicato.
- Il canvas usa `100dvh` con fallback `100vh`; viewport con `viewport-fit=cover`.
- I pulsanti Pausa (44×44) e del menu (≥ 48 px in verticale) vanno bene.
- La qualità parte da `medium` su iPhone (`main.js:104`). La pixel ratio è limitata a 1 in `medium` (`world.js:8-12`).
- Lo sblocco audio (`sound.unlock()`) avviene dentro il click, prima di ogni `await` (`main.js:117`, `main.js:134`).
- 12/12 test unitari del gioco passano (`node --test games/spike-sands/test/*.test.mjs`).
- Sul branch `main`, due test e2e di `spike-sands.spec.mjs` falliscono nel progetto `mobile-chromium`. La PR #11 (`claude/green-main`, ancora aperta) li corregge nei commit `b24aa012` e `399b2868`, modificando solo quel file. **Non modificare `spike-sands.spec.mjs`**: creerebbe conflitti con la PR #11.

### Cosa non si è potuto verificare

- **Nessun iPhone reale e nessun iOS Simulator**: Xcode non è installato su questo Mac. WebKit desktop con user agent da iPhone non è iOS Safari: niente GPU né memoria reali, la barra degli indirizzi non si muove, niente notch (inset a 0), niente interruttore silenzioso, niente interruzioni audio. I punti «sospetti» vanno provati sulla checklist del §8.
- **Il sito pubblicato non si aggiorna**: gli ultimi workflow «Deploy Portfolio to GitHub Pages» su `main` (2026-12-21) sono falliti o annullati. Finché il deploy non torna verde, nessuna correzione arriva agli utenti. Sul sito pubblicato inoltre `games/spike-sands/version.json` risponde 404 (da non indagare in questo lavoro).

---

## 1. Regole per chi esegue (Haiku)

1. Lavora **solo** in un worktree o branch tuo, mai nella cartella principale del repo, dove ci sono modifiche di altri non salvate. Branch suggerito: `fix/spike-sands-touch`.
2. File che puoi toccare:
   - `games/spike-sands/index.html`, `styles.css`, `js/main.js`, `js/world.js`, `js/sound.js`, `sw.js`;
   - `version.json`, `README.md`, `CHANGELOG.md` del gioco;
   - il nuovo file `tools/quality/e2e/spike-sands-touch.spec.mjs`;
   - `data/catalog.json` e `assets/js/catalog-data.js`, solo tramite lo script del catalogo.
3. **Non toccare**:
   - `games/_kit/a11y.css` e tutto `games/_kit/`, che sono usati da 44 giochi;
   - `tools/quality/e2e/spike-sands.spec.mjs`, per via della PR #11;
   - i modelli `.glb` e `blender/`;
   - i moduli puri `js/ball.js`, `rules.js`, `rally.js`, `timing.js`, `positioning.js`, `ai.js`, `match.js`, `tour.js`, `tutorial.js`, `achievements.js`, `keymap.js`, `perf.js`, `strings.js` (salvo dove un passo lo dice esplicitamente);
   - gli altri giochi.
4. Un passo alla volta. Dopo ogni passo esegui la sua **verifica**. Se la verifica non dà il risultato atteso, fermati e chiedi.
5. **Regola stop-and-ask**: se una riga citata qui non corrisponde al file (testo diverso, riga spostata di molto, selettore inesistente), o se un test che prima passava ora fallisce, **non improvvisare**. Fermati e scrivi all'utente che cosa hai trovato e che cosa ti aspettavi.
6. Niente download senza chiedere (sorgente e dimensione). Niente push, PR, merge o tag senza l'OK esplicito dell'utente.
7. Il gioco resta originale: nessun marchio o personaggio reale nei testi nuovi.
8. Ogni nuovo testo visibile va in `js/strings.js`, in **italiano e inglese** (il test `strings.test.mjs` controlla che le chiavi coincidano).

### Server di prova per le verifiche

La porta 4173 può essere occupata da un altro worktree, che serve file diversi. Usa sempre una porta tua:

```bash
cd tools/quality && PORT=4199 node serve.mjs
```

Se nel worktree manca `tools/quality/node_modules`, crea un link simbolico a quello della cartella principale. Non va mai aggiunto ai commit. Per gli script Playwright usa l'import assoluto:

```js
import { webkit, devices } from '<radice-repo-principale>/tools/quality/node_modules/playwright/index.mjs';
```

---

## FASE 1: rendere il gioco giocabile su iPhone (obbligatoria)

### Passo 1.1: togliere `aria-hidden` dal livello dei tocchi

- **File**: `games/spike-sands/index.html`, riga 23.
- **Cosa**: sostituisci

  ```html
  <div id="court-touch" aria-hidden="true"></div>
  ```

  con

  ```html
  <div id="court-touch"></div>
  ```

- **Perché**: la regola condivisa `[aria-hidden="true"]{pointer-events:none!important}` disattiva il livello. Il `div` è vuoto, quindi per i lettori di schermo non cambia nulla.
- **Perché nell'HTML e non nel CSS**: il service worker serve le pagine con la rete come prima scelta (`sw.js:32-38`), quindi chi ha già installato la PWA riceve la correzione al primo caricamento. Il CSS invece è servito prima dalla cache (stale-while-revalidate), quindi arriverebbe una visita dopo.
- **Non fare**: non aggiungere `pointer-events:auto!important` in `styles.css` e non modificare `_kit/a11y.css`. Non togliere `aria-hidden` da `#ring`, `#swipe`, `.logo` e `.spin`: sono solo decorativi e non devono ricevere tocchi.
- **Verifica**: il test del passo 1.2 deve passare. Controllo rapido:

  ```bash
  grep -n 'id="court-touch"' games/spike-sands/index.html
  ```

  Non deve più contenere `aria-hidden`.

### Passo 1.2: test e2e con tocchi veri (nuovo file)

- **File nuovo**: `tools/quality/e2e/spike-sands-touch.spec.mjs`. Va in un file separato per non entrare in conflitto con la PR #11.
- **Cosa**: tre controlli, deterministici. Non verificare la fascia (perfect/good): la latenza di CDP in CI può trasformare un tap giusto in «miss».

```js
import { expect, test } from '@playwright/test';

const APP = '/games/spike-sands/';
test.use({ video: 'off', hasTouch: true, isMobile: true, viewport: { width: 390, height: 664 } });

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
});
test.afterEach(() => expect(errors).toEqual([]));

const startDrill = async (page) => {
  await page.goto(APP); await page.waitForSelector('body[data-ready]');
  await page.tap('#btn-drill'); await page.tap('#btn-go');
  await page.waitForFunction(() => window.__spikeSands.state.running, null, { timeout: 40000 });
};

test('the court layer receives touches (not disabled by aria-hidden + a11y.css)', async ({ page }) => {
  await startDrill(page);
  const r = await page.evaluate(() => {
    const el = document.getElementById('court-touch');
    const hit = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    return { pe: getComputedStyle(el).pointerEvents, hit: hit && hit.id, aria: el.getAttribute('aria-hidden') };
  });
  expect(r.pe).not.toBe('none');
  expect(r.hit).toBe('court-touch');
  expect(r.aria).toBeNull();
});

test('a real tap during the dig drill is registered', async ({ page }) => {
  test.setTimeout(90000);
  await startDrill(page);
  await page.waitForFunction(() => { const s = window.__spikeSands.state; return s.stage === 'flight' && s.clock > s.tc - 0.3; }, null, { timeout: 30000, polling: 'raf' });
  await page.touchscreen.tap(195, 400);
  await page.waitForFunction(() => window.__spikeSands.state.results.length >= 1, null, { timeout: 30000 });
  expect((await page.evaluate(() => window.__spikeSands.state.lastDig)).tapped).toBe(true);
});
```

- **Perché**: nessun test esistente usa il tocco, ed è per questo che il problema non è mai emerso.
- **Verifica**: il config Playwright (`tools/quality/playwright.config.mjs`) usa la porta fissa 4173 e riusa un server già acceso. Prima controlla chi la occupa:

  ```bash
  lsof -iTCP:4173 -sTCP:LISTEN
  ```

  Se c'è un processo avviato da un'altra cartella (`lsof -p <PID> | grep cwd`), servirebbe file diversi dai tuoi: **fermati e chiedi**, e non spegnerlo. Se la porta è libera, lancia:

  ```bash
  cd tools/quality && npx playwright test e2e/spike-sands-touch.spec.mjs --project=mobile-chromium --workers 1
  ```

  - Prima del passo 1.1 il test deve **fallire**: `pe` vale `none` e `hit` vale `game`.
  - Dopo il passo 1.1 deve **passare**.

### Passo 1.3: niente lente né menu alla pressione lunga su iOS

- **File**: `games/spike-sands/styles.css`, riga 3 (regola `html,body{...}`).
- **Cosa**: aggiungi `-webkit-touch-callout:none;` dentro quella regola.
- **Verifica**: `node scripts/check-syntax.mjs` e i test unitari passano. Il risultato visivo si controlla solo su un iPhone reale (checklist §8).

**Commit consigliato dopo la fase 1**: `fix(spike-sands): court accepts touch input again (drop aria-hidden from the touch layer) + touch e2e`.

---

## FASE 2: comandi e impaginazione su telefono

### Passo 2.1: schermate di menu raggiungibili (niente parti tagliate in alto)

- **File**: `games/spike-sands/styles.css`, riga 6 (`.screen{...}`) e riga 8 (`.card{...}`).
- **Cosa**:
  - in `.screen` togli `align-items:center;justify-content:center;` e aggiungi `overscroll-behavior:contain;touch-action:pan-y;`;
  - in `.card` aggiungi `margin:auto;`.

  Con un flex container, `margin:auto` centra la scheda quando c'è spazio e la lascia partire dall'alto quando non c'è, senza tagliarla.
- **Non fare**: non usare `align-items:safe center`, che ha un supporto irregolare nei Safari vecchi.
- **Verifica**: script Playwright WebKit con `devices['iPhone SE']` e `devices['iPhone 13']`. Apri `#btn-play` e misura:

  ```js
  const s = document.getElementById('who');
  s.querySelector('h2').getBoundingClientRect().top >= 0;        // deve essere true con scrollTop = 0
  s.scrollTop = s.scrollHeight;
  document.getElementById('btn-go').getBoundingClientRect().bottom <= innerHeight;   // true
  ```

  Ripeti per `#title`, `#tour`, `#trophies` e `#settings`.

### Passo 2.2: barra Inizia / Indietro sempre visibile

- **File**: `games/spike-sands/index.html`, righe 60-61 (il `div.grid2` con `#btn-go` e `#btn-who-back`), e `styles.css`.
- **Cosa**:
  - aggiungi la classe `actions` a quel `div`: `<div class="grid2 actions">`;
  - in fondo a `styles.css` aggiungi:

    ```css
    .card .actions{position:sticky;bottom:0;margin:0 -20px -22px;padding:10px 20px calc(12px + env(safe-area-inset-bottom));background:var(--panel);border-radius:0 0 22px 22px;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);z-index:1}
    ```

  - fai lo stesso per gli ultimi pulsanti di `#tour` (`#btn-tour-pick`, `#btn-tour-back`): avvolgili in un `<div class="grid2 actions">`.
- **Perché**: in verticale la scelta dell'atleta è lunga 789 px su uno schermo di 664. Il pulsante **Inizia** non deve richiedere di scorrere fino in fondo.
- **Verifica**: con iPhone SE in verticale, appena aperta `#who`, `#btn-go` ha `bottom <= innerHeight` **senza scorrere**. Il test e2e esistente `athlete choice` continua a passare.

### Passo 2.3: chip ≥ 44 px

- **File**: `styles.css`, riga 22 (`.chip`) e riga 112 (`.optrow .chip` nella media query `max-height:430px`).
- **Cosa**:
  - aggiungi `min-height:44px;` a `.chip`;
  - nella media query sostituisci `padding:6px 10px` con `padding:8px 12px;min-height:40px`. È un compromesso accettato solo in orizzontale basso: se dopo la modifica la schermata `#who` in orizzontale su iPhone SE (667×320) richiede di scorrere, va bene, perché il passo 2.2 tiene comunque visibile **Inizia**.
- **Verifica**: con Playwright WebKit `iPhone 13` verticale, `document.querySelector('#o-level .chip').getBoundingClientRect().height >= 44`.

### Passo 2.4: frecce di swipe che non coprono il suggerimento

- **File**: `styles.css`, riga 66 (`#swipe`); `js/main.js`, riga 258.
- **Cosa**: quando le frecce sono visibili, il suggerimento deve stare sopra di loro.
  - In `main.js`, subito dopo la riga 258 (`$('swipe').classList.toggle('hidden', ...)`), aggiungi:

    ```js
    $('hint').classList.toggle('lift', !$('swipe').classList.contains('hidden'));
    ```

  - In `styles.css` aggiungi `#hint.lift{bottom:calc(env(safe-area-inset-bottom) + 110px)}`.
- **Verifica**: screenshot WebKit `iPhone 13` verticale durante una partita, con il cerchio di battuta visibile. Frecce e riquadro non si sovrappongono: confronta i `getBoundingClientRect()` di `#swipe` e `#hint`, che non devono intersecarsi.

### Passo 2.5: margini sicuri (notch) in orizzontale

- **File**: `styles.css`, righe 49 (`#hint`), 51 (`#rotate`), 66 (`#swipe`), 36 e 57 (`#bar`, `#score`, solo se serve).
- **Cosa**: sostituisci `left:12px;right:12px` con `left:calc(env(safe-area-inset-left) + 12px);right:calc(env(safe-area-inset-right) + 12px)`. In `#swipe` aggiungi `padding:0 env(safe-area-inset-right) 0 env(safe-area-inset-left)`.
- **Verifica**: in emulazione gli inset sono 0, quindi la verifica automatica controlla solo che nulla cambi (screenshot uguali a occhio). La verifica vera è sulla checklist §8 (iPhone con notch o isola, in orizzontale).

### Passo 2.6: riquadro centrale del punteggio vuoto

- **File**: `js/main.js`, funzione `paintScore()` (righe 159-164).
- **Cosa**: in fondo alla funzione aggiungi

  ```js
  document.querySelector('#score .mid').classList.toggle('hidden', M.sets <= 1);
  ```

- **Verifica**: in una partita rapida a un set, `#score .mid` non è visibile. In una partita a 3 set, o in una tappa del Tour, è visibile. Il test e2e `quick match` continua a passare.

### Passo 2.7: rotazione e barra degli indirizzi

- **File**: `js/main.js`, riga 100 (in `ensureWorld`).
- **Cosa**: sostituisci il listener unico con una funzione che rimisura anche al frame successivo:

  ```js
  const fit = () => { world.resize(innerWidth, innerHeight); requestAnimationFrame(() => world.resize(innerWidth, innerHeight)); };
  fit(); addEventListener('resize', fit); addEventListener('orientationchange', fit);
  window.visualViewport?.addEventListener('resize', fit);
  ```

- **Inoltre**: il messaggio «Gira il telefono» (`#rotate`) oggi compare solo all'avvio (righe 122-123 e 151-152). Aggiungi in `fit` la riga

  ```js
  if (running && innerWidth > innerHeight) $('rotate').classList.add('hidden');
  ```

  così sparisce appena si ruota il telefono.
- **Verifica**: Playwright WebKit: avvia una partita in `iPhone 13` verticale, poi `page.setViewportSize({width:750,height:342})`, attendi 300 ms e controlla che `world.camera.aspect` sia circa `750/342`. Il controllo si fa via `window.__spikeSands.world.camera.aspect`.

**Commit consigliato**: `fix(spike-sands): phone layout — reachable menus, sticky Start, 44px chips, safe areas, swipe/hint overlap, resize on rotate`.

---

## FASE 3: robustezza e prestazioni su iPhone

### Passo 3.1: audio che riparte dopo un'interruzione iOS

- **File**: `games/spike-sands/js/sound.js`, funzione `ensure()` (righe 6-10).
- **Cosa**: sostituisci la condizione

  ```js
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  ```

  con

  ```js
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  ```

  In `main.js`, nella funzione `resume()` (riga 397), aggiungi `sound.unlock();` come prima istruzione: `resume()` parte dal click su «Riprendi», quindi da un gesto dell'utente.
- **Verifica**: test unitari ok; il test e2e `pause stops the game clock and resumes` passa. Su iPhone: checklist §8, punto «audio dopo una chiamata o dopo il background».

### Passo 3.2: gestione del contesto WebGL perso

- **File**: `games/spike-sands/js/world.js`, dentro `createWorld`, subito dopo la creazione del renderer (riga 57).
- **Cosa**:

  ```js
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }, false);
  canvas.addEventListener('webglcontextrestored', () => { lost = false; setQuality(q); }, false);
  ```

  Dichiara `let lost = false;` prima. In `render(dt)` (riga 155) esci subito se `lost`: `if (lost) return;`. Esponi `get lost() { return lost; }` nell'oggetto restituito.
- In `main.js`, la funzione `pause()` è già chiamata al `visibilitychange` (riga 462): non serve altro.
- **Verifica**: in Playwright,

  ```js
  const ext = window.__spikeSands.world.renderer.getContext().getExtension('WEBGL_lose_context'); ext.loseContext(); /* attendi */ ext.restoreContext();
  ```

  dopo il ripristino il gioco continua a disegnare: `window.__spikeSands.world.renderer.info.render.calls > 0` dopo qualche frame, e non ci sono `pageerror`.
- **Stop-and-ask**: se dopo il ripristino gli atleti o il campo spariscono (Three r160 di solito ricarica da solo geometrie e texture), fermati e chiedi. Non tentare di ricaricare i GLB.

### Passo 3.3: meno dati al primo avvio

- **File**: `games/spike-sands/sw.js`, righe 14-20 (`ASSETS`).
- **Cosa**: togli `./models/court-sunset.glb` e `./models/court-night.glb` da `ASSETS`. Restano in cache comunque appena giocati, grazie al ramo `HEAVY` cache-first (righe 40-45).
- **Attenzione**: il test e2e esistente `works offline: a match on the night beach starts…` gioca offline proprio sulla spiaggia di notte, **senza** averla visitata prima. Con questa modifica fallirebbe.
  - **Quindi: salta questo passo** se non vuoi cambiare quel test (non puoi: lo modifica la PR #11).
  - Annota nel CHANGELOG solo «da valutare».
  - **Questo passo è opzionale e per ora NON va eseguito.** È qui solo come nota.

### Passo 3.4: verifica fps su telefono (solo misura)

- Niente codice. Su iPhone reale apri `…/games/spike-sands/?dev` e annota fps, qualità e draw call (checklist §8).
- Se la qualità scende a `low` entro 30 s su un iPhone recente, segnalalo all'utente, senza cambiare i valori di `QUALITY` in `world.js`.

**Commit consigliato**: `fix(spike-sands): resume audio after iOS interruptions, survive WebGL context loss`.

---

## FASE 4: miglioramenti di gioco (opzionali, solo con l'OK dell'utente)

Esegui questa fase **solo se l'utente lo chiede**. Ogni punto è indipendente.

1. **Popup che non sparisce con «Riduci movimento»** (bug confermato).
   - In `main.js`, funzione `popup()` (righe 297-301), dopo `el.classList.remove('hidden')` aggiungi:

     ```js
     clearTimeout(popup.t); popup.t = setTimeout(() => el.classList.add('hidden'), 900);
     ```

   - Verifica: con `body.reduce`, dopo 1 s `#pop` ha la classe `hidden`.
2. **Ritorno tattile (vibrazione)**. Su iPhone Safari `navigator.vibrate` non esiste: usalo solo se c'è (`navigator.vibrate?.(12)`) su un tocco «perfect». Aggiungi un'opzione in Impostazioni, con stringhe IT/EN.
3. **Aiuto per il primo tocco su telefono**: alla prima partita da telefono (`pointer:coarse`), se il giocatore manca 3 palle di fila senza toccare (`lastDig.tapped === false` nell'allenamento; nessun evento `touch` della squadra 0 in partita), mostra il suggerimento «Tocca lo schermo quando il cerchio si chiude», con le stringhe nuove in `strings.js`.
4. **Finestra di ritardo reale nell'allenamento**: oggi la palla tocca la sabbia circa 0,07 s dopo il contatto ideale (`lastDig.via: 'land'`, `dt ≈ 0.07`), quindi un tap in ritardo oltre 0,07 s è perso anche se la fascia `weak` arriva a 0,22 s. Valuta con l'utente se è voluto. Se no, è un cambio in `js/drill.js` o `main.js`, da discutere prima.

---

## FASE 5: versione, CHANGELOG, cache e catalogo

Esegui questa fase **una sola volta**, alla fine delle fasi eseguite.

1. **Versione 1.0.1** (patch). Prima la prova a secco:

   ```bash
   node scripts/versioning/set-version.js --id spike-sands --version 1.0.1 --dry-run
   ```

   Leggi che cosa cambierebbe. Devono cambiare `games/spike-sands/version.json`, il blocco versioning di `sw.js` (`__VERSIONED_APP_VERSION`) e il blocco del `README.md`. Se tocca altri file o altri giochi, **fermati e chiedi**. Poi eseguilo senza `--dry-run`.
2. **CHANGELOG** (`games/spike-sands/CHANGELOG.md`): in cima, sopra `## [1.0.0]`, aggiungi:

   ```markdown
   ## [1.0.1] - AAAA-MM-GG

   ### Fixed
   - Il campo riceve di nuovo tocchi e clic: il livello dei tocchi aveva `aria-hidden`, e la regola condivisa di accessibilità lo rendeva insensibile. Su telefono e iPhone ogni palla risultava mancata.
   - Menu su telefono in verticale: la scelta dell'atleta non è più tagliata in alto e il pulsante Inizia resta sempre visibile.
   - (aggiungi una riga per ogni altro passo davvero eseguito)

   ### Added
   - Test e2e con tocchi veri (`tools/quality/e2e/spike-sands-touch.spec.mjs`).
   ```

   Il test `assets.test.mjs` controlla che la versione in cima al CHANGELOG coincida con `version.json`, `sw.js` e il README.
3. **README**: in «Limiti noti» aggiorna la riga «Fps, tocco e audio non sono stati misurati su telefoni reali» solo se l'utente ha fatto davvero la checklist §8.
4. **Cache del service worker**: il nome della cache include versione e build (`spike-sands--1.0.1--<sha>`), quindi la vecchia cache viene cancellata all'attivazione. Se hai aggiunto un file JS nuovo, aggiungilo ad `ASSETS` in `sw.js` (non dovrebbe servire).
5. **Catalogo**:

   ```bash
   node scripts/versioning/generate-catalog.js
   ```

   Controlla con `git diff --stat` che cambino solo le righe di `spike-sands` in `data/catalog.json` e, se serve, in `assets/js/catalog-data.js`. Se cambiano altri giochi, **fermati e chiedi**.

---

## FASE 6: controlli finali del repository

Esegui tutti questi comandi dalla radice del worktree. Devono finire senza errori nuovi rispetto a `main`. Prima di iniziare, annota quali fallivano già su `main`.

```bash
node --test games/spike-sands/test/*.test.mjs
```

```bash
node scripts/run-tests.mjs
```

```bash
node scripts/check-syntax.mjs
```

```bash
node scripts/versioning/validate-versions.js
```

```bash
node scripts/versioning/check-pwa-caches.js
```

```bash
node scripts/audit-pages.mjs
```

```bash
node scripts/audit-projects.mjs
```

e2e. Il file completo dura circa 12 minuti; lancialo in background.

```bash
cd tools/quality && npx playwright test e2e/spike-sands-touch.spec.mjs --project=mobile-chromium --project=chromium --workers 1
```

```bash
cd tools/quality && npx playwright test e2e/spike-sands.spec.mjs --project=chromium --workers 1
```

I due test di `spike-sands.spec.mjs` già rotti su `main` in `mobile-chromium` (timing con la tastiera, suggerimento dei tasti) restano rotti finché non entra la PR #11. **Non è colpa tua e non vanno corretti qui.**

Infine:

```bash
git status
```

Nei commit devono esserci solo i file elencati al §1, regola 2. Niente `node_modules`, screenshot o file temporanei.

---

## 7. Dopo il merge (solo con l'OK dell'utente)

- Il fix arriva agli utenti solo quando il workflow «Deploy Portfolio to GitHub Pages» su `main` torna verde. Oggi fallisce.
- Verifica sul sito pubblicato:

  ```bash
  curl -s https://lucagandolfi77.github.io/portfolio/games/spike-sands/sw.js | head -4
  ```

  deve mostrare `__VERSIONED_APP_VERSION = "1.0.1"`. Inoltre:

  ```bash
  curl -s https://lucagandolfi77.github.io/portfolio/games/spike-sands/ | grep court-touch
  ```

  non deve più contenere `aria-hidden`.

---

## 8. Checklist manuale su iPhone reale

Da fare con Safari su un iPhone vero, meglio due modelli: uno con notch o isola (es. iPhone 13 o successivo) e uno piccolo (iPhone SE). Prima di iniziare, chiudi le schede vecchie del gioco, oppure apri `…/spike-sands/?v=101` per evitare il vecchio service worker.

- [ ] La pagina si apre, la schermata del titolo è completa (verticale e orizzontale).
- [ ] **Allenamento bagher**: tocco quando il cerchio si chiude → compare «Perfetto/Buono/Debole», non sempre «Mancato».
- [ ] **Partita rapida**: battuta con un tocco; battuta in salto con swipe in alto prima del lancio; attacco con swipe sinistra/alto/destra; il muro risponde al tocco.
- [ ] Scelta atleta in verticale: si vedono titolo, Kai e Noa; **Inizia** è visibile senza scorrere; scorrere la lista funziona.
- [ ] In orizzontale il suggerimento in basso e le frecce non finiscono sotto il notch o l'isola.
- [ ] Frecce `← ↑ →` e suggerimento non si sovrappongono.
- [ ] Pressione lunga sul campo: nessuna lente, nessun menu, nessuna selezione di testo.
- [ ] Doppio tocco veloce sul campo: la pagina non si ingrandisce.
- [ ] Ruotando il telefono durante una partita il campo si adatta subito, senza deformarsi, e il cerchio resta sulla palla.
- [ ] Pausa (pulsante in alto) e Riprendi funzionano; con «Mancini» la pausa è a sinistra.
- [ ] Audio: si sente con l'interruttore laterale **non** su silenzioso; dopo una chiamata o dopo aver lasciato l'app 1 minuto e premuto «Riprendi», l'audio torna.
- [ ] App in background per 5 minuti, poi di nuovo in primo piano: il campo non è nero.
- [ ] Con `?dev`: fps ≥ 50 su un iPhone recente in qualità media; annota qualità e draw call.
- [ ] «Aggiungi a Home» → apri dalla Home: il gioco parte a schermo intero e i tocchi funzionano.
- [ ] Modalità aereo dopo una visita completa: il gioco parte offline sulla spiaggia di giorno.

---

## 9. Prompt da incollare nella sessione Haiku

```text
Lavora nel repo portfolio (GitHub Pages, giochi statici in games/). Il tuo compito è eseguire il piano
docs/PLAN-BEACH-VOLLEY-MOBILE.md per il gioco games/spike-sands/ (beach volley che non accetta tocchi su
telefono e iPhone).

Regole:
- Leggi TUTTO il piano prima di toccare file. Segui i passi nell'ordine: FASE 1, poi FASE 2, poi FASE 3
  (salta il passo 3.3, che è solo una nota), poi FASE 5 e FASE 6. NON eseguire la FASE 4 (opzionale) a meno
  che l'utente non lo chieda.
- Lavora solo in un worktree o branch tuo (es. fix/spike-sands-touch), mai nella cartella principale.
- Dopo ogni passo esegui la sua "Verifica". Se una riga citata non corrisponde al file, se una verifica
  fallisce o se un comando tocca file non previsti: FERMATI e chiedi all'utente, spiegando cosa hai trovato.
- Non modificare games/_kit/ (né a11y.css), né tools/quality/e2e/spike-sands.spec.mjs, né i moduli puri
  elencati al §1, né i file .glb, né altri giochi.
- Ogni testo nuovo va in js/strings.js in italiano e inglese.
- Usa un server di prova tuo (PORT=4199 node tools/quality/serve.mjs): non spegnere server che non hai
  avviato tu.
- Niente download, push, PR, merge o tag senza l'OK esplicito dell'utente.
- Commit piccoli, uno per fase, con messaggi come indicato nel piano.
- Alla fine riassumi in italiano: passi eseguiti, esito di ogni verifica e dei controlli della FASE 6, cosa
  resta da provare sull'iPhone reale (checklist §8).
```

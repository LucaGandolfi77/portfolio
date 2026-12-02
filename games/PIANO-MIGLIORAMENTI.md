# Piano di miglioramento di `games/`

Questo piano va eseguito da un modello più piccolo (Sonnet o Haiku), un task per
sessione. Ogni task dice quale modello usare, quali file toccare e quando può
dirsi finito.

Situazione: 115 cartelle, 113 giochi. Solo 10 hanno test e un solo gioco ha
test E2E. Molti sono doppioni, e una ventina usa nomi di giochi commerciali.

---

## Regole per chi esegue (valgono per ogni task)

1. **Un task per sessione, un commit per task.** Il messaggio di commit è
   `tipo(cartella): cosa`. Il commit finisce con la riga Co-Authored-By del
   modello.
2. **Non fare mai push su `main`** senza chiedere all'utente: il push pubblica
   il sito.
3. **Non rompere i salvataggi.** Le chiavi `localStorage` esistenti non si
   rinominano. Se cambi formato, migra i dati vecchi in lettura.
4. **Quando sposti o rinomini una cartella**, aggiorna anche:
   - `assets/js/catalog-data.js`, il catalogo del sito;
   - `games/miraggio-pass/js/catalog.js`, gli adapter dei salvataggi;
   - `docs/architecture/site-link-map.md`.

   Lascia nella vecchia cartella un `index.html` che reindirizza alla nuova
   (`<meta http-equiv="refresh">` più un link).
5. **Solo contenuti originali.** Niente nomi, personaggi, loghi, musiche o
   grafiche di giochi commerciali, nemmeno "ispirati a" nel titolo.
6. **Verifica prima del commit:**
   - per i progetti Vite: `npm run check` (o `npm run build`) e `npx vitest run`;
   - per i giochi statici: apri la pagina con
     `node tools/quality/serve.mjs` e controlla che la console non mostri
     errori.
7. Se un task è ambiguo, **fermati e chiedi**. Non inventare il contenuto di
   gioco mancante.

---

## 1. La mia classifica

### Più promettenti: investirci

| # | Progetto | Perché | Cosa manca |
|---|---|---|---|
| 1 | **borgo-notte-stagioni** | Ha un'identità unica: la Fidenza vera, la storia, le stagioni. È il progetto più curato e l'unico con E2E. | Le fasi E-G del suo `todo.md` |
| 2 | **Universo Miraggio** (miraggio-hotel, miraggio-pass, scalpel, scalpel-2) | Ha già un mondo condiviso (Ospedale/Hotel Miraggio) e una progressione cross-game. Può fare da "colla" per tutto il portfolio. | Unire i due scalpel. Collegare il pass con un bridge vero. Dare un ritorno visibile ai giochi. |
| 3 | **CSI: Fidenza / Milano** | Umorismo locale e scrittura: è il tipo di contenuto che un'IA generica non produce. | Il titolo va rinominato (vedi §2). Le DLC vanno unite in un solo gioco a episodi. |
| 4 | **Narrativi locali**: stanza9, scarlius, echoes-of-the-last-dawn | Storie in italiano con un tono preciso: si distinguono dai cloni. | Salvataggi, ritmo, rifinitura grafica, test |
| 5 | **arrowmatic** | Ha una meccanica originale e chiara ("spara solo da fermo"), perfetta da telefono. | Livelli, progressione, juice |
| 6 | **Educativi con voce propria**: de-rerum-gatta, zero-assoluto, petali-parametri, regno-di-moneta, wikithriving | Hanno una nicchia precisa (matematica e filosofia con gatti, educazione finanziaria, "Duolingo della vita"). Sono molto grossi (wikithriving ha 10k righe). | Una pagina unica "Impara giocando". Test sui contenuti (risposte giuste, nessun link rotto). |
| 7 | **orto-magico** | È l'unico idle con test e storia di commit lunga. | Bilanciamento e salvataggio cloud-free (export/import) |

### Da ripensare: cloni con nomi commerciali (rischio takedown)

`animal-crossing`, `brawl-stars`, `clash-royale`, `court-clash` ("NBA"),
`pokemon`, `pokemon-classic`, `pokedex`, `pokedex-classic`, `pokopia-clone`,
`flappy-bird`, `geom_dash`, `tetris`, `space-invaders`, `uno`, `pinball` e
`pinball-classic` ("Space Cadet"), `voidbound` ("clone fedele di Pokémon
Unite"), `kalaazu` (omaggio a DarkOrbit), `warorbit` (clone di War Universe),
`rivincita` ("GTA 2D"), `csi-*` ("CSI").

GitHub Pages rimuove i siti su segnalazione DMCA, e alcuni titolari (Nintendo e
The Pokémon Company, The Tetris Company) segnalano spesso. Per ognuno ci sono
tre strade:
- **rinominare e ridisegnare** (nome, sprite e testi originali; la meccanica
  di genere va bene);
- **unire** a un progetto simile;
- **togliere dal catalogo** del sito, lasciandolo nel repository.

### Doppioni da unire

| Gruppo | Tenere | Come |
|---|---|---|
| italy-flight-sim, italy-2d-flight-sim, italy-glight-sim (refuso), italy-3d-flight-sim | `italy-flight-sim` | Un solo gioco con selettore di vista 2D, 2.5D, 3D. Codice comune per aerei e missioni. |
| watermelon, watermelon-classic, watermelon-fall | `watermelon` | Modalità "classica" e "caduta" dentro lo stesso gioco |
| pinball, pinball-classic | `pinball` | Il "classic" diventa un tavolo in più |
| yatzee, yatzee-solo | `yatzee` | Modalità solo dentro il gioco |
| rpg, rpg-game | `rpg-game` | `rpg` reindirizza |
| airhockey, mobile-air-hockey | `airhockey` | Controlli touch dentro la versione neon |
| scalpel, scalpel-2 | `scalpel` | Vedi task M1 |
| csi-fidenza-christmas-dlc, csi-fidenza-christmas-dlc-02 (stesso titolo) | dentro `csi-fidenza` | Episodi selezionabili |
| pokemon e pokedex (con le versioni -classic) | nessuno | Rinominare e ridisegnare, oppure togliere |
| borgo-pwa, borgo-gta-pwa, borgo-notte-stagioni | stagioni come gioco principale, borgo-pwa come "passeggiata" | `borgo-gta-pwa` esce dal catalogo e reindirizza a stagioni |
| Giochi da tavolo e carte: chess, dama, backgammon, shogi, scopa, briscola, poker, blackjack, farkle, uno | `card-games` (che ha già server LAN e test) e una nuova "Sala giochi" | Raccolti in un'unica sala con lobby e UI comune |

### Sottili o incompleti

`pokemon` (135 righe), `pokemon-classic`, `aviator`, `tokyo`, `math-duel`,
`webgl-diagnostics`, `visual-novels`: o si completano, o escono dal catalogo.

`pocket-walker` è un homebrew GBA e non un gioco web. Va spostato in
`projects/`, oppure servito con un emulatore web open source.

---

## 2. Task

Legenda modello:
- **H** = Haiku, per lavoro meccanico e ripetitivo;
- **S** = Sonnet, per lavoro di design, refactor o contenuti.

### Fase 0: rete di sicurezza (prima di tutto il resto)

**T0.1 [H] Smoke test E2E per tutti i giochi**
- File: `tools/quality/e2e/games-smoke.spec.mjs` (nuovo).
- Leggi l'elenco dei giochi da `assets/js/catalog-data.js`. Per ogni gioco
  statico:
  - apri `/games/<nome>/`;
  - aspetta 3 secondi;
  - fallisci se ci sono errori `pageerror` o richieste 404 verso file locali.
- I giochi Vite usano la loro build (`dist/`), se esiste; altrimenti il test
  si salta con `test.skip`.
- WebGL va lanciato con gli argomenti SwiftShader, come in
  `borgo-stagioni.spec.mjs`.
- Finito quando: lo spec gira in locale e produce un elenco dei giochi rotti.
  Non sistemarli qui: l'elenco diventa la lista dei task T0.2.

**T0.2 [H] Sistemare i giochi rotti trovati da T0.1**
- Un commit per gioco. Correggi solo l'errore: niente refactor.

**T0.3 [H] PWA coerenti**
- Ogni gioco con `sw.js` deve avere un nome di cache versionato e cancellare
  solo le proprie cache vecchie, come fa `borgo-notte-stagioni`.
- I file `legacy-*.html`, `legacy-*-sw.js` e `legacy-*.webmanifest` vanno
  rimossi se nessun link li usa (controlla con `grep -r`).

### Fase 1: pulizia (rischio e doppioni)

**T1.1 [S] Rinominare i cloni con nomi commerciali**
- Per ogni gioco della lista "Da ripensare", in quest'ordine di rischio:
  pokemon e pokedex → tetris → flappy-bird → animal-crossing → brawl-stars,
  clash-royale → gli altri.
- Scegli un nome italiano originale.
- Cambia titolo, testi, icone e sprite che richiamano l'originale, e la
  cartella se il nome è nel path (applica la regola 4).
- Il README non deve dire "clone di X". Descrivi il genere ("puzzle a blocchi
  che cadono").
- Proponi all'utente i nomi nuovi **prima** di applicarli: un elenco unico per
  tutti i giochi.

**T1.2 [S] Unire i quattro italy-flight-sim**
- Confronta i quattro (`diff -r` su `src/`). Estrai il codice comune (aerei,
  missioni, mappa) in `italy-flight-sim/src/core/`.
- Le viste diventano moduli: `view2d`, `view25d`, `view3d`, con un selettore
  nel menu.
- Le altre tre cartelle reindirizzano.
- Finito quando: `npm run build` passa e tutte e tre le viste si avviano senza
  errori.

**T1.3 [H] Unire i doppioni semplici**
- Riguarda watermelon, pinball, yatzee, rpg, airhockey e le DLC di
  csi-fidenza.
- Per ognuno: porta la variante come modalità o episodio nel gioco tenuto,
  mantieni le chiavi di salvataggio di entrambi e aggiungi il redirect.
- Un commit per gruppo.

**T1.4 [H] Giochi sottili**
- Per `aviator`, `tokyo`, `math-duel`, `webgl-diagnostics` e
  `visual-novels`, apri ognuno e scrivi in questo file, sotto "Esito T1.4", se
  è giocabile per almeno 5 minuti.
- Quelli che non lo sono escono dal catalogo del sito.

### Fase 2: il gioco di punta

**T2.x [S] BORGO NOTTE: Quattro Stagioni, fasi E-G**
- Le fasi sono già scritte in `games/borgo-notte-stagioni/todo.md` (§3.2,
  §3.5, §3.7, §5):
  - E: pedoni con routine, arredo urbano, insegne;
  - F: scelte nella storia, filmati in-engine;
  - G: moto, autobus, gamepad.
- Una fase per sessione, seguendo il ritmo usato finora:
  1. modulo nuovo in `src/game` o `src/world`;
  2. test in `tests/phase-x.test.ts`;
  3. verifica con Playwright;
  4. aggiornamento del `todo.md`;
  5. commit.
- Rimasti dalla fase D: i cerchi in officina e l'autolavaggio come
  nascondiglio.
- Usa Sonnet. Per la fisica e il rendering serve contesto: fai leggere prima
  `src/app/game.ts` e `todo.md`.

### Fase 3: l'universo Miraggio

**M1 [S] Unire scalpel e scalpel-2**
- Confronta i due (8k righe ciascuno). Tieni la struttura modulare di
  `scalpel-2` (43 file) e porta dentro i casi clinici di `scalpel` che mancano.
- I salvataggi di `scalpel` (`scalpel_save`) vanno migrati.

**M2 [S] Miraggio Pass con bridge vero**
- `games/miraggio-pass/js/bridge.js` esiste già, ma va incluso nei giochi.
- Aggiungilo ai 10 giochi più giocati (scegli dal catalogo quelli con
  salvataggi noti). Ogni gioco deve mandare eventi `win`, `record` e
  `session`.
- Nel gioco mostra un piccolo toast «+XP Miraggio».
- Finito quando: giocando una partita, il pass si aggiorna senza dover
  premere il check-in.

**M3 [S] Miraggio Hotel come hub**
- L'hotel (8k righe, stile hotel sociale) diventa la "lobby" del portfolio:
  ogni stanza o porta apre un gioco della famiglia Miraggio.
- Prima di scrivere codice, fai approvare all'utente un breve design (una
  pagina).

### Fase 4: rifinire i medi

Un task per gioco, sempre con lo stesso schema di 4 punti:
1. salvataggio robusto (try/catch su localStorage, export/import JSON);
2. tutorial di 30 secondi alla prima apertura;
3. controlli touch verificati a 375 px di larghezza;
4. un test (unitario sulla logica oppure E2E smoke esteso).

Ordine: `arrowmatic` → `stanza9` → `scarlius` → `echoes-of-the-last-dawn` →
`csi-fidenza` (dopo T1.1) → `orto-magico` → `de-rerum-gatta` → `wikithriving` →
`regno-di-moneta`.

- Modello: **S** per i narrativi (testi e ritmo), **H** per i 4 punti
  meccanici.

### Fase 5: Sala giochi (opzionale, più lunga)

**T5.1 [S]** Disegnare una "Sala giochi" unica per i giochi da tavolo e di
carte:
- una lobby;
- avversario IA o P2P/LAN riusando `card-games`;
- `_kit` per UI e salvataggi.

Prima va scritto un documento di design da far approvare. Poi un gioco alla
volta.

---

## Stato

- **T0.1 fatto** (26/11/2026): `tools/quality/e2e/games-smoke.spec.mjs`. Gira
  con `npm test` anche in CI. Alcuni giochi caricano librerie da CDN, quindi
  un CDN irraggiungibile fa fallire il test.
- **T0.2 fatto**: i 25 giochi che non superavano il test ora passano (114/114).
  `card-games` chiede apposta un file del server LAN: è tra i 404 attesi.
- **Note per dopo** (viste, non corrette):
  - `arcade-lab` mostra la chiave `howto_physics` al posto del testo;
  - `echoes-of-the-last-dawn`: all'avvio l'etichetta del pulsante audio
    controlla `AudioSys.isMuted` senza chiamarlo.
- **Prossimo**: T1.1, cioè proporre all'utente i nomi nuovi.

## 3. Ordine consigliato e stima

| Ordine | Task | Modello | Sessioni |
|---|---|---|---|
| 1 | T0.1 smoke E2E | H | 1 |
| 2 | T0.2 sistemare i rotti | H | 1-3 |
| 3 | T1.1 rinomine (prima i nomi, poi il lavoro) | S | 3-5 |
| 4 | T1.3 doppioni semplici | H | 3 |
| 5 | T1.2 flight sim | S | 2 |
| 6 | T0.3, T1.4 | H | 2 |
| 7 | T2 BORGO fasi E, F, G | S | 3+ |
| 8 | M1, M2 | S | 2-3 |
| 9 | Fase 4 | H/S | 1 per gioco |
| 10 | M3, T5 | S | dopo approvazione del design |

## Esito T1.4

*(da compilare)*

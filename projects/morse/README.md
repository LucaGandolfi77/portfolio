# ⌁ Morse Studio

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Convertitore Morse moderno e offline in stile **liquid glass**: trascrivi testo
in Morse e viceversa, ascolta la trasmissione, esporta WAV, consulta la tabella
e impara il codice con allenamenti dedicati.

## Funzionalità

- **Interfaccia liquid glass**: shell condivisa del portfolio, pannelli in vetro,
  alone ambientale, tema chiaro/scuro, layout mobile-first con safe-area e
  controlli ≥44 px.
- **Conversione live** bidirezionale con normalizzazione di `• − |`, word gap
  `/`, caratteri sconosciuti segnalati, preset rapidi (`SOS`, `CQ CQ`,
  `HELLO WORLD`) e decodifica automatica anche senza spazi (backtracking).
- **Statistiche segnale**: punti, linee, unità e durata stimata aggiornate in
  tempo reale.
- **Player audio**: play/pausa/stop, WPM (5–40), frequenza (300–1200 Hz), volume,
  forma d’onda (sinusoidale/triangolare/quadra), MediaSession con azioni
  play/pause/stop, token attivo evidenziato, fade-out pulito e durata stimata.
- **Oscilloscopio glass**: canvas trasparente adattivo al tema, griglia e onda
  con colori CSS; ridisegno solo durante il playback o al cambio segnale,
  niente loop a vuoto.
- **Export**: WAV 16-bit con fade, testo TXT, condivisione Web Share e copia con
  fallback.
- **Tabella Morse** filtrabile per categoria (lettere, numeri, punteggiatura),
  ricerca e clic per ascoltare; elementi accessibili da tastiera.
- **Allenamento**: flashcard, dettato e speed run da 60 secondi, con punteggi,
  record persistiti e reset progressi con conferma.
- **Cronologia e preferiti**: ultime 40 conversioni e preferiti salvati,
  ripristino, rimozione, svuota cronologia con conferma modale; tutto in
  `localStorage` versionato (`pf.morse.save.v1`).
- **Accessibilità**: sezioni espandibili con `aria-expanded`, focus trap e
  ripristino focus nei modal, scorciatoie tastiera che ignorano i controlli
  interattivi, etichette ARIA.
- **EN/IT** sincronizzato con il project shell, PWA installabile con icone e
  service worker versionato.

## Architettura

```
morse/
├── index.html · css/app.css · manifest.webmanifest · icon.svg · icons/ · sw.js
├── js/
│   ├── config.js     mappa Morse, prosign, costanti, stringhe EN/IT
│   ├── i18n.js       lingue e data-i18n
│   ├── storage.js    preferenze, cronologia, preferiti, record
│   ├── codec.js      encode/decode puro + normalizzazione e validazione
│   ├── wav.js        generatore WAV puro con fade
│   ├── audio.js      trasmettitore WebAudio con progress e MediaSession
│   ├── visualize.js  oscilloscopio glass adattivo al tema
│   ├── train.js      primitive di allenamento pure
│   ├── ui.js         pannelli, tabella, training, preferiti, dialog accessibili
│   └── main.js       bootstrap, conversioni, scope on-demand e wiring
└── tests/
    ├── logic-test.mjs     26 test codec/WAV/training/storage/struttura base
    └── structure.test.mjs test HTML/CSS/i18n/asset/SW/accessibilità
```

I moduli `codec`, `wav` e `train` sono puri e testati in Node. Zero librerie
esterne, zero font CDN.

## Test

```bash
node projects/morse/tests/logic-test.mjs
node --test projects/morse/tests/structure.test.mjs
```

E2E (Playwright, desktop + iPhone emulato):

```bash
cd tools/quality
npx playwright test e2e/morse.spec.mjs
```

## Registro portfolio
`assets/js/projects-data.js` — id `morse-converter`, badge "Utility".

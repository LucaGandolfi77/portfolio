# Cena della Ditta 2026 — Red Curtain Edition

<!-- versioning:start -->
**Versione:** `2.2.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-19

## Stato del progetto

Red Curtain Edition 2.2: teatro 3D leggero con fallback 2D, minigiochi in palette scuro/oro, dialoghi accessibili, sfida della serata con serie giornaliera, card PNG condivisibili per risultati e Pagella, PWA offline con precache differito.

## Versione corrente

`2.2.0` — Sfida della serata & card condivisibili

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

**Posto nuovo, stessa ricetta.** Cinque minigiochi teatrali ispirati alla locandina e al profilo Instagram di `@cena_della_ditta`: sipario rosso di velluto, insegna luminosa giallo zolfo, archi di Fidenza e luci di scena.

Nessuna build e nessun bundler: HTML, CSS, Canvas 2D, Web Audio e Three.js r160 locale (`games/_vendor/`). Tutto funziona offline come PWA.

## Palcoscenico 3D e hub

- **Teatro in tempo reale** — `assets/models/cdd-theatre.glb` (529 KB, ~19k triangoli: proscenio, colonne, arco di Fidenza, sipari, americana con lampadine, tavoli apparecchiati, pista e palla da discoteca) reso con Three.js r160 in `stage3d.js`, luci calde da palco, polvere luminosa e parallasse al puntatore. Il sottotitolo dell'insegna è una texture canvas nitida applicata a un piano.
- **Fallback 2D automatico** — se WebGL o il GLB non sono disponibili, `html[data-cdd-stage="2d"]` e l'hub usa lo sfondo dipinto `assets/generated/bg/hub.webp`. L'avvio non si blocca mai.
- **Titolo marquee** — tre livelli sovrapposti (contorno bianco adesivo, contorno inchiostro, riempimento giallo zolfo) con tagline «Non voglio mica la luna…», data di Fidenza e biglietti dei minigiochi scuro/oro.
- **Prestazioni** — il render 3D gira solo nell'hub (si sospende durante minigiochi e overlay); su rasterizzatori software (SwiftShader/llvmpipe) scende a 0.66x di risoluzione e frame limitati. `prefers-reduced-motion` spegne oscillazioni, rotazione della palla e particelle.

## Minigiochi

1. **NON SALTARE SUI TAVOLI** — runner a 3 corsie: schiva i tavoli, salta solo gli ostacoli bassi. Se salti su un tavolo, la cena è finita.
2. **USA & GETTA** — lancia i piatti di carta verso i bersagli della trattoria.
3. **RIFFA** — ferma i tre rulli e prova a fare tris.
4. **MIGLIOR OUTFIT** — otto situazioni, tre look, una giuria spietata.
5. **DJ SET** — finale a ritmo, sbloccato dopo gli altri quattro.

Anche l'interfaccia disegnata su canvas segue la palette Red Curtain: biglietti scuro/oro, testi crema e giallo zolfo, pannelli coerenti con hub, HUD e controlli DOM.

## Sfida della serata e condivisione

- **Sfida della serata** — gioca tutti e cinque i minigiochi nella stessa giornata: l'hub mostra `SFIDA n/5` e, al completamento, `★ SERATA COMPLETA 🔥n`; la schermata risultati aggiunge il badge «SFIDA DELLA SERATA COMPLETATA». La serie cresce completando la sfida in giorni consecutivi (un giorno saltato la azzera) e il record serie compare nella Pagella. Tutto è salvato in `cdd.save.v2` con compatibilità retroattiva.
- **Biglietti condivisibili** — dai risultati e dalla Pagella il pulsante `📸 CONDIVIDI` genera una card PNG 1080×1350 (formato Instagram 4:5) in stile Red Curtain con titolo marquee, punteggio, medaglia, statistiche e `@cena_della_ditta`. Sui dispositivi supportati apre il foglio di condivisione nativo (Web Share con file), altrimenti scarica `cena-della-ditta-26-<gioco>.png` o `cena-della-ditta-26-pagella.png`. Nessuna libreria esterna: solo Canvas 2D in `share.js`.
- **Info della cena** — il pannello INFO indica Via Michele Leoni 12 · Fidenza e collega il profilo Instagram `@cena_della_ditta`.

## Accessibilità

- **Dialoghi** — `role="dialog" aria-modal="true"` con titolo collegato via `aria-labelledby`, focus iniziale nel pannello, focus trap su Tab/Shift+Tab e ripristino del focus all'elemento che ha aperto il pannello.
- **Gioco** — all'avvio di un minigioco il focus passa al canvas (gli input da tastiera restano globali); tornando all'hub il focus va sulla scheda del minigioco appena giocato. Tutti e cinque i minigiochi hanno controlli da tastiera.
- **Annunci live** — la regione `#srLive` (`role="status"`, `aria-live="polite"`) annuncia avvio partita, ripresa e risultati (punteggio, nuovo record, sblocco DJ SET); i toast sono già live.
- **Etichette localizzate** — le `aria-label` statiche usano `data-i18n-aria` e cambiano con IT/EN; il pulsante audio aggiorna l'etichetta tra «Muta audio» e «Attiva audio».
- **Movimento e touch** — `prefers-reduced-motion` riduce particelle, shake e animazioni 3D; i controlli principali hanno target da 44 px.

## Asset e Blender

- `tools/blender/cdd_stage.py` genera il modello `games/cdd/assets/models/cdd-theatre.glb` (7 mesh aggregate, ~19k triangoli, materiali `CDD_*`, senza UV) e rigenera sfondi 2D (`assets/generated/bg/*.webp`) e icone PWA (`icons/*.png`) nello stile Red Curtain.
- `tools/blender/cdd_assets.py` resta il generatore di personaggi, oggetti, collezionabili e power-up.

```bash
blender -b --factory-startup --python tools/blender/cdd_stage.py -- all
blender -b --factory-startup --python tools/blender/cdd_stage.py -- stage hub icons
```

Il gioco non richiede Blender a runtime e non scarica nulla dalla rete: Three.js e il GLB sono locali.

## PWA offline

- Il service worker (`sw.js`, cache versionata) precachea all'install solo la shell leggera (HTML, CSS, JS, immagini dei giochi).
- GLB e moduli Three.js/GLTFLoader vengono messi in cache on demand dal fetch handler e riscaldati in background dopo l'avvio dell'hub (`postMessage('cdd:warm')`, con `requestIdleCallback`), evitando download duplicati e install lenti.
- Dopo la prima visita il gioco — palco 3D incluso — si riapre completamente offline.

## Sviluppo

```bash
node tools/quality/serve.mjs
# aprire http://127.0.0.1:4173/games/cdd/
```

Test e2e in `tools/quality/e2e/cdd.spec.mjs` (12 test × chromium e mobile-chromium): boot 3D e livelli marquee, fallback senza GLB, focus/annunci ARIA ed etichette localizzate, riapertura offline via service worker, sfida della serata, esportazione PNG di risultati e Pagella, hub, outfit, cinque minigiochi, DJ SET e pagella.

Test unitari della logica di salvataggio in `games/cdd/test/state.test.mjs` (scoperti da `node scripts/run-tests.mjs games/cdd`):

```bash
node --test games/cdd/test/state.test.mjs
```

Chiavi di cache e service worker sono gestiti dallo script `versions:generate`.

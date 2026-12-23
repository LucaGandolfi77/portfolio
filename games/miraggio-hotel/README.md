# Miraggio Hotel

<!-- versioning:start -->
**Versione:** `0.3.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-23

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.3.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un piccolo hotel sul mare che non compare su nessuna mappa. Un gioco sociale isometrico per un giocatore,
pensato prima di tutto per iPhone in verticale e giocabile anche su desktop: fai amicizia con gli ospiti,
esaudisci i loro desideri e scopri il segreto del Miraggio.

## Come si gioca
- **La telecamera ti segue** nei luoghi grandi; **trascina** per guardarti intorno, poi torna su di te appena cammini.
- **Tocca il pavimento** per camminare, **un ospite** per parlarci, **un mobile** per usarlo (sedersi, annaffiare, giocare).
- **Tredici luoghi**, sei all'aperto: Piscina, Giardino, Terrazza, Piazzale, Spiaggia (si nuota in mare) e Scogliera del Faro.
  Le frecce a terra e i nomi sulle porte dicono dove si va; un segnale sul bordo indica chi ha qualcosa da dirti.
- In alto c'è sempre **una riga con l'obiettivo**: toccala per raggiungere chi devi incontrare.
- Gli ospiti hanno **orari** (mattina, pomeriggio, sera, notte), un **umore** e **ricordano** cosa hai fatto e detto.
  Ognuno ha **desideri**: esaudirli cambia l'hotel per sempre (luci che tornano, giardino in fiore, musica al bar…).
- **Cuori**: chiacchiera ogni giorno, fai l'emote preferita di ciascuno, porta il regalo giusto (uno al giorno).
- **Otto capitoli** e un vero finale (tre possibili), poi il gioco continua con nuovi desideri.
  I primi due capitoli si giocano subito; poi ne arriva uno nuovo ogni giorno in cui torni. Saltare giorni non toglie nulla.
- **Minigiochi**: Memoria con Leo, Gabbiani con Tino, Ritmo con Max. Le monete si guadagnano solo giocando, mai comprate.
- **La tua camera**: compra mobili, sistemali, condividi la camera con un codice e visita quelle degli amici.
- **Diario e mappa**: capitolo, desideri in corso, cosa piace agli ospiti, ricordi e pagine di diario.

Gli ospiti sono personaggi del gioco, non persone reali. Il salvataggio resta solo sul dispositivo.

## Tecnica
- Moduli ES senza framework: `js/content/` (dati: stanze, ospiti, storia, desideri), `js/sim/` (simulazione senza DOM,
  salvataggi, codici stanza), `js/render/` (canvas isometrico), `js/ui/` (interfaccia, minigiochi, audio), `js/main.js`.
- Grafica 2.5D pre-renderizzata in Blender con script headless riproducibili (`tools/blender/miraggio_iso_world.py`,
  `tools/blender/miraggio_iso_chars.py`; dati delle stanze da `node tools/miraggio/export-rooms.mjs`).
  Personaggi a strati ricolorabili, composti e tinti frame per frame con una cache limitata in memoria.
- Telecamera in `js/render/camera.js`, senza DOM e testata in Node. All'aperto l'immagine copre sempre tutto lo schermo.
- Musica ed effetti originali sintetizzati con WebAudio, una musica per stanza.
- PWA: installabile e giocabile offline dopo il primo avvio.
- Salvataggio `miraggio_save_v2` (con copia `_prev`). Il salvataggio della 0.1.0 (`miraggio_save_v1`) viene migrato
  e lasciato intatto come copia di sicurezza; i codici camera della 0.1.0 si aprono ancora.

## Test
- `node --test games/miraggio-hotel/test/*.test.mjs` — simulazione, migrazione, codici stanza, partita automatica fino ai finali, ordine di disegno, telecamera, piante delle stanze (porte a due vie, tutto raggiungibile).
- `node games/miraggio-hotel/e2e/playthrough.mjs --out DIR` — partita nel browser (Playwright) su telefono e desktop, con screenshot.
- `?dev` nell'indirizzo espone `window.__MH` per i test.

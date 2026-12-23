# Changelog — PUNTO · LINEA

## [0.2.0] — 2026-12-21

### Dettato: Nastri in arrivo
- 12 nastri sbloccabili completando le lezioni (dal nastro 1 dopo la lezione 4 al nastro 12 dopo la lezione 24), ognuno con 2–3 gruppi da trascrivere all'ascolto.
- Confronto carattere per carattere con feedback visivo, riascolto a velocità normale o ridotta, «Mostra risposta» e nessuna penalità.
- Dettato adattivo: cinque gruppi di lunghezza crescente (3→6 caratteri) con velocità che sale o scende di mezzo WPM in base al risultato.

### Finale giocabile
- Nuovo blocco interattivo dopo la lezione 24: il giocatore trasmette `ARIA SERENA` e `73` al tasto (o con `·`/`—`), con codice mostrabile e feedback morbido.
- La radio risponde con `I4RON DE MICHELE. ARIA SERENA. 73, VIOLA. K.`, poi la storia prosegue verso il finale «Aria Serena».

### Diorama vivo e polaroid
- Hotspot nella scena: Briciola (fusa udibili e respiro), radio (crepitio e valvole), stufa (vapore e brace), finestra (neve e luce); la camera si sposta sul punto toccato.
- 5 polaroid collezionabili, una per notte, sbloccate alla fine di ogni notte e consultabili nel nuovo tab del taccuino con illustrazione, didascalia e timbro.
- Nuovi suoni procedurali: fusa di Briciola e burst di statica della radio.

### Progressi e coaching
- Nuova schermata Progressi (da titolo, Stazione aperta e menu): giorni di fila, minuti di oggi, mappa di calore di 28 giorni, padronanza per gruppo, segnali più deboli con «Allenamento da 3 minuti», velocità WPM consigliata applicabile con un tocco, obiettivi morbidi e conteggio di nastri/polaroid/diario.
- Registro attività giornaliero locale (`activity`) e conteggio dei dettati completati.

### Qualità e PWA
- Versione `0.2.0`, service worker aggiornato, README e CHANGELOG rivisti.
- 45 test Vitest in 10 file e 12 test Playwright (6 desktop + 6 mobile); verifiche su dettato, finale giocabile, polaroid, diorama e progressi.

## [0.1.0] — 2026-12-21

Prima uscita della PWA narrativa didattica dedicata al codice Morse.

### Storia e didattica
- Cinque notti alla Stazione Radio Ronciglio (dicembre 1987): *La stazione vuota*, *Il quaderno del guardiano*, *La voce della valle*, *Il segnale nella bufera*, *Alba*.
- Cast originale: Viola, Michele, Bianca, Sandro, Briciola; 10 pagine di taccuino, 24 lezioni in 4 fasi (Ascolta, Riconosci, Scrivi al tasto, Nel messaggio).
- Alfabeto completo A–Z, numeri 0–9, punteggiatura base, procedure radio (SOS, CQ, DE, K, AR, R, AS, TU, 73, QTH, QSL, QRV, I4RON) e parole intere.
- Padronanza 0–5 con ripasso adattivo a intervalli crescenti e sistema di risposte senza penalità.
- Finale unico **Aria Serena** con due epiloghi variabili (padronanza e messaggi decodificati) e tre code finali.

### Stazione aperta
- Ascolto rapido, Tasto libero con decodifica live, QSO guidato in quattro scambi, Sfida del giorno deterministica dalla data, Ripasso adattivo e statistiche.
- Taccuino con diario, tabella di padronanza e avanzamento delle 24 lezioni.

### Grafica e audio
- Kit Blender cartonesco: 16 oggetti, 33 476 triangoli, GLB meshopt 872 kB, materiali PBR procedurali e AO cotto in Cycles.
- Diorama Three.js con lampada/valvole sincronizzate al Morse, leva del tasto, vapore, gatto che respira, neve in finestra, fulmini, stacchi di camera, parallasse, fallback procedurale e recupero WebGL.
- Sei illustrazioni Cycles 1280×720 (+ varianti mobile 960×540) e quattro mappe ambiente; icone PWA e og:image generate da `icon.svg`.
- Audio interamente procedurale: oscillatore Morse con inviluppo, vento/fruscio, tema malinconico con motivo A–R–I–A nascosto, relè e feedback.

### PWA, accessibilità, qualità
- Service worker versionato `punto-linea` con precache dello shell, asset leggeri e riscaldamento background del kit; manifest installabile; offline IT/EN; `localStorage` `puntoLinea.*`.
- Impostazioni: lingua, volume, tono 500–800 Hz, WPM 5–12, Farnsworth, Solo luci, testo grande, tasto a sinistra, riduzione animazioni; tastiera completa.
- 35 test Vitest e 8 test Playwright (desktop + mobile); integrazione portfolio con voce catalogo, `data/catalog.json`, step build in `quality.yml`, generatori icone/backdrop.

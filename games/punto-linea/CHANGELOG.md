# Changelog — PUNTO · LINEA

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

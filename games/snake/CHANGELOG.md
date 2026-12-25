# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-25

### Added

- **Diorama 3D Three.js**: prato a scacchiera 24×24 su isola sospesa con cornice in legno, recinto decorato, alberi, cespugli, funghi, fiori, sassi, lanternino con luce calda, lucciole e ombre morbide (PCF soft, 1024/2048). Il serpente è interpolato tra le celle con corpo e macchie in `InstancedMesh`, testa orientata con inerzia.
- **Kit Blender procedurale** (`blender/build_models.py` → `assets/models/garden_kit.glb`, 16 nodi): testa del serpente con occhi, guance, lingua e germoglio; fragola, mela, ghianda, goccia di miele; roccia muschiata, ceppo, fungo, tre fiori, ciuffo d'erba, cespuglio, albero, lanterna e spiritello. Modelli riproducibili da primitive, senza texture.
- **Renderer 2D di riserva** (`js/render2d.js`) quando WebGL o il GLB non sono disponibili.
- **Qualità grafica** Automatica/Alta/Bassa (e `?q=low|med|high`), con rilevamento SwiftShader e soglie per dispositivo; ombre e DPR scalati di conseguenza.
- **Battle a tempo**: 75 secondi, punteggio CPU in HUD, vittoria allo scadere o schiantando la CPU; nuova icona Chip e risultato dedicato.
- **Ostacoli a 5 livelli**: 5 frutti per livello, layout rigenerato, vittoria al quinto, barra di avanzamento in HUD.
- Nuove icone PWA pastello (SVG + 192/512/maskable/apple-touch) generate da `tools/quality/generate-snake-icons.mjs`.
- Pannelli ridisegnati (impostazioni, skin con anteprima, statistiche con barra XP, classifica), focus trap, `aria-modal`, scorciatoia `M`, tasto Invio per riprovare, riduzione effetti.
- Suite Playwright `tools/quality/e2e/snake.spec.mjs` (desktop e mobile) e 10 nuovi test nel motore (26 totali).
- Manifest e service worker aggiornati: precache di moduli, GLB, Three.js vendorizzato e `BufferGeometryUtils`; funzionamento offline completo anche del renderer 3D.

### Changed

- Il gioco torna in vetrina: da `archived` a `0.2.0` Beta, rimosso dall'elenco archivio del catalogo e aggiunto tra i giochi in evidenza.
- Interfaccia rinnovata: barra superiore a pillola, HUD in vetro, biglietto della sfida giornaliera, schede modalità con tinte dedicate, modali crema/salvia, tema "Giardino di Luce".
- HUD: quarta voce «Velocità» (×) al posto del livello XP; riga modalità con dettagli daily/Ostacoli; chip Battle, Combo, power-up e Blackout.
- Scudo trasformato in cariche persistenti (non scade più col tempo) e accumulabili fino a 2.
- Miele dorato: valore 50 punti una sola volta (prima veniva sommati anche un bonus extra).
- Modalità riviste: Battle ora confronta davvero i punteggi; la CPU parte da una posizione corretta, mangia, segna punti e muore se schianta.
- Ostacoli: i muri non possono coprire serpente, cibo, CPU o il centro; i livelli avanzano mangiando.
- Daily: record e classifica separati dal record di Classica (`daily:AAAA-MM-GG`), giorni diversi tracciati per l'obiettivo Costanza, `Invio`/Riprova rispettano il seme.
- Lettura del layout su telefoni in orizzontale (board a sinistra, comandi a destra) e swipe con Pointer Events.
- Warm-up audio: un solo `AudioContext`, suoni nuovi per livello, sconfitta e scudo; rimosso il fetch delle traduzioni condivise (dizionario locale completo IT/EN).

### Fixed

- Lo scudo non svaniva più dopo pochi istanti per il decadimento del timer.
- La CPU non parte più contro il proprio corpo e non resta ferma.
- Il corpo della CPU è solido per intero (non solo la testa) e la CPU muore se tocca il serpente.
- Miele dorato senza doppio conteggio; annuncio coerente.
- Pannelli aperti dal menu ora tornano al menu alla chiusura; il menu ha il pulsante Impostazioni.
- Il service worker non restituisce più un'icona PNG come fallback per moduli mancanti e include `BufferGeometryUtils.js` (offline completo).

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

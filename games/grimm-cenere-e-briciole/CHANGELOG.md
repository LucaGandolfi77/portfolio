# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [1.0.0] - 2026-12-08

### Added
- Modalità grafiche **2.5D Diorama** e **3D Profonda** in Three.js con 18 modelli `.glb` esportati da Blender e animazioni NLA (`THREE.AnimationMixer`), oltre alla **2D Classica** selezionabile con `V`.
- Lock-on (`Tab` / click medio), Riposte critico dopo deflessione, 3 armi sbloccabili (`Accetta di Cenere`, `Forbici della Sarta`, `Campana di Ferro`) e 3 Reliquie.
- Secondo bioma **La Fornace della Strega** con nemici **Spirito della Brace**, bracieri, bocche di brace, scorciatoia sbloccabile e Boss **La Strega del Forno** a due fasi.
- NPC **Il Taglialegna Cieco** con missione e negozio consumabili (`Polvere di Brace [1]`, `Pietra d'Esca [2]`).
- Esplorazione: 2 **Schegge di Miele** (fino a 5 fiale), casse distruttibili, rovi rallentanti e 3 finali alternativi.
- Musica procedurale adattiva Web Audio, supporto Gamepad, Bestiario, Bussola delle briciole, Minimappa (`M`), Impostazioni (volumi, qualità 3D, IT/EN), 6 Imprese, 3 slot salvataggio, New Game+ e Boss Rush.

## [0.1.0] - 2026-12-06

Prima versione del progetto nel portfolio, ricostruita dal prototipo single-file.

### Added

- Action-RPG Soulslike 2D con radura, corridoio dei rovi, arena del boss e Capanna di Marzapane.
- Combattimento: combo leggera, attacco pesante, schivata con invincibilità, parata con finestra di deflessione, fiale di miele.
- Boss a due fasi (IL GRANDE LUPO NERO) con balzi, morso, ululato ad area e scatti d'ombra.
- Tre tipi di nemici con pattern distinti: segugio d'ombra, marionetta di legno, corvo delle spine.
- Lanterna di Cenere con riposo, potenziamento delle statistiche e lore da raccogliere.
- Briciole come moneta e recupero delle briciole perse alla morte.
- Salvataggio e ripresa in `localStorage` con normalizzazione dei dati.
- Service worker versionato, manifest PWA e precache completo.
- Sprite top-down, illustrazione del titolo e icone renderizzati in Blender (`tools/blender/grimm_assets.py`).
- HUD, barra boss, banner in stile Souls, controlli touch e menu della Lanterna.
- Schermata di vittoria con epilogo.
- Test Node della logica pura (`tests/core.test.mjs`).

### Changed

- UI portata da Tailwind CDN e Google Fonts a CSS locale compilato e font self-hosted.
- Canvas ad alta densità (DPR) per un rendering nitido.
- Alberi ordinati per profondità rispetto al giocatore.
- Assist di mira su touch: l'attacco si orienta verso il nemico più vicino.
- Le collisioni e i limiti del mondo sono nel modulo puro `js/core.js`.

### Fixed

- Il giocatore restava intrappolato nell'arena dopo aver sconfitto il boss.
- Le briciole perse alla morte non venivano salvate e sparivano al reload.
- Il pulsante "Ripara segmenti" selezionava l'ultimo segmento invece di quello rotto o più danneggiato.
- Non c'era modo di selezionare un segmento toccandolo.
- La simulazione continuava dietro i modali (titolo, pausa, Lanterna).
- Il boss HUD non veniva resettato alla riapertura dell'arena.
- Il mute non era persistente.
- Rimossi il manifest inline e le dipendenze CDN: ora ci sono manifest e service worker veri.

# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-29

### Added

- **Bicchiere 3D Blender**: modello procedurale `models/bar.glb` (Blender 5.3.1) con bicchiere, liquido, superficie, anello del limite, ghiaccio, bottiglia, sottobicchiere, lime, jigger e portachiavi LED; render hero e sette thumbnail WebP per le bevande.
- Renderer Three.js locale con liquido proporzionale al BAC, colore mint/ambra/corallo, anello del limite (0.5 o 0.0 g/L), LED di stato, camera orbitabile, tre qualità, pausa fuori schermo e fallback 2D senza WebGL.
- Modello farmacocinetico modulare `js/model.js` con validazione profilo, griglia event-aware da 15 s, picco raffinato, incroci interpolati, `aboveWindows`, limite 0.0/0.5, cap 4 g/L e orizzonte 72 h.
- Timeline migliorata: drag & drop con snap a 5 minuti e linea di drop, tap per aggiungere adesso, preferiti, selezione, zoom, agenda accessibile e form tastiera.
- Bevande personalizzate (nome, ml, ABV), ricerca, categorie, ripeti ultima bevanda, modifica orario inline, duplicazione, eliminazione con Annulla e conferme modali.
- Impostazioni persistenti: limite di riferimento, qualità 3D, riduzione movimento, export/import backup JSON, reset dati.
- Interfaccia Liquid Glass completa con Project Shell, tema chiaro/scuro, aurora, rifrazione SVG, iconografia locale, icone PWA proprie, OG 1200×630 e PWA offline con precache di 35 risorse.
- Internazionalizzazione completa IT/EN con formattazione locale di numeri, ore e date.
- Test Node (modello, storage, i18n, struttura/GLB/PWA) e spec Playwright desktop + mobile con verifica 3D, algoritmi, timeline, backup, fallback WebGL e offline.

### Changed

- `index.html` riscritto come shell semantica (da monolite con CSS/JS inline a moduli ES + `css/app.css`); rimossi `top_buttons.js` e le icone generiche condivise.
- Profilo con validazione inline, barra profilo compatta e blocco minorenni con modale non aggirabile.
- Stima guida più prudente: distingue sotto ora / definitivamente sotto, avvisa sulle bevande programmate e sulla prima finestra sotto il limite.
- Storage migrato a `pf.alcohol-tracker.state` con migrazione automatica da `alcotracker_v2`/`alcotracker_v1` (inclusi preferiti per indice) e sanitizzazione dei dati.
- Service worker riscritto con `BASE`, precache completo (moduli, vendor, GLB, asset, icone, shared) e cleanup limitato al prefisso dell’app.

### Fixed

- Corretto il calcolo/conteggio del tempo di eliminazione: picco e incroci non sono più quantizzati al minuto; il pasto tardivo non altera la curva; le bevande future sono distinte dalle discese già avvenute.
- Corretta la duplicazione “anni anni” nel profilo e aggiornati i titoli dinamici al cambio lingua.
- Eliminati i fallback silenziosi a valori di default non validati, i dati non sanitizzati da localStorage, il doppio conteggio/overflow delle bevande e l’overflow orizzontale su mobile.
- Rimossi `window.confirm`, input non etichettati, bottoni senza `type`, modali senza focus trap e chiavi localStorage fuori convenzione.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

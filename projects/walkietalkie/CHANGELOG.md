# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-28

### Added

- Interfaccia liquid glass completa: scena con modello 3D, control deck, schermo canale/stato/segnale, chat, rete, modali e toast ridisegnati; temi Midnight Glass e Opal Glass.
- Modello 3D procedurale e render generati con Blender 5.3 headless: `models3d/walkietalkie.glb`, 24 frame di turntable, still per riposo/trasmissione/ricezione, hero, immagine Open Graph, icone PWA.
- Turntable interattivo su desktop con trascinamento, frecce da tastiera e rotazione automatica; fallback su still per mobile, `prefers-reduced-motion` e frame non disponibili.
- CTA “Crea canale” e “Unisciti” subito visibili nella schermata iniziale; la modale Canale non è più un passaggio nascosto.
- Namespace PeerJS `wt2-<CODICE>` con retry automatico se l'ID è occupato.
- Timeout di join, gestione `peer-unavailable`/errori di segnalazione, ritorno al form con ID conservato e messaggi dedicati.
- Avviso quando l'host lascia il canale; la mesh fra gli operatori rimasti continua a funzionare.
- VU meter anche per la voce in arrivo, prompt “Tocca per ascoltare” per autoplay bloccato, etichetta chiara del mute altoparlante.
- Impostazioni avanzate con TURN facoltativo (URL, utente, credenziale) oltre a host/porta/TLS.
- Chat con messaggi propri evidenziati, nomi leggibili, orario, svuotamento e reset al cambio canale.
- Traduzione completa EN/IT di guida, stati, errori e impostazioni; gestione focus nelle modali, `aria-label`/`aria-pressed`, frecce del turntable e testi selezionabili.
- Test Node estesi (22 casi) e nuova spec Playwright `tools/quality/e2e/walkietalkie.spec.mjs` con due schede, canale errato, impostazioni, mobile e offline.

### Changed

- Riscrittura di `index.html`, `css/app.css`, `js/ui.js`, `js/main.js`, `js/stage.js` e `js/glass.js`; icone SVG inline al posto delle emoji.
- Rifrazione SVG corretta (mappa di spostamento a metà risoluzione, scala in pixel) e applicata in modo progressivo solo ai pannelli principali su Chromium desktop.
- `AudioEngine` ora sostituisce la sorgente e l'analizzatore in modo atomico, mantenendo la vecchia traccia finché la nuova non è pronta.
- `storage.setSettings` muta l'oggetto impostazioni in place, così `AudioEngine` e la rete restano sincronizzati.
- Service worker, manifest, icone e README aggiornati con GLB, frame e nuovi moduli; versione portata a `0.2.0`.

### Fixed

- La pagina iniziale non sembra più bloccata: niente modale nascosta come unico accesso e PTT disabilitato spiegato chiaramente.
- Il join a un canale inesistente non resta più su “Connessione…” senza feedback.
- Il cambio dispositivo audio non scollega più il nuovo analizzatore dal VU meter e ferma correttamente la vecchia traccia.
- Echo, riduzione rumore, guadagno automatico e dispositivo vengono applicati anche a sessione attiva, sostituendo la traccia su tutti i sender WebRTC.
- Gli errori della chiamata audio non chiudono più il canale dati/chat.
- Il PTT da tastiera non parte con modali aperte o mentre si scrive in un campo.
- `Switch` dello stato TX/RX coerente con più operatori e testo “Ricezione da …” senza duplicazioni.
- La cronologia chat non si mescola più tra canali diversi.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

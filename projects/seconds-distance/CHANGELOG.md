# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-29

### Added

- Restyle completo **Liquid Glass**: Project Shell condivisa, temi Midnight/Opal, sfondo aurora con grana, pannelli in vetro con bordo prismatico, sheen al puntatore e rifrazione SVG progressiva su Chromium desktop.
- Hero “orbita del tempo”: grande risultato tabulare in vetro con anello/orbite SVG, stati leggibili (countdown, intervallo, obiettivo superato, nel passato), selettore unità a capsula (secondi/minuti/ore/giorni/settimane) e pulsante Live con dot animato.
- Internazionalizzazione completa **EN/IT** sincronizzata con la Project Shell, con formattazione locale di numeri e date (`Intl`) e nessun font esterno o CDN.
- Logica pura in `js/time-logic.js` (parsing `datetime-local`, preset di calendario, Capodanno, unità, breakdown, pianeti, unità curiose, persistenza validata) e controller DOM in `js/app.js` senza `innerHTML`.
- Persistenza leggera in `pf.seconds-distance.state` (unità, modalità Live/intervallo, date e target) con validazione robusta.
- Icone PWA 192/512/maskable, `apple-touch-icon` 180 e immagine Open Graph 1200×630 generate con `tools/make_icons.py`; nuova `icon.svg` con orbita e anello in vetro.
- Test Node (logica, i18n, struttura/asset/PWA) e spec Playwright `tools/quality/e2e/seconds-distance.spec.mjs` per desktop e mobile.

### Changed

- `index.html` riscritto come shell semantica + `css/app.css` + moduli ES in `js/`; rimossi CSS/JS inline, font Google, header `top_buttons.js` ed emoji come icone.
- Layout desktop a due colonne con hero sticky e pannelli “Due momenti”, “Nel dettaglio”, “Intorno al Sole” e “Fatto di”; su mobile colonna singola con input impilati.
- Service worker riscritto: `BASE` con `new URL('./', self.location.href)`, network-first con fallback cache, precache di shell, CSS, moduli, `_shared`, icone e OG, cleanup delle cache versionate.
- Manifest aggiornato con nome, descrizione, `lang`, colori coerenti e icone proprie al posto delle icone generiche del portfolio.
- Input `datetime-local` in vetro, chip e target ≥ 44 px, input 16 px su mobile, `user-select` riattivato per copiare i valori.

### Fixed

- Preset di inizio corretti: `− 1 ora`, `− 1 giorno`, `− 1 settimana`, `− 1 anno`, `− 10 anni` usano aritmetica di calendario reale (prima `parseInt` li riduceva quasi tutti a −1 ora).
- Modalità Live coerente: mentre è attiva il campo Start mostra “Now” in sola lettura e si aggiorna; spegnendola viene salvato l’istante corrente (arrotondato al minuto mostrato) invece di un valore stantio.
- Preset finali `+ 10 s` e `+ 1 min` mantengono la precisione al secondo anche con input al minuto; **New Year** punta sempre al prossimo 1° gennaio successivo.
- Singolare/plurale delle unità corretto (prima confrontava un numero con una stringa) e formattazione senza notazione scientifica nell’hero.
- Rimossi `innerHTML` dalle righe, il blocco di copia (`user-select:none`), il vecchio header fisso e i problemi di overflow mobile; aggiunti `h1` statico, canonical, meta OG, skip link e focus visibile.
- Rimossi i 2 problemi storici di `seconds-distance` dalla baseline audit.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

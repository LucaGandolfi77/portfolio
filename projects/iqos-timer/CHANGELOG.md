# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-29

### Added

- Restyle completo **Liquid Glass**: Project Shell condivisa, temi Midnight/Opal, sfondo aurora con grana, pannelli in vetro con bordo prismatico, sheen al puntatore e rifrazione SVG progressiva su Chromium desktop.
- Countdown ring in vetro con gradiente ciano→viola→oro, stati leggibili (in attesa / ci siamo quasi / slot in corso), statistiche, griglia slot con stati fatto/attuale/saltato/in arrivo, storico di oggi con modifica/eliminazione e grafico 7 giorni.
- Internazionalizzazione completa **EN/IT** sincronizzata con la Project Shell; nessun font esterno o CDN.
- Logica pura in `js/timer-logic.js` (slot, finestre oltre mezzanotte, tolleranza, scelta slot, statistiche, migrazione e validazione backup) e controller DOM in `js/app.js` senza `innerHTML`.
- Modali accessibili in vetro (impostazioni, modifica, conferma cancellazione) con `role="dialog"`, focus trap, Esc, click sullo sfondo e ripristino del focus; toast con `aria-live` e azione Undo.
- Backup JSON esportato come `iqos-timer-backup-YYYY-MM-DD.json` e import validato/sanificato con anteprima di errore dedicata; Undo anche su import.
- Icone PWA 192/512/maskable, `apple-touch-icon` 180 e immagine Open Graph 1200×630 generate con `tools/make_icons.py`; `icon.svg` ridisegnata.
- Test Node (logica, i18n, struttura/asset/PWA) e spec Playwright `tools/quality/e2e/iqos-timer.spec.mjs` per desktop e mobile.

### Changed

- `index.html` riscritto come shell semantica + `css/app.css` + moduli ES in `js/`; rimossi CSS/JS inline, font Google ed emoji come icone.
- Service worker: `BASE` calcolato con `new URL('./', self.location.href)` (prima cercava `iqos_timer_sw.js`), precache di shell, CSS, moduli, shared, icone e OG, network-first con fallback cache e cleanup delle cache versionate.
- Manifest aggiornato con icone PNG any/maskable, `start_url`/`scope`, colori e descrizione; tema gestito dalla Project Shell (rimosso il vecchio toggle locale).
- Migrazione automatica dai vecchi salvataggi `iqos_v2` / `iqosHistory` verso `pf.iqos.state`.
- Target touch ≥ 44 px, input a 16 px su mobile, safe-area, skip link, `h1`, canonical e meta description.

### Fixed

- Dopo uno slot mancato il prossimo slot salta correttamente al successivo (anche con finestre oltre mezzanotte) invece di restare sullo slot passato.
- La scelta dello slot per una registrazione salta gli slot già usati e quelli fuori tolleranza; quando tutti gli slot sono stati registrati viene mostrato un avviso invece di duplicare uno slot.
- La soglia `ok` usa la tolleranza configurata (non più i 5 minuti hardcoded) e i doppi utilizzi sullo stesso slot sono evitati.
- Progresso dell'anello coerente anche quando gli slot attraversano la mezzanotte o cambia il giorno.
- Dedupe delle notifiche persistente (`lastNotifiedSlot`), permesso richiesto solo al salvataggio, messaggi chiari per permesso negato o API non supportata.
- `AudioContext` singolo, creato/ripreso al gesto utente e chiuso a `pagehide`.
- Rimossi XSS da `innerHTML` su storico/modali, blocco dello zoom (`user-scalable=no`), handler inline e vecchio nome file export `../iqos-timer-backup.json`.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

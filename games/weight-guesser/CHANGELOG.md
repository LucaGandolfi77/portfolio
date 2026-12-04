# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [1.0.0] - 2026-12-04

### Added

- Rebrand completo del prototipo “weight-guesser”: da indovinare il peso delle celebrità a **Peso Massimo — Il Gabinetto dei Pesi Impossibili**.
- 29 oggetti curiosi con peso, intervallo di pesatura, materiale, epoca, indizio e storia bilingue IT/EN.
- 6 modalità: Banco di Barker, La Filastrocca, L’Equilibrio, Precisione Infinita, Il Duello, Pesatura del Giorno.
- Museo delle Curiosità con collezione, dettagli, 9 medaglie e registro delle statistiche.
- Slider logaritmico adattivo, precisione percentuale, serie con moltiplicatore, punteggi e gradi del biglietto.
- Biglietto Canvas 2D condivisibile con Web Share API, download PNG e testo negli appunti.
- PWA offline: manifest, icona 1024, service worker versionato, pagina offline, install prompt e screenshot.
- Fondali, 29 sprite trasparenti e icona pre-renderizzati con Blender 5.3 (low-poly vittoriano).
- Audio generativo Web Audio: carillon, tick della bilancia, campanella, timbro e applausi; controllo on/off persistente.
- Supporto bilingue italiano/inglese per interfaccia, oggetti e biglietti.
- Accessibilità: slider nativo, focus visibile, aria-live, navigazione da tastiera, rispetto di `prefers-reduced-motion`.
- Test Node per dati, motore, salvataggi, asset e service worker.

### Changed

- Sostituita la lista di celebrità con un catalogo originale di oggetti impossibili, evitando body-shaming e dati non verificabili.
- Intervallo di pesatura per oggetto: niente più slider 1–100 kg che taglia fuori gli oggetti più pesanti.
- Grafica completamente rifatta: palette ottone/cremisi/crema, tipografia Fraunces + Oswald + Work Sans, fondali e sprite Blender.

### Fixed

- Corretto il bug del prototipo in cui oggetti più pesanti del massimo dello slider non erano giocabili.
- Gestione robusta di `localStorage` assente o pieno: il gioco continua in memoria.
- Cache del service worker isolata con namespace `weight-guesser--1.0.0--<build>` e prefisso `pm-`.

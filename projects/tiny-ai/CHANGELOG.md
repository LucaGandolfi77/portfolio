# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-06

### Added

- Modelli Transformers.js: LFM 3 1.7B, Granite 4.0 350M e 1B, MNN Pocket 0.3B.
- Modelli WebLLM: LFM 2.5 350M e 1.2B, Qwen 3.5 0.8B e 2B, Gemma 4 E2B.
- Streaming dei token anche per i modelli locali (Transformers.js e WebLLM) e pulsante Stop che interrompe davvero la generazione.
- Pannello conversazioni a cassetto su telefono (prima era nascosto e non raggiungibile).
- Tema chiaro/scuro che segue le preferenze di sistema, stati di focus visibili, focus trap in dialog e impostazioni, alternative per `backdrop-filter` non supportato, `prefers-reduced-motion`, `prefers-reduced-transparency` e `prefers-contrast`.

### Changed

- Nuovo aspetto liquid glass: pannelli traslucidi con sfocatura, bordi luminosi, riflessi, sfondo con aloni animati, transizioni su hover, pressione e focus.
- Librerie CDN con versione fissata (Transformers.js 4.3.2, WebLLM 0.2.89) e messe in cache dal service worker per l'uso offline.
- Catalogo OpenRouter aggiornato ai modelli gratuiti attuali (LFM 3 1.7B, Gemma 4 26B e 31B, Nemotron 3 Nano); modello predefinito SmolLM2 135M.
- Stringhe di stato ed errori tradotte in EN/IT; gli errori non vengono più salvati nella chat.
- Lo zoom della pagina non è più bloccato e il testo della chat si può selezionare.

### Fixed

- I modelli TinyStories (gpt_neo) venivano rifiutati da un controllo errato: ora funzionano.
- Prompt di sistema e temperatura venivano ignorati dai backend locali.
- Il filtro di rifrazione era condiviso tra i pannelli e l'ultima mappa sovrascriveva le altre; ora ogni pannello ha il suo filtro, disattivato su telefono e con movimento ridotto.
- Tutti gli ID OpenRouter del catalogo non esistevano più.
- Tema chiaro illeggibile.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

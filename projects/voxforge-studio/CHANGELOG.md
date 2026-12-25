# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [1.1.0] - 2026-12-22

### Added

- Normalizzazione del testo italiano: date, orari, importi in euro, abbreviazioni, numeri romani.
- Riconoscimento della lingua al caricamento: un libro italiano passa da Kokoro (solo inglese nel browser) a una voce italiana.
- Voce italiana Paola (Piper, 22 kHz), ora predefinita per i testi italiani; Riccardo resta disponibile.
- "Leggi subito": ascolto immediato con le voci già installate sul dispositivo, con pausa, ripresa e scelta della voce. Nessun download e nessun MP3; le voci remote sono escluse.
- Avviso sui diritti d'uso dei libri e sul DRM; il testo resta sul dispositivo.
- Cache del runtime ONNX e del fonemizzatore Piper per l'uso offline dopo il primo utilizzo.
- Analisi completa in `docs/ANALISI-AUDIO.md`.

### Fixed

- Tutte le voci Piper fallivano con "no available backend found" (404 da cdnjs): ora l'onnxruntime incluso carica il proprio wasm.
- Uso offline: i file grandi del runtime non entravano nella cache del service worker, ora vi restano dopo il primo utilizzo.
- Cambiare voce Piper usava ancora il primo modello caricato.
- Il trattino "–" veniva letto come la parola inglese "to".
- Virgole isolate nei dialoghi ("Ancora? — rispose lei").
- Lingua riconosciuta anche nei testi brevi.
- Sillabazione a fine riga nei PDF con lettere accentate.
- L'indice degli EPUB veniva letto come primo capitolo.
- Intestazioni e piè di pagina ripetuti nei PDF venivano letti a ogni pagina.
- Nomi dei file scaricati con lettere accentate ("citta", non "citt-").

## [1.0.0] - 2026-12-03

### Added

- PWA stabile per la sintesi vocale neurale locale con Kokoro-82M e Piper VITS.
- Conversione di PDF, EPUB, Markdown e testo in MP3 a più bitrate.
- Export singolo e batch ZIP, voci multilingua e controlli di velocità.
- Elaborazione interamente on-device, con WebGPU/WASM e fallback.
- Manifest, service worker e icone installabili.

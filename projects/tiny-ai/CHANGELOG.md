# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-29

### Added

- Catalogo Transformers.js aggiornato: `FunctionGemma 270M`, `Qwen 2.5 0.5B Instruct`, `LFM3 1.7B`, `Qwen3 0.6B (OPT)`, `Gemma 3 1B GQA`.
- Catalogo WebLLM aggiornato con VRAM reale e requisiti: `Qwen 3.5 0.8B/2B/4B`, `Gemma 4 E2B`, `SmolLM3 3B`, `LFM 2.5 1.2B`.
- Scoperta dinamica dei modelli gratuiti testo OpenRouter con fallback verificato.
- Rilevamento adapter WebGPU e `shader-f16`; filtro modelli consapevole del backend.
- Streaming token e interruzione per tutti i backend, incluso il server locale.
- Backend server locale configurabile (Ollama `/api/chat` o OpenAI-compatibile `/v1/chat/completions`).
- Script live `scripts/verify-models.mjs` per ricontrollare catalogo HF, WebLLM e OpenRouter.
- 24 test offline su catalogo, metadati, capability, verifica e struttura.

### Changed

- Librerie fissate: `@huggingface/transformers@4.4.0`, `@mlc-ai/web-llm@0.2.89`.
- Default su `SmolLM2 135M GQA` (instruct, WASM-friendly); `Qwen3 4B` e i modelli pesanti solo WebGPU.
- System prompt, temperatura e max token applicati anche ai backend locali.
- Rimossi il finto backend WebSocket WebLLM e i modelli non instruct/multimodali incompatibili.
- Documentazione e versione riallineate a `0.2.0`.

### Fixed

- Primo messaggio non più destinato a fallire: rimossi TinyStories e il blocco errato su `gpt_neo`.
- Rimossi il dtype inesistente `q8f16` e l'ordine dtype sbagliato su WebGPU.
- Modelli WebLLM non più abilitati senza WebGPU o senza `shader-f16`.
- Verifica OpenRouter senza crash, con controllo ID live e chiave API.
- Verifica WebLLM contro la configurazione della versione realmente caricata.
- Gestione errori SSE/NDJSON, annullamento generazione e cambio modello.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

# 🤖 Tiny AI

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Chat con modelli linguistici piccoli che girano **davvero nel browser**: Transformers.js (ONNX, WebGPU → WASM), WebLLM, OpenRouter e un server locale opzionale Ollama/OpenAI-compatibile. Interfaccia liquid glass, EN/IT, PWA offline, nessun dato inviato a terzi tranne le chiamate esplicite all'API cloud o al server configurato.

## Verifica modelli (2026-12-29)

Catalogo controllato contro Hugging Face API (`/api/models/{id}`, `config.json`, `tokenizer_config.json`, `/tree/main/onnx`), `@mlc-ai/web-llm` `v0.2.89` e OpenRouter `/api/v1/models`:

- ✅ **14 modelli Transformers.js** con pesi ONNX e chat template verificati per i dtype dichiarati (`q4f16`, `q4`, `fp16`). Libreria fissata a `@huggingface/transformers@4.4.0`.
- ✅ **15 modelli WebLLM** verificati contro `prebuiltAppConfig` di `web-llm@0.2.89`, con VRAM minima e requisiti (`shader-f16`) reali.
- ❌ Rimossi `TinyStories-1M/3M` (non instruct, erano il default rotto e bloccati dal backend), il duplicato `SmolLM2-135M-Instruct-ONNX` e `Qwen3.5-2B-ONNX` (export multimodale, non pipeline testo).
- ❌ Rimossi i 6 ID OpenRouter `:free` non più disponibili; i modelli gratuiti testo vengono scoperti a runtime da `/models` con fallback verificato.
- ✅ Aggiunti `FunctionGemma 270M`, `Qwen 2.5 0.5B Instruct`, `LFM3 1.7B`, `Qwen3 0.6B (OPT)`, `Gemma 3 1B GQA`; su WebLLM `Qwen 3.5 0.8B/2B/4B`, `Gemma 4 E2B`, `SmolLM3 3B`, `LFM 2.5 1.2B`.
- ✅ Default: `SmolLM2 135M GQA`, instruct e utilizzabile via WASM; `Qwen3 4B` e gli altri modelli pesanti sono marcati WebGPU-only.
- Il pulsante **Verifica modelli** controlla file ONNX e chat template reali, configurazione WebLLM della versione fissata, catalogo OpenRouter e chiave API.

## Funzionalità
- **Capability detection reale**: WebGPU, `shader-f16`, WebNN, WASM, RAM e core; filtro consapevole del backend (WebLLM richiede WebGPU, i modelli WebGPU-only restano disabilitati su WASM).
- **Chat multiple** persistite con titolo automatico, eliminazione e reset.
- **System prompt + preset** (Bilanciato/Creativo/Preciso/Codice), temperatura e max token applicati a tutti i backend.
- **Streaming token** con interruzione (Stop) per Transformers.js, WebLLM, OpenRouter e server locale.
- **Markdown sicuro** con code block e copy, escape HTML, nessuna libreria esterna.
- **Liquid glass**: layer CSS universale + rifrazione SVG solo Chromium (feature detection).
- **Server locale opzionale** (checkbox "Avanzate"): endpoint Ollama (`/api/chat`, default `http://127.0.0.1:11434/api/chat`) o OpenAI-compatibile (`/v1/chat/completions`). Per Ollama da browser: `OLLAMA_ORIGINS='https://lucagandolfi77.github.io' ollama serve`.
- Gestione cache modelli con dialog accessibile (no `confirm()`).

## Architettura

```
tiny-ai/
├── index.html · css/app.css · manifest · icon.svg · icons/ · sw.js
├── js/
│   ├── config.js     modelli verificati, librerie fissate, backend, preset, EN/IT
│   ├── i18n.js · storage.js · capabilities.js · verify.js · markdown.js · glass.js
│   ├── backends/{transformers,webllm,openrouter,local}.js
│   ├── ui.js · main.js
├── scripts/verify-models.mjs
└── tests/logic-test.mjs
```

## Test

```bash
node projects/tiny-ai/tests/logic-test.mjs
node projects/tiny-ai/scripts/verify-models.mjs
```

24 test offline su catalogo, metadati, capability, filtri WebGPU/`shader-f16`, verifiche, storage, markdown e struttura. `verify-models.mjs` esegue la verifica live di tutti i modelli e della lista gratuita OpenRouter; lo smoke test del percorso WASM è stato eseguito in Chromium headless con `SmolLM2 135M GQA`.

## Fonti
- [Hugging Face API](https://huggingface.co/docs/hub/api) · [Transformers.js](https://huggingface.co/docs/transformers.js)
- [WebLLM prebuiltAppConfig v0.2.89](https://github.com/mlc-ai/web-llm/blob/v0.2.89/src/config.ts)
- [OpenRouter API](https://openrouter.ai/docs)

## Registro catalogo
`assets/js/projects-data.js` — id `tiny-local-ai`, badge "Local AI", icona 🤖.

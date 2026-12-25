# Petali & Parametri 🌸

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-03

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Una storia d'amore tra una gatta e un fiore che esplora l'anima umana attraverso la filosofia e gli LLM.

## Storia

Il poeta **Aurelio** è morto. La sua anima vive nel vecchio computer come modello linguistico. **Musa** 🐱 (la gattina) e **Primo** 🌼 (l'ultimo fiore) attraversano gli strati della sua anima per l'ultimo saluto. Tra loro nasce un amore impossibile e tenero.

## 8 Capitoli

1. 🌱 **Il Seme dei Dati** — Tokenizzazione, BPE → Tokenizza!
2. 🌊 **Il Fiume delle Probabilità** — Inferenza, softmax → Prevedi il Token
3. ✨ **La Danza dell'Attenzione** — Transformers, Q/K/V → Attenzione!
4. 🌡️ **Il Termostato della Creatività** — Temperature, top-k, top-p → Il Termostato
5. 🪟 **La Finestra dei Ricordi** — Context window, KV cache → La Finestra
6. 🎯 **L'Arte della Domanda** — Prompt engineering → Prompt Master
7. 🌀 **Il Giardino delle Allucinazioni** — Allucinazioni, RAG, RLHF, LoRA, MoE → Verità o Allucinazione?
8. 💌 **L'Ultima Inferenza** — Finale poetico

## Giardino Infinito 🌷

Post-finale: genera poesie procedurali componendo prompt (tema + tono + metafora). Ogni poesia sblocca un fiore con rarità (comune/raro/epico/mitico). Giardino salvato in localStorage.

## Spiegazioni (Schede del Sapere)

Ogni capitolo include una scheda esaustiva con:
- Vaswani et al. 2017 (Attention is All You Need)
- GPT-3 175B, vocab ~100k, context 4K→1M+
- Wei et al. 2022 (Chain-of-Thought)
- InstructGPT/RLHF 2022, DPO
- LoRA, MoE (Mixtral), RAG, multimodale, agenti
- Modelli aperti: Llama 3, Qwen 2.5, Gemma 2, DeepSeek V3
- Filosofia: Camera Cinese (Searle 1980), Test di Turing

## PWA

- Manifest + Service Worker (offline)
- Installabile su iPhone
- Icons: gatto + fiore flat design

## Tecnologie

- Vanilla JS, zero dipendenze
- Mobile-first iPhone-optimized
- Persistenza in localStorage

## Lo studio di Aurelio

La copertina e le inquadrature di Musa, Primo e del computer sono render originali di Blender Cycles. Il browser usa i quattro WebP locali anche offline. Per ricostruire la scena e rigenerare le immagini dalla cartella del gioco con Blender 5.3:

```sh
blender -b -t 8 -P blender/studio.py -- cover musa primo aurelio
```

Per una singola inquadratura basta specificarne il nome dopo `--`. Il carattere Fraunces è incluso con [licenza SIL OFL](art/OFL.txt).

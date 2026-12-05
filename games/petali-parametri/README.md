# Petali & Parametri 🌸

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-05

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Una storia d'amore tra una gatta e un fiore per scoprire come funzionano gli LLM. In **italiano e inglese**.

*A love story between a cat and a flower about how LLMs work. Italian and English.*

## Contenuto

8 capitoli, ognuno con dialogo, minigioco e Scheda del Sapere (pulsante 📚, con link alle fonti):

1. 🌱 Tokenizzazione — fondi le coppie con un vero BPE
2. 🌊 Inferenza e softmax — prevedi il token
3. ✨ Attention — a quale parola guardare
4. 🌡️ Temperatura e top-p — softmax calcolata davvero
5. 🪟 Context window — cosa tenere nel budget
6. 🎯 Prompt engineering
7. 🌀 Allucinazioni, RAG, RLHF, LoRA, MoE — vero o falso
8. 💌 L'ultima inferenza

Dopo il finale: **Giardino Infinito**, poesie procedurali salvate in `localStorage`.

La fotografia del settore è di **inizio 2025** e i punteggi dei minigiochi sono didattici.

## Lingua

Pulsante IT/EN in ogni schermata. Scelta salvata in `pp_lang`; al primo avvio si usa la lingua del browser; `?lang=en` o `?lang=it` la forzano. Ogni testo è una coppia `T(italiano, inglese)`.

## Grafica

Gli sprite in `assets/` sono generati con Blender (da rilanciare dalla radice del repo, richiede `cwebp`):

```bash
blender -b --factory-startup -P games/petali-parametri/blender/build_assets.py
```

## Test

```bash
node scripts/run-tests.mjs games/petali-parametri
```

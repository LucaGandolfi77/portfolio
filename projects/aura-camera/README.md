# Aura Camera

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-04

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

PWA mobile: rileva le persone dalla fotocamera, disegna un alone luminoso attorno alla sagoma e le porta su uno sfondo blu notte con fasci aurora.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/aura-camera/>

## Come funziona

1. `getUserMedia` (camera posteriore o frontale, quest'ultima specchiata).
2. MediaPipe `ImageSegmenter` con il modello *selfie segmenter* (GPU, ripiego CPU).
3. `js/mask.js` ammorbidisce la maschera e la media nel tempo.
4. `js/renderer.js` (WebGL) sfoca la maschera in due livelli e compone aurora, alone, persona e puntini LED. Non usa `ctx.filter`, che su Safari iOS non è disponibile.

Il bundle e il WASM di MediaPipe sono quelli di `projects/vision-lab`; il modello `.tflite` si scarica da Google al primo avvio e resta in cache. Nessun fotogramma lascia il dispositivo.

Il modello è addestrato per soggetti vicini: persone lontane o gruppi numerosi vengono riconosciuti peggio.

## Sviluppo

```bash
python3 -m http.server 8080
node --test projects/aura-camera/tests/*.test.mjs
```

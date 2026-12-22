# Nebbia e Reperti — indagini scientifiche a Milano

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-22

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

> Titolo di lavoro. La cartella e l'id restano `csi-milano` finché il titolo non è scelto.

Gioco d'indagine originale. Sei l'ispettore Ricci del **Nucleo Tracce**, un'unità scientifica inventata con sede in via Ciovasso.
Con la commissaria Ada Brivio, il chimico Teo Sangalli e la vice ispettrice Nives Colombo risolvi quattro casi in quattro
quartieri e quattro climi di Milano. Un filo leggero li lega: qualcuno sta piantando prove false.

## Come si gioca

1. **Scena** — gira intorno al set 3D (trascina, pizzica o rotella) e tocca i punti per esaminare. Non tutto è un reperto.
2. **Reperti** — porta i reperti in laboratorio: ogni analisi è una piccola attività (spolverare un'impronta, misurare una suola,
   sviluppare una cromatografia, trovare la temperatura giusta per il vetro…).
3. **Colloqui** — ascolta i presenti. Se un fatto smentisce una dichiarazione, **contestala**: chi mente cede e aggiunge un fatto.
4. **Lavagna** — linea del tempo e fatti accertati.
5. **Accusa** — un colpevole e tre pilastri: presenza, mezzo, tempo. Un'accusa che non regge costa credibilità.

Il caso 1 contiene il tutorial. Difficoltà: *facile* (suggerimenti gratuiti, errori spiegati), *normale*, *difficile*.
Tutto è giocabile anche in vista pianta 2D (Impostazioni → Qualità).

## Realismo

I metodi esistono davvero, semplificati: tempi compressi, impronte confrontate su poche minuzie, ecc. Le semplificazioni sono
elencate nel gioco (scheda Reperti → Note di laboratorio) e in `js/strings.js` (`LAB_NOTES`). Nessuna violenza esplicita.
Luoghi, persone e attività sono inventati; sono reali solo vie e quartieri.

## Struttura

| Percorso | Contenuto |
|---|---|
| `js/engine.js`, `js/labs.js` | regole pure (niente DOM) |
| `js/cases/*.js` | i casi, come dati; `epilogue.js` per il finale |
| `js/validator.js` | prova che ogni caso è risolvibile, giusto e senza vicoli ciechi |
| `js/main.js`, `js/lab-ui.js`, `js/scene3d.js`, `js/scene2d.js`, `js/audio.js` | interfaccia, laboratorio, rendering, suono |
| `blender/` | script headless che generano `models/`, `art/` e `icons/` |
| `test/` | test unitari, validazione e risoluzione automatica di tutti i casi |
| `tools/playthrough.mjs` | gioca tutti i casi in un browser vero (desktop e telefono) |
| `docs/` | audit della 0.1.0 e design |

## Comandi

```bash
for t in games/csi-milano/test/*.test.mjs; do node --test "$t"; done
games/csi-milano/blender/build_all.sh      # rigenera modelli, ritratti, key art e icone (provato con Blender 5.3)
node games/csi-milano/tools/sw-assets.mjs  # aggiorna la lista dei file offline del service worker
PLAYWRIGHT=…/node_modules/playwright node games/csi-milano/tools/playthrough.mjs --shots /tmp/shots
```

## Salvataggi

Chiave `csi-milano.nebbia.v1`. I progressi della 0.1.0 (`csi-milano.save.v2`) non vengono importati: i casi sono tutti nuovi.

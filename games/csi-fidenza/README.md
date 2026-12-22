# Voci di Nebbia — indagini scientifiche a Fidenza

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-22

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

*Titolo di lavoro. La cartella resta `games/csi-fidenza/` finché non si sceglie il titolo definitivo (vedi `docs/DESIGN.md`).*

Un giallo di provincia originale in quattro casi. Agnese, biologa forense, torna a
Fidenza dopo dodici anni con un furgone-laboratorio, l'ispettore Corrado e Tecla,
volontaria in pensione con la lente sempre in tasca. In un paese dove tutti si
conoscono, le voci arrivano prima delle prove: il gioco è **«si dice» contro «si prova»**.

## Come si gioca

- **Ore**: ogni sopralluogo, analisi o domanda costa tempo. Se finisce, c'è una sola proroga.
- **Sopralluogo**: tocca i punti nella scena 3D per raccogliere campioni e fatti.
- **Laboratorio**: confronto di battistrada e impronte, microscopio, cromatografia,
  luce radente. Ogni analisi ha una scheda «Come funziona davvero».
- **Persone e fiducia**: puoi chiedere con garbo, in modo diretto, mettendo davanti
  una prova o ripetendo una voce. Chi si offende si chiude; si riapre davanti a un fatto.
- **Voci**: ogni voce va nel quaderno con un punto interrogativo. Le prove la confermano
  o la smentiscono. Ripetere voci in giro fa crescere il chiacchiericcio e alcune prove
  fragili spariscono.
- **Bacheca**: per accusare servono il colpevole e un fatto per *Come*, *Occasione* e
  *Perché*. Un'accusa sbagliata segna un innocente e costa credibilità alla squadra.
- **Memoria del paese**: chi hai trattato bene (o male) se lo ricorda nei casi dopo.

## I casi

1. **La forma che manca** (autunno, tutorial) — forme di formaggio sparite da una piccola latteria.
2. **Lettere alle violette** (inverno) — la cassetta della raccolta di Natale sparisce sotto i portici.
3. **Fienile d'agosto** (estate) — un fienile brucia la notte prima di Ferragosto.
4. **Nebbia sulla Via Emilia** (novembre, finale) — un ciclista urtato nella nebbia, una cartella sparita.

Un filo leggero lega i quattro casi: lettere anonime in stampatello che danno sempre la
colpa a chi viene da fuori. Il finale cambia con la credibilità della squadra e con gli
innocenti accusati.

Tre livelli di difficoltà (suggerimenti gratuiti, a tempo, assenti), italiano e inglese,
salvataggio automatico, impostazioni di volume, qualità grafica, movimento ridotto e
velocità del testo.

## Originalità e luoghi

Persone, attività, associazioni, aziende e fatti sono **inventati**. Fidenza fa da sfondo
(portici, piazza, Via Emilia, nebbia, campagna verso lo Stirone): nessun crimine avviene
in luoghi reali riconoscibili e nessuna persona reale è coinvolta. Le analisi forensi sono
semplificate e ogni semplificazione è dichiarata nel gioco.

## Struttura

- `js/engine/` — motore puro (indagine, campagna, salvataggi) e **validatore**, che per
  ogni caso dimostra: risolvibile a ogni difficoltà, nessun vicolo cieco, nessuna
  contraddizione tra prove e voci, soluzione unica, testi in due lingue.
- `js/cases/` — i casi come dati.
- `js/render/world.js` — scene three.js; `js/ui/lab.js` — attività di laboratorio.
- `blender/` — script Blender headless che generano scene e personaggi
  (`blender -b --factory-startup -P blender/scenes.py -- /tmp/grezzi`, poi lo stesso con `people.py`).
- `tools/pack-models.mjs` — comprime i GLB grezzi in `assets/models/` con gltfpack
  (da 2,35 a 0,76 MB). Nel gioco li legge `vendor/meshopt_decoder.module.js` (meshoptimizer, MIT, 25 KB).
- `tools/validate-cases.mjs` e `test/engine.test.mjs` — validazione e test
  (`node games/csi-fidenza/tools/validate-cases.mjs`).
- Musica ed effetti sono generati nel browser (WebAudio).

## Salvataggi

La riscrittura usa un nuovo salvataggio (`csi-fidenza.voci.v1`). Dal vecchio gioco si
conserva solo l'impostazione dell'audio: le partite della versione 0.1.0 non sono compatibili.

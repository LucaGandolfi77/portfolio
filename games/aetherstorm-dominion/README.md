# Aetherstorm: La Tessitrice di Tempeste

<!-- versioning:start -->
**Versione:** `1.0.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-22

## Stato del progetto

Il gioco è completo e giocabile dall'inizio alla fine; resta in beta finché non è stato provato su telefoni reali.

## Versione corrente

`1.0.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Difendi l'ultimo Faro delle Scogliere Sospese **disegnando la tempesta**: trascini
parafulmini di rame sull'isola, il fulmine li collega da solo, tre fili chiusi
formano una **Gabbia**. Ogni spostamento spegne i fili per un attimo ma atterra
con un **Tuono**. Gioco originale in 3D, pensato per il telefono, PWA offline,
italiano e inglese.

## Come si gioca

| Gesto | Effetto |
|---|---|
| Trascina un parafulmine | Lo sposta; all'atterraggio fa un Tuono ad area |
| Tocca un punto vuoto | Colpo di fulmine (3 Carica) |
| Tieni premuto un parafulmine | Sovraccarico: fili doppi per 4 s (2 Carica) |
| Spazio / Esc | Pausa (desktop) |

La **Calma** del Faro mette a terra il fulmine: niente parafulmini né fili vicino
alla torre, quindi la difesa va portata verso la minaccia. I boss si fermano al
bordo della Calma e assediano il Faro finché non li abbatti.

## Contenuti

- Campagna di 12 notti su 4 isole, tutorial guidato nella prima notte.
- 7 tipi di nemico con comportamenti diversi e 3 boss (Campana Muta, Serpe di
  Marea, Silenziatore).
- 13 Glifi da scegliere tra le ondate, Bottega con potenziamenti permanenti.
- Difficoltà Brezza, Vento, Tempesta, Maelstrom; Notte Lunga infinita e
  Burrasca del giorno con seme giornaliero.
- Diario della guardiana, finale, musica e suoni sintetizzati, qualità grafica
  regolabile e movimento ridotto.

## Struttura

```
js/sim.js      simulazione pura a passo fisso (30 Hz) con seed, nessun DOM
js/data.js     regole, nemici, Glifi, notti, Bottega
js/bots.js     giocatori automatici (test di bilanciamento e sfondo del menu)
js/render.js   vista Three.js (legge lo stato, non lo modifica)
js/input.js    gesti → azioni   js/audio.js  WebAudio   js/save.js  salvataggi
models/        GLB generati da blender/build_models.py
tests/         node --test: regole, salvataggi, bot su tutta la campagna
```

Nessuna build: Three.js r160 viene da `games/_vendor/`, la lingua da `games/_kit/i18n.js`.

```bash
node --test games/aetherstorm-dominion/tests/*.test.mjs
blender --background --factory-startup --python games/aetherstorm-dominion/blender/build_models.py
```

Per i test nel browser: `index.html?speed=8` accelera la simulazione e
`window.__aether.autoplay()` fa giocare il bot.

## Salvataggi

Chiave `aetherstorm_stormweaver_v1`. Un profilo della vecchia versione
(*Aetherstorm: Dominion* 0.1.0, chiave `aetherstorm_dominion_profile_v2`) viene
letto una volta: lingua e record di vittorie diventano Scintille di benvenuto.
Fazioni, settori e campagna del vecchio gioco non hanno equivalenti e non
vengono trasferiti. La vecchia chiave non viene cancellata.

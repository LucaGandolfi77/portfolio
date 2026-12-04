# Spike Sands

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-04

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Beach volley 2 contro 2 per telefono, giocabile anche da desktop. Gli atleti corrono da soli verso la palla: tu decidi **quando** toccarla, con un tap nel momento in cui il cerchio si chiude, e (nelle prossime versioni) **come**, con uno swipe.

Gioco originale: atleti, nomi e spiagge sono inventati. Personaggi, animazioni, pallone e spiagge sono generati con Blender da script (`blender/`).

## Stato

Prima versione giocabile: l'**allenamento bagher**. L'allenatore manda dieci palloni, sempre più bassi e lontani; il tuo atleta corre (o si tuffa) e il compagno alza. Ogni tocco vale da 0 a 3 punti a seconda del tempismo: *Perfetto*, *Buono*, *Debole*, *Mancato*.

Prossime tappe: scambio completo e partita rapida (0.2.0), avversari con tre livelli, muro e battuta (0.3.0), Tour delle spiagge e sblocchi (0.4.0), rifinitura e accessibilità (1.0.0).

## Comandi

- **Telefono**: tocca lo schermo quando il cerchio si stringe sulla palla. Meglio in orizzontale.
- **Desktop**: Spazio, Invio o clic. Esc o P per la pausa.

## Sviluppo

- Modelli: `blender/build_all.sh` (serve `pip install bpy`) rigenera `models/players.glb`, `ball.glb` e `court-*.glb`.
- Test: `node --test games/spike-sands/test/*.test.mjs` dalla radice del repository.
- `?dev` mostra fps, qualità e draw call; `?bot=perfect` gioca da solo (usato dai test e2e).

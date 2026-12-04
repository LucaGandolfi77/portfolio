# Spike Sands

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-04

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Beach volley 2 contro 2 per telefono, giocabile anche da desktop. Gli atleti corrono da soli verso la palla: tu decidi **quando** toccarla, con un tap nel momento in cui il cerchio si chiude, e **come**, con uno swipe.

Gioco originale: atleti, nomi e spiagge sono inventati. Personaggi, animazioni, pallone e spiagge sono generati con Blender da script (`blender/`).

## Stato

Versione 0.2.0: **partita rapida** contro la CPU (un set a 11 o 21, oppure al meglio dei 3) su tre spiagge, più l'**allenamento bagher**. Durante lo scambio il cerchio si chiude sul pallone: il tempismo (*Perfetto*, *Buono*, *Debole*, *Mancato*) decide precisione e forza; in attacco lo swipe sceglie la direzione (sinistra, su, destra) e uno swipe corto è un pallonetto. Regole: massimo tre tocchi, niente doppio tocco, rete, antenne e fuori, cambio campo ogni 7 punti.

Prossime tappe: avversari con tre livelli, muro e battuta potente (0.3.0), Tour delle spiagge e sblocchi (0.4.0), rifinitura e accessibilità (1.0.0).

## Comandi

- **Telefono**: tocca lo schermo quando il cerchio si stringe sulla palla. Meglio in orizzontale.
- **Desktop**: Spazio, Invio o clic. Esc o P per la pausa.

## Sviluppo

- Modelli: `blender/build_all.sh` (serve `pip install bpy`) rigenera `models/players.glb`, `ball.glb` e `court-*.glb`.
- Test: `node --test games/spike-sands/test/*.test.mjs` dalla radice del repository.
- `?dev` mostra fps, qualità e draw call; `?bot=perfect` gioca da solo (usato dai test e2e).

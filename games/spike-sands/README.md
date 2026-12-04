# Spike Sands

<!-- versioning:start -->
**Versione:** `0.4.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-04

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.4.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Beach volley 2 contro 2 per telefono, giocabile anche da desktop. Gli atleti corrono da soli verso la palla: tu decidi **quando** toccarla, con un tap nel momento in cui il cerchio si chiude, e **come**, con uno swipe.

Gioco originale: atleti, nomi e spiagge sono inventati. Personaggi, animazioni, pallone e spiagge sono generati con Blender da script (`blender/`).

## Stato

Versione 0.4.0: il **Tour delle spiagge** (sei tappe al meglio dei tre set, CPU sempre più forte) sblocca atleti e divise; dieci **trofei** e i crediti. Restano la **partita rapida** (tre livelli CPU, tre spiagge), il **tutorial** e l'**allenamento bagher**. Il cerchio si chiude sul pallone: il tempismo (*Perfetto*, *Buono*, *Debole*, *Mancato*) decide precisione e forza; in attacco lo scorrimento sceglie la direzione (sinistra, su, destra) e uno scorrimento breve è un pallonetto; in difesa un tocco a tempo a rete è il **muro**; in battuta, scorrendo in alto prima del lancio, la battuta diventa **in salto**. Regole: massimo tre tocchi, niente doppio tocco, rete, antenne e fuori, cambio campo ogni 7 punti.

Prossima tappa: rifinitura, accessibilità e controlli per un 1.0.0.

## Comandi

- **Telefono**: tocca lo schermo quando il cerchio si stringe sulla palla. Meglio in orizzontale.
- **Scorrimento**: in attacco e in battuta, a sinistra / in alto / a destra per mirare; breve = pallonetto; in alto prima del lancio = battuta in salto.
- **Desktop**: Spazio, Invio o clic; frecce o WASD + Spazio per lo scorrimento, Maiusc + Spazio per il pallonetto. Esc o P per la pausa.

## Sviluppo

- Modelli: `blender/build_all.sh` (serve `pip install bpy`) rigenera `models/players.glb`, `ball.glb` e `court-*.glb`.
- Test: `node --test games/spike-sands/test/*.test.mjs` dalla radice del repository.
- `?dev` mostra fps, qualità e draw call; `?bot=perfect` gioca da solo (usato dai test e2e).

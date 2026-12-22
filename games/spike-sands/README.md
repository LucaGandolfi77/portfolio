# Spike Sands

<!-- versioning:start -->
**Versione:** `1.2.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-22

## Stato del progetto

Prima versione stabile: i salvataggi del browser (`spike-sands:v1`) restano compatibili tra le versioni 1.x.

## Versione corrente

`1.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Beach volley 2 contro 2 per telefono, giocabile anche da desktop. Gli atleti corrono da soli verso la palla: tu decidi **quando** toccarla, con un tap nel momento in cui il cerchio si chiude, e **come**, con uno swipe.

Gioco originale: atleti, nomi e spiagge sono inventati. Personaggi, animazioni, pallone e spiagge sono generati con Blender da script (`blender/`). Italiano e inglese.

## Modalità

- **Tour delle spiagge**: sei tappe al meglio dei tre set (a 7 punti, set decisivo a 11) contro una CPU sempre più forte. Vincere sblocca quattro atleti e tre divise.
- **Partita rapida**: 1 o 3 set, tre spiagge (giorno, tramonto, notte con le luci), CPU Esordiente, Pro o Leggenda.
- **Re della spiaggia**: set brevi a 5 punti contro coppie sempre più forti, finché non perdi. Resta il tuo record di vittorie di fila.
- **Sfida del giorno**: atleti, spiaggia, livello e variante dipendono dalla data e sono uguali per tutti. Il punteggio si può condividere.
- **Tutorial**: ricezione, alzata, attacco, battuta e muro, con finestre di tempismo più larghe.
- **Allenamento bagher** e dieci **trofei**.

Regole: massimo tre tocchi, niente doppio tocco, rete, antenne e fuori; cambio campo ogni 7 punti (5 nel set decisivo). Il muro non conta come tocco (scelta di gioco, diversa dalla regola reale).

**Slancio**: i tocchi a tempo riempiono la barra sotto il punteggio. Quando è piena, la prossima schiacciata «Buono» o «Perfetto» è di fuoco: più veloce, e solo un muro perfetto la ferma.

**Stili**: ogni atleta guidato dalla CPU gioca a modo suo (Completo, Piazzatore, Battitore, Martello, Difensore, Muro). Chi attacca si gira verso il lato dove tirerà: leggerlo rende più forte il muro.

## Comandi

| Azione | Telefono | Tastiera (predefinita) |
| --- | --- | --- |
| Tocco a tempo (ricezione, alzata, attacco, muro, battuta) | tap quando il cerchio si chiude | Spazio / Invio |
| Mirare l'attacco o la battuta | scorrimento a sinistra / in alto / a destra | frecce o A / W / D, poi Spazio |
| Alzata larga | scorrimento a sinistra / a destra durante l'alzata | frecce o A / D, poi Spazio |
| Scegliere il lato del muro | scorrimento verso il lato del colpo atteso | frecce o A / D, poi Spazio |
| Pallonetto | scorrimento breve | Maiusc + Spazio |
| Battuta in salto | scorrimento in alto prima del lancio | freccia su, poi Spazio |
| Pausa | pulsante in alto | Esc / P |

I tasti si possono cambiare da **Impostazioni → Tasti** (Maiusc, Tab e freccia giù/S restano riservati).

## Accessibilità

- **Anello ad alto contrasto** (segue `prefers-contrast` al primo avvio), **Tempismo facilitato** (finestre più larghe del 25%), **Didascalie** dei suoni, **Mancini** (pulsante di pausa a sinistra), **Riduci movimento** (niente zoom brusco, rallentatore o scosse) e annuncio del punteggio per i lettori di schermo.
- Limite noto: il tempismo si legge solo sul cerchio che si chiude; tempismo facilitato e didascalie sono le attenuazioni, non una sostituzione non visiva.

## Qualità e offline

- La qualità (alta, media, bassa) è regolata da sola: se gli fps calano scende, non risale. In bassa si spengono luci puntuali, ombre, riflessi e rilievo della sabbia, e il pubblico si dirada. `?dev` mostra fps, qualità e draw call.
- PWA installabile e giocabile offline: il service worker mette in cache codice, modelli (meno di 12 MB) e le tre spiagge. Progressi e impostazioni stanno nel browser.

## Architettura

- **Moduli puri, testati con Node** (`js/ball.js`, `rules.js`, `shots.js`, `timing.js`, `positioning.js`, `ai.js`, `rally.js`, `match.js`, `tutorial.js`, `tour.js`, `modes.js`, `achievements.js`, `keymap.js`, `perf.js`, `strings.js`): fisica, regole, IA, partita e progressi senza DOM né Three.js.
- **Strato DOM/Three** (`js/world.js`, `scenery.js`, `fx.js`, `input.js`, `sound.js`, `main.js`): resa 3D, input, suono sintetizzato e interfaccia. Nessun passaggio di build; Three.js r160 è in `games/_vendor`.
- **Blender**: `blender/build_all.sh` (serve Blender, oppure `pip install bpy`) rigenera `models/players.glb` (sei atleti con lo stesso scheletro e 17 animazioni con il frame di contatto), `ball.glb` e `court-*.glb`. I ritratti delle schede (`img/`) si rifanno dai modelli con `tools/portraits.mjs`.

## Sviluppo

- Test unitari: `node --test games/spike-sands/test/*.test.mjs` dalla radice del repository.
- e2e: `tools/quality/e2e/spike-sands.spec.mjs` (Playwright; usare `--workers 1`, dura circa 12 minuti perché i bot giocano in tempo reale). `?bot=perfect|good|weak|miss` fa giocare la tua squadra da sola.

## Limiti noti

- Fps, tocco e audio non sono stati misurati su telefoni reali, solo in browser headless.
- Nel Tour il meteo non cambia; non c'è il replay del punto.

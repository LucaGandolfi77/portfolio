# Fuori Campo — indagini sui set, Roma 1964

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-23

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

> Titolo di lavoro: le alternative sono in [docs/DESIGN.md](./docs/DESIGN.md). La cartella e l'id restano `roma-forensics`.

Gioco d'indagine originale, in italiano e inglese. È il 1964 e accanto a Cinecittà lavorano i **Teatri Lanuvia**, studi inventati.
Tu sei Serra, che un tempo curava l'edizione: annotavi ogni dettaglio perché tra un ciak e l'altro nulla cambiasse. Sul set tutto è finto;
il tuo mestiere è trovare l'unica cosa vera. Studi, film, persone e fatti sono inventati.

## Come si gioca

1. **Il set** — si passa da un'inquadratura all'altra con il pollice; le *luci di servizio* mostrano quello che le luci di scena nascondono.
2. **In mano** — gli oggetti si girano, e ognuno va timbrato: VERO o DI SCENA.
3. **Banco e moviola** — prove del 1964, un'attività diversa ogni volta, e i giornalieri da confrontare fotogramma per fotogramma.
4. **Voci** — ascolta, e quando qualcuno dice una cosa impossibile grida «Stop!» con il fatto che lo smentisce.
5. **Il copione** — invece di accusare si scrive che cosa è successo davvero, con una prova per ogni pagina.

Chiuso il primo caso si apre **Il raccordo del giorno**: due ciak della stessa scena, una cosa che non torna.

Una ricostruzione sbagliata brucia un ciak. Ogni caso ha anche una versione comoda e falsa: se la firmi il caso si chiude, ma male, e nei casi seguenti si vede.
Tre difficoltà, aiuti facoltativi, testo grande, movimento ridotto, salvataggio continuo, gioco completo offline dopo il primo avvio.
Senza WebGL si gioca sulle fotografie dei set.

## Struttura

| Cartella | Contenuto |
|---|---|
| `js/engine.js`, `js/validate.js` | Regole pure e verifica di equità dei casi (anche in Node) |
| `js/cases/` | I casi, come dati |
| `js/world.js`, `js/flat.js` | Set in three.js e versione senza WebGL, stessa interfaccia |
| `js/lab.js`, `js/audio.js` | Prove del banco; musica ed effetti generati nel browser |
| `blender/` | Script che costruiscono cast, animazioni, oggetti, set, giornalieri, ritratti e locandine |
| `js/daily.js` | Il raccordo del giorno: generatore puro e schermata |
| `docs/` | [Design](./docs/DESIGN.md) e [stato dei lavori](./docs/PROGRESS.md) |

## Verifiche

```bash
node --test test/*.test.mjs
```
```bash
node tools/validate.mjs
```
```bash
node tools/budget.mjs
```

Con Playwright e un server locale (`python3 tools/serve.py 8877`):

| Script | Che cosa verifica |
|---|---|
| `tools/playthrough.mjs` | I casi dall'inizio alla fine, tre esiti, due lingue, quattro formati. Le prove del banco qui usano una scorciatoia |
| `tools/hands.mjs` | Ogni prova del banco fatta davvero con il dito: prima sbagliata, poi giusta |
| `tools/daily.mjs` | Il raccordo del giorno |
| `tools/behaviour.mjs` | Ripresa dopo la chiusura, versioni respinte, aiuti, pausa in secondo piano, perdita del 3D, zoom |
| `tools/offline.mjs` | Tutti i casi senza rete dopo la prima visita |

Dopo aver aggiunto file: `node tools/sw-assets.mjs`. Le fotografie per la versione senza WebGL si rifanno con `tools/stills.mjs`.

## Rifare la grafica

Serve Blender 5, `gltfpack`, `ffmpeg` e `cwebp`. `blender/bl.sh <script>.py` lavora senza finestra; i file pesanti vanno nella cartella indicata da `FC_TMP`.
Ordine: `people.py`, `anims.py`, `props.py`, `set_*.py`, poi `node tools/pack-models.mjs`, infine `rushes.py`, `portraits.py`, `posters.py`.

## Limiti

I metodi sono plausibili per il 1964 e semplificati: una scheda dopo ogni prova dice dove. Provato in finestre emulate, non su un iPhone vero.

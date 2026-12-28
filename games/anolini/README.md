# Casa Anolini

<!-- versioning:start -->
**Versione:** `2.1.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-27

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`2.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un pomeriggio d'inverno in una cucina emiliana. Si impasta, si tira la sfoglia, si riempie, si taglia, si cuoce e si apparecchia, con un dito e senza fretta. Dopo il primo caricamento completo funziona senza rete, in italiano e in inglese.

Per provarlo dalla radice del portfolio: `python3 -m http.server 8000 --bind 127.0.0.1`, poi http://127.0.0.1:8000/games/anolini/.

## Gesti

1. **Impasto**: gira nella farina, poi spingi la pasta.
2. **Sfoglia**: passa il mattarello in qualunque direzione, finché si allarga.
3. **Ripieno**: tieni premuto su ogni cerchio.
4. **Taglio**: porta il lembo verso di te, poi premi lo stampo o passa la rotella.
5. **Cottura**: porta il tagliere sopra la pentola, mescola se vuoi, raccogli con la schiumarola quando sono a galla.
6. **A tavola**: grattugia, scegli tovaglia e piatto, disegna sul vetro appannato.

Non esistono sconfitte né tempi da rispettare. «Dammi una mano» esegue il gesto al posto tuo. Con la tastiera: porta il fuoco sul tavolo, frecce per muovere la mano, barra spaziatrice per premere.

La partita si salva sul dispositivo, anche a metà di un passo. Fa eccezione la cottura, che riprende dal momento di versare. I salvataggi delle versioni 1.x vengono letti.

## Ricette

Anolini in brodo (Parma), anvëin (Piacenza), tortelli d'erbetta (Parma). Le ricette cambiano da casa a casa e il quaderno lo dice. Fonti consultate per dosi, forme e usanze: [Visit Emilia-Romagna](https://www.visitemiliaromagna.com/en/things-to-do/food-and-wine/the-taste-of-regional-first-courses), [Visit Piacenza](https://visitpiacenza.it/en/?p=33947), [Scatti di Gusto](https://www.scattidigusto.it/2019/12/31/anolini-di-parma-la-ricetta-originale/), [Dissapore](https://www.dissapore.com/ricette/ricetta-anolini-in-brodo/), [Due amiche in cucina](https://www.dueamicheincucina.it/2020/06/tortelli-di-erbette-per-san-giovanni.html). Nel gioco ogni infornata chiude cinque pezzi: gli altri li ha fatti la famiglia.

## Com'è fatto

- `src/logic.js`: regole, salvataggi, ricette, senza schermo. `src/text.js`: tutti i testi.
- `src/engine.js`: luce dalla finestra, ombre morbide, materiali. `src/dough.js`: farina e pasta che si deformano.
- `src/steps.js`, `src/supper.js`: i sei passi. `src/audio.js`: suoni sintetizzati. `src/main.js`: pagina, tocchi, tastiera.
- `blender/kitchen.py`: tutti gli oggetti. Rigenera `models/table.bin` (primo passo) e `models/supper.bin` (il resto):

```sh
blender -b -P games/anolini/blender/kitchen.py -- models
```

- `scripts/photos.mjs`: foto del quaderno e icone, prese dal gioco.
- `vendor/three.js`: three.js r186 ridotto, licenza MIT in `vendor/LICENSE-three.txt`.
- `docs/DESIGN.md`: progetto e confronto tra immagini precalcolate e 3D.

Aggiungendo un file, aggiungilo anche all'elenco in `sw.js`: il test lo controlla.

```sh
node --test games/anolini/test/*.test.mjs
cd tools/quality && npx playwright test e2e/anolini.spec.mjs --project=chromium
```

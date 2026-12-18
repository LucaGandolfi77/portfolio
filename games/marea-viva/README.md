# Marea Viva

<!-- versioning:start -->
**Versione:** `0.8.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-18

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.8.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Sala di **slot arcade simulate**, per telefono: solo crediti finti. Nessun denaro vero, acquisto, pubblicità o premio.

## Gioco

La lobby propone Marea Viva e quindici macchine aggiuntive con regole proprie: linee, modi, grappoli, respin, trasformazioni, alchimia, ricette e cambi di marcia.
Ogni slot usa crediti virtuali salvati separatamente. Si può cambiare macchina in qualsiasi momento dalla barra superiore o dalla sala; ogni sessione conserva saldo, giri gratis e bonus in sospeso. Le probabilità mostrate nella lobby
sono il calcolo teorico del simbolo bonus sulla griglia iniziale in base ai pesi configurati. Non sono un RTP.

Marea Viva conserva la sua griglia 6×6 originale, le creature che crescono, le perle e l'Alta marea.
Le altre macchine sono prototipi giocabili con distribuzioni dei simboli e pagamenti distinti. Blood Moon, Jurassic Gold, Frozen Kingdom, Turbo Jackpot, Arcane Academy e Pizza Mania aggiungono trasformazioni, uova misteriose, simboli congelati, marce selezionabili, formule e ricette.

## Regole e probabilità

La stima RTP storica in questa sezione descrive solo Marea Viva, il cui motore non è stato modificato.
Non sono ancora state calcolate le distribuzioni RTP delle quindici slot aggiunte. Il motore limita
la vincita massima a 5000× la puntata.

Per Marea Viva, la versione precedente misurava circa **95,8%** su 20 milioni di giri simulati
(4 serie da 5 milioni, semi 1–4: 95,6–96,0%). Grappoli nel 30,4% dei giri, Alta marea in media
ogni 143 giri.

```bash
node games/marea-viva/sim/rtp.mjs 5000000 1
```

Dopo ogni modifica alle regole: rimisurare e aggiornare `js/rtp.mjs`, `sw.js` (versione) e questo file.

## Comandi

```bash
node scripts/run-tests.mjs games/marea-viva
```

```bash
blender -b --factory-startup --python games/marea-viva/blender/render_assets.py -- all
```

Per rigenerare i 13 fogli dei rulli con Blender Cycles, eseguire dalla radice del repository

```bash
blender -b --factory-startup --python-exit-code 1 --python games/marea-viva/blender/reels.py
```

Per limitarsi a una macchina aggiungere ad esempio `-- blood-moon`. Ogni foglio WebP contiene due righe di quattro celle da 256 px in ordine di catalogo.

Il comando Blender originale va lanciato dalla radice del repository e riscrive `assets/` e `icons/`.

## Originalità

Nome, tema, creature, grafica, suoni (sintetizzati al volo), testi, tabella dei pagamenti e codice sono
scritti per questo progetto. Il genere (griglia con vincite a cascata) è comune a molte video slot;
nessuna risorsa di terzi è stata scaricata o riprodotta.

## Panorami e tavole animate

Blender genera i 13 panorami con il comando seguente dalla radice del progetto.

```bash
blender -b --factory-startup --python-exit-code 1 --python games/marea-viva/blender/stages.py
```

La Valle del Vento e Manga Rush usano disegni vettoriali originali in `js/drawings.mjs` e sequenze CSS in `css/stories.css`. Le tavole di Manga Rush si leggono da destra e durante il bonus pagano in entrambe le direzioni. Nella Valle del Vento la gravità si inverte nei giri gratis.

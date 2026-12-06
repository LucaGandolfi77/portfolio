# Clessidra — La Ventinovesima Carovana

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-06

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Gioco di ruolo originale per **Game Boy Advance**, in italiano. Si gioca su un emulatore (mGBA, per esempio) o su una console vera con una flash cart: il file è `clessidra.gba`.

Vetraria è un'isola di soffiatori di vetro in mezzo al Mare Fermo, un oceano di sabbia immobile. Sul Monte Rovescio c'è la Clessidra: ogni anno si capovolge da sola e accende un numero. Chi ha quell'età, o di più, diventa di vetro, canta la sua ultima parola e il vento lo porta via. Ogni anno il numero scende di uno. Quest'anno è 29. Tessa, soffiatrice di ventiquattro anni, parte con la Ventinovesima Carovana per salire sul Monte e fermarla.

Questa versione (0.2.0, beta) contiene tutto il gioco, in tre atti:

- **Atto I, La Traversata**: Vetraria, la Spiaggia dei Cocci, il Canneto Sonoro, il Relitto, il Varco delle Campane e il Sagrestano di Sabbia.
- **Atto II, Il Mare che ricorda**: le Dune dei Diari e Ottavio, le Saline Bianche e i registri del Consiglio, la Bocca della Gola e la Notte di Bruno.
- **Atto III, L'Archivio delle Voci**: le Pendici del Monte, il Cantore di Bruno, l'Archivio, il Rovescio e la scelta finale, con due finali ed epiloghi che cambiano con la Speranza.

Il bilanciamento è ancora da rifinire giocando a mano: le prove automatiche parano tutto alla perfezione.

## Come si gioca

| Dove | Tasti |
| --- | --- |
| Campo | Croce muove, **A** parla, apre, colpisce per primo un nemico davanti; **B** corre; **START** menu del gruppo |
| Mappa | Croce sceglie la meta, **A** entra, **SELECT** bivacco, **START** gruppo |
| Battaglia, tuo turno | Attacco, Tecnica, Mira, Oggetto, Fuga. Premi il tasto mostrato quando l'anello si chiude: Perfetto = +50% |
| Battaglia, turno nemico | **A** schiva (finestra larga), **B** para (stretta, +1 Fiato; para tutto e contrattacchi), **Su** salta le onde azzurre. I segnali rossi non si parano |
| Mira | Croce sposta il mirino (**R** tenuto = preciso), **A** tira (1 Fiato), **B** finisce |

- **Fiato** (0-9): si guadagna attaccando e parando, si spende per tecniche e Mira.
- **Crepa**: i colpi riempiono la barra grigia sotto il nemico; piena, il nemico è **Infranto** (perde il turno, +50% danno). I punti deboli (Mira) la riempiono in fretta.
- **Tessa** accumula Calore: sopra 50 le tecniche sono Fuse e bruciano. **Bruno** suona note Grave/Media/Acuta: tre giuste di fila fanno un accordo gratis. **Ninì** raccoglie Granelli per riavvolgere un colpo o capovolgere il tempo, e può prendere Tempo in prestito. **Ottavio** (dall'Atto II) raccoglie Inchiostro colpendo punti deboli e parando, e **mappa** i nemici: +25% di danno da tutto il gruppo.
- **Vetrini**: tre per eroe. Dopo 4 vittorie con un Vetrino equipaggiato diventa un Riflesso, attivo per sempre con un costo in Lume.
- I boss hanno un punto da incrinare con tre colpi di Mira (la campana del Sagrestano, la lanterna nella Gola, il collo del Rovescio): cambia il loro modo di combattere.
- **Lanterne** curano e salvano. Il **bivacco** (SELECT sulla mappa) cura, salva e apre le scene di legame dopo ogni vittoria.
- Dal titolo si può accendere **Tempismo facilitato** (finestre più larghe).

## Compilare

Serve devkitARM (devkitPro). La grafica convertita è già in `gen/`, quindi basta:

```bash
make
```

Per rifare la grafica serve Blender (testato con 5.3): gli script in `blender/` rendono personaggi, nemici, tile e scenari senza interfaccia in `art/`, poi `tools/convert.py` (eseguito dal Python di Blender) li riduce alla palette e ai limiti del GBA e scrive `gen/assets.c`:

```bash
make assets
```

## Prova automatica

`tools/shot` è un piccolo programma che usa libmgba (quella di mGBA installata con Homebrew) per far girare la ROM senza finestra, premere tasti, aspettare condizioni in memoria e salvare schermate. `tests/run.sh` esegue gli script `tests/s1.txt` … `tests/s23.txt`; ognuno riparte dallo stato salvato dal precedente:

- `s1`–`s14`: prologo, spiaggia, tutorial, Bruno, mappa, Canneto, Ninì con la Mira, Varco, Sagrestano, finale dell'Atto I, bivacco e menu;
- `s15`: dall'Atto I alla mappa e alle Dune;
- `s16`–`s19`: l'Atto II dalla modalità di prova (Dune al livello 10), Ottavio, il Consiglio, la Gola, la Notte di Bruno;
- `s20`–`s23`: l'Atto III, il Cantore di Bruno, l'Archivio, il Rovescio e i due finali.

Le inclusioni `tests/talk.inc` (fa avanzare i dialoghi) e `tests/fight2.inc` (attacca, para i colpi gialli, schiva i rossi, salta le onde) leggono variabili di debug del gioco (`dbg_dialog`, `dbg_battle`, `dbg_hit`, `dbg_atk`). Le schermate finiscono in `build/st/`.

Dal titolo, tenendo **L+R+SELECT** su "Nuova partita" si apre una modalità di prova: da sola porta al Varco (Atto I), con **Su** alle Dune (Atto II, livello 10), con **Giù** alle Pendici (Atto III, livello 14).

```bash
make shots
```

## Struttura

- `src/` motore (`engine.c`: livello di testo, sprite, sfondi, dissolvenze), suono (`sound.c`), battaglia (`battle.c`), campo (`field.c`, `maps.c`), storia (`story.c`), mappa e bivacco (`world.c`), menu, dati e salvataggio in SRAM.
- `blender/` gli script di render; `tools/` convertitore, font disegnato a mano e `shot`.
- `screens/` alcune schermate dall'emulatore.
- Design e piano, con la storia dei tre atti e i nemici, in [`docs/PLAN-CLESSIDRA.md`](../../docs/PLAN-CLESSIDRA.md).

## Licenze e originalità

Codice, testi, grafica, musica e font sono originali e fatti per questo progetto. Non usa librerie esterne nella ROM (solo il runtime di devkitARM). Nessun nome, personaggio, luogo, dialogo, musica o immagine viene da altri giochi.

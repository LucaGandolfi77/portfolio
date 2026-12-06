# Clessidra — La Ventinovesima Carovana

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-06

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Gioco di ruolo originale per **Game Boy Advance**, in italiano. Si gioca su un emulatore (mGBA, per esempio) o su una console vera con una flash cart: il file è `clessidra.gba`.

Vetraria è un'isola di soffiatori di vetro in mezzo al Mare Fermo, un oceano di sabbia immobile. Sul Monte Rovescio c'è la Clessidra: ogni anno si capovolge da sola e accende un numero. Chi ha quell'età, o di più, diventa di vetro, canta la sua ultima parola e il vento lo porta via. Ogni anno il numero scende di uno. Quest'anno è 29. Tessa, soffiatrice di ventiquattro anni, parte con la Ventinovesima Carovana per salire sul Monte e fermarla.

Questa versione (0.1.0, alpha) contiene l'**Atto I, La Traversata**, giocabile dall'inizio al boss e al finale d'atto.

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
- **Tessa** accumula Calore: sopra 50 le tecniche sono Fuse e bruciano. **Bruno** suona note Grave/Media/Acuta: tre giuste di fila fanno un accordo gratis. **Ninì** raccoglie Granelli per riavvolgere un colpo o capovolgere il tempo, e può prendere Tempo in prestito.
- **Vetrini**: tre per eroe. Dopo 4 vittorie con un Vetrino equipaggiato diventa un Riflesso, attivo per sempre con un costo in Lume.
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

`tools/shot` è un piccolo programma che usa libmgba (quella di mGBA installata con Homebrew) per far girare la ROM senza finestra, premere tasti, aspettare condizioni in memoria e salvare schermate. `tests/run.sh` esegue gli script `tests/s1.txt` … `tests/s14.txt`: prologo, spiaggia, tutorial, Bruno, mappa, Canneto, Ninì con la Mira, Varco, boss, finale dell'Atto I, bivacco e menu. Le schermate finiscono in `build/st/`.

```bash
make shots
```

## Struttura

- `src/` motore (`engine.c`: livello di testo, sprite, sfondi, dissolvenze), suono (`sound.c`), battaglia (`battle.c`), campo (`field.c`, `maps.c`), storia (`story.c`), mappa e bivacco (`world.c`), menu, dati e salvataggio in SRAM.
- `blender/` gli script di render; `tools/` convertitore, font disegnato a mano e `shot`.
- `screens/` alcune schermate dall'emulatore.
- Il progetto completo, con gli atti successivi, è in [`docs/PLAN-CLESSIDRA.md`](../../docs/PLAN-CLESSIDRA.md).

## Licenze e originalità

Codice, testi, grafica, musica e font sono originali e fatti per questo progetto. Non usa librerie esterne nella ROM (solo il runtime di devkitARM). Nessun nome, personaggio, luogo, dialogo, musica o immagine viene da altri giochi.

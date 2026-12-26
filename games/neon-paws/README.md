# Neon Paws

<!-- versioning:start -->
**Versione:** `1.10.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-25

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`1.10.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un'avventura 3D per browser (PWA) in cui un gatto zenzero, Pip, cerca la strada di casa in **Lumen Below**, una città sotterranea al neon popolata da robot gentili (i Tinker), con l'aiuto di un piccolo drone, Dot.

> **Ispirato a, ma non affiliato con, _Stray_** (BlueTwelve Studio / Annapurna) e in generale ai giochi d'avventura in cui si controlla un gatto in una città di robot. Neon Paws è un gioco originale: nome, personaggi, storia, livelli, suoni e grafica sono nuovi e nessun asset di altri giochi è usato.

Ottimizzato per mobile (joystick virtuale, pulsanti contestuali, schermo verticale o orizzontale), giocabile anche da desktop (tastiera e mouse) e con gamepad. Funziona offline dopo la prima visita. Testi in inglese e italiano.

## Il gioco

Cinque capitoli, circa 40–60 minuti:

1. **La caduta** – il giardino sul tetto: camminare, saltare, miagolare, far cadere un vaso.
2. **Vicolo Gocciolante** – Dot si risveglia, il fusibile, il quadro elettrico e il cancello.
3. **Mercato delle Lanterne** – otto Tinker, tre favori (carillon, jukebox, murale), collari e memorie.
4. **Il Sotterraneo** – i Ruggimiti: scappa lungo i tubi, usa il lampo UV di Dot, chiudi le paratoie.
5. **Torre di Ventilazione** – la salita con le ventole a tempo, il quadro elettrico, il portello sul cielo e il finale.

Dopo il finale si sblocca **Notti tranquille** (pulsante sul titolo; per provarlo subito, aggiungi `?cozy` all'indirizzo), due livelli senza pericoli:

6. **Il Giardino delle Lucciole** – annaffia, appendi la lanterna, porta il gomitolo a Luma; si apre la serra.
7. **Il Caffè del Gomitolo** – latte per Wren, coperta per Dune, un ceppo al camino; poi tutti a nanna sul cuscinone.

Salti contestuali (il pulsante si accende solo dove il salto è possibile), miagolio, spinta di oggetti, graffi, pisolini che salvano, 12 memorie, 8 collari e 10 obiettivi (scheda nel diario).

## Controlli

| | Muovi | Trotto | Salta | Miao | Azione | Luce UV | Camera |
|---|---|---|---|---|---|---|---|
| Tastiera/mouse | WASD / frecce | Maiusc | Spazio | Q | E | F | trascina |
| Touch | stick a sinistra | stick a fondo | ⤴ (si accende vicino a un rialzo) | 🐱 | pulsante rosa | 🔆 | trascina |
| Gamepad | stick sinistro | | A | X | B | Y | stick destro |

I tasti della tastiera (salto, azione, miao, UV, pausa) si possono cambiare da **Impostazioni → Comandi da tastiera**.

## Accessibilità

- **Riduci movimento** (il valore iniziale segue la preferenza di sistema): niente animazioni dell'interfaccia, dissolvenze istantanee, finale più rapido e titoli di coda fermi.
- **Didascalie sonore** (`[Pip miagola]`, `[le ventole ronzano]`…).
- **Contrasto alto** e avvisi che non dipendono dal solo colore (testo e icona per le ventole e per la ruggine).
- **Tieni per camminare** (touch): il trascinamento dello stick continua finché non si tocca di nuovo.
- Tasti rimappabili, sensibilità e inversione della camera, volume, regioni `aria-live` per dialoghi e obiettivi.

## Prestazioni

Qualità `Auto`, `Bassa`, `Media`, `Alta`. In `Auto` il gioco parte dal livello adatto al dispositivo e, se per qualche secondo non regge i 50 fps, scende di un livello (mai in salita, per non oscillare).  Se il browser disegna senza scheda grafica, `Auto` usa un livello essenziale (`bare`) che non compare nelle impostazioni.

Ogni livello è un GLB con la geometria saldata in quattro mesh e una mappa di luce WebP; le superfici e le insegne sono due texture condivise. Bassa: superfici a 256 px, niente riflessi. Media: riflessi e risoluzione ridotti. Alta: riflessi pieni e ombre dei personaggi. Budget e scelte in [docs/ART-DIRECTION.md](docs/ART-DIRECTION.md).

Apri `?dev` per vedere fps, draw call, triangoli e qualità attuale.

## Sviluppo

```bash
python3 -m http.server 8137          # dalla radice del portfolio
node --test games/neon-paws/test/*.test.mjs
cd games/neon-paws/blender && ./build_all.sh   # rigenera modelli, texture e luci (richiede Blender 5 e cwebp)
```

- `blender/` – script `bpy` headless: Pip (scheletro e 14 animazioni), Dot, i Tinker, i Ruggimiti e i dieci livelli. `make_level.py` contiene la disposizione e la logica, `kit.py` gli oggetti, `dress.py` l'aspetto di ogni luogo, `art.py` la cottura della luce. Dati di gioco (collisioni, checkpoint, interazioni, ventole…) come *extras* glTF.
- `js/` – moduli puri testati con `node --test` (movimento, salti, storia, sciame, ventole, cutscene, tasti, qualità…) più un sottile livello DOM/Three.js (`main.js`, `world.js`).
- `test/` – 90+ test, tra cui simulazioni di equità (un bot percorre davvero il livello con la fisica reale) e controllo che ogni file sia nella cache offline.

## Crediti

Idea, codice, modelli e suoni procedurali: progetto del portfolio. Three.js (MIT) è incluso in `games/_vendor`.

Dopo le notti si sblocca anche **Mattine tranquille** (1.6.0): la Panetteria dell'Alba, la Biblioteca delle Lanterne e il Canale dei Lumini, con nove lavoretti e un'alba finale.

## La città dei rammendatori (1.10.0)

Tutto il gioco ha un nuovo aspetto, originale e generato con script: vedi [docs/ART-DIRECTION.md](docs/ART-DIRECTION.md). Il gioco non cambia: `test/samegame.test.mjs` verifica che collisioni, checkpoint, interazioni e pericoli siano identici alla 1.9.0.

## Tè, gatti famosi e memoria (1.9.0)

- **Colori della stanza e finestra viva**: sei temi per l'angolo e un cielo che segue ora, meteo e stagione.
- **Rito del tè**: sedici ricette con i fiori del davanzale, e un libro delle ricette.
- **Gatt-alogo**: dieci gatti del mito e dei libri, da Bastet al Gatto del Cheshire.
- **Coppie delle Muse**: memoria calma con emblemi di storie antiche, senza timer.
- **Favole di Esopo** per la lettura della sera, e **il diario di Pip**, una pagina al giorno.

## Ancora più cozy, di nuovo (1.8.0)
- **Barattolo dei biscotti** (un destino al giorno dai classici), **indovinelli di Dot** (dodici vecchie storie) e **giardino sul davanzale** che cresce in tempo reale.
- **Radio accogliente** con quattro stazioni generate, **lettere ai Tinker** con risposta, **testo più grande** e un **promemoria di riposo** gentile.

## Ancora più cozy (1.7.0)
- **Quaderno del naturalista**, **frigo delle poesie**, **cartoline dai Tinker**, **stagioni vere**, **ora della favola** e **telescopio** con sei costellazioni.
- **Teatrino di carta** (sedici finali), **sala di musica** (sequencer a quattro tracce) e **il gomitolo scomparso** (un giallo cozy).
- **Condividi il tuo angolo** con un link: tutto nell'indirizzo, dopo il «#», senza server né account.

## Coccole, foto e amici (1.6.0)
- **Il mio gatto**: nome e cappellini. **Modalità foto** (cornici e adesivi) e **modalità relax** (niente acari, «Salva qui»).
- **Il mio angolo**: una stanzetta da arredare con visite degli amici, il **diario di Dot** e quattro piccoli giochi.
- **Amici animali**: passerotti, rane e un gattino grigio che ti segue.

## Sogni e letteratura (1.5.0)
- **Libro di sogni**: il primo pisolino di ogni capitolo porta una scena da libro illustrato con una citazione da un classico (Leopardi, Carroll, Perrault, Dante, Baudelaire, Sōseki, Shakespeare). Prologo alla prima partita, «Sogni d'oro» al finale delle Notti tranquille; rileggi tutto dalla *Biblioteca* del diario (`Esc` salta).
- **Confidenze**: i Tinker con tre cuori ti dicono un pensiero in più ispirato a un classico.

## Fusa, giorno e notte, meteo (1.4.0)
- **Fusa**: tieni premuto il tasto cuore (`R`); vicino a un Tinker nascono cuoricini e amicizia (tre cuori = migliore amico, tre migliori amici = collare Cuore).
- **Giorno e notte** (circa sette minuti per un giorno) e **meteo** (pioggia, tuoni lontani, arcobaleno): scegli *Auto* o fissa ora e tempo da Impostazioni.

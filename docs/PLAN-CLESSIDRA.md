# CLESSIDRA — La Ventinovesima Carovana

> **Documento di design e piano a fasi** per `games/clessidra/`, un gioco di ruolo a turni reattivo per **Game Boy Advance** (cartuccia `.gba`, 240×160, 16,78 MHz).
>
> **Ispirazione di genere:** i GDR a turni "reattivi" in cui il giocatore schiva, para e contrattacca durante i turni nemici e scandisce i propri attacchi con pressioni a tempo (come fa *Clair Obscur: Expedition 33*).
> **Regola di originalità:** prendiamo solo le **dinamiche di gioco**, che non sono protette. Mondo, premessa, nomi, personaggi, trama, dialoghi, design, musiche e immagini sono **nostri**. Nessun nome, luogo, creatura, testo o elemento visivo del gioco di riferimento compare nel progetto.

---

## 0. Regole di esecuzione

1. **Toolchain locale e già installata:** devkitARM (GCC 15.2), `gbafix`; nessuna libreria esterna linkata oltre a newlib/crt0 di devkitARM. Il livello hardware (`src/gba.h`) è scritto da noi.
2. **Grafica solo da Blender headless:** `blender -b --factory-startup --python games/clessidra/blender/<script>.py`. Gli script sono nel repository; i `.blend` non si committano. I PNG renderizzati e i dati convertiti sì.
3. **Conversione GBA nel Python di Blender** (numpy incluso): quantizzazione k-means, palette a 15 bit, tile 8×8 a 8 bpp, deduplica, generazione di `.c/.h`. Nessun pacchetto Python da scaricare.
4. **Verifica in emulatore:** `tools/shot` è un piccolo programma C che usa la libmgba già installata (Homebrew), esegue la ROM senza finestra con un copione di tasti e salva PNG. Ogni fase si chiude con screenshot.
5. **Niente push su `main` senza il permesso esplicito** dell'utente, per singola pubblicazione.
6. **Versioning del portfolio:** `version.json`, `CHANGELOG.md`, `README.md`, voce di catalogo; `npm run versions:check` deve passare.

---

## 1. Premessa (originale)

Vetraria è un'isola di soffiatori di vetro, circondata dal **Mare Fermo**: un oceano di sabbia immobile. All'orizzonte, sul **Monte Rovescio**, sta la **Clessidra**: alta come una montagna, più vecchia di ogni archivio.

Ogni anno, nella **Notte del Capovolgimento**, la Clessidra si gira da sola. Nella sabbia che cade compare un numero inciso nella luce. Chiunque abbia **quell'età o di più** si fa di vetro, resta immobile un istante a cantare l'ultima parola detta, e poi si sbriciola in sabbia che il vento porta verso il Monte. Gli abitanti li chiamano i **Cantori**: le piazze di Vetraria sono piene di voci che il vento fa suonare per qualche ora.

Ogni anno il numero scende di uno. Quest'anno è **29**.

Ogni anno, il mattino dopo, Vetraria manda una **Carovana** sul Mare Fermo verso il Monte, con il compito di fermare la Clessidra. Nessuna è mai tornata. Questa è la **Ventinovesima**.

Il gioco comincia nella Notte del Capovolgimento: **Tessa**, soffiatrice di 24 anni, guarda il suo maestro **mastro Aurelio** diventare vetro in piazza. La sua ultima parola, cantata dal vetro, è *«Ascolta»*.

### 1.1 Toni e pilastri emotivi

| Pilastro | Come si sente in gioco |
|---|---|
| **Tempo che manca** | Il numero scende ogni anno: ogni personaggio sa quanti anni gli restano. Il gioco lo mostra (età nella scheda) e lo usa nella trama. |
| **Voci perdute** | I Cantori, le statue delle carovane precedenti, i loro diari: il mondo è pieno di chi non c'è più. |
| **Mestieri come magia** | Il vetro, le campane, la sabbia: ogni classe "combatte" con il proprio lavoro. |
| **Scelte con un costo** | Le scelte al bivacco e negli atti successivi spostano legami e finali; qualcuno non arriva alla fine. |

---

## 2. Personaggi

| Personaggio | Età | Mestiere | Meccanica di classe | Ruolo |
|---|---|---|---|---|
| **Tessa Arcà** | 24 | Soffiatrice di vetro | **Calore** (0–100) | Danno e scudi |
| **Bruno Valdisasso** | 28 | Campanaro | **Rintocchi** (accordi di 3 note) | Supporto e controllo |
| **Ninì** | 15 (dice) | Lettrice di sabbia, clandestina | **Granelli** e **Tempo in prestito** | Tempo, cure, turni extra |
| **Ottavio Remi** (dall'Atto II) | 41 (!) | Cartografo della Dodicesima Carovana, per metà di vetro | **Inchiostro** (0–3) e **Mappatura** (+25% danno, punti deboli visibili) | Analisi, danno mirato |

*Fiasco* (la bestiola di vetro che copiava le mosse) è stato tolto nella 0.2: con tre posti in squadra e Ottavio che prende quello di Bruno, un quinto personaggio non aveva spazio. Ottavio occupa lo stesso posto di Bruno nel gruppo (slot 1), quindi salvataggi, menu e battaglia restano a tre eroi.

### 2.1 Meccaniche di classe (davvero diverse)

**Tessa — Calore.** Ogni colpo delle sue tecniche alza il Calore. Sopra 50 le tecniche diventano *Fuse* (+30% danno, scottano). A 100 è *Incandescente*: la tecnica successiva raddoppia ma poi il Calore torna a 0 e Tessa perde 1 Fiato. La tecnica **Tempra** consuma tutto il Calore e lo trasforma in uno **scudo di vetro** per tutto il gruppo. Ogni turno è una scelta: bruciare o temprare.

**Bruno — Rintocchi.** Ogni tecnica di Bruno suona una nota: **Grave**, **Media** o **Acuta**. Le ultime tre note restano sulla barra delle campane; certe sequenze chiudono un **accordo** che parte gratis:
- Grave–Media–Acuta, **Scala**: +2 Fiato a tutto il gruppo.
- Acuta–Acuta–Acuta, **Allarme**: il prossimo attacco nemico ha finestre di schivata/parata più larghe.
- Grave–Grave–Grave, **Campana a morto**: grande danno al bersaglio, riempie la Crepa.
- Media–Grave–Media, **Ninnananna**: cura leggera a tutti.
Il giocatore pianifica i turni di Bruno come una piccola melodia.

**Ninì — Granelli.** Ninì accumula **Granelli** (0–3) con le sue tecniche e quando para. Spende Granelli per:
- **Capovolgi**: dà subito un turno extra a un alleato (3 Granelli).
- **Riavvolgi**: restituisce a un alleato i PV persi con l'ultimo colpo subito (1 Granello).
- **Tempo in prestito**: Ninì agisce due volte adesso e salta il prossimo turno. Il gruppo vede il "debito" sulla linea dei turni.

### 2.2 Legami al bivacco

Al **Bivacco** si parla con i compagni: ogni conversazione (una per sosta per persona) dà punti **Legame**. Ai livelli 1/2/3 si sblocca una scena e un **Gesto**: un bonus passivo o una tecnica di coppia (es. *Vetro Cantante*, Tessa+Bruno: la campana fa vibrare il vetro di Tessa). Alcune risposte nelle scene spostano un valore nascosto (Speranza/Rancore) che conta nei finali.

---

## 3. Combattimento

Turni a iniziativa (Agilità) mostrati su una **linea dei turni** in alto. Il gruppo è a sinistra, i nemici a destra.

### 3.1 Risorsa d'azione: Fiato
Ogni personaggio ha **Fiato** (0–9, si parte da 2):
- **Attacco** base: gratis, +1 Fiato.
- **Tecnica**: costa 2–6 Fiato, con sequenza a tempo.
- **Mira** (scheggia di vetro a mira libera): 1 Fiato.
- **Parata perfetta**: +1 Fiato.

### 3.2 Attacchi a tempo
Ogni tecnica è una sequenza di 1–4 **pressioni**: un anello si stringe su un'icona di tasto (A, B, L, R, ↑…). Premere al momento giusto: **Perfetto** (+50% sul colpo), **Buono** (normale), **Mancato** (−50%, e la sequenza si interrompe se il tasto è sbagliato).

### 3.3 Turni nemici reattivi
Ogni attacco nemico ha una **preparazione** leggibile (animazione + segnale) e uno o più **impatti** a tempo:
- **A — Schivata**: finestra larga (≈12 frame). Nessun danno.
- **B — Parata**: finestra stretta (≈6 frame). Nessun danno, +1 Fiato.
- Parare **tutti** gli impatti di un attacco fa partire il **Contrattacco** automatico.
- **↑ — Salto**: gli attacchi *a onda* (segnale giallo) si evitano solo saltando; saltarli bene dà un contrattacco aereo.
- Gli attacchi **rossi** (vetro rovente) non si possono parare: solo schivare.

Gli schemi dei nemici sono **fissi e imparabili**: stesso ritmo, stessi segnali. Il boss ha fasi e cambia ritmo.

### 3.4 Mira libera e punti deboli
Con **Mira** compare un mirino libero sul campo. Ogni nemico ha zone: **debole** (×2, riempie molto la Crepa), **corazzata** (×0,5), normale. Alcuni punti deboli sono nascosti finché un colpo normale non li incrina, oppure finché Ninì non usa *Lettura*. Colpire certe parti cambia il comportamento del nemico (es. rompere la campana del boss gli toglie l'attacco a onda).

### 3.5 Crepa e Infranto
Ogni nemico ha una barra **Crepa**. Piena → **Infranto**: salta il prossimo turno e subisce +50% danni.

### 3.6 Stati
Scottato (danno per turno, da Tessa Fusa), Scudo di vetro (assorbe danno), Assordato (salta il turno, da Rintocchi), Insabbiato (Agilità −).

---

## 4. Crescita

- **Livelli**: esperienza per battaglia. Ogni livello dà **3 punti attributo** da assegnare (Vigore→PV, Forza, Tempra→difesa, Agilità→turni, Fortuna→critico) e **1 punto abilità**.
- **Albero di abilità** per personaggio: grafo di nodi (tecniche e passivi) con prerequisiti. Atto I: 7–8 nodi per personaggio.
- **Vetrini** (equipaggiamento passivo): ogni personaggio porta fino a 3 Vetrini. Ogni Vetrino dà un piccolo bonus statistico e un **effetto**. Dopo **4 battaglie vinte** con il Vetrino addosso, il suo effetto è **appreso** e diventa un **Riflesso**: equipaggiabile su *chiunque* spendendo punti **Lume** (capienza che cresce con il livello). Così il gruppo condivide gli effetti senza condividere gli oggetti.
- **Ampolle**: cure ricaricate a ogni sosta; il loro numero cresce con i Frammenti d'ampolla trovati in esplorazione.

---

## 5. Mondo ed esplorazione

- **Mappa del Mare Fermo**: illustrazione renderizzata con nodi collegati; il segnalino della carovana si sposta tra i luoghi sbloccati.
- **Zone esplorabili** a tile 16×16 con collisioni, scrigni, Lanterne (sosta: cura, salvataggio, i nemici tornano), nemici visibili che pattugliano: toccarli avvia la battaglia; colpirli prima con **A** dà un *Primo Colpo* (i nemici partono con la Crepa a metà).
- **Bivacco**: campo base raggiungibile dalla mappa e dalle Lanterne: legami, riposo, equipaggiamento, albero, salvataggio.
- **Salvataggio** in SRAM (32 KB, firma `SRAM_V`).

### 5.1 Atto I — luoghi
1. **Vetraria, piazza dei Cantori** (prologo).
2. **Spiaggia dei Cocci**: approdo, vetri delle carovane precedenti, tutorial di schivata/parata.
3. **Canneto Sonoro**: canne che fischiano, nemici volanti, tutorial della mira.
4. **Relitto della Diciottesima** (facoltativo): nemico raro difficile, Vetrino raro, diario.
5. **Varco delle Campane**: torre caduta di una carovana antica. Boss: **il Sagrestano di Sabbia**.

---

## 6. Storia in atti

### Atto I — La Traversata (giocabile in 0.1)
- **Prologo.** La Notte del Capovolgimento. Aurelio diventa vetro: *«Ascolta»*. Tessa si unisce alla Carovana.
- La nave di sabbia *Lanterna* viene squarciata da una **Gola** (bocca di sabbia) appena salpata. Tessa si risveglia sola sulla Spiaggia dei Cocci.
- Incontra **Bruno**, che suona la campana per richiamare i sopravvissuti. Nessuno risponde.
- Nel Canneto trovano **Ninì**, clandestina, che "legge" la sabbia: dice che la sabbia del Mare Fermo **ricorda** le persone.
- Al Varco, il **Sagrestano di Sabbia** suona una campana incrinata.
- **Colpo di scena 1:** sconfitto, il Sagrestano si sbriciola e dalla sua campana esce la voce di **Aurelio**, la stessa parola: *«Ascolta»*. I Cantori non scompaiono: la loro sabbia diventa le creature del Mare Fermo. **I nemici che stanno combattendo sono i loro cari.**
- **Colpo di scena 2:** Ninì ammette di non avere un'età: è nata dalla sabbia, la Clessidra non la vede.

### Atto II — Il Mare che ricorda (giocabile in 0.2)
- **Dune dei Diari.** Statue della Dodicesima Carovana e un osservatorio. Ottavio Remi, cartografo, vivo a 41 anni: il Capovolgimento lo ha preso solo a metà perché era sotto la lente dell'osservatorio. Spiega che vicino al Monte **il tempo corre**: un giorno sulle Dune è una settimana a Vetraria, vicino alla Gola un mese. La prossima Notte arriverà fra poche settimane, col numero 28.
- **Saline Bianche.** Una stazione del Consiglio di Vetraria chiusa da una serratura a tre campane: la apre Bruno con una scala. I registri dicono che la Clessidra è una **diga**: trattiene il Mare Fermo prendendo voci, e il Consiglio manda le carovane a nutrirla. Scelta: *dirlo a tutti* (Speranza) o *far pagare il Consiglio* (Rancore). Una pagina strappata parla del "seme" della Clessidra. Bruno compie 29 anni sul sale.
- **Bocca della Gola.** Boss **La Gola** (la bocca di sabbia che ha affondato la *Lanterna*; la lanterna della nave brilla nella sua gola ed è il punto da incrinare). Vinta, arriva la Notte: numero 28. Bruno, 29 anni, diventa vetro; la sua ultima parola è *«Rispondete»*. Lascia la **Campana di Bruno**, Vetrino unico. All'alba arriva Ottavio, che prende il suo posto nel gruppo.

### Atto III — L'Archivio delle Voci (giocabile in 0.2)
- **Pendici del Monte.** Il **Cantore di Bruno**: la sua voce impastata di sabbia, che attacca con le sue note. Sconfitto, Bruno parla un'ultima volta, libero.
- **Archivio delle Voci.** Scaffali di barattoli con le voci dei Cantori, anno per anno (c'è anche quella di Aurelio). La voce della fondatrice Agata racconta che il Mare è fatto di tempo, che la Clessidra lo calma ricordando al posto delle persone, e che per scegliere le hanno dato un **seme**: sua figlia, che ogni Capovolgimento rinasce dalla sabbia. È Ninì.
- **Il Rovescio** (boss finale): il meccanismo che gira la Clessidra, con il collo di vetro da incrinare.
- **Scelta finale:** *rompere la Clessidra* (le voci tornano libere, nessuno diventa più vetro, il Mare si sveglia e Ninì diventa una ragazza che invecchia) **oppure** *lasciare che Ninì resti* (diventa l'occhio della Clessidra: il numero si ferma al suo, quindici, e nessuno viene più preso, ma lei resta sul Monte). La Speranza accumulata (scelte al bivacco e nella storia) cambia l'epilogo di Vetraria in entrambi i finali.

---

## 7. Nemici dell'Atto I

| Nemico | Schema (imparabile) | Punto debole |
|---|---|---|
| **Scheggione** (granchio di cocci) | 2 chele: impatto–pausa–impatto | Pancia di vetro chiaro (sotto) |
| **Mantice** (uccello-soffietto) | Picchiata singola veloce; ogni 3 turni **raffica** a onda (salto) | Becco di bronzo è corazzato, sacca d'aria debole |
| **Fuso** (lucertola di vetro rovente) | Morso rosso (solo schivata), poi coda | Coda incrinata |
| **Cantore Perduto** (raro, Relitto) | Canta: 4 impatti a ritmo di valzer, poi 1 lento | Bocca |
| **Sagrestano di Sabbia** (boss) | Fase 1: *Tre Rintocchi* (3 impatti regolari), *Battacchio* (rosso). Fase 2 (<50% PV): *Rintocco lungo* (onda, salto), *Contrattempo* (ritmo sincopato), evoca Scheggioni | Battacchio della campana; la campana si incrina a 3 colpi mirati e toglie l'attacco a onda |

### Nemici degli Atti II e III

| Nemico | Schema | Punto debole |
|---|---|---|
| **Lucerna** (falena-lanterna) | *Fiamma di falena* (2 colpi), *Abbaglio* (rosso) | Il vetro della lanterna |
| **Risucchio** (verme di sabbia) | *Spire* (3 colpi), *Risucchio* (onda) | La bocca dentata; il cumulo è corazzato |
| **Bilancia** (golem di sale) | *Piatti* (2 colpi lenti), *Sentenza* (rossa) | Gemma nascosta (Lettura, Rilievo o Lente) |
| **La Gola** (boss, Atto II) | *Morso*, *Mareggiata* (onde doppie), *Inghiottire* (rosso); fase 2 evoca Risucchi | La lanterna nella gola: 3 colpi di Mira la spengono e la Gola barcolla |
| **Ingranaggio** (custode di bronzo) | *Denti* (4 colpi regolari), *Carica a molla* (rossa) | L'occhio di vetro |
| **Eco** (spettro di voce) | *Coro* (3 colpi), *Nota sola* (onda) | La testa |
| **Cantore di Bruno** (boss) | *Grave, media, acuta* (3 colpi), *Accordo spezzato* (onda), *Campana a morto* (rossa); fase 2 evoca Echi | Il volto |
| **Il Rovescio** (boss finale) | *Lancette*, *Capovolta* (onda), *Sabbia che cade* (6 colpi), *L'ultimo numero* (rosso); fase 2 evoca Ingranaggi | Il collo di vetro: 3 colpi di Mira lo incrinano |

---

## 8. Architettura tecnica (GBA)

- **Modo video 0**: BG0 testo (4 bpp, palbank 15), BG1 interfaccia e finestre, BG2 mappa/sfondo (8 bpp, palette propria per scena, colori 1–223). Sprite 8 bpp con palette OBJ globale (255 colori) quantizzata su tutti i render.
- **VRAM**: CB0–2 sfondi 8 bpp (fino a 768 tile), CB3 font + finestre, screenblock 28–31 mappe. OBJ 32 KB: frame copiati via DMA quando cambia l'animazione.
- **Sprite**: sul campo 16×32 (4 direzioni × 3 frame), in battaglia gruppo 32×32, nemici 64×64, boss 128×128 (2×2 sprite 64×64), ritratti 64×64.
- **Audio**: canali DMG (2 onde quadre + rumore) con un piccolo sequencer per 5 brani originali e gli effetti.
- **Codice**: C99, `src/` divisa in `video`, `text`, `input`, `sound`, `field`, `battle`, `menu`, `camp`, `story`, `save`, `data`.
- **Determinismo**: RNG xorshift seminato dai frame di input, così i copioni di test in emulatore sono riproducibili.

---

## 9. Piano a fasi

| Fase | Contenuto | Gate |
|---|---|---|
| **F0 — Design** | Questo documento | Revisione |
| **F1 — Pipeline** | Script Blender (personaggi, nemici, boss, ritratti, tile, sfondi), convertitore 8 bpp, harness libmgba | Screenshot degli asset in ROM di prova |
| **F2 — Motore** | Video, testo, input, suono, salvataggio, macchina a stati | Avvio, titolo, dialogo |
| **F3 — Combattimento** | Linea turni, Fiato, tecniche a tempo, schivata/parata/salto/contrattacco, mira libera, Crepa, classi | Battaglia tutorial vinta da copione |
| **F4 — Esplorazione** | Mappa del mondo, 4 zone, scrigni, Lanterne, Bivacco e Legami | Percorso dal prologo al Varco |
| **F5 — Crescita** | Livelli, attributi, albero, Vetrini e Riflessi | Menu completo |
| **F6 — Boss e Atto I** | Sagrestano a due fasi, scene, colpi di scena, schermata finale dell'Atto I | Copione dall'inizio al boss in emulatore |
| **F7 — Portfolio** | README, CHANGELOG, versione 0.1.0, catalogo, pagina web con emulatore (se approvato) | `versions:check` |
| **F8 — Atti II e III** (0.2) | Ottavio, Consiglio, la perdita di Bruno, il Monte, l'Archivio, i due finali | Copioni s15–s23 in emulatore fino ai titoli di coda |

## 10. Rischi

- **Spazio VRAM sprite**: il boss 128×128 a 8 bpp occupa 16 KB; si carica un solo frame alla volta.
- **Leggibilità a 240×160**: render Blender in stile cel-shading con contorno, palette ridotta e controllo manuale delle silhouette.
- **Tempi di reazione**: finestre di schivata/parata tarate a 60 fps; opzione "tempismo facilitato" nel menu.

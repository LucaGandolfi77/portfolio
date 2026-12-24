# Cockpit Arena 2.0 — design in una pagina

> Titolo provvisorio: resta **Cockpit Arena** finché non scegli. Proposte (perché "cockpit" fa pensare agli aerei):
> **Cresta Clash** · **Chicchirichì League** · **Feather Fist Dojo** · **Gran Galà del Pollaio** · **Coppa dell'Alba**.
> URL `projects/cock-fight/` e id catalogo `cockpit-arena` restano invariati.

## Cosa tengo e cosa butto della 0.1.0 (provata su iPhone 13, 23/12/2026)

| Tengo | Butto o rifaccio |
|---|---|
| L'idea: alleni *un* gallo, costruisci uno stile, vinci col tempismo, scali fino al titolo | Il canvas dell'arena resta **nero** e all'avvio c'è un errore (`Cannot set properties of null`) |
| Cinque statistiche con identità chiara | Turni "scegli un pulsante" senza lettura dell'avversario: il timing bar è un minigioco slegato dal combattimento |
| Sfida giornaliera con seed, IT/EN, motore puro testato in Node | Allenamento = comprare punti; equipaggiamento = numeri in più (+2 attacco) |
| Simulatore AI (diventa "Esibizione: guarda due CPU") | Cornice da scommesse reali: simbolo €, "commissione bookmaker 8% · 8%" (duplicato), quote; **speroni** come equipaggiamento |

## Tono

Una lega di wrestling/arti marziali a fumetti nel paese immaginario di **Valle Chioccia**. I galli sono atleti antropomorfi, volontari, vanitosi e simpatici: guantoni, fasce, mantelle. I KO sono slapstick (stelline, piume che volano, il gallo che gira su se stesso e si siede). Niente sangue, ferite, morte, lame, gabbie o ring da scommesse. Il "danno" si chiama **Grinta** e quando finisce il gallo è *suonato*, non ferito.

## Il combattimento (il cuore, prototipato per primo)

Tempo reale a passo fisso (60 tick/s), round brevi, decisioni ogni mezzo secondo. Visuale laterale 3D, **telefono in verticale** (si gioca con una mano o due pollici; l'arena occupa il 60% alto, i comandi il basso).

- **Colpo rapido** (tap): carica 9 tick, poco danno, interrompe le cariche lente.
- **Colpo potente** (pulsante o swipe su): carica 24 tick, tanto danno, **sfonda la guardia**.
- **Guardia** (tieni premuto): annulla i rapidi, consuma resistenza quando incassi.
- **Schivata** (swipe ← →): breve invulnerabilità. Schivare **negli ultimi 8 tick** della carica nemica = **Contro!**: l'avversario resta scoperto e il tuo colpo successivo vale ×1.6.
- **Speciale** (barra piena): una mossa unica per gallo.
- **Pavoneggiarsi** (taunt): riempie la barra speciale ma ti lascia scoperto. È la scelta di rischio.
- **Resistenza**: ogni azione la consuma. A zero sei *affannato*: cariche più lente, niente schivate.

Ogni mossa nemica ha un **preavviso leggibile**: colore (giallo = rapido, da parare; rosso = potente, da schivare; viola = speciale), icona "!" e suono. Sasso-carta-forbice in tempo reale: rapido batte potente lento, potente batte guardia, guardia batte rapido, schivata al momento giusto batte tutto ma se sbagli resti scoperto.
Incontro al meglio di 3 round da 40 s; KO = vinci il round; allo scadere vince chi ha più Grinta. Un incontro dura 1–2 minuti.

## Il cast (8 galli, mosse diverse)

| Gallo | Stile | Speciale |
|---|---|---|
| **Pepe Crestafiamma** | pugile equilibrato | *Raffica Petardo*: 5 rapidi di fila |
| **Duchessa Plumà** | schermitrice, portata lunga, poca Grinta | *Volée di Piume*: colpo a distanza |
| **Bruno Bargiglio** | lottatore pesante, potente con armatura | *Schianto del Fienile*: presa imparabile, solo schivabile |
| **Kiki Zampalesta** | piccola e velocissima, schivate economiche | *Trottola*: più colpi, invulnerabile all'inizio |
| **Maestro Ovidio** | vecchio maestro, finestra di Contro più larga | *Palmo Calmo*: postura che riflette il colpo |
| **Rocco Banana** | showman, il taunt rende il doppio | *Ciuffo Bomba*: testata in tuffo |
| **Nebbia** | ninja, finte: il potente si annulla in rapido | *Passo di Fumo*: riappare alle spalle |
| **Re Corona** (boss) | campione in carica, completo | *Canto dell'Alba*: onda sonora, solo schivabile |

## Intorno al combattimento

- **Campionato "Coppa dell'Alba"**: scegli uno dei 7 galli, affronti 4 rivali e poi Re Corona. Ogni rivale ha due battute prima e dopo; tra un incontro e l'altro una scena di trama; finale con epilogo (Corona cercava un erede degno) e titoli di coda. Perdere = riprova, nessun game over.
- **Allenamento = minigiochi da 20 s** (due per pausa), voto bronzo/argento/oro → punti statistica: *Becca il Ritmo* (Potenza), *Sacchi Oscillanti* (Velocità, schivata), *Balle di Fieno* (Guardia), *Corsa all'Alba* (Resistenza), *Posa da Campione* (Spirito: barra speciale). Le statistiche contano ma non sostituiscono l'abilità (tetto +25%).
- **Equipaggiamento che cambia il modo di giocare** (2 slot): fasce da boxe (rapidi più veloci, potenti più deboli), caschetto imbottito (guardia forte, schivata lenta), scarpette a molla (schivata lunga, costa resistenza), mantella da showman (taunt ×2, incassi di più), piuma portafortuna (Contro più facile), campanaccio (potente stordisce a lungo, rapido lento).
- **Moneta inventata: Granelli 🌽**, guadagnati solo giocando, mai comprati né convertiti. Servono per l'equipaggiamento, che non è mai necessario per finire. **Pronostico** facoltativo (interruttore nelle opzioni, *spento* di default): punti Granelli su un tuo obiettivo (vinci / vinci per KO / vinci senza perdere round) con moltiplicatori fissi, niente quote né banco. A zero Granelli: un sacchetto gratis da Nonna Chioccia.
- **Difficoltà**: Pulcino / Gallo / Leggenda (riflessi CPU, quanto legge le tue abitudini, durata dei preavvisi).
- **Tutorial** giocabile contro il sacco *Salvatore*; **Sfida del giorno** (seed della data, gallo e modificatore fissi, record locale); **Esibizione** (qualsiasi coppia, anche CPU contro CPU); **Opzioni**: mancini, volume, movimento ridotto, qualità grafica, Pronostico, reset.

## Architettura (ES module, niente build, perché il sito è statico su GitHub Pages)

`js/sim/` simulazione pura e deterministica (RNG con seed, 60 tick fissi, mosse in tick), nessun DOM: la stessa usata dal giocatore, dai test, dal bilanciamento e dalle partite automatiche. Giocatore e CPU sono solo *sorgenti di input*. `js/content/` dati (galli, mosse, equipaggiamento, rivali, testi IT/EN). `js/game/` campionato, salvataggio v2 con migrazione, minigiochi. `js/view/` three.js (vendored `games/_vendor`) con GLB compressi meshopt; se un modello manca usa un gallo procedurale, se WebGL manca un disegno Canvas2D. `js/ui/` schermate DOM, input touch/tastiera, audio WebAudio sintetizzato (musica e effetti originali). Hook `?autoplay` + `window.__arena` per i test automatici.

**Blender** (5.3, headless, `blender/build_all.sh`): un costruttore parametrico di gallo, **uno scheletro condiviso** con le animazioni in un solo file (idle, camminata, rapido, potente, guardia, schivata, colpito, speciali, KO, vittoria, taunt), un GLB per gallo (solo mesh), arena, oggetti, ritratti e icone. Compressione con glTF-Transform + meshopt (già installato localmente, nessun download).

**Salvataggio**: chiave nuova `pf.cockpit.save.v2`. Dal v1 recupero i soldi (€ → Granelli, max 500) e le vittorie; il gallo vecchio non esiste più, quindi un messaggio gentile spiega il rinnovo.

## Criteri di "fatto" misurabili

- Bilanciamento (stessa CPU, 400 incontri per coppia): ogni accoppiamento tra i 7 galli giocabili fra **40% e 60%**.
- Tattiche degeneri (solo rapidi, solo guardia, solo potenti, solo schivate) battono la CPU Gallo al massimo il **35%**.
- Difficoltà: un bot di riferimento vince ≥ **15 punti** in più contro Pulcino che contro Gallo, e contro Gallo che contro Leggenda.
- Budget: download totale ≤ **4 MB**, modelli ≤ **1,5 MB**, ≤ **60k triangoli** e ≤ **60 draw call** in scena, 60 fps con qualità automatica. Controllati da `tools/budgets.mjs` e da Playwright (`renderer.info`).
- Campionato completo fino all'epilogo giocato in automatico su desktop e telefono, IT ed EN, senza errori in console; ricarica offline funzionante.

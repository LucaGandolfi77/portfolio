# Audit della versione 0.1.0 ("CSI: Fidenza")

Giocata il 2026-12-22 su desktop (1280×800) e telefono (390×844), Chromium headless. Nessun errore in console.

## Com'era

- Un solo `index.html` (~2.600 righe) con PixiJS + GSAP, 6 casi scritti dentro al codice.
- Motore e grafica copiati da CSI: Milano: gli sfondi si chiamano ancora `drawDuomo`, `drawNavigli`, `drawBrera`. La cattedrale disegnata ha guglie gotiche: non somiglia al Duomo romanico di Fidenza.
- Ogni caso: tocchi 5-6 riquadri, fai 3 domande fisse a 3-5 sospetti, scegli colpevole e 2 prove. Le risposte non cambiano mai. Non c'è scienza: gli indizi si "capiscono" leggendo battute ("le cerniere non mentono").
- Su telefono la barra in alto esce dallo schermo a destra e i riquadri coprono metà scena.

## Cosa vale la pena tenere

- **L'idea**: un'indagine scientifica a Fidenza, tra Duomo, Via Emilia, Stirone, nebbia e campagna.
- La cartella `games/csi-fidenza/` e l'id `csi-fidenza` (finché non scegli il titolo definitivo), il link dei DLC nel catalogo, la chiave del meta-layer.
- L'impostazione audio "muto" del vecchio salvataggio (l'unica cosa che ha senso portare avanti).

Tutto il resto (storie, personaggi, motore, grafica, suoni) viene sostituito.

## Cose prese da opere altrui (da togliere)

| Elemento | Da dove viene |
|---|---|
| Titolo "CSI: Fidenza", la sigla "CSI" sopra il nome della città | Il franchise televisivo CSI |
| "Orazio Caino", detective coi capelli rossi e gli occhiali da sole | Parodia diretta del protagonista di CSI: Miami |
| Pulsante 🕶 "occhiali da sole", la battuta finale (`oneLiner`) e il suono `yea()` | La firma di quella serie (occhiali + battuta + urlo della sigla) |
| README: "Parodia di CSI: Miami", "Stessa squadra di CSI: Milano" | Dichiarazione esplicita |
| Squadra condivisa con CSI: Milano (Orazio, Fontana) | Stessi personaggi della parodia |

## Rischi legati a Fidenza (da togliere)

- Furti ambientati **dentro** la Cattedrale di San Donnino e il Museo dei Fossili dello Stirone (luoghi e istituzioni reali), con il sacrestano e il custode tra i sospetti.
- "Il Falso al Fidenza Village": merce contraffatta in un centro commerciale reale e nominato. È il rischio di diffamazione più chiaro.
- Un caso costruito su un prodotto DOP reale (Culatello di Zibello).
- Cognomi plausibili e locali per i colpevoli (es. un "Comm. Ravasi, collezionista di Parma").
- Link nel README a diocesi e organizzazioni locali.

Nel nuovo gioco i luoghi pubblici (piazza del Duomo, Via Emilia, stazione, Stirone, campagna) restano solo come **sfondo**; persone, aziende, locali e reati sono inventati.

## Salvataggi

Il vecchio salvataggio (`csi-fidenza.save.v1`: casi sbloccati, stelle, "briciole di culatello") si riferisce a casi che non esistono più. Il nuovo gioco usa una chiave nuova, porta avanti solo l'impostazione muto e, se trova il vecchio salvataggio, mostra un piccolo riconoscimento "Veterano" senza altri effetti.

# Ultimo Miglio — dalla consegna al decollo

Gioco PWA originale in `games/ultimo-miglio/`. Dal genere "città aperta alla guida" prende solo
l'idea: guidare, scendere a piedi, missioni, oggetti da collezionare, guai con chi controlla il
traffico. Nomi, personaggi, luoghi, design, testi e musica sono inventati per questo gioco.

## Storia

A **Ponteviva**, città di fiume con un piccolo aeroclub, **Nina Ferraro** porta cene in bicicletta.
In casa ha il libretto di volo di suo nonno Libero, a cui mancano le ultime pagine: sono finite al
vento, piegate ad aeroplanino. Vuole il brevetto, e il brevetto costa.

| Personaggio | Chi è |
|---|---|
| Nina Ferraro | rider, poi pilota |
| Samira Haddad | cuoca della trattoria La Pentola Storta, prima datrice di lavoro |
| Oreste Bassi | meccanico, volava con Libero |
| Dario Pinna | rider rivale, poi alleato |
| Ermanno Quagliotti | vigile urbano pignolo con un segreto buono |
| Comandante Vera Lanza | istruttrice dell'aeroclub |
| Adele Ferraro | nonna di Nina |

| Capitolo | Mezzo | Missioni |
|---|---|---|
| 1. La sella | bicicletta | prima consegna · il giro di pranzo · la busta a piedi |
| 2. Due tempi | scooter | rush della sera · sfida con Dario · senza fischietto |
| 3. Quattro ruote | auto | la torta di Adele (guida dolce) · il passaggio della Comandante · i ricambi sparsi |
| 4. Carico pesante | furgone | elica e ala · il motore in deposito · inseguiti |
| 5. Decollo | aereo | rullaggio e primo volo · i cerchi sul fiume · atterraggio |
| 6. L'ultimo miglio | aereo | medicine a Colle Alto, finale ed epilogo |

Dopo il finale la città resta libera con tutti i mezzi.

## Fasi

- **F1** — città, guida in bici, a piedi, consegne, dialoghi, comandi touch e tastiera, salvataggi: capitoli 1-2.
- **F2** — auto e furgone, vigili, traffico, passanti, capitoli 3-4.
- **F3** — volo, atterraggio, capitoli 5-6, epilogo.
- **F4** — rifinitura, qualità automatica, offline, catalogo, test e verifica nel browser.

## Tecnica

- Simulazione in JS puro (`src/sim/`), senza three.js: testabile con Node, con un pilota automatico che completa tutte le missioni.
- Grafica solo da script Blender headless (`blender/`): modelli `.glb` a colori per vertice, ritratti, copertina, icone.
- Statici fusi in blocchi per ridurre le draw call; niente texture né ombre; DPR e distanza di vista scalati sui fps.

## Stato (0.1.0)

F1-F4 realizzate. Da fare: prova su telefoni veri (fps, comandi, Safari), taratura della difficoltà con giocatori.

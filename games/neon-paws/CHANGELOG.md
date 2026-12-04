# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [1.0.0] - 2026-12-04

### Added
- Qualità adattiva: in `Auto` il gioco scende di livello se non regge i 50 fps (mai in salita); numero di Ruggimiti per livello di qualità.
- Tasti rimappabili (salto, azione, miao, UV, pausa) con scambio automatico dei conflitti e ripristino; la riga dei comandi nell'HUD segue le scelte.
- Accessibilità: didascalie sonore EN/IT, contrasto alto, «tieni per camminare» (touch), avvisi con testo e icona per ventole e ruggine, focus sui pannelli.
- Test: `a11y.test.mjs` (tasti, governatore, riduzione movimento) e `assets.test.mjs` (ogni modulo, modello e icona è nella cache offline; manifest; avviso «non affiliato»).
- Test e2e per impostazioni persistenti, didascalie, tasti rimappati e percorso di tutti i capitoli.
- README completo con l'avviso «ispirato a, non affiliato con Stray».

### Changed
- «Riduci movimento» segue la preferenza di sistema al primo avvio e ora accorcia anche il finale; dissolvenze e animazioni dell'HUD spente.
- Il manifest ora accetta entrambe le orientazioni; la scheda Impostazioni scorre sugli schermi piccoli.
- Stato del progetto: stabile.

### Fixed
- Il finale mostra Pip insieme ai Tinker anche in verticale; i moduli nuovi sono nella cache offline.

## [0.5.0] - 2026-12-04

### Added
- Capitolo 5: la Torre di Ventilazione, con tre cancelli a ventole (finestre di quiete, avviso e raffiche che riportano al pianerottolo).
- Quadro elettrico e portello del cielo; finale con cielo stellato, luna, Tinker e Dot; titoli di coda EN/IT.
- 10 obiettivi con scheda nel diario, memorie 12/12 e nuovi suoni (vento della torre, ventole, crescendo finale).

### Changed
- L'uscita del Sotterraneo ora conduce alla torre.

### Fixed
- Nessuna correzione in questa versione.

## [0.4.0] - 2026-12-04

### Added

### Changed

### Fixed

## [0.4.0] - 2026-12-04

### Added
- Capitolo 4 «Il Sotterraneo»: sala gocciolante, corridoio dei tubi e fossa di ruggine, con inseguimento dei Ruggimiti (modello Blender istanziato, fino a 40 insetti).
- Lampo UV di Dot (tasto F o pulsante sole, ricarica 6 s), lampade UV sicure, valvola che chiude la paratia e barra «ruggine» con ritentativo automatico.
- Quattro nuove memorie (8 in totale), ambienti sonori per capitolo, ticchettio dei Ruggimiti e suono del lampo.
- La telecamera non entra più nei muri.

### Changed
- Il tunnel del mercato porta ora al Sotterraneo; la scheda finale è dopo la fossa (la torre arriva con 0.5.0).

## [0.3.0] - 2026-12-04

### Added
- Capitolo 3 «Lantern Market»: piazza con 8 Tinker animati (4 varianti, 7 animazioni, generati con Blender).
- Dialoghi tradotti da Dot, tre favori (carillon, jukebox, murale) con collari in premio.
- Collari (5), ricordi (4 nel mercato) e diario; barra inventario.
- Reazione dei Tinker al miao; fine capitolo verso il Sottosuolo.

### Changed
- Il salvataggio include favori, collari e ricordi (i salvataggi 0.2.0 restano compatibili).

### Fixed
- Il tasto di azione che chiude un dialogo non ne avvia più uno nuovo.

## [0.2.0] - 2026-12-04

### Added

### Changed

### Fixed

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-04

### Added
- Pipeline dei livelli: `blender/kit.py` (kit di props modulari con colori di vertice) e `blender/make_level.py` (capitoli `rooftop` e `alley`) con nodi dati come extras glTF (solidi, spawn, checkpoint, interazioni, raccolte, oggetti da buttare, trigger, luci, nebbia, musica, limiti).
- Capitolo 1 «La Caduta» (giardino sul tetto, tutorial: salti contestuali, buttare giù un vaso, grattare, pisolino) e capitolo 2 «Vicolo Gocciolante» (Dot si sveglia, fusibile, scatola dei fusibili, cancello).
- Dot, il drone compagno (`blender/make_dot.py`): segue il gatto, torcia nei luoghi bui, fumetto con i messaggi, borsa fino a 6 oggetti.
- Pulsante contestuale (Butta giù, Prendi, Gratta, Sonnellino, Tocca, Usa, Apri), caduta degli oggetti (`js/knock.js`), storia a stati (`js/story.js`), salvataggio con Continua/Nuova partita (`js/save.js`), schermata di fine capitolo.
- Moduli puri `level-data.js`, `interact.js`, `inventory.js`, `dot.js` con test; test sui GLB dei livelli e di Dot; e2e dell'intero percorso dei capitoli 1–2, di salvataggio/continua e offline.

### Changed
- La stanza di prova è sostituita dai livelli GLB; la geometria statica viene unita per materiale (pochi draw call); la camera resta dentro i limiti del livello.

### Fixed
- Dot e gli oggetti senza colori di vertice non risultano più neri o bianchi.

## [0.1.0] - 2026-12-04

### Added
- Scheletro del gioco: PWA (manifest, service worker versionato, icone), titolo, impostazioni (qualità, sensibilità, inversione camera, volume, movimento ridotto), EN/IT.
- Pip, il gatto, generato con Blender (`blender/make_cat.py`): rig di 22 ossa, 14 animazioni (idle, walk, trot, jump_up, jump_down, land, meow, scratch, sit, sleep, rub, knock, squeeze, idle_look), colori di vertice.
- Stanza di prova con rialzi, movimento del gatto (`js/move.js`), salti contestuali, joystick virtuale, tastiera, mouse e gamepad, camera che segue.
- Test: movimento, salti, stringhe, struttura del GLB.

# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.3.1] - 2026-12-23

### Changed

- Gemma cammina più piano (da 5,4 a 3,8 caselle al secondo) e parte con dolcezza: una pressione breve è un passo breve. Anche Biomini e Custodi passeggiano un po' più lenti.

### Fixed

- Lo stick virtuale ora tiene conto di quanto lo inclini: poco per andare piano, di più per correre. Prima andava sempre al massimo.
- Toccare la casella libera accanto a Gemma la fa spostare di un passo; prima faceva solo un gesto a vuoto.
- Il doppio tocco e il pizzico su pulsanti, dialoghi e pannelli non ingrandiscono più la pagina sul telefono.

## [0.3.0] - 2026-12-23

### Added

- Un'identità propria: Gemma, Orsola la Campanaia della Valle, i Campanili muti da far risuonare, gli innesti e il Quaderno dei Canti. Sei Biomini ridisegnati: Grillotto, Bobina, Mattonella, Ciottolaia, Lanterna Madre, Sbuffo. I salvataggi esistenti restano validi.
- Orsola e i 7 Custodi modellati in Blender (`blender/build_cast.py`): nove figure originali in 185 kB, compresa Gemma. Orsola rintocca quando saluta; su Gemma sboccia un fiore per ogni innesto.
- La guida di Orsola: una campanella dorata sopra la prossima cosa da fare, una freccia sul bordo se è lontana, il pulsante giusto illuminato e un suggerimento nel riquadro della missione.
- Una musica per ogni regione (scala, ritmo e strumento propri) che guadagna voci con l'Armonia, il rumore del vento o del mare, la grande campana quando si ripara un Campanile.
- Cielo, foschia, pulviscolo e dettagli del terreno diversi in ogni regione; bordi d'erba e schiuma sulle rive.
- Pulsante "Posa" subito dopo "Crea".

### Changed

- Gemma gira attorno agli ostacoli con un solo tocco, segue chi si sposta e dice quando la strada è chiusa. Non attraversa più Orsola, i Custodi e i Biomini.
- Il tocco su terreno libero è solo una camminata, fino al punto toccato.
- L'interfaccia cresce col gioco: i pulsanti e gli innesti compaiono quando servono. Gli avvisi passano due alla volta.
- Oggetti, caselle e decori disegnati a gruppi: da 600-760 a circa 45-55 draw call per frame.
- L'audio si ferma quando l'app va in secondo piano e ricorda se era spento.

### Removed

- I personaggi di terzi (Kenney) e l'opzione `?mimo=kenney`. Se un modello non si carica restano le figure scolpite nel codice.

### Fixed

- I colori di Gemma non sono più scuriti da una doppia conversione: la porcellana è avorio.

## [0.2.0] - 2026-12-22

### Added

- Mimo è un modello originale fatto in Blender (`blender/build_mimo.py`, `models/mimo.glb`): uno spirito-germoglio di porcellana con sei animazioni proprie; i poteri accendono il nucleo sul petto. Se il file non si carica, o con `?mimo=kenney`, resta il Mimo Kenney.
- `docs/ANALISI.md`: revisione con misure, verifica di originalità, proposte di design e di architettura, piano a fasi.
- Test di regressione per la camminata bloccata contro un ostacolo; test e2e per il nuovo Mimo e per il fallback.

### Changed

- Crediti, battuta d'introduzione del Professore e note di build aggiornati al nuovo Mimo.

### Fixed

- Le geometrie rimosse dalla scena vengono liberate: dopo il giro delle 5 regioni restavano 2529 geometrie in memoria, ora 584.
- Le schede dei pannelli (Habitat, Biopedex, Crea…) non sono più schiacciate fino a sparire.
- Sul telefono la pillola della regione non finisce più sotto l'orologio.
- "Accarezza" dà Armonia una volta al giorno per Biomino, non all'infinito.
- Il gioco salva anche quando l'app viene chiusa o messa in background.
- Il tocco per camminare non resta più bloccato contro un ostacolo (per esempio piazzando una Panchina subito dietro un Falò); se dietro l'ostacolo c'è un Biomino o il Professore a portata, Mimo ci parla da lì.
- Mimo non può più restare murato: un oggetto solido o uno stagno non si possono creare su una casella che il suo corpo tocca, e se è già incastrato (salvataggi vecchi) può uscire.
- La descrizione della pagina indica 50 Habitat, come il gioco.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

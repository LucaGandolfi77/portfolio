# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [0.12.0] - 2026-12-05

Non ancora provata su dispositivi reali.

### Added

- Modalità Storia “L’ultima marea”: filmato introduttivo, otto capitoli, mappa aperta con sei terre che si sbloccano, otto missioni secondarie, compagni, dialoghi, mappa, boss e finale. In italiano e inglese, con salvataggio.
- Modelli Blender per abitanti, case, faro, molo, ponte, mura, tesoro.

### Changed

- Nella Guerra delle Maree ogni capitano attacca con la propria arma invece che con un proiettile generico.

## [0.11.0] - 2026-12-05

Non ancora provata su dispositivi reali. Partite provate solo con bot.

### Added

- Modalità “Guerra delle Maree”: 3 contro 3 su tre corsie, torri, fortezze e ondate di soldati da conquistare.
- Capitani avversari e alleati guidati dal computer, tre difficoltà, negozio con sei oggetti, livelli, minimappa.
- Modelli Blender per torri, fortezze, fontane, soldati e scenario.
- Trofeo “Grande Ammiraglio”.

## [0.10.0] - 2026-12-05

Non ancora provata su dispositivi reali.

### Added

- Tre abilità ricaricabili per ogni personaggio (24 in tutto), con mana, tempi di ricarica e un modello Blender ciascuna; si sbloccano ai livelli 1, 3 e 6.
- Pulsanti abilità, barra del mana e descrizione delle abilità nel menu.

### Changed

- L'Ultimate si lancia con Spazio o R (E ora lancia un'abilità).

## [0.9.0] - 2026-12-05

Fase P5: rifinitura. Non ancora provata su dispositivi reali.

### Added

- Musica piratesca ed effetti sonori generati dal codice.
- Numeri di danno, pausa d'impatto, lampo rosso quando si viene colpiti.
- Impostazioni per suoni, musica, numeri e scosse.
- Qualità grafica che si adatta da sola se il dispositivo rallenta.
- Schermate nel manifest.

## [0.5.0] - 2026-12-05

Fase P4: il porto. Non ancora provata su dispositivi reali.

### Added

- Cantiere con nove potenziamenti permanenti, visibili sulla nave modellata in Blender.
- Bestiario con i ritratti di nemici e boss e il conto delle sconfitte.
- Dodici trofei che pagano dobloni.
- Salvataggio con migrazione e cancellazione in due tocchi.

### Changed

- Bruno, Ines, Doc Otto, Rhea e Sable si sbloccano con i dobloni.

## [0.4.0] - 2026-12-05

Fase P3: isole e boss. Non ancora provata su dispositivi reali.

### Added

- Quattro nuove isole, ognuna con nemici, terreno e arredi propri.
- Un campione a metà viaggio e cinque boss con attacchi annunciati (cariche, anelli, ventagli, spirali, pioggia, schianti, rinforzi).
- Scelta dell'isola e del viaggio da 5 o 10 minuti, barra della vita del boss e avvisi.
- Modelli Blender dei nuovi nemici, dei boss e degli arredi.

### Changed

- La partita si vince sconfiggendo il boss, non allo scadere del tempo.

## [0.3.0] - 2026-12-04

Fase P2: la ciurma al completo. Non ancora provata su dispositivi reali.

### Added

- Tutti gli otto personaggi giocabili, ognuno con arma di partenza, abilità passiva e Ultimate.
- Dodici armi, dieci reliquie e nove evoluzioni.
- Nubi, fuochi, pozze, mine, torrette, marinai spettrali, catene di fulmini e stufato che cura.
- Modelli Blender di Bruno, Ines, Doc Otto, Rhea e Sable e dei nuovi oggetti.

## [0.2.0] - 2026-12-04

Fase P1: modelli Blender. Non ancora provata su dispositivi reali.

### Added

- Marla, Kenji e Pip modellati in Blender in stile chibi, con scheletro e animazioni (fermo, corsa, attacco, Ultimate, colpito).
- Granchi, gabbiani, meduse e granchio bruto in Blender, con piccole animazioni nello shader (zampe, ali, tentacoli).
- Decorazioni delle Secche di Corallo: due palme, scogli, coralli, relitto, barile, forziere, stelle marine e conchiglie.
- Ancora, palla di cannone, colpi e gemme in Blender; ombreggiatura a cartone e contorni neri.
- Nel menu il personaggio scelto corre sull'isola sullo sfondo.
- Script `scripts/build-models.mjs` con controllo dei limiti di triangoli e peso.

## [0.1.0] - 2026-12-04

Prima versione giocabile (fase P0). Non ancora provata su dispositivi reali.

### Added

- Ciclo di gioco "survivors": attacchi automatici, orde, gemme di esperienza, carte a ogni livello, evoluzioni, partita da 5 minuti.
- Marla Vey "Anchorfist" con Orbita d’Ancora e l'Ultimate Schianto del Fondale; gli altri sette membri della ciurma sono annunciati nel menu.
- Quattro armi (Orbita d’Ancora, Pistola a pietra, Cannone di coperta, Alone di Salsedine), sette reliquie e due evoluzioni.
- Secche di Corallo: sabbia, lagune animate, palme, scogli, coralli e relitti; granchi, gabbiani, meduse che si dividono e granchi bruti.
- Modelli procedurali in stile cartone (saranno sostituiti dai modelli Blender nella fase P1).
- Levetta a comparsa per il touch, tastiera, gamepad, pausa, schermata finale, record e dobloni salvati, italiano e inglese, installabile e offline.

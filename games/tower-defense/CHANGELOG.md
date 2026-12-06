# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-06

### Added

### Changed

### Fixed

## [Unreleased]

### Added

- Modalità **Pharma**: torri-farmaco contro patogeni, con quattro modalità giocabili dal menu (Torrente ematico, Vie respiratorie, Intestino, Epidemia infinita) e tre mappe nuove.
- Sette torri con nomi di fantasia: Murolisina (antibiotico), Replicostat (antivirale), Febrifrigo (antipiretico ad area), Mnemovax (vaccino a zona), Guardia Bianca (globuli bianchi), Ergolisi (antimicotico) e Lucegerm (raggi UV).
- Nove patogeni con comportamenti propri: batteri che si dividono, virus che mutano, biofilm protettivi, spore che germinano in funghi, due boss (multiresistente e variante mutante).
- Resistenza ai farmaci: abusare di una classe di farmaci la rende meno efficace e costringe a variare le torri.
- Quattro abilità speciali ricaricabili (Q W E R): Pausa terapeutica, Risposta febbrile, Richiamo immunitario, Sterilizzazione.
- Grafica Blender: atlante di 21 sprite (torri, patogeni, abilità) generato da script headless in `blender/`, rigenerabile con `scripts/build-sprites.mjs`.
- Guida ai patogeni, tabella di efficacia nel pannello torre e avvertenza «gioco di fantasia, non è un consiglio medico» (IT/EN).
- Test con simulazione headless (`test/pharma.test.mjs`) per dati, meccaniche, traduzioni e bilanciamento.

### Changed

- Il percorso è ora selezionabile per modalità; le modalità classiche continuano a usare quello originale.

### Fixed

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

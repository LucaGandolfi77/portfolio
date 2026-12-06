# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-06

### Added

- Prologo e coda nel 21 dicembre 2026, il giorno più corto: Luca torna da solo sulla collina e finalmente guarda il video del 21 giugno 2021.
- Fondali 3D renderizzati con Blender in modalità headless (`blender/build_backdrops.py`, `blender/build-scene.mjs`): la Bassa, Fidenza accesa, il prato della collina, il muretto a secco, il cachi e i tre ragazzi di spalle verso l'alba. Tre strati con il cielo trasparente, in orizzontale e in verticale, per estate, autunno e inverno, con tre, due o una persona sul muretto (670 KB in tutto, WebP).
- Renderer di scena (`js/scene.js`): cielo procedurale che passa dalla notte all'alba a ogni scena, sole che sorge da dietro l'orizzonte, stelle e stelle cadenti, nebbia della Bassa in movimento, raggi del sole, parallasse col puntatore o l'inclinazione del telefono, lucciole, pulviscolo nella luce, pioggia, foglie, brina e neve, lampi di luce nei momenti importanti.
- Qualità degli effetti che si adatta al dispositivo (piena, leggera a 30 fps, immagini ferme), un pulsante per sceglierla e il rispetto di «riduci movimento».
- Colonna sonora generativa nuova in Web Audio: pad, piano elettrico con lo stiramento del nastro, basso, carillon, riverbero; umori diversi per estate, autunno e inverno; il tema originale «Le 5:07» che torna quando qualcuno preme play; suoni della collina (grilli, uccelli all'alba, pioggia, vento) ed effetti (vibrazione del telefono, sassi nello Stirone).
- Minigiochi riscritti: la mulattiera a tre corsie, la playlist in cui ogni nota presa suona, i sassi sullo Stirone con la barra della forza, le foglie dei platani sotto la pioggia, le parole come pulsanti accessibili. Un minigioco riuscito rafforza un sentimento.
- Finale segreto raggiungibile: si apre a chi ha visto gli altri tre e tiene il legame.
- Comandi da tastiera (spazio, invio, 1-3, frecce), focus visibile, testi letti dagli screen reader.
- Test end-to-end `tools/quality/e2e/cabriolo-5am.spec.mjs`: tutti e quattro i finali e la coda, il minigioco delle parole, fondali e comandi.

### Changed

- Storia ampliata e riscritta con un tono più malinconico (l'alba che arriva ogni mese più tardi, ciò che i tre non si dicono), con gli stessi personaggi, luoghi e trama. L'elenco delle correzioni è nel README.
- Il testo sta in basso e la collina resta visibile; dissolvenze tra le scene, paragrafi che compaiono uno alla volta (un tocco li mostra tutti).
- I brani citati sono ora immaginari (provini di Thomas e registrazioni della collina) invece di titoli attribuiti a artisti reali.
- Il capitolo 4 ha il minigioco delle foglie al posto delle lucciole (a settembre, sotto la pioggia, non ci sono).
- Salvataggio nuovo (`cabriolo-5am-save-v2`); i finali già sbloccati restano.
- Service worker: tiene offline anche i fondali, quelli dell'estate subito e gli altri al primo uso.

### Fixed

- L'avvio andava in errore (`nextScene is not defined`): i pulsanti Salta, Ricomincia, Torna all'inizio e Musica non funzionavano.
- Dopo una scelta si leggevano entrambi i rami, uno dopo l'altro.
- Il minigioco delle lucciole non si poteva completare (il cestino non raccoglieva niente); quello delle parole saltava tutte le frasi; i comandi dei minigiochi si accumulavano da un gioco all'altro; «Salta» poteva far avanzare due capitoli.
- Il finale segreto era impossibile da ottenere.
- Il pulsante della musica stava sotto la barra del sito.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

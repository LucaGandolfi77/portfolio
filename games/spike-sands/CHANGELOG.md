# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-04

### Added
- Partita rapida 2 contro 2: battuta, ricezione, alzata e attacco con tre tocchi al massimo, punti a rally, set a 11 o 21 (15 nel terzo set del «al meglio dei 3»), vantaggio di due punti, cambio campo ogni 7 punti (4 nei set a 11, 5 nel set decisivo) e rotazione dei battitori (`js/rules.js`).
- Motore di gioco puro e deterministico (`js/rally.js`, `js/match.js`): ogni tocco è pianificato in anticipo dalla fisica della palla, le animazioni partono al frame di contatto misurato in Blender; chi è troppo lontano dal pallone «prende aria».
- Direzione dell'attacco con lo swipe (sinistra, su, destra; swipe corto = pallonetto), traiettorie per battuta, bagher, alzata, schiacciata e pallonetto (`js/shots.js`); la CPU di base legge il campo aperto (`js/ai.js`).
- Tre spiagge selezionabili (Punta Corallo, Baia Ambra, Laguna Luna), durata della partita, tabellone con punti, set e pallino della battuta, messaggi per fuori, rete, antenna, doppio tocco e quattro tocchi; record delle partite vinte.
- La camera ruota di 180° attorno alla rete quando le squadre cambiano campo.
- Test su regole, tiri, IA, rally simulati, partite complete ed equità (un giocatore «perfetto» vince, uno che sbaglia sempre perde); test e2e della partita.

### Changed
- La partita rapida è il pulsante principale; l'allenamento bagher resta, con il proprio codice.
- Luce emisferica più forte sugli atleti; corsa più veloce.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.1.0] - 2026-12-04

### Added
- Scheletro del gioco: PWA (manifest in orizzontale, service worker versionato, icone), titolo, scelta dell'atleta, impostazioni (qualità con modalità automatica, volume, riduci movimento), pausa, EN/IT.
- Sei atleti originali generati con Blender (`blender/make_players.py`): un rig condiviso di 18 ossa, due materiali (pelle e divisa colorabile per squadra) e 17 animazioni; per ogni tocco il punto di contatto con la palla è misurato in Blender e salvato nel modello.
- Pallone (`make_ball.py`) e tre spiagge (`make_court.py`: giorno, tramonto, notte) con campo 8 × 16 m, rete a 2,43 m, antenne, tribune e pubblico.
- Fisica della palla con attrito dell'aria, rete (nastro, maglia, palla che scavalca), antenne e sabbia (`js/ball.js`); tempismo con cerchio che si chiude e quattro fasce di qualità (`js/timing.js`); corsa automatica e scelta tra bagher e tuffo (`js/positioning.js`).
- Allenamento bagher: l'allenatore manda 10 palloni sempre più difficili, il compagno alza, punteggio, serie, stelle e record salvato.
- Test: fisica, tempismo, gesti, posizionamento, allenamento, stringhe, modelli GLB e cache offline.

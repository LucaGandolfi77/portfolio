# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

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

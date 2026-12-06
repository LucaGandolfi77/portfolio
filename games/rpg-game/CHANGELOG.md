# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-06

### Added

- Art in Blender: sfondi dipinti delle tre zone e sprite di eroe, sei nemici e tre NPC (`tools/blender/rpg_game_assets.py`), con fallback procedurale se un asset non è disponibile.
- Nemici élite con aura dorata e ricompense triplicate.
- Telegraph dei colpi nemici, knockback e separazione del branco.
- Rigenerazione del mana e lieve rigenerazione della vita fuori dal combattimento.
- Vendita degli oggetti a metà prezzo dal menu inventario.
- Drop di oggetti dai nemici.
- Skill di scudo che assorbe davvero il 60% dei danni.
- Debug handle `window.__rpg` attivo solo con `?debug=1`, per playtest automatici.

### Changed

- La morte non azzera più la partita: respawn a metà vita, mana pieno, progressi intatti e -10% dell’oro.
- Lo schiva ha un recupero di 0,9 s; i colpi dei nemici hanno un windup e possono mancare se ci si allontana.
- Aggro dei nemici ridotta e zona di spawn più ampia: l’inizio è meno brutale.
- L’ingresso in una nuova zona avviene davanti al portale che porta indietro, con il facing corretto.
- La barra XP usa la tabella di configurazione.
- Il salvataggio normalizzato è molto più difensivo (numeri, inventario, equipaggiamento, quest, posizione).
- La vibrazione si attiva solo dopo il primo gesto dell’utente.

### Fixed

- La palla di fuoco colpiva lo stesso nemico a ogni frame; ora colpisce una volta e fa un’esplosione ad area.
- Il cambio zona perdeva la direzione del giocatore (`facing` non definito), rompendo attacchi e scatti.
- Le pozioni venivano consumate anche a vita/mana piena.
- Il pulsante “Riprova” azzerava l’intera partita.
- La schermata di morte poteva essere chiusa lasciando il gioco bloccato.
- Salvataggio corrotto poteva produrre HUD con divisioni per zero o NaN.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

# Scalpel 2 — stato dei lavori

Versione 1.2.0, 24 dicembre 2026. Completo: nove operazioni, storia, finale, guardia di notte, IT/EN, uso senza rete.

## Verificato

- Simulazione: ogni operazione si conclude a ogni livello e con ogni scelta, con mani attente e medie; mani goffe pagano; chi non fa nulla non vince.
- Browser: operazione completa con tocchi veri in Chromium e in WebKit, ripresa dopo una sconfitta, pausa a pagina nascosta, uso senza rete.
- Prestazioni su Mac M1, Chromium 390×844 a densità 2: 60 fotogrammi al secondo, al massimo 5 fotogrammi oltre 22 ms per operazione.

## Non verificato

- iPhone reale (fluidità, vibrazione, calore, audio).
- Musica ed effetti ascoltati da una persona (misurati: volume, picchi, note fuori accordo).
- Difficoltà con giocatori umani: è tarata su mani simulate.

## Scelte tecniche

- 3D in tempo reale con three.js (copiato in `vendor/`): i tessuti sono fogli deformabili con una fessura; colori, normali e altezze sono cotti in Blender.
- L'arte si rigenera con `scripts/art.sh patches|models|icons|portraits|scenes|appicon`, poi `scripts/pack.sh`. I file intermedi vanno in `$S2_TMP`.
- `tools/blender/scalpel2_assets.py` riguarda la vecchia versione 0.1.0 e non serve più.
- Le cause degli errori stanno in `js/sim/debrief.js`, le frasi in `js/ui/lessons.js`. Se cambia una formula in `goals.js`, va aggiornata la voce corrispondente.
- I casi che cambiano quando si rigioca stanno in `js/data/variants.js`: ogni caso modifica una copia dell'operazione. Al Buio, le posizioni dei punti (`spots`) vanno controllate a occhio: non devono finire sotto vasi, morse o pelle.
- La musica si può scrivere senza riprodurla: `wire()` accetta un `OfflineAudioContext` e `A.lag` sposta le note in avanti.

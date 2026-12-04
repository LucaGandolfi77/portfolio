# Purble Place — Town Tribute PWA

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-04

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

A faithful, self-contained, offline-ready tribute to **Purble Place** featuring Purble Town and all three iconic minigames:

1. **Comfy Cakes (Fabbrica di Torte)**
   - Follow the live **Order Card** across 5 bakery stations: **Pan Shape** (Circle, Square, Heart), **Batter** (Vanilla, Chocolate, Strawberry), **Icing** (Cream, Pink, Choco), **Topping** (Stars, Berries, Sprinkles), and **Garnish** (Cherry, Candle, Flower).
   - Live layered SVG cake preview on an animated conveyor belt, streak scoring, difficulty timers, and a 3-mistake shift limit.

2. **Purble Shop (Indovina la Faccia)**
   - Deduce the secret Purble character hidden behind the velvet curtain by choosing **Hat/Hair**, **Eyes**, **Nose**, and **Mouth** (5 illustrated SVG styles each).
   - Mastermind-style clues (**Exact**, **Close/Warm**, **Miss**), closeness meter, guess history, and distinct **WebAudio chimes** (bright ascending positive chimes as you get warmer, neutral/cold tones when off-track).

3. **Purble Pairs (Coppie)**
   - Cozy memory-matching grid scaling across Beginner (4×3), Intermediate (4×4), and Advanced (6×4), with **Clock (+12s)** and **Sneak Peek** bonus pairs.

## Features
- Bilingual **IT / EN** UI and per-minigame tutorials.
- Responsive desktop & mobile layout.
- Zero external dependencies; offline-ready PWA with versioned service worker (`sw.js`).

# Audit di Aetherstorm: Dominion 0.1.0 (prima del rifacimento)

Data: 2026-12-22. Build giocata: `site/` pubblicata (v0.1.0), Chromium headless
(SwiftShader) a 1280×800 e 390×844 touch. Screenshot in `docs/shots/before-*.jpg`.

## Cos'è

Un RTS tattico 3D (Three.js + Vite + TypeScript) con 6 fazioni, basi, risorse
(Requisition/Power), punti strategici, copertura e morale, "Sync-Kill",
campagna planetaria, Army Painter, Last Stand, sfida giornaliera.

## Ciclo di gioco reale

Si parte con una base e una squadra. Si cattura un punto, si costruisce una
caserma, si producono squadre e si manda tutto contro l'IA. In pratica il
ciclo è "cattura, produci, ammassa, attacca-sposta": nessuna decisione
interessante nei primi minuti, le scelte si riducono a comprare la prossima
unità della lista.

## È divertente?

Poco. Motivi onesti:

- **Il genere non regge sul telefono**: selezione, ordini e barra di
  costruzione con 10+ pulsanti su 390 px. Il brief iniziale copre la minimappa
  e la colonna squadre; la barra in basso scorre orizzontalmente fuori schermo.
- **Feedback quasi assente**: unità piccole e scure su un terreno grigio
  uniforme, niente effetti leggibili quando si spara o si muore.
- **Ampiezza senza profondità**: 6 fazioni, 6 mappe, 4 modalità, ma ogni
  fazione è un elenco di numeri; i sistemi (morale, copertura, aria) non sono
  percepibili durante la partita.

## Grafica

Terreno piatto grigio-blu, luci piatte, modelli Blender bassi e scuri che a
distanza diventano macchie. Anelli dei punti di cattura grigi. Nessuna
direzione artistica coerente, nessun effetto. Ombra PCFSoft non supportata
(warning). Su SwiftShader 12 fps a 1280×800.

## Controlli

Desktop: classici RTS (LMB/RMB, WASD), funzionano. Telefono: tocchi su
bersagli minuscoli, pinch e pressione lunga poco scopribili; HUD sovrapposti.

## Architettura

- Pro: simulazione separata (`SimWorld`, 20 Hz) con seed, test Vitest.
- Contro: `SimWorld.ts` monolitico (1286 righe); serve `npm install` di
  Vite/TS/Vitest/workbox (non installati nel repo, ~200 MB) per qualsiasi
  modifica; `site/` è un artefatto compilato tracciato in git; 11 MB di
  `.blend` + 2×3 MB di GLB duplicati (public/ e site/).
- I test Vitest non girano con `scripts/run-tests.mjs` senza dipendenze.

## Bug e problemi

- Telefono: brief iniziale sovrapposto a minimappa e pulsanti.
- Barra di costruzione tagliata a destra su 390 px.
- Warning Three: `Clock` deprecato, `PCFSoftShadowMap` rimosso.
- Salvataggio in `localStorage` chiave `aetherstorm_dominion_profile_v2`
  (vittorie, sconfitte, Sync-Kill, campagna).

## Somiglianze con giochi esistenti (problema serio)

Il progetto è dichiaratamente "ispirato a *Dawn of War: Soulstorm*" (PLAN.md)
e ne ricalca molto da vicino nomi, fazioni e regole:

- **Kaurava**: nome del sistema planetario di *Soulstorm*, usato per mappa e
  pianeta.
- Fazioni che sono copie riconoscibili di Warhammer 40k: *Iron Covenant*
  (Space Marines: Drop Pods, Chapter Marshal, Dread-Walker, Servo-Skull,
  "Chapter Sigil"), *Scrap-Horde* (Orks: "Rust Boyz", "War-Boss", "Killa-Rig",
  "Gargant"), *Chronos Construct* (Necrons: Monolith, Necropolis,
  reanimazione), *Void Choir* (Chaos: Daemon Prince, Cultists), *Valkyrie
  Seraphim* (Sororitas: Canoness, "Acts of Faith"), *Sylvan Corsairs*
  (Eldar: Farseer, Wraithlord, Webway).
- Regole di *Dawn of War*: Requisition/Power, Strategic Point, Listening
  Post, Relic, Sync-Kill, Take & Hold, Planetary Conquest a settori,
  Honour Guard, Army Painter.

Tutto questo va eliminato, non rinominato.

## Conclusione

Non conviene migliorarlo: il problema non è la grafica ma il genere
(RTS da mouse) e l'identità presa in prestito. Decisione: **ricostruire** su
un'idea originale pensata per il telefono, mantenendo solo il nome
"Aetherstorm" (parola generica) e migrando le statistiche del vecchio
salvataggio. Vedi `DESIGN.md`.

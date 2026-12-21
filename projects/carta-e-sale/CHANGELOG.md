# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

- **Sala della luce (3D + manga)**: interno procedurale del faro (`src/world/lampRoom.ts`, ~8k triangoli: lente di Fresnel con prismi e cerchiature in ottone, meccanismo a orologeria, leggio col giornale di bordo, vetrate ad anello, cupola in rame a nervature, Ada/Vittoria/Lia in scena, luci calde/fredde) usato dai dialoghi `c3_lanterna` e `c5_finale` via `StoryScene`/`GameStage.setScene`; in manga quelle scene mostrano `plate-insert-lente.webp` con didascalia “Sala della luce”. Camera dedicata con inquadrature per personaggio e adattamento portrait.
- **Lingua dei lampi giocabile**: nuovi nodi `signal` (`one` lampo lungo / `two` / `three` lampi brevi) con `resolveSignal()` puro nel motore; sfide in cap. 1 (Lia), 3 (faro verso Lia), 4 (tavola di luce), 5 (prima del finale). Compositore a 3 pulsanti grandi + scorciatoie 1–3, feedback “Il buio resta muto. Riprova.”; animazione fascio/lente/luce in 3D e lampi a piena pagina in manga (senza strobo con reduced motion); `advance` bloccato sui nodi segnale.
- **Cinque barattoli ritrovati (2021–2017)**: dialoghi facoltativi `c2_barattoli` (emporio, 2021+2020), `c3_giornale` (giornale di bordo, 2019), `c4_barattoli` (mensola di casa, 2018+2017) con tre nuovi hotspot in 3D e tre ancore sulle tavole manga; 5 nuove voci di diario con il testo delle lettere + voce bonus “Nove barattoli, nove anni” (tutti e 9 i barattoli).
- **Finali estesi**: `bonusEpilogue` per tutti e tre i finali quando i 9 barattoli sono aperti; `peopleEpilogue` (“Le persone, dopo”) con Elia, Lia, Rina e Nino in base ai fatti ascoltati; conteggio “{n} barattoli su 9 aperti” nella schermata finale; helper `endingBonusLines`/`endingPeople`.
- Test aggiornati: 52 test unitari (segnali, scena lampRoom, barattoli, bonus/persone, ancore 23 hotspot, i18n dei nuovi campi) ed e2e 22 (10 3D con sala della luce e segnali, 12 manga con lingua dei lampi, tavola della sala della luce, barattoli e finale bonus).
- **Edizione manga 2D (stessa app, stessa storia, stessi salvataggi)**: modalità selezionabile dal titolo o dal menu pausa (`carta.mode.v1`, default 3D), interfaccia `GameStage` comune a `World` e `MangaStage`; in manga nessun WebGL, nessun chunk Three.js e nessun `kit-punta-sale.glb`, nessun profilo qualità. Tavole per capitolo con hotspot ancorati come cartigli (tap/tastiera, target ≥ 44 px, fallback automatico in fila e SVG a inchiostro se l'immagine manca), balloon con ritratti, didascalie per il narratore, balloon muto per Ada, scelte come cartigli, Riflesso con effetto pagina indietro (spento con reduced motion), diario con le 4 tavole d'inserto, finali con tavola dedicata, "Strappa la tavola" (✂) al posto della photo mode, UI interamente ristilizzata in carta avorio/inchiostro.
- **Arte manga**: `blender/render_manga.py` (13 tavole 1600×900 Cycles: titolo, 5 capitoli, 4 inserti — barattoli, sala della lente, Fortuna, lanterna sul mare —, 3 finali; 12 sprite 560×680 trasparenti: 6 personaggi × 2 pose/umori) e `blender/manga_ink.py` (post-processing numpy con Pillow: tre toni carta `#f4f0e4`/inchiostro `#121213`/retino a 45°, contorni Sobel, fulmine e pioggia disegnati, cornice; output `public/manga/plate-*.webp` 1280×720 e `public/manga/sprites/*.webp`, ~2,4 MB totali); script npm `manga` e `manga:ink`; `.gitignore` per `blender/manga-raw/`.
- Service worker: lista `MANGA_ASSETS` scaricata solo su richiesta `warm-manga` (mai in modalità 3D); `main.ts` invia il warm giusto in base all'edizione; 46 test unitari (7 nuovi su copertura hotspot/tavole, dimensioni WebP, budget, sprite/umori, persistenza modalità, service worker) e nuova suite e2e `carta-e-sale-manga.spec.mjs` desktop+mobile (nessuna richiesta WebGL/kit, storyline capitolo 1, diario, Strappa la tavola, switch 3D↔manga con progressi condivisi, reload, tastiera, reduced motion).
- Peso mobile: varianti fondali `backdrop-*-sm.webp` 960×540 con selezione CSS su touch/schermi stretti; tier texture del kit nel renderer (`textureTierPlan`: Alta 256², Media 128², Bassa 128² senza normal map) applicati prima del primo upload GPU, terreno senza normal map in Bassa; service worker con lista mobile dedicata; 3 test in più su piano texture, fondali `-sm` e budget GLB.
- **Restyle Blender v2 (precisione artigianale)**: tetto in coppi di terracotta per casa del guardiano e emporio (colmo, gronda, pluviale), faro con porta ad arco in conci, finestre con cornici/scuri, galleria a balaustri torniti, lente di Fresnel con prismi e ottone, cupola in rame a nervature, banderuola e parafulmine; laboratorio con controventi, travi, cassetti, attrezzi e lente; emporio con tenda a balze, bilancia in ottone, lavagnetta e insegna; gozzo a 10 sezioni con chiglia, ruota di prua, ordinate, cabina, remi, gallocce; Fortuna con telo, cassa e nome intagliato; gabbiani con ali a strati, coda e zampe palmate; targhe e scritte in mesh (`FARO DI PUNTA SALE`, `CASA DEL GUARDIANO`, `OTTICA`, `EMPORIO`, `MAREA`, `FORTUNA`); nuovi materiali PBR (terracotta, rame, ottone, vetro lenti, vernice blu, tela).
- Personaggi v2: volti con variazioni individuali (forma, naso, occhi, labbra, rughe), palpebre e ciglia, orecchie con incavo, proporzioni del busto distinte, dettagli di sartoria (pieghe, tasche, coulisse, cappuccio, bottoni, grembiule con cucchiaio, corda del pescatore).
- Mondo: faro con fascio rotante, fiori di campo nelle giornate serene, lanterne di carta lungo il sentiero nell'ultima notte; audio con risacca continua e tuoni nel temporale.
- Nuovo progetto **CARTA E SALE — Le parole che il mare riporta**: avventura narrativa 3D low-poly in cinque episodi sull'Isola di Sale, bilingue IT/EN, PWA offline.
- Storia originale: Vittoria torna per chiudere il faro di Punta Sale; la madre Ada, ultima guardiana, ha perso le parole dopo un ictus. Nove barattoli di sale, uno per ogni anno di assenza, contengono le lettere mai spedite. Sei personaggi (Vittoria, Ada, Rina, Elia, Nino, Lia) più il Diario di bordo, 20 dialoghi, 8 voci di quaderno, 3 finali (Tenere la luce, Lasciare andare la luce, Riflettere la luce).
- Motore narrativo riusato con nuova metafora: **Riflesso** al posto del riavvolgimento (le Parole restano, le promesse tornano), quaderno dei barattoli, finali con requisiti.
- Kit Blender dedicato (`blender/build_kit.py`, 48 oggetti, ~43k poligoni, ~1.6 MB meshopt): faro di Punta Sale con lente di Fresnel, casa del guardiano, laboratorio ottico, emporio, pontile, gozzo, barca Fortuna, salina, banco, stendardo reti, casse, scaffale dei barattoli, lampade, rocce, erba salmastra, gabbiani, legni spiaggiati, stendino, gavitelli, cartello, pozze di marea; 6 personaggi con parti ai pivot del rig e accessori (borsa di Vittoria, torcia di Lia).
- Texture PBR procedurali per famiglia, UV box in metri, AO Cycles nei vertici, materiali ritinteggiabili; texture del terreno generate in Blender.
- Mondo vivo: mare con normal map e riflessione planare su desktop, gabbiani in volo, ferro-barca all'orizzonte, pioggia e pozzanghere nel temporale, lanterne di carta sul mare nell'ultima notte, lanterne e lampade con flicker.
- Audio adattivo: passi, voci-brivido (Ada senza voce), ambienti (gabbiani, folla, risacca, gocce, grilli), motivo modale malinconico, pioggia filtrata.
- Fondali Cycles dei 5 capitoli con cielo gradiente e terreno testurizzato; environment map per capitolo.
- Profili qualità dinamici (`src/world/quality.ts`) con scelta Auto/Alta/Media/Bassa nel menu, degrado FPS, gestione iOS (background audio, WebGL context lost/restored, safe-area, `100dvh`, target touch ≥44px), service worker con warm-cache differita.
- Photo mode, diario-mappa, galleria dei finali, testo grande, modal con focus trap, `aria-live`.
- Test: 34 test unitari (storia, motore, salvataggi, kit, qualità, i18n) ed e2e Playwright desktop+mobile (kit/fallback, qualità, reduced motion, recupero contesto WebGL).
- Integrazione portfolio: blocco `portfolio`/`versioning` in `package.json`, voce in `assets/js/catalog-data.js`, `data/catalog.json`, step di build in `.github/workflows/quality.yml`, icone PWA e `og:image` dedicate.

### Changed

- **Nucleo condiviso** (`projects/_shared/narrative/`): motore narrativo,
  salvataggi, profili qualità, environment map, post-processing, caricatore del
  kit e libreria Blender (`blender/kitlib.py`) ora vivono una volta sola nella
  libreria condivisa e vengono importati dai wrapper del progetto. Chiavi di
  salvataggio e comportamento invariati; la validazione dello stato è più
  rigorosa (capitolo intero, liste di stringhe, giunte non negative).
- **Helper UI condivisi** (`projects/_shared/narrative/ui.ts`): escape HTML,
  appunti/condivisione con fallback, focus sugli overlay e focus trap `Tab`,
  toast, joystick virtuale touch, overlay di contesto WebGL e lingua/titolo del
  documento ora vivono nella libreria condivisa; markup, CSS e flussi restano
  nel progetto.

## [0.1.0] - 2026-12-21

- Prima pubblicazione.

# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

- Nuovo progetto **IL GIARDINO DELLE ORE FREDDE — Dove finisce il calore, comincia la cura**: avventura narrativa sul Colle delle Ore Fredde in cinque episodi, giocabile in 3D low-poly o in edizione manga 2D a inchiostro, bilingue IT/EN, PWA offline.
- Storia originale: Nella, giardiniera di notte, torna sul colle per una stagione e riapre la serra; Sami e le arnie vuote, Rosa e le due tazze per Ivo, Mira e il taccuino delle ore fredde, Teo e la funicolare. 21 dialoghi, 13 voci del taccuino, 5 semi speciali, 3 finali (Il giardino aperto, Il giardino a riposo, Il giardino seminato) con epiloghi bonus e "Le persone, dopo".
- Motore narrativo: **Ripiantare** al posto del riavvolgimento (i Semi restano, le promesse tornano), finale seminato bloccato finché non si hanno tutti e cinque i semi e il tempo di ascoltare.
- Kit Blender dedicato (`blender/build_kit.py`, 50 oggetti: 27 prop + 20 parti personaggio + 3 accessori; ~38k poligoni / ~66k triangoli, GLB meshopt ~1,5 MB): serra vetrata con bancone e vasi, pero antico con casetta, aiuole, arnie, bee hotel, compost, carriola, banco e cassetta dei semi, panca con due tazze, lanterne e lampioni, muro a secco, arco con edera, funicolare e stazione, bacheca, cartello, casse, annaffiatoio, rocce, erba, felci, edera, casetta per uccelli, botte, staccionata; personaggi Nella, Sami, Rosa, Mira, Teo con volti e abiti individuali.
- Fondali Cycles dei 5 capitoli (1280×720 + varianti mobile `-sm` 960×540), environment map per capitolo, mare di nebbia in valle e luci del paese; mondo 3D con prato, sentiero lastricato, fiori per stagione, luci calde e notturne, neve nel gelo, petali al disgelo, profili grafici adattivi e photo mode.
- **Edizione manga**: 13 tavole 1280×720 (titolo, 5 capitoli, 4 inserti, 3 finali) e 10 sprite trasparenti (5 personaggi × 2 umori) da `blender/render_manga.py` + `blender/manga_ink.py`; `MangaStage` 2D con cartigli, balloon, ritratti, Ripiantare con pagina indietro (spento con reduced motion), "Strappa la tavola" in PNG, nessun WebGL/Three/kit caricato in modalità manga, preferenza `giardino.mode.v1` condivisa col 3D.
- Audio procedurale (vento, serra, api, pioggia, funicolare, campanelle di vetro), taccuino, galleria dei finali, testo grande, focus trap, `prefers-reduced-motion`, target touch ≥ 44px.
- Test: unitari Vitest su storia, motore, i18n, salvataggi, kit, qualità, asset mobile e manga; e2e Playwright desktop+mobile per 3D (kit, qualità, contesto WebGL, fallback) e manga (nessuna richiesta 3D, storia, diario, condivisione salvataggi, reduced motion, finale bonus).

## [0.1.0] - 2026-12-21

- Prima pubblicazione.

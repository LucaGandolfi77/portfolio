# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

- Parti dei personaggi modellate in Blender (testa/torso/braccia/gambe ai
  pivot dei rig esistenti) e dressing di scena nel kit (ciuffi d'erba,
  ninfee, sentiero rivisto).
- AO baked in Cycles nei colori dei vertici del kit GLB.
- Icone PNG della PWA (192/512/maskable/apple-touch) e `og:image` 1200x630,
  generate con `tools/quality/generate-seta-icons.mjs`.
- `tests/kit.test.ts` anti-drift tra nodi/materiali del GLB e codice.
- Qualità adattiva (pixel ratio/ombre ridotti sui device deboli) e stato
  di caricamento visibile al primo ingresso; modalità kit/fallback fissata
  per la sessione.

- Fondali cinematografici renderizzati in Cycles (`blender/render_backdrops.py`,
  `npm run backdrops`) per titolo e finale, e photo mode (`F` o 📷):
  camera libera con zoom e cartolina PNG con timbro del capitolo.
- Mondo vivo: sampan che risale il canale, due passanti sul sentiero,
  stormi di uccelli, lucciole di notte, pozzanghere con anelli nella
  pioggia e flicker per-istanza delle lanterne.
- Gesti dei personaggi: coda di Mei e visore di Hao-7 come nodi animati
  del kit, Nainai che versa il tè; regia camera con push-in di capitolo,
  micro-handheld e colpo di FOV sul riavvolgimento (spento con
  `prefers-reduced-motion`).
- Suono adattivo: passi sincronizzati col passo e bagnati sotto la
  pioggia, ambienti per capitolo (uccelli, folla, acqua, gocce, grilli),
  motivi musicali per capitolo e micro-blip vocali per personaggio.
- UI da museo e accessibilità: diario come mappa del filo, galleria dei
  finali sbloccati, `aria-live` sui dialoghi, toggle testo grande e
  riduzione del movimento in camera.

### Changed

- Case della skyline rivolte verso la città (finestre e porte visibili).
- Chunk 3D lazy: la schermata titolo non scarica più Three.js (bundle
  iniziale da ~736 kB a ~108 kB).

## [0.1.0] - 2026-12-17

### Added

- Import del gioco da `LucaGandolfi77/random2` (`seta-e-silicio-pwa`,
  commit `61c998706711c88db73641402021b3c2159fcd5e`) in
  `projects/seta-e-silicio/`, con pubblicazione nel portfolio
  (`portfolio`/`versioning` in `package.json`, voce di catalogo).
- Kit di prop modellati in Blender 5.3 headless (`blender/build_kit.py`,
  16 prop): GLB compresso meshopt in `public/models/kit-suzhou.glb`,
  caricato da `src/world/kit.ts` con ritinta per episodio e fallback
  procedurale completo se il kit manca.
- E2E Playwright `tools/quality/e2e/seta-e-silicio.spec.mjs`: caricamento
  del kit e fallback procedurale con GLB bloccato.

### Changed

- Base Vite relativa in locale e `BASE_PATH` per la GitHub Page del
  portfolio; cache del service worker a `seta-e-silicio-v2` con precache
  del kit GLB.

# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.1.0] - 2026-12-21

### Added

- Prima release di **AURORA — L'ultima pellicola**: avventura narrativa
  low-poly in cinque rulli ambientata al Cinema Aurora di Vignale di Sotto la
  notte del 16 giugno 1968.
- Storia originale bilingue IT/EN (`src/data/story.ts`, `src/data/strings.ts`):
  27 scene, 18 fotogrammi, 19 voci di diario, 5 rulli e 4 finali — *L'ultimo
  spettacolo*, *La copia restaurata*, *Il quadro bruciato* e il finale segreto
  *Aurora*.
- Motore narrativo deterministico (`src/game/engine.ts`): fotogrammi
  persistenti attraverso il riavvolgimento, flag e completamenti ripristinati,
  contatore di giunte, requisiti con limite di giunte, risoluzione del finale
  segreto e del quadro bruciato in `endingFor`.
- Interfaccia completa (`src/ui/app.ts`, `src/styles.css`): titolo, prologo,
  tutorial, HUD, dialoghi con scelte e riavvolgimento, diario a pellicola con
  indicatori di fotogrammi/alleanze/giunte, galleria dei finali, menu con
  lingua, audio, testo grande e grafica, photo mode con cartolina PNG,
  condivisione/copia/download del finale, gestione contesto WebGL perso e
  WebGL 2 assente.
- Riavvolgimento anche dalla schermata di fine rullo (`rewind-overlay`): i
  fotogrammi restano, le scelte tornano indietro e si aggiunge una giunta.
- Mondo 3D Three.js (`src/world/world.ts`, `props.ts`, `characters.ts`): tre
  layout diorama (cabina, piazza, sala), 21 prop, 6 lettere neon, 5 personaggi
  animati, hotspot luminosi, particellari di pioggia, polvere e fumo, fascio
  di luce volumetrico, lampi e flicker della lampada, ambiente e post
  processing (GTAO + bloom su GPU reali), profili di qualità adattivi.
- Kit Blender (`blender/build_kit.py` → `public/models/kit-aurora.glb`, ~1,1
  MB): 47 oggetti con texture PBR procedurali per famiglia, UV box, AO baked
  in Cycles e fallback procedurale integrale lato runtime.
- Fondali Cycles (`blender/render_backdrops.py` → `backdrop-*.webp`) per
  cabina, piazza, sala, temporale e finale; environment map equirettangolari
  (`blender/render_env.py` → `env-*.webp`).
- Audio procedurale Web Audio (`src/world/audio.ts`): ticchettio del
  proiettore, fruscio della pellicola, pioggia, tuoni, campana, pioggia,
  carillon della ninnananna, motivi per rullo, voci-blip, passi, campanello
  della bicicletta e riavvolgimento con motore rovesciato.
- PWA offline: manifest, service worker versionato con precache di shell e
  asset leggeri, `warm-heavy` per kit e fondali, icone 192/512/maskable/
  apple-touch e `og:image` generati con `tools/quality/generate-aurora-icons.mjs`.
- Salvataggi locali `aurora.*.v1` con validazione dello stato.
- Test: 40 test Vitest (`content`, `engine`, `i18n`, `save`, `quality`,
  `kit`) e smoke Playwright (`tools/quality/e2e/aurora-ultima-pellicola.spec.mjs`).
- Documentazione: `README.md`, `CHANGELOG.md`, `QA.md`.

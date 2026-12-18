# Changelog

## [0.3.0] - 2026-12-18
- **Lost Folios expansion**: 8 new cards (68 total, 17 per pantheon) with complete EN/IT names, titles, ability copy, lore and two-sentence Codex myths — Demeter, Dionysus (Olympus), Idun, Freyr (Asgard), Ptah, Neith (Duat), Meng Po and Shennong (Jade).
- **Accessibility pass**: 44px icon buttons (40px on small phones), `prefers-contrast: more` palette and stronger focus ring, reduced-motion and safe-area rules preserved.
- **E2E smoke**: `scripts/smoke-e2e.mjs` serves the compiled `site/`, boots it in headless Chrome with mobile emulation, dismisses the Keeper tutorial, opens the Binder, checks all 68 cards (including Lost Folios) and the card inspector codex, switches EN/IT and verifies zero console errors. The inspector is a labelled `role="dialog"` / `aria-modal="true"` overlay.
- **Tests**: content/AI tests updated to 68 cards (17 per pantheon); new `tests/a11y.test.ts` locks the viewport, language-switch, touch-target, focus, reduced-motion and high-contrast contract.
- Package version `0.3.0`, manifest text and rebuilt `site/` bundle updated.

## [0.2.0] - 2026-12-05
- **La Grande Cabina dei Miti**: nuova direzione artistica cozy con ambiente 3D Blender — scrivania in noce, libreria, camino, finestra con pioggia, candele, tè, album e lampada in ottone.
- **Civetta Custode**: modello riggato con clip `idle`, `blink`, `headTilt`, `hoot`, `hop`, `sleep`; reagisce alle buste e alle carte mitiche.
- **Buste Blender**: cinque edizioni con sigillo di ceralacca, stemmi e striscia di strappo incurvabile in tempo reale.
- **Tavolo da duello**: tavolo rotondo, tre plinti, supporto del Globo Surge, candele e diario; 18 diorami dei Luoghi Mitici montati sul tavolo.
- **Portali mitici**: i diorami stencil-portal ora contengono i quattro santuari dei Pantheon e dodici reliquie emblematiche.
- **Codice delle carte**: 60 voci complete con Dominio, Simbolo e Mito in due frasi, in inglese e italiano.
- **Testi**: tutorial del Custode in tre pagine, battute contestuali, voci dei tre rivali, cronaca localizzata e flavour dei 18 luoghi.
- **Abilità**: testi allineati al motore per Iris, Efesto, Orfeo, Guanyin, Anubi e token evocati (Martello della Tempesta, Ombra, Illusione, Clone di Capelli).
- **UI cozy**: palette noce/ottone/pergamena/giada, tipografia serif, pannelli in legno, cronaca a fisarmonica, modale carte con visuale 3D libera.
- **PWA**: nuovi GLB nel precache, manifest e metadata aggiornati, versione `0.2.0` beta.
- **Test**: 52 test con verifica contenuti, parità EN/IT, cronaca, mappatura abilità e budget/root/clip dei modelli Blender.

## [0.1.0] - 2026-12-04
- Initial alpha release of **Mythos Pocket 3D: Pantheon Pack & Snap**.
- 60 public-domain mythological cards across Olympus, Asgard, Duat, and Celestial Jade.
- 18 Mythic Locations with deterministic turn and ongoing rules.
- Tactile 3D swipe-to-rip booster packs, GLSL holographic foil & stencil-portal 3D diorama cards.
- 6-turn simultaneous 3-lane battler with Pantheon Surge Orb (`1 → 2 → 4 → 8`), Retreat, 16-stage Pantheon Road campaign, Quick Duel, Draft Arena, and Daily Oracle Duel.
- Full EN/IT localization, WebAudio procedural SFX, 1080×1350 PNG share export, and Capacitor native bridge.

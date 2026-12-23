# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.1.0] - 2026-12-23

### Added

- Prima versione pubblica di **SFERA DI NEVE — Un mondo sotto il vetro**: sfera di neve 3D interattiva generata interamente dal codice, PWA offline in italiano.
- **Modellazione procedurale**: pedestal in legno tornito, collare in ottone con borchie, targhetta curva incisa, villaggio alpino con case, campanile con orologio, pini, pupazzo di neve, laghetto ghiacciato, binari e trenino animato con fumo, nuvole temporalesche, montagne.
- **Bevel e suddivisione**: scatole arrotondate per case, tetti, finestre e targhetta; raccordi quadratici sui profili torniti; Loop subdivision con maschera di vertice e bordo applicata al terreno innevato e alle nuvole.
- **Materiali PBR**: legno procedurale con venatura, pori, nodi, roughness e bump; ottone spazzolato; neve con sheen/clearcoat; ghiaccio con crepe; smalti; ambiente PMREM procedurale con softbox sferiche.
- **Vetro in trasmissione**: MeshPhysicalMaterial con transmission 1, IOR 1.46, spessore, attenuazione azzurra, clearcoat e bordo Fresnel dedicato.
- **Fulmini emissivi**: canali ramificati procedurali con nucleo e guaina additiva, luce puntiforme fredda, nuvole illuminate, lampo HUD e scariche automatiche.
- **Ombre morbide**: VSM shadow map con radius/blur, ombra di contatto radiale e luce di rimbalzo frontale.
- **Neve a particelle**: fino a 2.600 fiocchi in un unico Points con shader dedicato, vortice, contenimento sferico e risveglio dal fondo quando si scuote.
- **Depth of field**: BokehPass con fuoco dinamico e luci di sfondo sfocate.
- **Bloom e color grading**: UnrealBloomPass, OutputPass ACES e shader di grading con lift/gamma/gain, temperatura, tinta, contrasto, saturazione, vignetta, grana e aberrazione cromatica; preset Naturale, Cinema, Polare, Caldo.
- **Audio sintetico**: vento, pad, campanelle e tuoni in Web Audio.
- **Interazione e accessibilità**: orbita e zoom, tap sulla sfera per scuotere, pulsanti Scuoti/Fulmine/Foto/Reinquadra, scorciatoie Spazio/L/P/R/M, pannelli Impostazioni e Dettagli con focus trap ed Escape, riduzione movimento.
- **Qualità automatica** (Alta/Media/Bassa) e foto PNG ad alta risoluzione.
- **PWA offline**: manifest, icone 192/512/maskable, service worker con precache shell e cache runtime.
- **Test**: 25 test Vitest e suite Playwright desktop + mobile.

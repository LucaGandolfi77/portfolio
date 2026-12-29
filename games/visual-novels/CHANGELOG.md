# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-29

### Added

- Rifacimento completo di **Visual Novels — Teatro 3D**: non più un hub di pagine esterne ma un’antologia giocabile con cinque volumi, Project Shell condivisa e interfaccia vetro/teatro.
- **21 diorami 3D generati in Blender 5.3** e 23 personaggi animati in GLB: rotonda di Fidenza, auto, ospedale, casa, grano, isola, laboratorio, nucleo, tetto, camera con lanterna magica, Combray, salone, Bois, monastero, casa, tribunale, neve, stanza dello specchio, infanzia, giovinezza, caos.
- **Motore visual novel** con macchina a stati pura e testabile: battute, scelte con flag e ricordi, diramazioni bloccate, tre finali per volume, diario, cronologia, Auto, salvataggio automatico, tre slot manuali, ricomincia e statistiche di lettura.
- **Regia 3D** Three.js: luci per scena, nebbia, particelle (pioggia, neve, polvere, braci, vapore, schegge), oggetti animati (auto in rotonda, tergicristalli, anelli del nucleo, lanterna magica, schegge), cast con idle/parlato/gesti/blink, camera adattiva desktop/mobile e fallback copertina (`?scene=off`, WebGL assente, `prefers-reduced-motion`).
- **Dialoghi riscritti e tradotti IT/EN** per tutti e cinque i volumi: 259 battute, 18 scelte, 15 finali, 17 ricordi; Proust e Karamazov adattati con citazioni/atmosfere d’autore e testo completamente nuovo; corretti i salti rotti e rimossi placeholder, emoji nei nomi e immagini remote.
- **Audio procedurale WebAudio** (18 ambienti + suoni d’interfaccia, memoria, vetro, telefono) senza file audio.
- **PWA offline**: service worker versionato che precarica script, font, copertine, 21 set, 23 personaggi, Three.js locale e shell condivisa; manifest, icone 192/512/maskable/Apple e immagine Open Graph 1200×630 rigenerate.
- Test Node su motore, validazione copioni, asset/PWA e test Playwright desktop/mobile; hook `window.__VN__`.

### Changed

- `games/visual-novels/` non è più archiviato: torna nel catalogo tra i giochi attivi con descrizione, badge (`3D`, `Blender`, `Story`, `IT/EN`, `PWA`, `Offline`) e versione `0.2.0`.
- I vecchi URL delle cinque storie (`pages/main/fidenzaroundabout.html`, `pages/main/ai_tale.html`, `pages/content/proust.html`, `pages/content/karamazov.html`, `pages/content/luca_life.html`) e il vecchio hub (`pages/main/visualnovels.html`) ora reindirizzano ai rispettivi volumi.
- Rimosse le vecchie pagine CDN/placeholder (`renpy-lite` non è più necessario per queste storie) e la dipendenza da `top_buttons.js` in questa sezione.

### Fixed

- Corrette le diramazioni e le label rotte di Proust, i nomi con emoji e i ritratti remoti di Karamazov, i finali mancanti e i testi non tradotti.
- Sostituite le immagini `placehold.co` e i font remoti con asset Blender locali e font OFL.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata: hub verso cinque visual novel realizzate con Ren’Py-Lite.

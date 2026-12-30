# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-29

### Added

- **Rifacimento completo in gioco idle/gacha**: sostituita la demo e-commerce
  con **Matcha Gacha**, 204 oggetti collezionabili in 17 categorie (96 normali +
  108 CHAOS), rarità Comune → Caos, oggetti solo da baule e obiettivo “avere
  tutto”.
- **Asset Blender 3D**: script procedurale
  `blender/build_matcha_shop.py` (Cycles CPU + cwebp, modalità `--quick`) con
  hero, OG, 5 bauli matcha chiusi/aperto, 10 oggetti renderizzati, 12 frame
  turntable, `models3d/matcha-chest.glb` e icone PWA generate da Pillow.
- **Bauli gacha stile matcha**: 5 tier con probabilità, apertura ×1/×10 con
  sconto, animazione baule, reveal card, `NUOVO!`/duplicati in foglie e monete,
  pietà Epico+/Leggendario+/nuovo garantito e contatori persistiti.
- **Economia idle**: tap “Prepara Matcha”, reddito passivo, due valute,
  8 potenziamenti, ordini a timer (coda 3), regalo giornaliero a serie, offerte
  del giorno deterministiche, guadagni offline con cap potenziabile e modale di
  bentornato.
- **CHAOS MODE**: sblocco con 12 oggetti normali, 9 categorie progressive
  (Persone → Multiversi) con 12 oggetti ciascuna, prezzi/redditi in escalation,
  baule Chaos, tema neon e formattazione numeri con suffissi enormi.
- **Collezione e traguardi**: slot posseduti/mancanti, progressi per categoria,
  8 traguardi con foglie, completamento finale.
- **Liquid Glass + matcha**: shell condivisa, pannelli in vetro, hero con
  render Blender, HUD risorse, navigazione sticky, viste Negozio/Bauli/
  Collezione/Potenziamenti/Caos, tema chiaro/scuro e tema caos, layout mobile
  con target ≥44 px e input 16 px.
- **Controlli e accessibilità**: modali con focus trap/Escape/ripristino focus,
  turntable da tastiera e trascinamento, skip animazione gacha, rispetto di
  `prefers-reduced-motion`, ruoli ARIA, `aria-live` su toast.
- Test logici (24), test di struttura (7) e test Playwright E2E desktop/mobile/
  offline.

### Changed

- Rimossi carrello, checkout, coupon, Google Fonts, `top_buttons.js` e gli
  script inline; nuovo service worker versionato con precache di tutti gli
  asset Blender e registrazione in `index.html`.
- Manifest, icone, descrizione portfolio e catalogo aggiornati; versione portata
  a 0.2.0 Alpha.
- `i18n` legge `pf.lang` con priorità ed espone `tr()` per i nomi localizzati di
  categorie, rarità, bauli e potenziamenti.

### Fixed

- Aggiunto `<h1>` e collegato il progetto alla shell condivisa (audit).
- Rimosso il blocco dello zoom su mobile e i font remoti.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata (demo e-commerce NOVA Store).

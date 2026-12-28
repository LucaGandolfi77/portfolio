# Raven's Progressive Matrices — Fluid IQ Assessment

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-28

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

An offline-first Progressive Web App in English for estimating abstract fluid intelligence (*g*<sub>f</sub>) using 3×3 geometric matrices inspired by Raven's Standard and Advanced Progressive Matrices (SPM / APM). Since 0.2.0 the whole interface uses a **Liquid Glass** design: aurora ambience, translucent panels with specular rims, floating glass dock and bento results, in dark and light themes.

## Features
- **36-Matrix Standard Assessment (30 min)**: Three progressive sets (Foundation, Relational, Analytic Set-Theoretic) spanning 5 cognitive rule families: Pattern Distribution (Latin squares), Quantitative Progression, Spatial Rotation, Set-Theoretic Logic (OR / AND / Subtraction / Bidirectional XOR), and Multi-Rule Synthesis.
- **18-Matrix Quick Screening (15 min)**: Stratified sample across all sets and difficulty levels.
- **Unlimited Practice & Rule Explorer**: Procedural seeded matrix generator with instant step-by-step logical explanations.
- **Psychometric Report**: Difficulty-weighted IQ estimate ($\mu = 100, \sigma = 15$), 95% confidence interval, exact percentile rank, interactive normal distribution bell curve, domain profile, and full item-by-item solution review.
- **Liquid Glass UI**: dark aurora and pearlescent light themes, glass topbar, floating sample-matrix specimen card, glass question navigator, bento results and review panel. The 3×3 puzzle tiles stay crisp high-contrast paper for clinical readability and colourblind safety.
- **Offline PWA & Export**: 100% client-side, colorblind-safe vector SVG rendering, keyboard shortcuts (`A–H` / `1–8`, `←`/`→`, `F`), local session resume & history, and an offline liquid-glass Canvas PNG result card (1080×1350).

## Structure
```text
projects/raven-iq/
├─ index.html            # glass shell: home, test, results views
├─ styles.css            # liquid-glass design system (dark + light)
├─ manifest.webmanifest · sw.js · version.json
├─ icons/                # glass 3×3 app icon (SVG + PNG)
├─ js/
│  ├─ app.js             # controller, views, events
│  ├─ engine.js · prng.js · renderer.js · scoring.js
│  ├─ share.js           # liquid-glass Canvas result card
│  └─ storage.js         # pf.raven-iq.* local data
└─ test/raven.test.mjs   # engine, scoring, PWA checks
```

## Verification
```bash
node scripts/run-tests.mjs projects/raven-iq
(cd tools/quality && npx playwright test e2e/raven-iq.spec.mjs)
```

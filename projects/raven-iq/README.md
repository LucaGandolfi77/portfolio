# Raven's Progressive Matrices — Fluid IQ Assessment

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-03

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

An offline-first Progressive Web App in English for estimating abstract fluid intelligence (*g*<sub>f</sub>) using 3×3 geometric matrices inspired by Raven's Standard and Advanced Progressive Matrices (SPM / APM).

## Features
- **36-Matrix Standard Assessment (30 min)**: Three progressive sets (Foundation, Relational, Analytic Set-Theoretic) spanning 5 cognitive rule families: Pattern Distribution (Latin squares), Quantitative Progression, Spatial Rotation, Set-Theoretic Logic (OR / AND / Subtraction / Bidirectional XOR), and Multi-Rule Synthesis.
- **18-Matrix Quick Screening (15 min)**: Stratified sample across all sets and difficulty levels.
- **Unlimited Practice & Rule Explorer**: Procedural seeded matrix generator with instant step-by-step logical explanations.
- **Psychometric Report**: Difficulty-weighted IQ estimate ($\mu = 100, \sigma = 15$), 95% confidence interval, exact percentile rank, interactive normal distribution bell curve, domain profile, and full item-by-item solution review.
- **Offline PWA & Export**: 100% client-side, colorblind-safe vector SVG rendering, Dark & Light Paper themes, keyboard shortcuts (`A–H` / `1–8`, `←`/`→`, `F`), local session resume & history, and offline Canvas PNG result card export.

## Verification
```bash
node scripts/run-tests.mjs projects/raven-iq
```

# Changelog

All notable changes to **Raven's Progressive Matrices — Fluid IQ** will be documented in this file.

## [0.2.0] - 2026-12-28

### Added

- Complete **Liquid Glass** restyle: aurora ambient background, translucent glass panels with specular rims, glass topbar, floating sample-matrix specimen card, mode cards, test dock, navigator, results bento and review surfaces in dark and light themes.
- New liquid-glass app icon (`icon.svg` + 192/512/Apple touch PNGs) and updated theme colours in the manifest.
- Redesigned offline result card PNG (Canvas) with glass panels, aurora glow, percentile curve and domain bars.
- Playwright E2E suite (`tools/quality/e2e/raven-iq.spec.mjs`) covering home, theme switch, practice flow, navigator, results, review, export and mobile layout.

### Changed

- Rebuilt `styles.css` around shared glass tokens; matrix and option tiles stay high-contrast paper for clinical readability and colourblind safety.
- Review detail markup uses semantic classes instead of inline styles; meta theme colours follow the new palette.
- Improved touch ergonomics: 44 px controls, compact mobile test header, responsive results and single-column flows.

### Fixed

- Classification pill contrast in light mode and long set badge overflow on narrow phones.

## [0.1.0] - 2026-12-10
- Initial release of the English offline PWA for Raven's Progressive Matrices fluid intelligence assessment.
- 36 progressive 3×3 geometric reasoning matrices across 3 difficulty sets (Foundation, Relational, Analytic Set Logic) and 5 cognitive rule domains.
- Quick Screening (18 stratified items) and untimed Procedural Practice Mode with instant rule explanations.
- Psychometric SD = 15 IQ estimation with 95% confidence interval, age-group norms, exact normal bell curve SVG, domain profile, full solution review, local history, and downloadable PNG result card.

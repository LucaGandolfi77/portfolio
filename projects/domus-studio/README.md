# Domus Studio

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-19

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

PWA offline-first per progettare planimetrie in scala reale e arredare case in 2D e 3D direttamente nel browser, senza backend né account.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/domus-studio/>

## Funzionalità principali

- **Planimetria 2D metrica**: disegno muri con snap magnetico/angolare e split automatico T/X, stanze rettangolari rapide, rilevamento automatico dei vani con calcolo `m²` in tempo reale, porte/finestre/archi con verso configurabile, righello e ricalco di piantine caricate da immagine con calibrazione a 2 punti.
- **Motore 3D in tempo reale**: sincronizzazione istantanea con lo stato 2D, muri con fori reali, infissi e vetri, auto-cutaway delle pareti, materiali PBR procedurali con UV metriche, luce solare dinamica per ora del giorno e illuminazione interna.
- **Arredo parametrico (60+ elementi)**: soggiorno, cucina, camera, bagno, studio, illuminazione, decorazioni ed esterno, con ridimensionamento parametrico, personalizzazione materiali/colori e interazione sia in 2D sia in 3D (orbita e prima persona).
- **Strumenti pratici offline**: multi-piano con ghosting del livello inferiore, auto-arredo assistito in 5 stili, advisor ergonomia (aperture porte, passaggi stretti, rapporto aeroilluminante `1/8`), preventivo e computo superfici/pittura con export CSV, planimetria quotata SVG/stampa in scala, snapshot 3D PNG e salvataggio locale in IndexedDB + backup `.casa.json`.

## Test

```bash
node --test projects/domus-studio/tests/*.test.mjs
npm run check
npm run versions:check
```

# QA log — AURORA — L'ultima pellicola

Registro delle verifiche tecniche, narrative e visive del progetto. Gli asset
intermedi (kit grezzo, texture procedurali, cache Python) restano fuori dal
commit tramite `.gitignore`; nel repository entrano solo GLB compresso, fondali
WebP, environment map, icone e sorgenti.

## Ambiente

- Blender 5.3.1 headless, Cycles CPU (2 vCPU, 8 GB RAM, nessuna GPU), build
  deterministico (`--factory-startup`).
- Node 24, Vite 7, Three.js 0.180, TypeScript 5.9, `gltfpack` 0.25, Vitest 3,
  Playwright 1.65 (Chromium desktop + emulazione iPhone).

## Pipeline asset

| Asset | Comando | Esito |
|---|---|---|
| Kit prop + personaggi | `npm run kit` | 47 oggetti (21 prop, 6 lettere neon, 20 parti di 5 personaggi), ~27k poligoni, AO baked in `COLOR_0`, `public/models/kit-aurora.glb` 1.12 MB (~1.1 MB meshopt) |
| Fondali | `npm run backdrops` | 5 still Cycles 1280×720 WebP (Adaptive Sampling + OpenImageDenoise, AgX Medium High Contrast): `backdrop-cabina.webp` 29.8 kB, `backdrop-paese.webp` 64.0 kB, `backdrop-biglietto.webp` 43.3 kB, `backdrop-brucia.webp` 38.3 kB, `backdrop-luce.webp` 48.0 kB |
| Environment map | `npm run env` | 5 equirettangolari 1024×512 WebP (3.4–4.1 kB ciascuna) |
| Terreno | incluso in `npm run kit` | `ground-detail.webp` 2.1 kB, `ground-normal.webp` 4.0 kB |
| Icone PWA | `node tools/quality/generate-aurora-icons.mjs` | 4 PNG (192, 512, maskable 512, apple-touch 180) + `og-1200x630.png` |

## Difetti rilevati e correzioni

| Ambito | Difetto | Correzione |
|---|---|---|
| Insegna AURORA (mondo e fondale) | L'insegna `marqueeSign` era collocata a `y=5.1`, dentro la pensilina della facciata: nel render del paese e nel mondo 3D restava coperta. | Insegna alzata a `y=5.95` sopra la pensilina, con le lettere del kit ricomposte come nodi figli (`letter-0-A` … `letter-5-A`) così il neon rotto funziona sia col kit sia col procedurale. |
| Neon rotto | `breakNeonLetters` oscurava gli indici 1 e 3 di `AURORA` (U e O) invece di U e R. | Corretto su `letter-1-U` e `letter-4-R`. |
| Kit Blender | Il materiale `accent_glow` non veniva esportato perché nessun builder lo usava; `tests/kit.test.ts` lo pretende tra i materiali ritintabili. | Aggiunta una striscia `accent_glow` sotto il marquee; kit ricostruito e test verde. |
| Test motore | Il controllo «dialogo opzionale già concluso» usava `d1_foto`, che è `retryable` per design; mancava una voce di diario per il fotogramma `giuramentoRoma`. | Test aggiornato su `d2_nino`; aggiunta la voce «La luce perfetta» e controllo automatico che ogni fotogramma della storia abbia il suo fotogramma nel diario. |
| Tipi | Chiavi di ritinta (`accent_glow`, `bronze`, `water`) passate a `kitProp` ma non presenti in `KitRetint`; `DustMotes`/`Smoke` con campi inutilizzati; import mancante di `createProjectionScreen`. | Rimossi i campi ridondanti, aggiunto l'import, `tsc --noEmit` pulito. |
| E2E | La sostituzione del titolo nella specifica copiata aveva inserito l'apostrofo italiano dentro stringhe JS con apici singoli e atteso il titolo completo nell'`h1` invece che in `.title-copy h1`. | Specifica corretta (`"AURORA — L'ULTIMA PELLICOLA"`, `h1 = AURORA`, `h2 = The Last Reel`); verificata con `node --check`. Aggiunto `test.describe.configure({ mode: 'serial' })` per ridurre la memoria simultanea in software WebGL. |
| Lettere neon | La `A` di `AURORA` aveva le due gambe inclinate al contrario (si leggeva `∀`); emerso dai fondali Cycles del paese. | Invertiti i segni di rotazione delle gambe in `props.ts` e in `build_kit.py`; kit ricompresso e `backdrop-paese.webp` rirenderizzato. |
| Interfaccia dialogo | Il narratore aveva `name` vuoto in `CHARACTERS`, quindi l'intestazione della battuta restava senza etichetta. | `dialogueHtml` usa `tt("narrator")` ("Voce" / "Voice") per il narratore. |
| Leggibilità sala | I rulli III–IV risultavano troppo scuri in software WebGL. | Alzate esposizione, luce ambiente e key direction (`addHall`/`buildLighting`), senza cambiare le palette; verificato con screenshot di tutti i cinque rulli. |

## Verifiche finali

- **Typecheck + build**: `npm run build` — TypeScript pulito, build Vite in
  `dist/` con chunk separati (Three.js, world, kit, GLTFLoader, meshopt).
- **Unit test**: `npm test` — 6 file, 40 test verdi:
  - `content`: 5 rulli, 27 scene, hotspot coerenti, link e scelte validi,
    ogni requisito del diario coperto, ogni fotogramma con voce di diario,
    finali `aurora`/`bruciato`/`copia`/`ultimo`, nessun segnaposto.
  - `engine`: avvio e fatti, blocchi e `retryable`, fotogrammi preservati e
    flag ripristinati al riavvolgimento, alleanza persa/selezionata nei bivi
    duali, completamento rulli, percorso completo al finale segreto con 3
    giunte, degradazione a «Il quadro bruciato» senza requisiti o con 5
    giunte, finali diretti, hotspot disponibili.
  - `i18n`: chiavi IT/EN allineate (218 chiavi), segnaposto coerenti, ogni
    campo localizzato di rulli, hotspot, scene, personaggi, diario e finali.
  - `save`: validazione stretta dello stato (`chapter` 1–5, `rewinds >= 0`,
    `finalChoice` tra `ultimo`/`copia`/`proietta`), round-trip JSON,
    interpolazione stringhe.
  - `quality`: rilevamento iPhone/iPadOS/Android, tier alti/medi/bassi,
    override manuale, forzatura low su WebGL software, budget pixel ratio.
  - `kit`: 47 nodi esatti (21 prop + 20 parti personaggi + 6 lettere),
    materiali ritintabili, `COLOR_0` e `TEXCOORD_0` su ogni primitiva,
    12 texture PBR (6 famiglie × dettaglio + normal), baseColorFactor +
    baseColorTexture + normalTexture sui materiali ritintabili.
- **E2E Playwright** (`npm run test:e2e`): 8 test verdi (4 su `chromium` desktop, 4 su `mobile-chromium` con emulazione iPhone 13), eseguiti con `--workers=1`: localizzazione titolo/documento e focus trap, kit Blender caricato, fallback procedurale senza kit, cicli del profilo grafico con persistenza `aurora.graphics.v1`, `prefers-reduced-motion`, recupero del mondo 3D dopo perdita del contesto WebGL. Tempi: ~1,7 min desktop, ~1,1 min mobile.
- **Versioning portfolio**: `node scripts/versioning/validate-versions.js` —
  0 errori; `data/catalog.json` e `assets/js/catalog-data.js` aggiornati con
  la voce `aurora-ultima-pellicola` (alpha, 0.1.0, 2026-12-21).

## Scelte visive e compromessi

- Ambienti come diorami a tre pareti (fondo + lati, lato camera aperto) per
  una camera libera in terza persona senza tagli di muri.
- La pioggia del rullo IV cade fuori dal vano laterale della sala: la scena è
  interna, il temporale resta visibile e il particellare non attraversa il
  soffitto.
- Sul finale il fascio del proiettore è un cono additivo con polvere in
  movimento; su mobile le particelle scalano col profilo qualità.
- Il piano del proiettore e le luci emissive usano materiali clonati dai
  prop: il flicker è per-istanza e non tocca il template GLB condiviso.
- Il volume del kit (`~3.2 MB` grezzo, `1.12 MB` compresso) e i fondali WebP
  (`~210 kB` totali) restano leggeri per l'offline; il service worker li
  scalda dopo il primo idle.

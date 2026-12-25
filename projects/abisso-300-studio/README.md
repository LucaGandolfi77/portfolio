# ABISSO 300 — cronografo subacqueo in stile horology premium

Progetto Blender completo e modificabile: cronografo subacqueo **ABISSO 300** (design originale brand-neutral) con cassa in acciaio, lunetta in ceramica verde foresta, quadrante sunburst verde, tre contatori, datario, vetro zaffiro, bracciale in acciaio a tre file con chiusura deployante, set fotografico da studio, sei still Cycles e un'animazione di presentazione di **10,0 secondi** a 24 fps.

![Hero](renders/final/01_hero_front.jpg)

## Deliverable

```text
projects/abisso-300-studio/
├── abisso_300.blend                # progetto master modificabile, font packed
├── README.md
├── QA.md                            # registro difetti / correzioni sui render intermedi
├── .gitignore
├── reports/                         # validazioni scena, still e video
├── scripts/
│   ├── watchlib.py                  # helper geometrici (loft, lathe, knurl, testi, prismi…)
│   ├── watch_materials.py           # acciai, ceramica, quadrante sunburst, lume, zaffiro, marmo
│   ├── build_watch.py               # cassa, lunetta, quadrante, sfere, bracciale, chiusura
│   ├── build_studio.py              # set, luci, softbox, camere still
│   ├── animate_watch.py             # camere animate, marker, sfere, lunetta, pulsanti
│   ├── build_all.py                 # orchestratore build → .blend
│   ├── render_stills.py             # still Cycles + modalità notturna lume
│   ├── render_clips.py              # clip 3D Cycles (hero orbit, macro quadrante)
│   ├── finalize_stills.py           # finalizzazione 1440×810 → 1920×1080
│   ├── compose_video.py             # montaggio 2.5D + clip 3D + titoli + MP4 CRF 25
│   ├── make_assets.py               # contact sheet, JPEG web, sheet iterazioni
│   ├── validate_scene.py / validate_still_dims.py / validate_video.py
│   └── build_all.sh
├── renders/
│   ├── drafts/iter-01 … iter-08/    # render intermedi esaminati nel QA
│   ├── final_raw/                   # render nativi 1440×810 (6 spp + OIDN, lean bounces)
│   ├── clips/                       # frame clip 3D (hero 12 fps → 24; macro 24 fps)
│   └── final/                       # 6 JPG web + contact_sheet.jpg (PNG master locali)
└── video/
    ├── abisso300_presentation_1080p24.mp4   # video finale 10,0 s, H.264 CRF 25 (~2,1 MB)
    └── abisso300_poster.jpg
```

### Cosa è versionato su Git
Sono tracciati: `.gitignore`, `abisso_300.blend`, `scripts/`, `README.md`, `QA.md`, `reports/`, i sei JPG web in `renders/final/` con `contact_sheet.jpg`, il video leggero in `video/` e il poster. PNG lossless, `final_raw/`, `clips/`, `drafts/` e `video_check/` restano in locale, sono esclusi da `.gitignore` e rigenerabili con gli script.

## Immagini finali — `renders/final/`

| File | Contenuto |
|---|---|
| `01_hero_front.png` | Hero tre quarti del cronografo in piedi sul plinto in marmo verde |
| `02_dial_macro.png` | Macro del quadrante: sunburst verde, tre contatori, datario, indici e sfere |
| `03_bezel_crown.png` | Macro su lunetta, ceramica, corona, pulsanti crono e profilo cassa |
| `04_bracelet_clasp.png` | Dettaglio bracciale a tre file, chiusura deployante e fondello |
| `05_lume_night.png` | Scatto notturno con indici, sfere e pip in lume luminoso |
| `06_studio_wide.png` | Campo largo del set: plinto, arco verde, pilastro, softbox e treppiedi |

Ogni PNG è affiancato da un JPG web (qualità 92); `contact_sheet.jpg` raccoglie i sei scatti con didascalie.

## Animazione — `video/abisso300_presentation_1080p24.mp4`

- **Formato:** MP4 H.264 High (libx264 CRF 25, preset slow), yuv420p, 1920×1080, 24 fps, 240 frame = 10,000 s, video leggero (~2,1 MB), muto.
- **Storyboard:**

| Shot | Frame | Durata | Contenuto |
|---|---|---|---|
| S1 | 1–42 | 1,75 s | Campo largo studio, push-in 2.5D con titolo d'apertura «ABISSO 300» |
| S2 | 43–84 | 1,75 s | **Clip 3D:** orbita della camera attorno al cronografo, sfera crono in movimento |
| S3 | 85–108 | 1,00 s | **Clip 3D macro (24 fps nativi):** pulsante crono premuto, lunetta a scatti, sfera crono che avanza, camera che stringe sul quadrante |
| S4 | 109–144 | 1,50 s | Dettaglio bracciale e chiusura, push-in 2.5D |
| S5 | 145–180 | 1,50 s | Still notturno lume, push-in lento con leggero respiro del glow |
| S6 | 181–240 | 2,50 s | Pull-back sull'hero, titolo finale, dissolvenza |

- **Pipeline ibrida (hardware CPU-only):** clip 3D Cycles a 640×360, 3 spp + OpenImageDenoise, upscale 1080p Lanczos + unsharp; S2 renderizzata su frame dispari (12 fps, 23 frame) e interpolata 24 fps con FFmpeg `minterpolate`, S3 a 24 fps nativi (24 frame). S1, S4, S5 e S6 sono movimenti 2.5D sub-pixel dagli still Cycles. Titoli, vignettatura e grana sono applicati in compositing.

## Modello e materiali

### Cronografo (`WATCH_ABISSO`, figlio di `ABISSO_Root`)
- Cassa acciaio Ø 41,8 mm (lunetta Ø 44,8 mm), spessore ~14 mm, anse curva ~50 mm, fianchi spazzolati, smussi lucidi, protezioni corona, valvola elio a ore 9.
- Lunetta girevole con bordo a moneta (84 tacche), ceramica verde bosco, scala minuti/numeri 10–50, triangolo e pip in lume, accento rame a ore 12.
- Quadrante sunburst verde foresta con anisotropia radiale, rehaut, scala minuti, 12 indici applicati in acciaio con lume crema, logo «ABISSO 300», testi tecnici.
- Tre contatori: piccoli secondi a ore 9, contatore minuti a ore 3, contatore ore a ore 6, con finitura snail, tacche, numeri e sfere in acciaio. Datario a ore 4:30 con cornice lucida.
- Sfere ore/minuti a bastone con lume, sfera crono centrale in acciaio con punta in rame e contrappeso, perno centrale. Posa statica 10:09:30, crono a 38 s.
- Vetro zaffiro bombato trasparente con riflessi anti-riflesso (shader fake-glass, senza caustiche), corona zigrinata con emblema, due pulsanti crono (2H mobile), fondello avvitato inciso con viti e anello scanalato.
- Bracciale a tre file (maglie esterne spazzolate, centrali lucide) con rastremazione 20,8 → 18,6 mm, 24 maglie + end link + chiusura deployante con flip-lock inciso, pulsanti laterali e sicurezza.

### Materiali principali (`scripts/watch_materials.py`)
| Materiale | Note |
|---|---|
| `Steel_Brushed`, `Steel_Satin`, `Steel_Polished`, `Steel_Clasp`, `Steel_Dark` | Acciai procedurali con anisotropia, righe di spazzolatura, rugosità 0,075–0,44 |
| `Ceramic_Green` | Ceramica verde profondo lucida con coat |
| `Dial_Sunburst`, `Dial_Subdial` | Quadrante metallico verde con tangente radiale e anisotropia; contatori con finitura a giri concentrici |
| `Lume_Cream` | Lume crema con emissione (potenziata nella scena notturna) |
| `Crystal_Sapphire` | Vetro zaffiro trasparente con riflessi blu/verde tenui per angolo |
| `Ink_Cream`, `Ink_Copper`, `Ink_Black`, `Date_Card` | Inchiostri, accento rame, datario |
| `Marble_Green`, `Studio_GreenArch`, `Studio_Sand`, `Studio_Stone`, `Studio_Cyc` | Marmo verde procedurale con venature, arco verde, travertino, pietra scura, cyclorama |

### Set e luci (`STUDIO`, `LIGHTS`, `STUDIO_EQUIPMENT`)
- Cyclorama caldo, plinto in marmo verde con anello in ottone, arco verde profondo, pilastro in travertino sabbia, blocco in pietra scura con sfera in ottone.
- Luci: softbox chiave alta (visibile nel wide), chiave frontale morbida, fill freddo, strip frontale, due rim strip, top strip, riempimento posteriore, lavaggio fondo, lavaggio cyclorama, kicker plinto, catch light, luce dedicata chiusura, più due luci d'accento per la scena lume.
- Modalità notturna (`render_stills.py --cams lume`): luci studio quasi spente, accenti verde/blu tenui, emissione `Lume_Cream` potenziata.

## Progetto Blender modificabile

- Collezioni: `WATCH_ABISSO`, `STUDIO` + `STUDIO_EQUIPMENT`, `LIGHTS`, `CAMERAS`, `ANIMATION`.
- Camere still: `CAM_Hero_Front`, `CAM_Dial_Macro`, `CAM_Bezel_Crown`, `CAM_Bracelet_Clasp`, `CAM_Lume_Night`, `CAM_Wide_Studio`, `CAM_Profile`.
- Camere animazione: `ANIM_Cam_Hero` e `ANIM_Cam_Macro` con vincolo `Track To`; marker `S1_Wide`, `S2_HeroOrbit`, `S3_DialMacro`, `S4_Bracelet`, `S5_LumeNight`, `S6_HeroFinal`.
- Animazioni: `Hand_Chrono`, `Hand_SmallSeconds`, `Hand_MinCounter`, `Pusher_2H_Moving`, `Bezel_Root` (due scatti da 6°).
- Frame range 1–240, 24 fps, AgX Medium High Contrast; font Liberation Sans packed; nessuna texture esterna o add-on richiesto.

## Riproduzione

Dipendenze: Blender 5.3.x; per compositing e utilità Python: `pillow`, `numpy`, `imageio-ffmpeg`.

```bash
cd projects/abisso-300-studio

# Build scena + validazione
blender -b --factory-startup --python scripts/build_all.py
blender -b abisso_300.blend --python scripts/validate_scene.py

# Still finali: raw 1440x810, 6 spp + OIDN, lean bounces → finalizzazione 1920x1080
for cam in hero dial bezel bracelet lume wide; do
  blender -b abisso_300.blend --python scripts/render_stills.py -- \
    --cams "$cam" --res 1440x810 --spp 6 --adaptive 0 --lean --outdir renders/final_raw
done
python3 scripts/finalize_stills.py --raw renders/final_raw --out renders/final

# Clip 3D (hero orbit su frame dispari 12 fps → interpolata; macro 24 fps nativi)
blender -b abisso_300.blend --python scripts/render_clips.py -- \
  --clip all --res 640x360 --spp 3 --adaptive 0 --outdir renders/clips

# Compositing, validazione e asset
python3 scripts/compose_video.py
python3 scripts/validate_video.py
python3 scripts/validate_still_dims.py
python3 scripts/make_assets.py

# Oppure pipeline completa:
bash scripts/build_all.sh
```

## QA e limiti dichiarati

- Il dettaglio delle revisioni è in [`QA.md`](QA.md); i render intermedi sono in `renders/drafts/`.
- Software rendering CPU-only: still nativi 1440×810 (6 spp + OIDN) finalizzati 1920×1080 con Lanczos + unsharp; clip 3D 640×360 3 spp + OIDN interpolate/upscalate a 1080p. I file consegnati sono tutti 1920×1080.
- Design concept originale brand-neutral «ABISSO 300»: nessun logo o marchio reale è riprodotto.
- Video senza audio.
- Validazione finale: `validate_scene.py` senza errori né warning (505 oggetti, 425 mesh, 27 materiali, 28 testi, 15 luci, 9 camere, ~56k triangoli base; marker S1 1, S2 43, S3 85, S4 109, S5 145, S6 181; watch alto 75,9 mm con appoggio a z=0,0752 m). `validate_still_dims.py` conferma 6 PNG 1920×1080. `validate_video.py` conferma 240 frame, 24 fps, 10,0 s, 1920×1080, H.264 High yuv420p, 2.077.763 byte. Report in `reports/`, frame di controllo e contact sheet in `renders/video_check/`.

## Tempi di render misurati (2 vCPU, nessuna GPU)

| Fase | Impostazioni | Tempo |
|---|---|---|
| Still raw (`final_raw`) | 1440×810, 6 spp + OIDN, lean bounces | 65–83 s per immagine (~7,7 min per il set finale) |
| Clip 3D hero orbit | 640×360, 3 spp + OIDN, 23 frame (12 fps) | ~8–15 s/frame (~4 min) |
| Clip 3D macro quadrante | 640×360, 3 spp + OIDN, 24 frame (24 fps) | ~9–17 s/frame (~5 min) |
| Compositing + encoding | Pillow/NumPy + `minterpolate` + libx264 CRF 25 | ~4 min |

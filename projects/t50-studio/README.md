# T-50 Studio — fotocamera mirrorless in stile Fujifilm X-T50

Progetto Blender completo e modificabile: fotocamera compatta **T-50** (design originale, senza marchi reali) con corpo in alluminio satinato, ghiere zigrinate, impugnatura, obiettivo zoom **T 18-55 mm F2.8-4 OIS**, set fotografico da studio, sei still Cycles e un'animazione di presentazione di **10,0 secondi** a 24 fps.

![Hero](renders/final/01_hero_front.jpg)

## Deliverable

```text
projects/t50-studio/
├── t50_studio.blend                 # progetto master modificabile, font packed
├── README.md                        # questo file
├── QA.md                            # registro difetti / correzioni sui render intermedi
├── reports/                         # report testuali di validazione scena e video
├── scripts/
│   ├── t50lib.py                    # helper geometrici (loft, lathe, knurl, testi…)
│   ├── t50_materials.py             # libreria materiali PBR procedurali
│   ├── build_camera.py              # corpo, EVF, ghiere, obiettivo, LCD, dettagli
│   ├── build_studio.py              # cyclorama, plinto, arco, softbox, luci, camere
│   ├── animate_t50.py               # camere animate, marker, rotazioni ghiere
│   ├── build_all.py                 # orchestratore build → .blend
│   ├── render_stills.py             # render still (draft/final, per camera)
│   ├── render_clips.py              # clip 3D Cycles (hero orbit, lens macro)
│   ├── finalize_stills.py           # finalizzazione 1600×900 → 1920×1080 (Lanczos + unsharp)
│   ├── compose_video.py             # montaggio 2.5D + clip 3D + titoli + encoding MP4
│   ├── make_assets.py               # contact sheet, JPEG web, sheet iterazioni
│   ├── validate_scene.py            # validazione .blend (Blender)
│   ├── validate_still_dims.py       # verifica dimensioni/formato still finali
│   ├── validate_video.py            # validazione MP4 + frame di controllo
│   └── build_all.sh                 # pipeline completa
├── renders/
│   ├── drafts/iter-01 … iter-07/    # render intermedi esaminati durante il QA (+ contact sheet)
│   ├── final_raw/                   # render Cycles nativi 1600×900 (10–16 spp + OIDN)
│   ├── clips/                       # frame delle clip 3D (hero 12 fps → 24; lens 24 fps)
│   ├── video_check/                 # frame di controllo + contact_sheet_video.jpg
│   └── final/                       # 6 still PNG + JPG + contact_sheet.jpg
└── video/
    ├── t50_presentation_1080p24.mp4 # video finale 10,0 s (H.264, ~2,25 MB)
    └── t50_poster.jpg
```

### Cosa è versionato su Git
Sono tracciati: `.gitignore`, `t50_studio.blend`, `scripts/`, `README.md`, `QA.md`, `reports/`, i sei JPG web in `renders/final/` con `contact_sheet.jpg`, il video leggero in `video/` e il poster. PNG lossless, `final_raw/`, `clips/`, `drafts/` e `video_check/` restano in locale, sono esclusi da `.gitignore` e rigenerabili con gli script.

## Immagini finali — `renders/final/`

| File | Contenuto |
|---|---|
| `01_hero_front.png` | Hero tre quarti frontale sul plinto in pietra con anello in ottone, arco verde e pilastro sabbia sfocati |
| `02_top_plate.png` | Vista dall'alto: ghiere zigrinate (simulazioni pellicola, tempi, compensazione), slitta a caldo, obiettivo |
| `03_detail_knurling.png` | Macro su ghiera simulazioni pellicola, zigrinatura a piramide, logo T-50 e slitta |
| `04_rear_lcd.png` | Retro con display LCD acceso (UI procedurale), mirino, joystick, comandi e impugnatura |
| `05_lens_macro.png` | Macro dell'obiettivo: vetro frontale con rivestimento, anelli interni, ghiere fuoco/zoom/diaframmi |
| `06_studio_wide.png` | Campo largo del set: softbox, strip box, treppiedi, arco verde, blocco pietra, sfera ottone, pilastro |

Ogni PNG è affiancato da un JPG web (qualità 92); `contact_sheet.jpg` raccoglie i sei scatti con didascalie.

## Animazione — `video/t50_presentation_1080p24.mp4`

- **Formato:** MP4 H.264 High (libx264 CRF 25, preset slow), yuv420p, 1920×1080, 24 fps, 240 frame = 10,000 s, ~2,25 MB, muto. I 240 frame PNG di montaggio sono generati da `compose_video.py` in `renders/video_frames/` (non inclusi per non appesantire la cartella; rigenerabili con lo script).
- **Storyboard:**

| Shot | Frame | Durata | Contenuto |
|---|---|---|---|
| S1 | 1–42 | 1,75 s | Campo largo dello studio, push-in digitale con titolo d'apertura «T-50» |
| S2 | 43–84 | 1,75 s | **Clip 3D:** orbita della camera attorno al corpo, da sinistra verso il fronte |
| S3 | 85–120 | 1,50 s | Piano superiore, zoom sulle ghiere zigrinate |
| S4 | 121–156 | 1,50 s | Retro con LCD acceso, push-in su schermo e comandi |
| S5 | 157–180 | 1,00 s | **Clip 3D macro (24 fps nativi):** obiettivo con ghiere fuoco/diaframmi/zoom in rotazione e lieve push-in |
| S6 | 181–240 | 2,50 s | Pull-back sull'hero, titolo finale, dissolvenza |

- **Pipeline ibrida (motivata dall'hardware CPU-only):** le clip 3D S2 e S5 sono renderizzate con Cycles a 960×540, 4 spp + OpenImageDenoise e portate a 1080p con Lanczos + leggero unsharp. S2 (orbita) è renderizzata su frame dispari (12 fps, 23 frame) e interpolata a 24 fps con FFmpeg `minterpolate`; S5 (macro con ghiere in rotazione) è renderizzata a 24 fps nativi (24 frame) per mantenere nitide le zigrinature. Gli shot S1, S3, S4 e S6 sono movimenti 2.5D (push-in / pull-back / slide sub-pixel) generati dagli still Cycles 1080p. Titoli, vignettatura e grana sono applicati in compositing.
- **Titoli:** apertura e chiusura in Liberation Sans, coordinati con la palette (bianco caldo, accento rame).

## Modello e materiali

### Fotocamera (`CAMERA_T50`, tutto figlio di `T50_Root`)
- Corpo 123,8 × 84 × 48,8 mm (scala reale in metri) con guscio in alluminio satinato, piastre superiore/inferiore sfaccettate, giunzioni scure, fascia in similpelle su retro e fianchi.
- Impugnatura anteriore destra in gomma vulcanizzata, scolpita con loft e suddivisa; cappuccio superiore in alluminio satinato; poggia-pollice posteriore.
- EVF centrale con slitta a caldo in acciaio, contatti dorati, oculare in gomma, display e vetro di copertura; logo «T-50» sulla fronte.
- Ghiere animate: simulazioni pellicola (12 posizioni, Ø 25,6 mm), tempi (A + 11 tempi), compensazione esposizione (±3 EV), ghiera comandi frontale e posteriore, diottria. Zigrinatura **geometrica** a piramidi (diamond knurl) generata da mesh, non da texture.
- Comandi: pulsante di scatto con collare accensione zigrinato e filettatura, Fn, levetta flash, AF joystick, pulsanti Q/AF-ON/MENU/DISP, griglie, LED, golfari, sportello porte USB-C/HDMI.
- Display LCD da 3" con UI procedurale emissiva (scene "live view" tramontana, barra informazioni, batteria, istogramma, bracketing AF) e vetro lucido trasparente.
- Obiettivo: baionetta in acciaio, anello macchinato, ghiera diaframmi zigrinata con scala 2.8–22, ghiera zoom a coste in gomma, anello argento, ghiera fuoco in alluminio con zigrinatura diamante, barilotto frontale con scritta incisa `T 18-55mm 1:2.8-4 OIS`, vetro frontale bombato con rivestimento viola/teal/verde, elementi interni, anelli concentrici e iride a 9 lamelle.

### Materiali principali (`scripts/t50_materials.py`)
| Materiale | Note |
|---|---|
| `AL_Satin`, `AL_SatinBody`, `AL_Machined`, `AL_Dark`, `AL_DialFace` | Alluminio anodizzato satinato/lavorato: metallic, rugosità 0,24–0,46, anisotropia, micro-bump e variazione di rugosità in coordinate oggetto |
| `Steel`, `Steel_Dark`, `Brass`, `Gold_Contact` | Acciaio, ottone, contatti dorati |
| `Rubber_Grip`, `Rubber_Lens`, `Leatherette` | Gomma vulcanizzata (doppio noise + bump), gomma rigata, similpelle (Voronoi distance-to-edge + noise) |
| `Glass_Coated`, `Glass_Inner` | Vetri con rivestimento AR: Transparent + Glossy con gradiente cromatico per angolo (Layer Weight) |
| `LCD_Cover`, `Glass_Dark`, `Glass_Amber` | Vetri display, mirino, lampada AF |
| `UI_*` | Materiali emissivi per la UI LCD e il display EVF |
| `Studio_Cyc`, `Studio_Green`, `Studio_Stone`, `Studio_Sand`, `Softbox_Glow` | Materiali procedurali del set e pannelli luminosi visibili solo alla camera |

### Set e luci (`STUDIO`, `LIGHTS`, `STUDIO_EQUIPMENT`)
- Cyclorama curvo 10,4 × 4,6 m, plinto in pietra scura con anello in ottone, arco verde profondo, pilastro in travertino sabbia, blocco in pietra con sfera in ottone.
- Softbox chiave alta (visibile nel wide), luce chiave frontale morbida, fill freddo, strip frontale, due rim strip (destra fredda, sinistra calda), strip top, riempimento posteriore, spot di lavaggio fondo, luce di lavaggio cyclorama, kicker plinto e catch light obiettivo.
- Attrezzatura modellata: softbox, strip box, riflettore circolare, treppiedi e colonne.

## Progetto Blender modificabile

- Collezioni: `CAMERA_T50` (corpo, obiettivo, ghiere), `STUDIO` + `STUDIO_EQUIPMENT`, `LIGHTS`, `CAMERAS`, `ANIMATION`.
- Camere still: `CAM_Hero_Front`, `CAM_Top_Plate`, `CAM_Detail_Knurl`, `CAM_Rear_LCD`, `CAM_Lens_Macro`, `CAM_Wide_Studio`, `CAM_Profile`.
- Camere animazione: `ANIM_Cam_Hero` e `ANIM_Cam_Lens` con vincolo `Track To` verso empty animati; marker di timeline `S1_Wide`, `S2_HeroOrbit`, `S3_TopPlate`, `S4_RearLCD`, `S5_LensMacro`, `S6_HeroFinal` con camera associata.
- Animazioni: `Focus_Ring` (-58°), `Aperture_Ring` (+30°), `Zoom_Ring` (+16°) tra i frame 157–180; `Dial_FilmSim` (+30°) tra 85–120 (pronta per eventuali render 3D dello shot top).
- Frame range 1–240, 24 fps, AgX Medium High Contrast; esposizioni per-camera gestite da `render_stills.py`.
- Font Liberation Sans impacchettati nel `.blend`; nessuna texture esterna o add-on richiesto per aprire il progetto.

## Riproduzione

Dipendenze: Blender 5.3.x; per compositing e utilità Python: `pillow`, `numpy`, `imageio-ffmpeg` (per il binario FFmpeg).

```bash
cd projects/t50-studio

# 1) Ricostruisce il .blend (fotocamera + studio + animazione) e valida la scena
blender -b --factory-startup --python scripts/build_all.py
blender -b t50_studio.blend --python scripts/validate_scene.py

# 2) Still finali: render Cycles 1600x900 (10-16 spp + OIDN, lean bounces), poi finalizzazione 1920x1080
for spec in "hero 16" "top 12" "detail 14" "rear 12" "lens 14" "wide 10"; do
  set -- $spec
  blender -b t50_studio.blend --python scripts/render_stills.py -- \
    --cams "$1" --res 1600x900 --spp "$2" --adaptive 0 --lean --outdir renders/final_raw
done
python3 scripts/finalize_stills.py --raw renders/final_raw --out renders/final

# 3) Clip 3D per l'animazione (hero orbit su frame dispari 12 fps -> interpolata; lens macro 24 fps nativi)
blender -b t50_studio.blend --python scripts/render_clips.py -- \
  --clip all --res 960x540 --spp 4 --adaptive 0 --outdir renders/clips

# 4) Montaggio, titoli, encoding, validazione e contact sheet
python3 scripts/compose_video.py
python3 scripts/validate_video.py
python3 scripts/make_assets.py

# Oppure l'intera pipeline:
bash scripts/build_all.sh
```

È possibile renderizzare qualsiasi camera con `render_stills.py` (es. `--cams lens --res 2560x1440 --spp 96`), esplorare il `.blend` a frame 43 (hero orbit) o 170 (lens macro) e modificare liberamente materiali, luci e camera.

## Tempi di render misurati (2 vCPU, nessuna GPU)

| Fase | Impostazioni | Tempo |
|---|---|---|
| Still raw (`final_raw`) | 1600×900, lean bounces, OIDN: wide 10 spp, top/rear 12 spp, detail/lens 14 spp, hero 16 spp | 108–164 s per immagine (~13 min totali) |
| Clip 3D hero orbit | 960×540, 4 spp + OIDN, 23 frame (12 fps) | ~21–22 s/frame (~8,5 min) |
| Clip 3D lens macro | 960×540, 4 spp + OIDN, 24 frame (24 fps) | ~22–26 s/frame (~9 min) |
| Compositing + encoding | Pillow/NumPy + `minterpolate` + libx264 CRF 25 | ~5 min |

## QA e limiti dichiarati

- Il dettaglio delle revisioni (difetti rilevati, causa e correzione) è in [`QA.md`](QA.md); i render intermedi sono in `renders/drafts/`.
- Software rendering CPU-only: tempi di render contenuti con tecniche ibride 3D + 2.5D. Gli still sono renderizzati a 1600×900 con 10–16 spp + OIDN e finalizzati a 1920×1080 (Lanczos + leggero unsharp); le clip 3D sono a 960×540 4 spp + OIDN (hero orbit interpolata 12→24 fps, lens macro a 24 fps nativi) e portate a 1080p. I file consegnati sono tutti 1920×1080.
- Design concept originale brand-neutral «T-50»: nessun logo o marchio reale è riprodotto.
- Video senza audio.
- Validazione finale: `validate_scene.py` senza errori né warning (449 oggetti, 278 mesh, ~120k triangoli base, 129 testi, 12 luci, 9 camere); `validate_still_dims.py` conferma 6 PNG 1920×1080; `validate_video.py` conferma 240 frame, 24 fps, 10,0 s, 1920×1080, H.264 yuv420p, 2.254.362 byte. I report sono in `reports/`; il contact sheet dei fotogrammi del video è in `renders/video_check/contact_sheet_video.jpg`.

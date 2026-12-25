# OTTAGONO — moka 3 tazze in alluminio pressofuso

Progetto Blender completo e modificabile: moka classica **OTTAGONO** da 3 tazze (design originale brand-neutral) in alluminio pressofuso satinato con manico e pomello in bachelite nera, valvola in ottone, camera superiore cava con coperchio apribile e crema di caffè che sale; ambientazione in una cucina italiana luminosa con piastrelle verde bottiglia e luce del mattino. Sei still Cycles e un'animazione di presentazione di **10,0 secondi** a 24 fps.

![Hero](renders/final/01_hero_front.jpg)

## Deliverable

```text
projects/ottagono-moka/
├── ottagono_moka.blend             # progetto master modificabile, font packed
├── README.md
├── QA.md                            # registro difetti / correzioni sui render intermedi
├── .gitignore
├── reports/                         # validazioni scena, still e video
├── scripts/
│   ├── mokalib.py                   # helper geometrici (loft, lathe, revolve, testi…)
│   ├── moka_materials.py            # alluminio pressofuso, bachelite, ottone, caffè, materiali cucina
│   ├── build_moka.py                # caldaia, camera cava, beccuccio, valvola, manico, coperchio, caffè
│   ├── build_kitchen.py             # cucina, piastrelle, marmo, mensola, tazzina, chicchi, luci, camere
│   ├── animate_moka.py              # camere animate, marker, coperchio, crema
│   ├── build_all.py / build_all.sh
│   ├── render_stills.py             # still Cycles (openlid usa la posa al frame 142)
│   ├── render_clips.py              # clip 3D Cycles (orbita + coperchio/crema)
│   ├── finalize_stills.py           # finalizzazione 1440×810 → 1920×1080
│   ├── compose_video.py             # montaggio 2.5D + clip 3D + titoli + MP4 CRF 25
│   ├── make_assets.py               # contact sheet, JPEG web, sheet iterazioni
│   ├── validate_scene.py / validate_still_dims.py / validate_video.py
├── renders/
│   ├── drafts/iter-01 … iter-04/    # render intermedi esaminati nel QA (+ contact sheet)
│   ├── final_raw/                   # render nativi 1440×810 (6 spp + OIDN, lean bounces)
│   ├── clips/                       # frame clip 3D (orbit 12→24 fps; coffee 24 fps)
│   ├── video_check/                 # frame e contact sheet di controllo del video
│   └── final/                       # 6 JPG web + contact_sheet.jpg (PNG master locali)
└── video/
    ├── ottagono_presentation_1080p24.mp4   # video finale 10,0 s, H.264 CRF 25 (~1,8 MB)
    └── ottagono_poster.jpg
```

### Cosa è versionato su Git
Sono tracciati: `.gitignore`, `ottagono_moka.blend`, `scripts/`, `README.md`, `QA.md`, `reports/`, i sei JPG web in `renders/final/` con `contact_sheet.jpg`, il video leggero in `video/` e il poster. PNG lossless, `final_raw/`, `clips/`, `drafts/` e `video_check/` restano in locale, sono esclusi da `.gitignore` e rigenerabili con gli script.

## Immagini finali — `renders/final/`

| File | Contenuto |
|---|---|
| `01_hero_front.png` | Hero frontale della moka sul marmo, tazzina e cucchiaino a destra, piastrelle verdi |
| `02_octagon_macro.png` | Macro sulle sfaccettature ottagonali, punzonatura OTTAGONO e valvola in ottone |
| `03_handle_lid.png` | Dettaglio manico e pomello in bachelite, cerniera e coperchio |
| `04_open_lid_coffee.png` | Coperchio aperto, camera cava e crema di caffè salita fino al bordo |
| `05_breakfast_set.png` | Still life colazione: moka, tazzina, piattino, cucchiaino, tovagliolo, chicchi |
| `06_kitchen_wide.png` | Campo largo della cucina: piastrelle zellige, luce finestra, mensola e set |

Ogni PNG è affiancato da un JPG web (qualità 92); `contact_sheet.jpg` raccoglie i sei scatti con didascalie.

## Animazione — `video/ottagono_presentation_1080p24.mp4`

- **Formato:** MP4 H.264 High (libx264 CRF 25, preset slow), yuv420p, 1920×1080, 24 fps, 240 frame = 10,000 s, ~1,8 MB, muto.
- **Storyboard:**

| Shot | Frame | Durata | Contenuto |
|---|---|---|---|
| S1 | 1–42 | 1,75 s | Cucina in campo largo, push-in 2.5D con titolo «OTTAGONO» |
| S2 | 43–84 | 1,75 s | **Clip 3D:** orbita attorno alla moka chiusa, luce che scivola sulle sfaccettature |
| S3 | 85–114 | 1,25 s | Macro 2.5D su ottagono, punzonatura e valvola in ottone |
| S4 | 115–144 | 1,25 s | **Clip 3D (24 fps nativi):** il coperchio si apre, la crema sale nella camera ottagonale |
| S5 | 145–180 | 1,50 s | Still life della colazione, push-in 2.5D |
| S6 | 181–240 | 2,50 s | Pull-back sull'hero, titolo finale, dissolvenza |

- **Pipeline ibrida (hardware CPU-only):** clip 3D Cycles a 640×360, 3 spp + OpenImageDenoise, upscale 1080p Lanczos + unsharp; S2 renderizzata su frame dispari (12 fps, 23 frame) e interpolata 24 fps con FFmpeg `minterpolate`, S4 a 24 fps nativi (30 frame). S1, S3, S5 e S6 sono movimenti 2.5D sub-pixel dagli still Cycles. Titoli, vignettatura e grana sono applicati in compositing.

## Modello e materiali

### Moka (`MOKA_OTTAGONO`, figlio di `OTTAGONO_Root`)
- Altezza 181 mm; caldaia ottagonale in alluminio pressofuso satinato (Ø 79 → 91 mm) con raccordo al collo e guarnizione scura.
- Camera superiore ottagonale cava con pareti interne, bordo lucido, beccuccio a V integrato sul lato sinistro.
- Coperchio ottagonale bombato con cerniera a perno (apertura animata di 104°), pomello in bachelite nera a goccia e rondella in ottone.
- Manico in bachelite nera a ansa con sezione ovale, rinforzi e rivetti in alluminio lucido.
- Valvola di sicurezza in ottone (dado esagonale, collo, cappuccio, pernino e foro), punzonature «OTTAGONO» e «3 TAZZE - ALLUMINIO» sulla faccia frontale.
- Caffè: superficie con crema e micro-bollicine che sale nella camera (z 103 → 137 mm) durante lo shot S4.

### Cucina e props (`KITCHEN_SET`, `KITCHEN_PROPS`)
- Piano di lavoro in marmo crema con venature taupe, mobile verde laccato, piano inferiore; parete in piastrelle zellige verde bottiglia con fughe chiare e intonaco caldo superiori; mensola in legno scuro con tre barattoli in ceramica e coperchi in ottone.
- Tazzina espresso in porcellana bianca con manico, piattino, caffè con crema, cucchiaino in ottone, tovagliolo piegato in lino crema, 14 chicchi di caffè tostati sparsi.
- Luce: sole caldo attraverso un gobo a finestra (2×3 riquadri) che proietta macchie di luce su piastrelle e marmo, grande luce finestra morbida, fill freddo, strip superiore e laterale per l'alluminio, rimbalzo caldo, lavaggio parete e cartellino nero di negative fill.

### Materiali principali (`scripts/moka_materials.py`)
| Materiale | Note |
|---|---|
| `Al_Cast`, `Al_Machined` | Alluminio pressofuso satinato con micro-porosità (Noise + Voronoi), rugosità 0,34–0,45 e anisotropia; alluminio lucido per cerniera e rivetti |
| `Bakelite` | Bachelite nera lucida con coat e micro-bucciatura |
| `Brass`, `Porcelain_White` | Ottone per valvola/cucchiaio; porcellana con coat |
| `Coffee_Crema`, `Bean_Roasted` | Crema con gradiente radiale bruno→tan, bollicine Voronoi e bump; chicchi tostati |
| `Linen_Cream`, `Marble_Cream` | Lino con trama incrociata; marmo crema con venature procedurali |
| `Tiles_Green`, `Plaster_Cream`, `Cabinet_Green` | Zellige verdi da Brick Texture (smalto lucido + fughe opache), intonaco, lacca verde |

## Progetto Blender modificabile

- Collezioni: `MOKA_OTTAGONO`, `KITCHEN_SET`, `KITCHEN_PROPS`, `LIGHTS`, `CAMERAS`, `ANIMATION`.
- Camere still: `CAM_Hero_Front`, `CAM_Octagon_Macro`, `CAM_Handle_Lid`, `CAM_Open_Lid_Coffee`, `CAM_Breakfast_Set`, `CAM_Kitchen_Wide`, `CAM_Profile`.
- Camere animazione: `ANIM_Cam_Orbit`, `ANIM_Cam_Coffee` con vincolo `Track To`; marker `S1_Wide`, `S2_HeroOrbit`, `S3_Octagon`, `S4_CoffeeRise`, `S5_Breakfast`, `S6_HeroFinal`.
- Animazioni: `Lid_Root` (rotazione Y 0 → 104° tra i frame 115–126), `Coffee_Root` (salita z 0,103 → 0,1372 m con scala 0,86 → 1,0 tra i frame 115–137).
- Frame range 1–240, 24 fps, AgX Medium High Contrast; font Liberation Sans Bold packed; nessuna texture esterna o add-on richiesto.

## Riproduzione

Dipendenze: Blender 5.3.x; per compositing e utilità Python: `pillow`, `numpy`, `imageio-ffmpeg`.

```bash
cd projects/ottagono-moka

# Build scena + validazione
blender -b --factory-startup --python scripts/build_all.py
blender -b ottagono_moka.blend --python scripts/validate_scene.py

# Still finali: raw 1440x810, 6 spp + OIDN, lean bounces → finalizzazione 1920x1080
for cam in hero octagon handle openlid breakfast kitchen; do
  blender -b ottagono_moka.blend --python scripts/render_stills.py -- \
    --cams "$cam" --res 1440x810 --spp 6 --adaptive 0 --lean --outdir renders/final_raw
done
python3 scripts/finalize_stills.py --raw renders/final_raw --out renders/final

# Clip 3D (orbit su frame dispari 12 fps → interpolata; coffee 24 fps nativi)
blender -b ottagono_moka.blend --python scripts/render_clips.py -- \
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

- Dettaglio delle revisioni in [`QA.md`](QA.md); render intermedi in `renders/drafts/`.
- Software rendering CPU-only: still nativi 1440×810 (6 spp + OIDN) finalizzati 1920×1080 con Lanczos + unsharp; clip 3D 640×360 3 spp + OIDN interpolate/upscalate a 1080p. I file consegnati sono tutti 1920×1080.
- Il vapore è stato volutamente omesso come mesh/volume: su CPU-only e in assenza di simulazione fluidi rischiava un effetto plastica; il movimento è affidato all'apertura del coperchio e alla crema che sale.
- Design concept originale brand-neutral «OTTAGONO»: nessun logo o marchio reale è riprodotto.
- Video senza audio.
- Validazione finale: `validate_scene.py` senza errori né warning (110 oggetti, 67 mesh, 16 materiali, 2 testi, 7 luci, 9 camere, ~25,7k triangoli base; marker S1 1, S2 43, S3 85, S4 115, S5 145, S6 181). Moka: larghezza x −0,062…0,104 m, y ±0,053 m, altezza 0,1812 m, base a z=0, rotazione Z 10°. `validate_still_dims.py` conferma 6 PNG 1920×1080; `validate_video.py` conferma 240 frame, 24 fps, 10,0 s, 1920×1080, H.264 High yuv420p, 1.842.076 byte (~1,84 MB). Report in `reports/`, frame di controllo e contact sheet in `renders/video_check/`.

## Tempi di render misurati (2 vCPU, nessuna GPU)

| Fase | Impostazioni | Tempo |
|---|---|---|
| Still raw (`final_raw`) | 1440×810, 6 spp + OIDN, lean bounces | hero 77 s, octagon 145 s, handle 67 s, openlid 112 s, breakfast 110 s, kitchen 82 s (~9,9 min) |
| Clip 3D orbita | 640×360, 3 spp + OIDN, 23 frame (12 fps) | ~7–12 s/frame (~3,5 min) |
| Clip 3D coperchio + crema | 640×360, 3 spp + OIDN, 30 frame (24 fps) | ~8,5–13 s/frame (~4,8 min) |
| Compositing + encoding | Pillow/NumPy + `minterpolate` + libx264 CRF 25 | ~4 min |

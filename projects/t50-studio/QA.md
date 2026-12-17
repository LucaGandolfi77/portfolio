# QA log — T-50 Studio

Registro delle verifiche visive e tecniche eseguite sui render intermedi, con difetti rilevati e correzioni applicate.
Tutti i render intermedi citati sono conservati in `renders/drafts/`.

## Ambiente di render
- Blender 5.3.1, Cycles CPU (2 vCPU, 8 GB RAM, nessuna GPU).
- Still: render nativo 1600×900, 10–16 spp + OpenImageDenoise (lean bounces), finalizzazione 1920×1080 Lanczos + unsharp; AgX Medium High Contrast. Benchmark iniziale a 1920×1080 32 spp: oltre 7 min per singolo still su 2 vCPU, quindi si è scelto il flusso 1600×900 → 1920×1080 per completare l'intero set in tempi ragionevoli.
- Animazione: clip 3D Cycles 960×540 4 spp + OIDN, interpolazione 12→24 fps con FFmpeg, montaggio 2.5D dagli still 1080p e compositing con Pillow.

## Ciclo di revisione

| Iterazione | Ambito | Difetti rilevati | Correzioni applicate |
|---|---|---|---|
| `iter-01` | Primi draft studio (hero, wide, top) | Il campo largo era occupato dal retro della softbox e da una bandiera nera; il fondo del cyclorama risultava nero a destra; il prodotto era troppo piccolo. Top view tagliava EVF/slitta e schiacciava i bianchi; le ghiere sembravano vuote. L'obiettivo rifletteva un blu piatto e opaco. | Riposizionati camera wide, softbox chiave e riflettore; rimossa la bandiera; aggiunta luce di lavaggio cyclorama. Riframing della camera top. Riscritto lo shader del vetro con riflessi più sottili e aggiunti anelli interni al barilotto. |
| `iter-01` (modello) | EVF posteriore | L'alloggiamento del mirino copriva il vetro/display dell'oculare: si vedeva il tappo argentato del guscio. | Display EVF e vetro di copertura spostati oltre la faccia posteriore del guscio, cornice interna in plastica nera e vetro trasparente lucido. |
| `iter-02` | Hero, wide, top | Il vetro frontale mostrava un riflesso rosa salmone troppo esteso; luce piatta sul corpo; arco verde spento e campo largo ancora con prodotto piccolo. | Ridotta la componente gloss e la tinta calda del rivestimento; aggiunta key frontale morbida + strip anteriore; camera wide spostata sul lato destro per mostrare la softbox accesa; arco verde più profondo. |
| `iter-03` | Hero, wide, lens macro | Il campo largo risultava ancora chiaro e piatto; la softbox chiave si vedeva di spalle; il vetro dell'obiettivo era troppo scuro. | Nuova posizione della softbox chiave rispetto alla camera wide; luce di lavaggio ridotta; vetro con riflessi blu/viola più leggibili e anelli concentrici visibili. |
| `iter-04` | Tutte le camere | **Difetto bloccante:** il render posteriore era completamente verde perché l'arco scenico si trovava tra la camera rear e la fotocamera. | Camera rear spostata davanti all'arco (70 mm), riposizionato il riempimento posteriore; verificata la vista LCD. |
| `iter-04/05` | Top, dettaglio, hero | Etichette delle ghiere illeggibili a bassa risoluzione; facce delle ghiere bruciate e con poco contrasto; esposizione top troppo alta. | Facce ghiere in alluminio satinato più opaco (`AL_DialFace`), inchiostro nero goffrato (`Ink_Engrave`), font bold condensato, ghiere e testi ricalibrati, trim di esposizione per camera. |
| `iter-05` | Rear, hero, lens, wide | Gamba di cavalletto residua nell'angolo alto-destro del rear; dial labels ancora piccole; lens glass poco caratterizzato. | Riframing rear (70 mm, camera più centrale); verificati dettaglio e top a 1200×675; rivisto leggermente il rivestimento vetro. |
| `iter-06/07` | Tutte le camere | Verifica etichette a 1200×675: ghiere leggibili (STD, VIV, AST, CHR, RA…), legenda centrale «FILM / SIMULATION»; top view completa senza crop; hero, lens macro e wide bilanciati. | Eseguita la rivalidazione; nessun difetto bloccante residuo. Passaggio ai render finali. |
| Benchmark finali | Still 1920×1080 32 spp adaptive 0.06 | Un singolo hero impiegava oltre 7 minuti su 2 vCPU: insostenibile per sei still + clip. | Passaggio a render nativi 1600×900 con 10–16 spp fissi, lean bounces e OIDN (108–166 s per still), finalizzati a 1920×1080 con Lanczos + leggero unsharp. |
| Finali — bug rilevato e corretto | Primo lancio render still | **Difetto bloccante:** lo still `01_hero_front` usciva con l'inquadratura wide perché i marker di timeline, al frame 1, sovrascrivevano `scene.camera` con la camera del marker S1. | In `render_stills.py` e `render_clips.py` le camere dei marker vengono scollegate prima del render (la selezione camera è esplicita). Rimossi i file errati e riseguiti tutti i render still. Verificata l'immagine hero corretta. |
| Verifica finale | Still 1920×1080, clip 3D, video | Controllati i sei still finali, i frame campione delle clip (hero 0043/0087, lens 0160), il montaggio 240 frame, i fotogrammi ai tagli e il MP4. Il primo `validate_video.py` segnalava invalid per una regex troppo rigida sul formato dello stream (larghezza/pix_fmt non parsati), non per un difetto del video. | Regex corretta; `validate_video.py` conferma H.264 High, yuv420p, 1920×1080, 24 fps, 240 frame, 10,0 s, 2.254.362 byte. Contact sheet di verifica in `renders/video_check/contact_sheet_video.jpg`. Nessun artefatto visibile nei fotogrammi campione; grana e vignettatura unificano still e clip. |

## Esito delle validazioni finali
- **Scena** (`reports/scene_validation.json`): 0 errori, 0 warning; 449 oggetti, 278 mesh, 129 testi, 12 luci, 9 camere; marker `S1_Wide` 1, `S2_HeroOrbit` 43, `S3_TopPlate` 85, `S4_RearLCD` 121, `S5_LensMacro` 157, `S6_HeroFinal` 181; frame range 1–240 @ 24 fps; font Liberation Sans Bold packed.
- **Still** (`reports/stills_validation.json`): 6 PNG 1920×1080 RGB (`ok: true`) + 6 JPG web + `contact_sheet.jpg`; render nativi 1600×900 conservati in `renders/final_raw/`.
- **Video** (`reports/video_validation.json`): durata 10,0 s, 240 frame, 24 fps, 1920×1080, H.264 High yuv420p, ~2,25 MB (CRF 25 preset slow, codifica molto leggera); 8 fotogrammi di controllo estratti in `renders/video_check/`.
- **Clip**: hero orbit 23 frame sorgente (43–87 dispari) → 42 frame interpolati; lens macro 24 frame nativi (157–180). Tempi clip ~19–30 s/frame (media ~21,5 s).

## Controlli automatici
- `scripts/validate_scene.py`: frame range 1–240, 24 fps, 6 marker di timeline, camere e azioni di animazione presenti, font packed, bounding box camera coerente con il plinto.
- `scripts/validate_video.py`: durata 10,0 s, 240 frame, 1920×1080, H.264 yuv420p, 24 fps; estrazione di frame di controllo in `renders/video_check/`.
- `scripts/render_clips.py`: hero orbit renderizzata su frame dispari 43–87 (12 fps) e interpolata a 24 fps; lens macro renderizzata a 24 fps nativi (157–180) per preservare le zigrinature in rotazione.

## Note sui compromessi tecnici
- L'animazione è **ibrida**: le inquadrature 1, 3, 4 e 6 sono movimenti 2.5D di still Cycles 1080p (push-in / pull-back / slide), le inquadrature 2 e 5 sono clip 3D Cycles con camera orbitante e ghiere dell'obiettivo in rotazione. Scelta dettata dall'assenza di GPU: 240 frame Cycles nativi a 1080p avrebbero richiesto molte ore.
- I frame delle clip 3D sono 960×540 4 spp + OIDN, portati a 1080p con Lanczos + leggero unsharp; l'orbita hero è interpolata 12→24 fps con `minterpolate`, la macro obiettivo è a 24 fps nativi. Grana e vignettatura unificano il look con gli still.
- Il video è muto (nessuna traccia audio richiesta).

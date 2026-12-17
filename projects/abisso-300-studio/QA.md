# QA log — ABISSO 300

Registro delle verifiche visive e tecniche eseguite sui render intermedi, con difetti rilevati e correzioni applicate. I render intermedi sono conservati in `renders/drafts/`.

## Ambiente di render
- Blender 5.3.1, Cycles CPU (2 vCPU, 8 GB RAM, nessuna GPU).
- Still: render nativi 1440×810, 6 spp + OpenImageDenoise, lean bounces, finalizzazione 1920×1080 (Lanczos + unsharp); AgX Medium High Contrast.
- Animazione: clip 3D 640×360, 3 spp + OIDN, upscale 1080p; hero orbit 12 fps → interpolata 24 fps, macro a 24 fps nativi; montaggio 2.5D dagli still; MP4 H.264 CRF 25.

## Ciclo di revisione

| Iterazione | Ambito | Difetti rilevati | Correzioni applicate |
|---|---|---|---|
| `iter-01` | Primi draft studio (hero, dial, wide) | **Hero completamente nero:** le coordinate della camera erano state trasformate con l'helper del watch (inclinazione applicata due volte), piazzandola dietro/nel plinto. **Dial macro coperto da un disco grigio:** un cilindro pieno `Bezel_InnerCore` riempiva l'interno della lunetta sopra quadrante e sfere. Inquadratura dial troppo stretta; marmo verde con venature enormi e chiarissime; quadrante/ceramica verde menta per sovraesposizione. | Camera hero riposizionata in coordinate mondo; rimosso `Bezel_InnerCore` (il quadrante appare subito). Camera dial allontanata (0,255 → 0,285 m); marmo scurito e venature assottigliate; quadrante, ceramica e arco verde resi più profondi; ridotta la componente gloss dello zaffiro. |
| `iter-02` | Tutte le camere (640×360, 5 spp) | Watch visibile e leggibile, ma hero tagliava la lunetta in alto e il quadrante risultava ancora chiaro; macro bezel/corona con bracciale bianco bruciato; macro bracciale puntata dentro il loop (sfondo marmo sfocato, chiusura non visibile); lume notturno troppo buio; wide con watch piccolissimo. | Luci studio ridotte di ~30%, trim di esposizione per camera; verde quadrante/ceramica più profondo; hero riposizionata; camera bezel più vicina e frontale; camera bracciale riposizionata sulla chiusura; accenti lume aumentati. |
| `iter-03` | Hero, dial, bezel, bracelet, lume | Hero migliorata ma ancora tagliata in alto; dial macro ora ricco verde smeraldo con lunetta completa; bezel/corona ancora con riflesso bianco del bracciale; bracciale/chiusura mostrava il fianco del loop e il fondello rifletteva il marmo verde; lume buono. | Hero arretrata e mirino alzato; esposizione bezel −0,20; camera bracciale riposizionata dietro-destra sulla chiusura; fondello passato a finitura satinata; materiale dedicato `Steel_Clasp` per corpo chiusura e flip-lock. |
| `iter-04/05` | Chiusura, bracciale, lume, hero | Con `LIGHT_Clasp` a 7,5 W il bracciale risultava bruciato e l'incisione illeggibile; a 1,25 W la chiusura si legge ma il testo «ABISSO 300» era capovolto (l'asse tangente locale punta in basso). | Luce dedicata ridotta a 1,25 W e trim esposizione −0,12; testo e dicitura ruotati di 180° e riposizionati sul flip-lock; verifica in `iter-08`: «ABISSO 300» leggibile e orientato correttamente. Accenti lume portati a 1,6 W / 0,28 W con emissione 7,5. |
| `iter-06/07/08` | Ottimizzazione tempi e timeline | Benchmark clip: 800×450 4 spp ~34 s/frame (53 frame totali troppo lenti); 640×360 3 spp ~18 s/frame con qualità visiva buona dopo OIDN. | Clip portate a 640×360, 3 spp; shot S3 ridotto a 24 frame nativi (85–108, 1,0 s) con timeline aggiornata: S4 109–144, S5 145–180, S6 181–240. 47 frame 3D totali (23 hero + 24 macro). |
| `iter-09` / still finali | Dial macro, hero, bezel | Nei primi raw finali i numerali dei contatori apparivano capovolti (il «60» si leggeva «09») perché ruotati radialmente come le scritte sul quadrante. | Numerali dei contatori riorientati upright (60/20/40, 30/10/20, 12/3/6/9); ricostruito il `.blend` e rifatti i raw di hero, dial e bezel; lume, bracciale e wide hanno caricato il blend aggiornato. Verifica sul dial macro finale: tutti i numerali sono leggibili e orientati correttamente. |
| Verifica finale | Still 1440×810 → 1920×1080, clip 3D, video | Controllati i sei still finali, i frame campione clip (hero 0065, macro 0100), i fotogrammi del video e il MP4. | Esito registrato in `reports/` (vedi sezione successiva). |

## Esito delle validazioni finali
- **Scena** (`reports/scene_validation.json`): 0 errori, 0 warning; 505 oggetti, 425 mesh, 27 materiali, 28 testi, 15 luci, 9 camere, ~56k triangoli base; marker `S1_Wide` 1, `S2_HeroOrbit` 43, `S3_DialMacro` 85, `S4_Bracelet` 109, `S5_LumeNight` 145, `S6_HeroFinal` 181; frame range 1–240 @ 24 fps; `ABISSO_Root` a (0, −0,001, 0,1289) con inclinazione 58°; bounding box watch x [−0,0225, 0,0265], y [−0,0163, 0,0633], z [0,0752, 0,1511]; font Liberation Sans Bold packed; nessuna immagine esterna.
- **Still** (`reports/stills_validation.json`): 6 PNG 1920×1080 RGB (`ok: true`) + 6 JPG web + `contact_sheet.jpg`; render nativi 1440×810 conservati in `renders/final_raw/`; contattive comparative in `renders/drafts/contact_sheet_iter-*.jpg`.
- **Video** (`reports/video_validation.json`): durata 10,0 s, 240 frame, 24 fps, 1920×1080, H.264 High yuv420p, 2.077.763 byte (~2,08 MB, CRF 25); 9 fotogrammi di controllo e `contact_sheet_video.jpg` in `renders/video_check/`.
- **Clip**: hero orbit 23 frame sorgente (43–87 dispari) → 42 frame interpolati; macro 24 frame nativi (85–108); tempi clip ~8–17 s/frame (media ~11,3 s).
- **Verifica visiva**: controllati i sei still finali, i frame campione clip (hero 0065, macro 0100), i 12 fotogrammi del contact sheet video e i tagli tra gli shot; titoli leggibili, lume notturno senza artefatti, numerali dei contatori correttamente orientati, chiusura con incisione «ABISSO 300» leggibile.

## Note sui compromessi tecnici
- Animazione ibrida: S2 e S3 sono clip 3D Cycles (640×360, 3 spp + OIDN, upscale 1080p); S1, S4, S5 e S6 sono movimenti 2.5D dagli still Cycles 1920×1080. Scelta dettata dall'assenza di GPU: 240 frame Cycles nativi a 1080p richiederebbero ore.
- Il video è muto (nessuna traccia audio richiesta).

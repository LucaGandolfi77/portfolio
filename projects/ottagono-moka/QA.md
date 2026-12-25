# QA log — OTTAGONO Moka

Registro delle verifiche visive e tecniche sui render intermedi, con difetti rilevati e correzioni applicate. I render intermedi sono in `renders/drafts/`.

## Ambiente di render
- Blender 5.3.1, Cycles CPU (2 vCPU, 8 GB RAM, nessuna GPU).
- Still: render nativi 1440×810, 6 spp + OpenImageDenoise, lean bounces, finalizzazione 1920×1080 (Lanczos + unsharp); AgX Medium High Contrast.
- Animazione: clip 3D 640×360, 3 spp + OIDN, upscale 1080p; orbita 12 fps → interpolata 24 fps, clip caffè a 24 fps nativi; montaggio 2.5D dagli still; MP4 H.264 CRF 25.

## Ciclo di revisione

| Iterazione | Ambito | Difetti rilevati | Correzioni applicate |
|---|---|---|---|
| `iter-01` | Primi draft studio (tutte le camere) | **Sovraesposizione diffusa:** tutto bianco, alluminio simile a plastica bianca, bachelite grigia, caffè color latte, piastrelle verde menta, marmo bruciato. Beccuccio: linguetta piatta con un canalino separato che sembrava un pezzo flottante e invadeva l'apertura. Facette ottagonali troppo arrotondate (bevel 2,2 mm). Hero da destra nascondeva il beccuccio. | Luci ridotte di ~60–70% (finestra 70→24 W, sole 2,6→2,0, fill 24→7,5, strip/rim/bounce/wash ridotti), esposizione per camera, world 0,48→0,28. Materiali più profondi: alluminio, bachelite, porcellana, marmo, piastrelle, intonaco. Crema con gradiente più scuro e bollicine più fini. Rimodellato il beccuccio attaccato fuori dal bordo e rimosso il canalino. Bevel a 1,5 mm. Camera hero spostata in fronte-sinistra. |
| `iter-02` | Tutte le camere (640×360, 5 spp) | Grande miglioramento: moka leggibile, bachelite nera, crema bruna, piastrelle verdi. Restano: alluminio ancora chiaro e piatto; caffè nella tazzina chiaro; tovagliolo con anello in ottone che sembrava un arco sospeso; camera wide tagliava la mensola; sfondo cucina poco caratterizzato. | Aggiunti cartellini di negative fill per scolpire l'alluminio, luce solare più forte e finestra più stretta; rimosso l'anello del tovagliolo; mensola abbassata da 0,685 a 0,560 m e barattoli ridimensionati; camera wide arretrata con 30 mm; crema più scura; esposizioni per camera (`hero −0,12`, `octagon −0,15`, ecc.). |
| `iter-03` | Hero, macro, openlid, breakfast, kitchen | I cartellini neri di negative fill erano **visibili nel campo largo** come barre nere sul marmo (la visibilità camera non li nascondeva). La mensola era visibile ma i barattoli erano ancora tagliati in alto. | Rimosso il cartellino sinistro; spostato il cartellino destro fuori dall'inquadratura `(1,16, 0,46, 0,33)`; sole a 3,6 con angolo 0,8° per proiettare riquadri di finestra più netti; wallwash ridotto; jar e mensola riposizionati; camera kitchen a `(0,30, −1,30, 0,565)` con 30 mm. |
| `iter-04` / test clip | Tutte le camere + frame clip (orbit 0065, coffee 0120, 0130) | Verifica: hero pulito con beccuccio e manico visibili; macro ottagono con punzonatura e valvola a fuoco; manico/lid con bachelite lucida; openlid con crema bruna e camera cava ottagonale; breakfast completo; wide con mensola, barattoli e luce finestra. Nei test clip: il coperchio si apre correttamente e la crema sale dal fondo della camera; nessuna compenetrazione visibile. | Nessun difetto bloccante residuo; confermati camera caffè, tempi di apertura (115–126) e salita crema (115–137). Passaggio ai render finali. |

## Scelte e compromessi
- Vapore non modellato: su CPU-only e senza simulazioni sarebbe stato un compromesso visivo rischioso; il movimento dello shot S4 è affidato a coperchio e crema.
- Il coperchio aperto nello still `04_open_lid_coffee` viene ottenuto valutando la scena al frame 142 (pose animata), senza duplicare oggetti.
- La luce finestra è un vero gobo 2×3 investito dal sole, con barre nere escluse dalle camere; il resto dell'illuminazione è a luce area morbida.

## Montaggio finale
- I titoli bianchi sul marmo chiaro della cucina risultavano poco leggibili, soprattutto nelle righe piccole. Aggiunto uno **scrim** gradiente verde-antracite in basso a sinistra, titoli ridimensionati e riposizionati per non sovrapporsi alla moka; verificata la leggibilità su apertura e chiusura.
- Il push-in iniziale parte da scala 1,03 per ritagliare eventuali elementi di bordo della mensola.
- Verifica su 12 fotogrammi del video e su frame mirati dello shot caffè (4,85 s coperchio in apertura, 5,8 s crema salita): apertura fluida, crema che riempie la camera ottagonale, nessun artefatto.

## Esito delle validazioni finali
- **Scena** (`reports/scene_validation.json`): 0 errori, 0 warning; 110 oggetti, 67 mesh, 16 materiali, 2 testi, 7 luci, 9 camere, ~25,7k triangoli base; marker `S1_Wide` 1, `S2_HeroOrbit` 43, `S3_Octagon` 85, `S4_CoffeeRise` 115, `S5_Breakfast` 145, `S6_HeroFinal` 181; frame range 1–240 @ 24 fps; bounding box moka x [−0,0621, 0,1038], y [−0,0531, 0,0531], z [0, 0,1812] (altezza 18,12 cm); rotazione Z 10°; font Liberation Sans Bold packed; nessuna immagine esterna.
- **Still** (`reports/stills_validation.json`): 6 PNG 1920×1080 RGB (`ok: true`) + 6 JPG web + `contact_sheet.jpg`; render nativi 1440×810 in `renders/final_raw/`; contact sheet comparativi in `renders/drafts/contact_sheet_iter-02/03/04.jpg`.
- **Video** (`reports/video_validation.json`): durata 10,0 s, 240 frame, 24 fps, 1920×1080, H.264 High yuv420p, 1.842.076 byte (~1,84 MB, CRF 25); 10 fotogrammi di controllo e `contact_sheet_video.jpg` in `renders/video_check/`.
- **Clip**: orbita 23 frame sorgente (43–87 dispari) → 42 frame interpolati; caffè 30 frame nativi (115–144); tempi clip ~7–13 s/frame.

# Morfalia: personaggi

Tutto il cast è originale e nasce da script: niente file .blend, niente modelli
di terzi. Blender gira senza interfaccia e da una scena vuota.

    blender -b --factory-startup --python games/morfalia/blender/build_mimo.py
    blender -b --factory-startup --python games/morfalia/blender/build_cast.py
    node games/morfalia/scripts/pack.mjs

Gli script scrivono `blender/*.raw.glb` (non in git); `pack.mjs` li comprime in
`models/` con gltfpack 0.25.0. Con `-- --preview file.png` si ottiene anche un'immagine.

| File | Chi | Peso |
|---|---|---|
| `models/mimo.glb` | Gemma (id interno `mimo`), sei animazioni, nucleo luminoso | 27 kB |
| `models/orsola.glb` | Orsola, la campanaia: una campana che cammina, quattro animazioni | 32 kB |
| `models/custodi.glb` | Marco, Chiara, Nives, Leo, Silvia, Elena, Tobia | 126 kB |

Le ossa sono sette, con gli stessi nomi e le stesse direzioni a riposo (`root`,
`torso`, `head`, `arm-left`, `arm-right`, `leg-left`, `leg-right`): così i Custodi
usano le animazioni di Gemma. Colori sui vertici, un solo materiale per figura.
Se un file non si carica, il gioco tiene le figure scolpite in `models3d.js`.

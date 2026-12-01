# Morfalia: personaggi Kenney

I personaggi (Mimo, Prof. Intreccio e i visitatori) sono i
[Mini Characters di Kenney](https://kenney.nl/assets/mini-characters), licenza CC0.

Il pacchetto sorgente non è in git. Per rigenerare i modelli:

1. scarica `kenney_mini-characters.zip` dalla pagina sopra e copia `License.txt`
   e la cartella `Models/GLB format` in `blender/kenney/`;
2. in Blender esegui `build_kenney.py` (svuota la scena aperta): crea
   `personaggi.raw.glb` (un solo mesh e una sola texture per personaggio, 7 ossa,
   senza animazioni) e `animazioni.raw.glb` (le 10 clip usate, una volta sola);
3. `node games/morfalia/scripts/pack.mjs` comprime entrambi in `models/` con gltfpack.

Risultato: 9 personaggi da 690-930 triangoli in 99 kB, animazioni in 30 kB
(i 9 file originali con le 32 animazioni ripetute pesano 2,2 MB).

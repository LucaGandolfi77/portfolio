/* Writes blender/units.json: what build_sprites.py needs from the game data.
   node blender/export-units.mjs   (run from games/mustang-pwa) */
import { writeFileSync } from "node:fs";
await import("../src/data.js");
await import("../src/art.js");
const { data: D, art: A } = globalThis.MUSTANG;
const air = [];
for (const theatre of Object.keys(D.theatres)) {
    for (const [unit, a] of Object.entries(D.archetypes)) {
        if (a.kind === "ground" || a.kind === "sea") continue;
        const c = A.schemeFor(theatre, unit === "boss" ? "bomber" : unit);
        air.push({ key: `air/${theatre}/${unit}`, theatre, unit, shape: a.art, ...c });
    }
}
const players = Object.values(D.theatres).flatMap((t) => [
    { key: `player/${t.id}`, theatre: t.id, shape: t.planeArt },
    { key: `wingman/${t.id}`, theatre: t.id, shape: t.sideArt },
]);
writeFileSync(new URL("./units.json", import.meta.url),
    JSON.stringify({ shapes: D.artShapes, air, players }, null, 1) + "\n");

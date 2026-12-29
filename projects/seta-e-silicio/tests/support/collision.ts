import { describe, expect, it } from "vitest";
import { CHAPTERS } from "../../src/data/story";
import type { ChapterId } from "../../src/data/types";
import { WalkGrid, penetration } from "../../src/world/collision";
import { solidsFor } from "../../src/world/layout";
import { BODY_R, Stage } from "../../src/world/stage";

/** Nessuno entra nei muri, negli oggetti o negli altri: simulazione a seme fisso. */
const TOLERANCE = 0.012;

function random(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function overlaps(stage: Stage): string[] {
  const out: string[] = [];
  const bodies = [stage.player, ...stage.actors, ...stage.walkers];
  bodies.forEach((body, i) => {
    const hit = penetration(stage.solids, body.x, body.z, body.r);
    if (hit.depth > TOLERANCE) out.push(`${body.id} in ${hit.from} (${hit.depth.toFixed(3)} m)`);
    for (const other of bodies.slice(i + 1)) {
      const inside = body.r + other.r - Math.hypot(body.x - other.x, body.z - other.z);
      if (inside > TOLERANCE) out.push(`${body.id} in ${other.id} (${inside.toFixed(3)} m)`);
    }
  });
  return out;
}

/** Un file di test per capitolo (collision.<id>.test.ts), così girano insieme. */
export function checkChapter(id: ChapterId): void {
 const chapter = CHAPTERS.find((entry) => entry.id === id)!;
 describe(`capitolo ${id}`, () => {
  it("nessuno nasce o posa dentro qualcosa", () => {
    expect(overlaps(new Stage(chapter))).toEqual([]);
  });

  it.each([
    ["60 fotogrammi", () => 1 / 60],
    ["fotogrammi irregolari", (r: () => number) => 0.01 + r() * 0.12],
    ["ritorni dal secondo piano", (r: () => number) => (r() < 0.02 ? 5 + r() * 600 : 1 / 30)]
  ])("sei minuti di movimento senza penetrazioni: %s", (_name, step) => {
    for (const seed of [7, 1234]) {
      const rand = random(seed);
      const stage = new Stage(chapter);
      const found = new Set<string>();
      const walked = stage.walkers.map(() => 0);
      const stuck = stage.walkers.map(() => 0);
      let longest = 0;
      let time = 0;
      let turn = 0;
      let move = { x: 0, z: 0 };
      while (time < 360) {
        const dt = step(rand);
        time += Math.min(dt, 2);
        turn -= Math.min(dt, 2);
        if (turn <= 0) {
          turn = 0.3 + rand() * 2.5;
          // direzione a caso, a volte ferma, a volte dritta addosso a qualcuno
          const others = [...stage.walkers, ...stage.actors];
          const aim = others[Math.floor(rand() * others.length)];
          const angle = rand() < 0.35 ? Math.atan2(aim.z - stage.player.z, aim.x - stage.player.x) : rand() * Math.PI * 2;
          move = rand() < 0.15 ? { x: 0, z: 0 } : { x: Math.cos(angle), z: Math.sin(angle) };
        }
        const before = stage.walkers.map((w) => [w.x, w.z]);
        stage.update(dt, move);
        stage.walkers.forEach((w, i) => {
          const metres = Math.hypot(w.x - before[i][0], w.z - before[i][1]);
          walked[i] += metres;
          // fermo lontano da Mei: due passanti non devono bloccarsi a vicenda
          const alone = Math.hypot(w.x - stage.player.x, w.z - stage.player.z) > 2;
          stuck[i] = metres < 1e-4 && alone ? stuck[i] + Math.min(dt, 2) : 0;
          longest = Math.max(longest, stuck[i]);
        });
        for (const text of overlaps(stage)) found.add(text);
      }
      expect([...found]).toEqual([]);
      expect(longest).toBeLessThan(15);
      // e nessun passante resta incastrato: in sei minuti fa parecchia strada
      for (const metres of walked) expect(metres).toBeGreaterThan(60);
    }
  }, 30_000);

  it("ogni punto d'interesse si raggiunge a piedi", () => {
    const stage = new Stage(chapter);
    const still = stage.actors.map((actor) => ({ x: actor.x, z: actor.z, r: actor.r }));
    const grid = new WalkGrid(chapter.bounds, solidsFor(chapter.id), BODY_R, still);
    const cells = [...grid.flood(...chapter.spawn)].map((index) => grid.point(index));
    for (const spot of chapter.hotspots) {
      const near = cells.filter((p) => Math.hypot(p.x - spot.position[0], p.z - spot.position[2]) < spot.radius - 0.15);
      expect(near.length, spot.id).toBeGreaterThan(6);
      // il gioco propone il punto più vicino: da qualche parte dev'essere lui
      const chosen = near.filter((p) => {
        const mine = Math.hypot(p.x - spot.position[0], p.z - spot.position[2]);
        return chapter.hotspots.every((other) => other === spot || Math.hypot(p.x - other.position[0], p.z - other.position[2]) > mine);
      });
      expect(chosen.length, `${spot.id} selezionabile`).toBeGreaterThan(4);
    }
    // Mei arriva quasi ovunque ci sia posto: nessuna sacca chiusa
    const free = grid.free.reduce((sum, cell) => sum + cell, 0);
    expect(cells.length / free).toBeGreaterThan(0.97);
  });

  it("Mei cammina fino a ogni punto con i passanti in giro", () => {
    for (const spot of chapter.hotspots) {
      const stage = new Stage(chapter);
      const still = stage.actors.map((actor) => ({ x: actor.x, z: actor.z, r: actor.r }));
      const grid = new WalkGrid(chapter.bounds, stage.solids, BODY_R + 0.05, still);
      const reach = (): boolean => Math.hypot(stage.player.x - spot.position[0], stage.player.z - spot.position[2]) <= spot.radius;
      let path = grid.path(stage.player, { x: spot.position[0], z: spot.position[2] });
      for (let k = 0; k < 60 * 40 && !reach(); k += 1) {
        if (k % 90 === 89) path = grid.path(stage.player, { x: spot.position[0], z: spot.position[2] });
        const to = path[0];
        if (!to) break;
        const d = Math.hypot(to.x - stage.player.x, to.z - stage.player.z);
        if (d < 0.12) path.shift();
        stage.update(1 / 60, d > 0 ? { x: (to.x - stage.player.x) / d, z: (to.z - stage.player.z) / d } : { x: 0, z: 0 });
      }
      expect(reach(), spot.id).toBe(true);
    }
  });
 });
}

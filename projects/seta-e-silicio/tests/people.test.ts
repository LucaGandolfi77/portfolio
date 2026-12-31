import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { CHAPTERS } from "../src/data/story";
import { bodiesOf, type BodyId } from "../src/world/layout";
import { BONES } from "../src/world/poses";
import { Glb } from "./support/glb";

/** I corpi modellati in Blender devono restare compatibili con le pose di poses.ts. */
const BODIES: BodyId[] = ["mei", "nainai", "hao7", "chen", "feng", "shen", "zhou", "lin", "bo", "jia", "rui"];
const path = (id: string): string => fileURLToPath(new URL(`../public/models/people/${id}.glb`, import.meta.url));

describe("persone modellate", () => {
  it("ogni capitolo chiede solo corpi che esistono, e il service worker li conserva tutti", () => {
    for (const chapter of CHAPTERS) for (const id of bodiesOf(chapter)) expect(BODIES).toContain(id);
    const worker = readFileSync(fileURLToPath(new URL("../public/sw.js", import.meta.url)), "utf8");
    for (const id of BODIES) expect(worker).toContain(`./models/people/${id}.glb`);
  });

  describe.each(BODIES)("%s", (id) => {
    let glb: Glb;
    beforeAll(async () => { glb = await Glb.open(path(id)); });

    it("ha tutte le ossa usate dalle pose", () => {
      const names = new Set((glb.json.skins ?? []).flatMap((skin) => skin.joints.map((joint) => glb.json.nodes[joint].name)));
      // la coda di cavallo ce l'ha solo Mei
      for (const bone of [...BONES.filter((name) => id === "mei" || !name.startsWith("tail")), "lids", "mouth"]) expect([...names], bone).toContain(bone);
    });

    it("è liscio, colorato e leggero", () => {
      const primitives = glb.json.meshes.flatMap((mesh) => mesh.primitives);
      expect(primitives.length).toBeLessThanOrEqual(4);
      let triangles = 0;
      for (const primitive of primitives) {
        triangles += glb.json.accessors[primitive.indices].count / 3;
        // gltfpack toglie il colore ai pezzi luminosi, che sono bianchi uniformi
        const glow = glb.json.materials[primitive.material ?? 0]?.name === "glow";
        for (const name of [...(glow ? [] : ["COLOR_0"]), "NORMAL", "JOINTS_0", "WEIGHTS_0"]) expect(primitive.attributes[name], name).toBeTypeOf("number");
      }
      expect(triangles).toBeGreaterThan(6000);
      expect(triangles).toBeLessThan(24000);
      expect(statSync(path(id)).size).toBeLessThan(200 * 1024);
    });
  });
});

/** The five hand-made buildings, loaded nearest first. */
import * as T from '../../vendor/three.js';
import { geometry } from './city.js';
import { loadModel } from './models.js';
export const LANDMARKS = { duomo: [-268, 3], porta: [-306, -50], comunale: [-30, 62], teatro: [-92, 74], stazione: [175, -126] };
export class Landmarks {
  constructor(scene, mats, base, world = null) { this.world = world; this.scene = scene; this.mats = mats; this.base = base; this.got = {}; }
  async load(id) { if (this.got[id]) return this.got[id]; return this.got[id] = loadModel(`${this.base}models/${id}.svm`).then((m) => { this.world?.addTall(m[id].pos, m[id].idx); const o = new T.Mesh(geometry(m[id]), this.mats.wall); o.matrixAutoUpdate = false; this.scene.add(o); return o; }).catch((e) => { this.got[id] = null; throw e; }); }
  /** Loads the ones around a point; resolves when the close ones are in place. */
  async near(x, z, r = 260) { await Promise.all(Object.entries(LANDMARKS).filter(([, p]) => Math.hypot(p[0] - x, p[1] - z) < r).map(([k]) => this.load(k))); }
}

/* Opens a memory, runs its scene, and brings the traveller back to the garden. */
import { Director, isLeft, T } from './director.js'; import { bring } from '../net.js'; import { PLACE, SUB } from '../data/words.js'; 
const SCENES = ['vestfalia', 'olanda', 'lisbona', 'paraguay', 'eldorado', 'surinam', 'parigi', 'venezia'];
Object.assign(Director.prototype, {
  async begin() { this.N.tendaL.scale.x = this.N.tendaR.scale.x = 1; this.ready(); await this.wait(350); this.sound('curtain'); await this.curtain(.2); },
  async dark(fn) { const v = this.app.ui; await this.g(v.veil('', fn)); },
  /** Slow flakes (or ash) in front of the scene. */
  snow(c = '#ffffff', n = 90) { const g = new T.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = Math.random() * 5 - 2.5; a[i * 3 + 1] = Math.random() * 4.6; a[i * 3 + 2] = Math.random() * 2.6 - 1.2; } g.setAttribute('position', new T.BufferAttribute(a, 3)); const m = new T.Points(g, new T.PointsMaterial({ color: c, size: .055, transparent: true, opacity: .9 })); this.root.add(m); if (!this.app.calm) this.always = (dt) => { for (let i = 0; i < n; i++) { a[i * 3 + 1] -= dt * (.35 + (i % 5) * .05); a[i * 3] += Math.sin(i + a[i * 3 + 1] * 2) * dt * .12; if (a[i * 3 + 1] < 0) a[i * 3 + 1] = 4.6; } g.attributes.position.needsUpdate = true; }; return m; }
});
/** Resolves to { gesture, seen } or null when the player leaves half way. */
export async function playMemory(app, id) {
  if (!SCENES.includes(id)) return null; const d = new Director(app); let out = null, play, fail = null;
  const shown = new Promise((r) => { d.ready = r; });
  const run = (async () => { try { ({ play } = await bring(new URL(`../scenes/${id}.js`, import.meta.url).href)); out = await play(d); } catch (e) { if (!isLeft(e)) { fail = e; } } })(); d.run = run;
  await app.ui.veil([`${PLACE[id][0]}`, `${PLACE[id][1]}`], async () => { app.enterBox(d, id); const slow = setTimeout(() => app.ui.slow(), 5000); await Promise.race([shown, run]); clearTimeout(slow); }, 700, SUB[id]);
  await run; if (out) { await d.curtain(1).catch(() => {}); }
  await app.ui.veil('', () => { d.close(); app.leaveBox(); }); if (fail) throw fail; return out && { ...out, seen: [...d.seen] };
}

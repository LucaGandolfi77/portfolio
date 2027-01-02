/**
 * What shiny things see around them: houses and streets drawn small on four sides (north, east, south, west) from where you are, one side at a time.
 * Above them the sky is computed in the shader. People, cars and trees are left out, to keep it cheap.
 */
import * as T from '../../vendor/three.js';
import { U } from './shade.js';
const EVERY = 4, YAW = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
export class Mirror {
  constructor(eng, mats) {
    this.eng = eng; this.mats = [mats.wall, mats.ground]; const n = this.n = eng.tier > 1 ? 192 : 128; this.rt = new T.WebGLRenderTarget(n * 4, n, { depthBuffer: true }); this.rt.texture.minFilter = T.LinearMipmapLinearFilter; this.rt.texture.magFilter = T.LinearFilter; this.rt.texture.generateMipmaps = true;   // blurred copies, for what is less than a mirror
    this.rt.scissorTest = true;
    this.cam = new T.PerspectiveCamera(90, 1, 0.3, 130); this.cam.rotation.order = 'YXZ'; this.side = 0; this.tick = 0; this.left = 4; this.at = new T.Vector3(1e9, 0, 0);
  }
  /** The light has changed: look again. */
  stale() { this.at.x = 1e9; }
  update(x, z) {
    if (!this.eng.tier) { U.uEnvP.value.w = 0; return; } const d = Math.hypot(x - this.at.x, z - this.at.z); this.tick++;
    if (d > 12) { this.#from(x, z); for (let i = 0; i < 4; i++) this.#draw(i); this.left = 0; this.again = 90; return; }   // just arrived: all four at once
    if (d > 0.8) this.left = 4; if (!this.left && --this.again < 0) { this.left = 4; this.again = 120; }   // standing still: now and then, for houses still being built
    if (!this.left || this.tick % EVERY) return; this.#from(x, z); this.#draw(this.side); this.side = (this.side + 1) % 4; this.left--;
  }
  #from(x, z) { this.at.set(x, this.eng.world.groundY(x, z) + 1.1, z); }
  #draw(i) {
    const { r, scene } = this.eng, n = this.n, hide = []; for (const o of scene.children) if (o.visible && !this.mats.includes(o.material)) { o.visible = false; hide.push(o); }
    const c = this.cam; c.position.copy(this.at); c.rotation.set(0, YAW[i], 0); this.rt.viewport.set(i * n, 0, n, n); this.rt.scissor.set(i * n, 0, n, n); U.uEnv.value = null; U.uEnvP.value.w = 0; const rich = U.uRich.value; U.uRich.value = 0;
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.setRenderTarget(null); for (const o of hide) o.visible = true; U.uRich.value = rich; U.uEnv.value = this.rt.texture; U.uEnvP.value.set(this.at.x, this.at.y, this.at.z, 1);
  }
}

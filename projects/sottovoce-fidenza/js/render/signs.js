/** Shop signs: generic trades, invented by us, painted on one shared picture. */
import * as T from '../../vendor/three.js';
import { U, LIGHT } from './shade.js';
const FOOD = ['Forno', 'Caffè', 'Bar', 'Gelateria', 'Pasta fresca', 'Salumeria', 'Frutta e verdura', 'Osteria', 'Pasticceria', 'Enoteca', 'Latteria', 'Drogheria'], SHOP = ['Cartoleria', 'Merceria', 'Libreria', 'Ferramenta', 'Orologiaio', 'Sartoria', 'Fiori', 'Calzolaio', 'Tessuti', 'Barbiere', 'Cornici', 'Cicli e riparazioni'];
const VERT = `out vec2 vUv; out vec3 vP; out vec3 vN; void main(){ vUv=uv; vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
const FRAG = `${LIGHT}
uniform sampler2D uT; in vec2 vUv; in vec3 vP; in vec3 vN; out vec4 o; void main(){ vec3 a=lin(texture(uT,vUv).rgb); vec3 n=normalize(vN); vec3 c=lit(a,n,n,vP,1.,.1,.04)+a*uNight*.9; o=vec4(tone(fog(c,vP)),1.); }`;
export class Signs {
  constructor(eng, city) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
    [...FOOD, ...SHOP].forEach((s, i) => { const x = (i % 2) * 512, y = (i >> 1) * 85, P = [['#3a2820', '#ead9b0'], ['#e9dfc6', '#5a2c22'], ['#23392f', '#e8dcb8'], ['#5b1f1c', '#f0e4c8']][(i * 7 + (i >> 2)) % 4]; g.fillStyle = P[0]; g.fillRect(x, y, 512, 85); g.fillStyle = P[1]; const F = ['italic 46px Georgia,serif', '600 40px Georgia,serif', '44px "Gill Sans","Trebuchet MS",sans-serif']; g.font = F[(i * 5) % 3]; g.letterSpacing = i % 3 ? '3px' : '0px'; g.fillText(i % 3 === 2 ? s.toUpperCase() : s, x + 256, y + 45, 470); });
    const t = new T.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; this.mat = new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, uT: { value: t } }, vertexShader: VERT, fragmentShader: FRAG, side: T.DoubleSide }); this.city = city; this.mesh = new T.Mesh(new T.BufferGeometry(), this.mat); this.mesh.frustumCulled = false; this.mesh.visible = false; eng.scene.add(this.mesh); city.onSigns = () => { this.dirty = true; };
  }
  update() {
    if (!this.dirty) return; this.dirty = false; const p = [], n = [], u = [], ix = []; for (const t of this.city.tiles.values()) for (const [x0, z0, x1, z1, y0, y1, k, seed] of t.signs || []) { const q = p.length / 3, l = Math.hypot(x1 - x0, z1 - z0) || 1, i = (Math.abs(Math.floor(seed * 31 + x0 * 7)) % 12) + (k === 2 ? 0 : 12), a = (i % 2) * 0.5, b = (i >> 1) * 85 / 1024, h = 85 / 1024, asp = Math.min(1, l / (y1 - y0) / 6.02), m = 0.25 * (1 - asp); p.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0); for (let j = 0; j < 4; j++) n.push(-(z1 - z0) / l, 0, (x1 - x0) / l); const L = a + m, R = a + 0.5 - m; u.push(L, b + h, R, b + h, R, b, L, b); ix.push(q, q + 1, q + 2, q, q + 2, q + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(u), 2)); g.setIndex(new T.BufferAttribute(new Uint16Array(ix), 1)); this.mesh.geometry.dispose(); this.mesh.geometry = g; this.mesh.visible = ix.length > 0;
  }
}

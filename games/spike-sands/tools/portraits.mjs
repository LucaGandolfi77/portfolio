/* Takes the portraits of the athlete cards (img/*.webp) from models/players.glb, so they always match the models.
   Usage, with the site served at BASE:  node tools/portraits.mjs http://127.0.0.1:4173   (needs Playwright, as in tools/quality) */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const base = process.argv[2] || 'http://127.0.0.1:4173', { chromium } = createRequire(process.argv[3] || new URL('../../../tools/quality/', import.meta.url))('playwright');
const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => console.error(e.message));
await p.route('**/portraits.html', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' })); await p.goto(base + '/games/spike-sands/portraits.html');
const out = await p.evaluate(async () => {
  const T = await import('/games/_vendor/three.module.js'), { GLTFLoader } = await import('/games/_vendor/three-addons/GLTFLoader.js');
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(192, 192); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.1;
  const s = new T.Scene(), c = new T.PerspectiveCamera(24, 1, 0.1, 20), g = await new GLTFLoader().loadAsync('/games/spike-sands/models/players.glb'); s.add(new T.HemisphereLight('#dcecff', '#d8b884', 1.7));
  const l = new T.DirectionalLight('#fff2d8', 3); l.position.set(3, 4, -5); s.add(l); const k = new T.DirectionalLight('#a8dcff', 1.6); k.position.set(-4, 2, 3); s.add(k); s.add(g.scene);
  const m = new T.AnimationMixer(g.scene); m.clipAction(g.animations.find((a) => a.name === 'wave')).play(); m.update(0.2); g.scene.rotation.y = 0.32; const res = {};
  for (const id of ['Kai', 'Noa', 'Rina', 'Teo', 'Lulu', 'Marlo']) {
    g.scene.traverse((o) => { if (/^Athlete_[A-Za-z]+$/.test(o.name)) o.visible = o.name === 'Athlete_' + id; if (o.isMesh) { o.frustumCulled = false; o.material.vertexColors = true; if (o.material.name === 'Kit') o.material.color.set('#ff5a3c'); } });
    c.position.set(0, 1.75, -1.75); c.lookAt(0, 1.66, 0); r.render(s, c); res[id.toLowerCase()] = r.domElement.toDataURL('image/webp', 0.86).split(',')[1];
  }
  return res;
});
for (const [id, d] of Object.entries(out)) { writeFileSync(new URL(`../img/${id}.webp`, import.meta.url), Buffer.from(d, 'base64')); console.log(id, d.length * 0.75 | 0, 'bytes'); }
await b.close();

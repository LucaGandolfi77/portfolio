/* Sparks, expanding rings and floating damage numbers shared by the war and the story. */
import * as T from '../../vendor/three.js';
import { FX } from '../sim/run.js';

export function createFxKit(scene) {
  const MAX = 300, dummy = new T.Object3D(), tmp = new T.Color();
  const mesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), MAX);
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(MAX * 3).fill(1), 3);
  mesh.frustumCulled = false; mesh.count = 0;
  scene.add(mesh);
  const rings = Array.from({ length: 12 }, () => {
    const r = new T.Mesh(new T.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    r.visible = false; r.position.y = 0.1;
    scene.add(r);
    return r;
  });
  const bursts = [], numbers = [];
  let ringIdx = 0, shake = 0;

  function burst(x, y, h, count, color, speed, size, life) {
    for (let i = 0; i < count && bursts.length < MAX; i++) {
      const a = Math.random() * 6.28, sp = speed * (0.4 + Math.random());
      bursts.push({ x, y, h, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vh: speed ? 2 + Math.random() * 3 : 0, t: life, max: life, size, color });
    }
  }
  function ring(x, y, r, color, dur = 0.45) {
    const m = rings[ringIdx++ % rings.length];
    m.visible = true; m.position.x = x; m.position.z = y;
    m.material.color.set(color);
    m.userData = { t: 0, r, dur };
  }

  /* consumes simulation events; `near(x, y)` says what is on screen */
  function read(events, { near, sound, showNumbers }) {
    for (const f of events) {
      if (!near(f.x, f.y) && f.type !== FX.warn) continue;
      switch (f.type) {
        case FX.hit:
          if (Math.random() < 0.4) burst(f.x, f.y, 0.6, 1, 0xffffff, 2, 0.08, 0.18);
          if (showNumbers && f.x2 === 1 && numbers.length < 40) numbers.push({ x: f.x + (Math.random() - 0.5) * 0.6, y: f.y, v: Math.round(f.a), t: 0 });
          break;
        case FX.hurt: if (f.x2 === 1) { sound('hurt'); burst(f.x, f.y, 0.9, 3, 0xff4040, 3, 0.1, 0.3); } break;
        case FX.pop: burst(f.x, f.y, 0.5, 8, f.x2 ? 0xff7a6a : 0x7ac8ff, 3.5, 0.13, 0.5); sound('pop'); break;
        case FX.slam: ring(f.x, f.y, f.a, 0xffe9b0, 0.6); burst(f.x, f.y, 0.6, f.a > 3 ? 40 : 18, 0xffc070, f.a > 3 ? 8 : 5, 0.2, 0.8); if (f.a > 3) shake = 0.5; sound('slam'); break;
        case FX.warn: ring(f.x, f.y, 7, 0xff3b30, 1); sound('warn'); break;
        case FX.blast: burst(f.x, f.y, 0.4, 12, 0xffa640, 5, 0.15, 0.45); ring(f.x, f.y, f.a, 0xffc070, 0.35); sound('blast'); break;
        case FX.quake: ring(f.x, f.y, f.a, 0x5ad1ff, 0.5); sound('blast'); break;
        case FX.heal: burst(f.x, f.y, 0.7, 10, 0x7dff8a, 1.5, 0.12, 0.7); sound('heal'); break;
        case FX.levelup: ring(f.x, f.y, 2.2, 0xffd84a, 0.6); burst(f.x, f.y, 0.4, 20, 0xffe27a, 2, 0.12, 0.9); sound('levelup'); break;
        case FX.cast: ring(f.x, f.y, 1.6, 0x7fd8ff, 0.3); sound('cast'); break;
        case FX.bolt:
          /* a jagged line of sparks from one end to the other */
          for (let i = 1; i <= 8; i++) {
            const k = i / 8, j = i < 8 ? 0.35 : 0;
            burst(f.x + (f.x2 - f.x) * k + (Math.random() - 0.5) * j, f.y + (f.y2 - f.y) * k + (Math.random() - 0.5) * j, 0.9, 1, 0xbff6ff, 0, 0.2, 0.16);
          }
          sound('bolt');
          break;
        default: break;
      }
    }
    events.length = 0;
  }

  function update(dt) {
    shake = Math.max(0, shake - dt * 2.5);
    let w = 0;
    for (const p of bursts) {
      p.t -= dt;
      if (p.t <= 0) continue;
      if (p.vh || p.vx) { p.vh -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.h = Math.max(0.05, p.h + p.vh * dt); }
      bursts[w] = p;
      dummy.position.set(p.x, p.h, p.y); dummy.rotation.set(p.t * 6, p.t * 4, 0); dummy.scale.setScalar(p.size * (0.3 + 0.7 * p.t / p.max)); dummy.updateMatrix();
      mesh.setMatrixAt(w, dummy.matrix);
      tmp.set(p.color);
      mesh.instanceColor.setXYZ(w++, tmp.r, tmp.g, tmp.b);
    }
    bursts.length = w;
    mesh.count = w; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    for (const r of rings) {
      if (!r.visible) continue;
      const u = r.userData;
      u.t += dt;
      const k = u.t / u.dur;
      if (k >= 1) { r.visible = false; continue; }
      r.scale.setScalar(u.r * (0.2 + 0.8 * Math.sqrt(k)));
      r.material.opacity = 1 - k;
    }
  }

  function drawNumbers(g, dt, toScreen) {
    g.textAlign = 'center';
    for (let i = numbers.length - 1; i >= 0; i--) {
      const n = numbers[i];
      n.t += dt;
      if (n.t > 0.7) { numbers.splice(i, 1); continue; }
      const [x, y] = toScreen(n.x, n.y, 1.4 + n.t * 1.6);
      g.globalAlpha = 1 - Math.max(0, n.t - 0.4) / 0.3;
      g.font = `800 ${n.v >= 100 ? 18 : 13}px system-ui, sans-serif`;
      g.lineWidth = 3; g.strokeStyle = '#24121c'; g.fillStyle = n.v >= 100 ? '#ffd84a' : '#fff';
      g.strokeText(n.v, x, y); g.fillText(n.v, x, y);
    }
    g.globalAlpha = 1;
  }

  const clear = () => { bursts.length = numbers.length = 0; for (const r of rings) r.visible = false; shake = 0; };
  return { burst, ring, read, update, drawNumbers, clear, get shake() { return shake; } };
}

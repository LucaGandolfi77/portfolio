/* Aviator — the 3D world: the Blender models, drawn with three.js onto an
 * off-screen canvas that the 2D renderer composites between sky and effects. */

let T = null;
let state = null;
let loading = false;
export let failed = false;

const URL_GLB = new URL('../models/aviator.glb', import.meta.url).href;

export function world() {
  if (!state && !loading && !failed) start();
  return state;
}

async function start() {
  loading = true;
  try {
    T = await import('../vendor/three.js');
    const canvas = document.createElement('canvas');
    const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setClearColor(0x000000, 0);
    const gltf = await new T.GLTFLoader().loadAsync(URL_GLB);
    const parts = {};
    for (const o of [...gltf.scene.children]) parts[o.name] = o;

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(26, 1, 1, 300);
    const hemi = new T.HemisphereLight(0xdcefff, 0x5a6a45, 1.5);
    const sun = new T.DirectionalLight(0xfff0d8, 2.2);
    sun.position.set(-4, 7, 8);
    scene.add(hemi, sun);

    const plane = new T.Group();
    const model = parts.plane;
    model.position.set(0, 0, 0);
    plane.add(model);
    const prop = model.getObjectByName('prop');
    const pilot = model.getObjectByName('pilot');
    // a faint disc: the propeller as the eye sees it at speed
    const blur = new T.Mesh(new T.CircleGeometry(1.2, 32),
      new T.MeshBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false }));
    blur.rotation.y = Math.PI / 2;
    blur.position.copy(prop.position);
    model.add(blur);
    scene.add(plane);

    const chute = parts.chute;
    chute.visible = false;
    scene.add(chute);

    const clone = (name, x, y, z, s = 1) => {
      const o = parts[name].clone();
      o.position.set(x, y, z);
      o.scale.setScalar(s);
      scene.add(o);
      return o;
    };
    const ground = [0, 1, 2, 3].map(i => clone('island' + (i % 2), (i - 1.5) * 24, 0, -3));
    const runway = clone('runway', 0, 0, 0.2);
    const clouds = Array.from({ length: 14 }, (_, i) => {
      const o = clone('cloud' + (i % 3), 0, 0, 0, 0.5 + (i % 4) * 0.2);
      o.userData = { u: (i * 0.379) % 1, v: (i * 0.617) % 1, depth: i < 11 ? -14 + (i % 5) * 2.2 : 3.5 };
      if (i >= 11) o.scale.setScalar(0.35);
      return o;
    });
    const balloons = [clone('balloon', 8, 0, -7, 1), clone('balloon', 30, 3, -12, 1.2)];
    const birds = Array.from({ length: 5 }, (_, i) => clone('bird', 12 + i * 0.9, 2 + (i % 2) * 0.6, -3 - i * 0.2, 0.8));

    // wreckage: pieces of the real plane
    const debris = [];
    state = {
      T, canvas, renderer, scene, camera, hemi, sun, plane, model, prop, pilot, blur,
      chute, ground, runway, clouds, balloons, birds, debris, w: 0, h: 0, viewW: 14, viewH: 14,

      resize(w, h, dpr) {
        if (this.w === w && this.h === h) return;
        this.w = w; this.h = h;
        renderer.setPixelRatio(Math.min(dpr, 2));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // show at least 13 units across and 15 down
        this.viewH = Math.max(15, 13 / camera.aspect);
        this.viewW = this.viewH * camera.aspect;
        camera.position.set(0, 0, this.viewH / 2 / Math.tan(camera.fov * Math.PI / 360));
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
      },

      /* world point -> CSS pixels */
      project(x, y, z = 0) {
        const v = new T.Vector3(x, y, z).project(camera);
        return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h };
      },

      explode(at) {
        this.clearDebris();
        const pieces = [];
        model.traverse(o => { if (o.isMesh && o !== blur) pieces.push(o); });
        for (let i = 0; i < 26; i++) {
          const source = pieces[i % pieces.length];
          const bit = new T.Mesh(
            new T.BoxGeometry(0.15 + Math.random() * 0.55, 0.05 + Math.random() * 0.12, 0.12 + Math.random() * 0.4),
            source.material);
          bit.position.copy(at);
          bit.userData = {
            vx: (Math.random() - 0.4) * 11, vy: Math.random() * 9 - 2, vz: (Math.random() - 0.5) * 5,
            rx: Math.random() * 9, ry: Math.random() * 9
          };
          scene.add(bit);
          debris.push(bit);
        }
        const wheelOrProp = prop.clone();
        wheelOrProp.position.copy(at);
        wheelOrProp.userData = { vx: 5, vy: 6, vz: 1, rx: 11, ry: 3 };
        scene.add(wheelOrProp);
        debris.push(wheelOrProp);
      },

      stepDebris(dt) {
        for (const b of debris) {
          const u = b.userData;
          u.vy -= 11 * dt;
          b.position.x += u.vx * dt;
          b.position.y += u.vy * dt;
          b.position.z += u.vz * dt;
          b.rotation.x += u.rx * dt;
          b.rotation.y += u.ry * dt;
        }
      },

      clearDebris() {
        for (const b of debris) {
          scene.remove(b);
          if (b.geometry?.type === 'BoxGeometry') b.geometry.dispose();
        }
        debris.length = 0;
      },

      render() { renderer.render(scene, camera); }
    };
  } catch (error) {
    failed = true;
    console.warn('[Aviator] 3D unavailable', error);
  }
}

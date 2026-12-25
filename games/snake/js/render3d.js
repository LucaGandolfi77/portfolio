/* Snake Cozy — Giardino di Luce: renderer 3D (Three.js + modelli Blender).
   Legge lo stato del gioco e non lo modifica mai; se qualcosa manca, main.js
   resta sul renderer 2D. */
import * as THREE from '../../_vendor/three.module.js';
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';

const COLS = 24, ROWS = 24;
const LAWN = 27.2;      // prato (bordo esterno)
const RIM = 28.6;       // cornice in legno
const HALF = LAWN / 2;
const MAX_BODY = 220;
const MAX_PARTICLES = 420;
const TAU = Math.PI * 2;

const AI_PALETTE = { body: '#e07a45', head: '#f2a06c', belly: '#ffe3ca', cheek: '#e2636f', spark: '#ffc08c' };

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function hash2(x, y) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function seeded(seed) {
    let s = seed >>> 0;
    return function () {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        return s / 4294967296;
    };
}
function worldX(cellX) { return cellX - COLS / 2 + 0.5; }
function worldZ(cellY) { return cellY - ROWS / 2 + 0.5; }

function drawSoftDot(size = 128) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.72)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.2)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
}

function drawPowerIcon(type) {
    const S = 128;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    g.strokeStyle = '#ffffff';
    g.fillStyle = '#ffffff';
    g.lineWidth = 12;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    if (type === 'slow') {
        g.beginPath(); g.moveTo(38, 22); g.lineTo(90, 22); g.moveTo(38, 106); g.lineTo(90, 106); g.stroke();
        g.beginPath(); g.moveTo(44, 28); g.quadraticCurveTo(46, 54, 64, 64); g.quadraticCurveTo(82, 54, 84, 28); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(44, 100); g.quadraticCurveTo(46, 74, 64, 64); g.quadraticCurveTo(82, 74, 84, 100); g.closePath(); g.fill();
    } else if (type === 'turbo') {
        g.beginPath();
        g.moveTo(76, 10); g.lineTo(34, 72); g.lineTo(58, 72); g.lineTo(48, 118); g.lineTo(96, 52); g.lineTo(69, 52); g.lineTo(86, 10);
        g.closePath(); g.fill();
    } else if (type === 'shield') {
        g.beginPath();
        g.moveTo(64, 16); g.lineTo(104, 30); g.quadraticCurveTo(104, 82, 64, 112); g.quadraticCurveTo(24, 82, 24, 30);
        g.closePath(); g.fill();
        g.strokeStyle = 'rgba(70, 80, 100, 0.55)'; g.lineWidth = 8;
        g.beginPath(); g.moveTo(64, 34); g.lineTo(64, 88); g.moveTo(44, 50); g.lineTo(84, 50); g.stroke();
    } else if (type === 'magnet') {
        g.lineWidth = 20;
        g.beginPath(); g.arc(64, 58, 30, Math.PI, 0, false); g.stroke();
        g.beginPath(); g.moveTo(34, 58); g.lineTo(34, 92); g.moveTo(94, 58); g.lineTo(94, 92); g.stroke();
        g.fillStyle = '#ffffff';
        g.fillRect(24, 92, 20, 20); g.fillRect(84, 92, 20, 20);
    } else if (type === 'grow') {
        g.lineWidth = 12;
        g.beginPath(); g.moveTo(64, 112); g.lineTo(64, 54); g.stroke();
        g.beginPath(); g.moveTo(64, 46); g.quadraticCurveTo(34, 44, 28, 18); g.quadraticCurveTo(58, 16, 64, 46); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(64, 52); g.quadraticCurveTo(94, 48, 102, 24); g.quadraticCurveTo(72, 22, 64, 52); g.closePath(); g.fill();
    } else if (type === 'ghost') {
        g.beginPath();
        g.arc(64, 56, 38, Math.PI, 0, false);
        g.lineTo(102, 98);
        g.quadraticCurveTo(90, 112, 80, 98);
        g.quadraticCurveTo(70, 112, 64, 98);
        g.quadraticCurveTo(56, 112, 48, 98);
        g.quadraticCurveTo(38, 112, 26, 98);
        g.closePath(); g.fill();
        g.globalCompositeOperation = 'destination-out';
        g.beginPath(); g.arc(50, 56, 8, 0, TAU); g.arc(78, 56, 8, 0, TAU); g.fill();
        g.globalCompositeOperation = 'source-over';
    } else {
        g.lineWidth = 13;
        g.beginPath();
        for (let i = 0; i <= 44; i++) {
            const a = i / 44 * TAU * 2.05;
            const r = 6 + i * 1.15;
            const x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r;
            if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
        g.beginPath(); g.moveTo(96, 34); g.lineTo(112, 42); g.lineTo(100, 56); g.closePath(); g.fill();
    }
    return c;
}

function roundedRectShape(w, h, r) {
    const s = new THREE.Shape();
    const hw = w / 2, hh = h / 2;
    s.moveTo(-hw + r, -hh);
    s.lineTo(hw - r, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + r);
    s.lineTo(hw, hh - r);
    s.quadraticCurveTo(hw, hh, hw - r, hh);
    s.lineTo(-hw + r, hh);
    s.quadraticCurveTo(-hw, hh, -hw, hh - r);
    s.lineTo(-hw, -hh + r);
    s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    return s;
}

function makeLawnCanvas() {
    const S = 1024;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const k = S / LAWN; // pixel per unità
    const rnd = seeded(0x1a2b3c);

    // anello esterno del prato
    const bg = g.createLinearGradient(0, 0, S, S);
    bg.addColorStop(0, '#a4cf84');
    bg.addColorStop(0.5, '#9cc87c');
    bg.addColorStop(1, '#93bf77');
    g.fillStyle = bg;
    g.fillRect(0, 0, S, S);

    // scacchiera centrale 24×24 allineata alle celle
    const off = (HALF - 12) * k;
    const cell = k;
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            const even = (x + y) % 2 === 0;
            const v = (hash2(x * 3 + 1, y * 5 + 2) - 0.5) * 8;
            const base = even ? [205, 236, 172] : [185, 223, 151];
            g.fillStyle = `rgb(${Math.round(clamp(base[0] + v, 0, 255))},${Math.round(clamp(base[1] + v, 0, 255))},${Math.round(clamp(base[2] + v, 0, 255))})`;
            g.fillRect(off + x * cell, off + y * cell, cell + 1, cell + 1);
            // piccole ciuffi e puntini
            for (let n = 0; n < 3; n++) {
                const px = off + (x + rnd()) * cell;
                const py = off + (y + rnd()) * cell;
                g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.13)' : 'rgba(74,124,74,0.12)';
                g.beginPath();
                g.ellipse(px, py, 1 + rnd() * 1.4, 0.8 + rnd() * 1.1, rnd() * 3, 0, TAU);
                g.fill();
            }
            if (rnd() < 0.055) {
                const px = off + (x + 0.25 + rnd() * 0.5) * cell;
                const py = off + (y + 0.25 + rnd() * 0.5) * cell;
                const col = rnd() < 0.5 ? '#fff8e7' : '#ffe29a';
                for (let p = 0; p < 4; p++) {
                    const a = p / 4 * TAU;
                    g.fillStyle = col;
                    g.beginPath(); g.arc(px + Math.cos(a) * 2.2, py + Math.sin(a) * 2.2, 1.3, 0, TAU); g.fill();
                }
                g.fillStyle = '#f3c34d';
                g.beginPath(); g.arc(px, py, 1.3, 0, TAU); g.fill();
            }
        }
    }

    // cornice del bordo giocabile
    g.strokeStyle = 'rgba(255, 255, 245, 0.5)';
    g.lineWidth = 3;
    g.strokeRect(off + 1.5, off + 1.5, cell * COLS - 3, cell * ROWS - 3);
    g.strokeStyle = 'rgba(74, 124, 74, 0.22)';
    g.lineWidth = 2;
    g.strokeRect(off - 2, off - 2, cell * COLS + 4, cell * ROWS + 4);

    // trifogli, sassolini e fiorellini nell'anello esterno
    const mx = 1.6 * k;
    for (let i = 0; i < 360; i++) {
        const side = Math.floor(rnd() * 4);
        let x, y;
        if (side === 0) { x = rnd() * S; y = rnd() * mx; }
        else if (side === 1) { x = rnd() * S; y = S - rnd() * mx; }
        else if (side === 2) { x = rnd() * mx; y = rnd() * S; }
        else { x = S - rnd() * mx; y = rnd() * S; }
        const r = 1 + rnd() * 2.4;
        g.fillStyle = rnd() < 0.55 ? 'rgba(64, 110, 66, 0.28)' : 'rgba(230, 247, 206, 0.35)';
        g.beginPath(); g.ellipse(x, y, r * 1.5, r * 0.8, rnd() * Math.PI, 0, TAU); g.fill();
        if (rnd() < 0.08) {
            g.fillStyle = rnd() < 0.5 ? '#fff6df' : '#ffd9e6';
            g.beginPath(); g.arc(x, y, 2.7, 0, TAU); g.fill();
            g.fillStyle = '#f2c54b';
            g.beginPath(); g.arc(x, y, 1.1, 0, TAU); g.fill();
        }
    }

    // vignettatura morbida
    const vg = g.createRadialGradient(S / 2, S / 2, S * 0.34, S / 2, S / 2, S * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(58, 86, 48, 0.16)');
    g.fillStyle = vg;
    g.fillRect(0, 0, S, S);
    return c;
}

function makeSpriteMaterial(map) {
    return new THREE.SpriteMaterial({
        map: map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
    });
}

const PROFILES = {
    high: { dpr: Math.min(2, window.devicePixelRatio || 1), shadows: true, shadow: 2048, fireflies: 40, decor: 44 },
    med: { dpr: Math.min(1.5, window.devicePixelRatio || 1), shadows: true, shadow: 1024, fireflies: 26, decor: 36 },
    low: { dpr: 1, shadows: false, shadow: 512, fireflies: 12, decor: 26 }
};

export async function createRenderer({ canvas, game, storage, events }) {
    const renderer = new THREE.WebGLRenderer({
        canvas, antialias: true, alpha: true, powerPreference: 'high-performance', stencil: false
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    let gpuName = '';
    try {
        const gl = renderer.getContext();
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        gpuName = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    } catch (e) { /* GPU sconosciuta */ }
    const software = /swiftshader|llvmpipe|software|basic render/i.test(gpuName);
    const qParam = new URLSearchParams(location.search).get('q');

    function resolveTier(setting) {
        if (qParam === 'low' || qParam === 'med' || qParam === 'high') return qParam;
        if (setting === 'low' || setting === 'high') return setting;
        if (software) return 'low';
        const mem = navigator.deviceMemory || 8;
        const cores = navigator.hardwareConcurrency || 8;
        if (mem <= 4 || cores <= 4) return 'low';
        if ((navigator.maxTouchPoints || 0) > 0) return 'med';
        return 'high';
    }

    // ------------------------------------------------------------ GLB
    const REQUIRED = ['SnakeHead', 'Strawberry', 'Apple', 'Acorn', 'HoneyDrop', 'Rock', 'Stump', 'Mushroom',
        'FlowerPink', 'FlowerCream', 'FlowerLilac', 'GrassTuft', 'Bush', 'Tree', 'Lantern', 'Chaser'];
    const gltf = await new GLTFLoader().loadAsync('./assets/models/garden_kit.glb');
    gltf.scene.updateMatrixWorld(true);
    const templates = {};
    (function collect(o) {
        if (REQUIRED.indexOf(o.name) >= 0) templates[o.name] = o;
        o.children.forEach(collect);
    })(gltf.scene);
    for (const name of REQUIRED) {
        if (!templates[name]) throw new Error('garden_kit: manca ' + name);
    }
    // GLTFLoader divide i nodi con più materiali in un Group con mesh figlie: i materiali
    // si sistemano per nome su ogni mesh, non sul nodo radice.
    gltf.scene.traverse(function (o) {
        if (!o.isMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(function (m) {
            if (!m) return;
            if (m.name === 'EyeWhite' || m.name === 'EyeShine') m.roughness = 0.2;
            if (m.name === 'EyePupil') m.roughness = 0.18;
            if (m.name === 'Honey') m.emissiveIntensity = 0.65;
            if (m.name === 'GlassWarm') m.emissiveIntensity = 2.6;
        });
    });

    function meshFrom(name, cast = true, receive = false) {
        const obj = templates[name].clone(true);
        obj.position.set(0, 0, 0);
        obj.rotation.set(0, 0, 0);
        obj.scale.set(1, 1, 1);
        obj.traverse(function (o) {
            if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; }
        });
        return obj;
    }

    // ------------------------------------------------------------ scena
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 220);

    const hemi = new THREE.HemisphereLight(0xfff4e0, 0x5a8654, 0.62);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffedc8, 2.0);
    const sunDir = new THREE.Vector3(-0.52, 0.7, 0.5).normalize();
    sun.position.copy(sunDir).multiplyScalar(34);
    sun.target.position.set(0, 0, 0);
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -18.5;
    sun.shadow.camera.right = 18.5;
    sun.shadow.camera.top = 18.5;
    sun.shadow.camera.bottom = -18.5;
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 70;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.045;
    scene.add(sun, sun.target);

    const fill = new THREE.DirectionalLight(0xbfe0ff, 0.28);
    fill.position.set(13, 9, -10);
    scene.add(fill);

    const softCanvas = drawSoftDot(128);
    const softTex = new THREE.CanvasTexture(softCanvas);
    softTex.colorSpace = THREE.NoColorSpace;
    softTex.needsUpdate = true;

    const lawnTex = new THREE.CanvasTexture(makeLawnCanvas());
    lawnTex.colorSpace = THREE.SRGBColorSpace;
    lawnTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    lawnTex.needsUpdate = true;

    // ombra morbida sotto il diorama
    const dropShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(50, 50),
        new THREE.MeshBasicMaterial({ map: softTex, color: 0x2b2318, transparent: true, opacity: 0.34, depthWrite: false })
    );
    dropShadow.rotation.x = -Math.PI / 2;
    dropShadow.position.y = -1.0;
    scene.add(dropShadow);

    // prato
    const lawnShape = roundedRectShape(LAWN, LAWN, 1.5);
    const lawnGeo = new THREE.ShapeGeometry(lawnShape, 18);
    const lpos = lawnGeo.getAttribute('position');
    const luv = lawnGeo.getAttribute('uv');
    for (let i = 0; i < lpos.count; i++) {
        luv.setXY(i, (lpos.getX(i) + HALF) / LAWN, (lpos.getY(i) + HALF) / LAWN);
    }
    luv.needsUpdate = true;
    const lawn = new THREE.Mesh(lawnGeo, new THREE.MeshStandardMaterial({ map: lawnTex, roughness: 0.94, metalness: 0 }));
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = 0.001;
    lawn.receiveShadow = true;
    scene.add(lawn);

    // cornice in legno
    const rimOuter = roundedRectShape(RIM, RIM, 2.0);
    rimOuter.holes.push(new THREE.Path(roundedRectShape(LAWN, LAWN, 1.5).getPoints(12)));
    const rimGeo = new THREE.ExtrudeGeometry(rimOuter, {
        depth: 0.72, bevelEnabled: true, bevelThickness: 0.11, bevelSize: 0.11, bevelSegments: 2, curveSegments: 14
    });
    rimGeo.rotateX(-Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, new THREE.MeshStandardMaterial({ color: 0xc99563, roughness: 0.78, metalness: 0.02 }));
    rim.position.y = -0.72;
    rim.receiveShadow = true;
    rim.castShadow = true;
    scene.add(rim);

    const rimUnder = new THREE.Mesh(
        new THREE.ExtrudeGeometry(roundedRectShape(RIM - 0.55, RIM - 0.55, 1.8), { depth: 0.26, bevelEnabled: false, curveSegments: 10 }),
        new THREE.MeshStandardMaterial({ color: 0x8e6744, roughness: 0.86 })
    );
    rimUnder.geometry.rotateX(-Math.PI / 2);
    rimUnder.position.y = -0.9;
    scene.add(rimUnder);

    // ------------------------------------------------------------ decorazioni
    const decor = new THREE.Group();
    decor.name = 'giardino';
    scene.add(decor);
    const decorAll = [];

    function putProp(name, x, z, s, ry, parent = decor) {
        const m = meshFrom(name);
        m.position.set(x, 0, z);
        m.rotation.y = ry || 0;
        m.scale.setScalar(s || 1);
        parent.add(m);
        decorAll.push({ m, name, s, base: s || 1 });
        return m;
    }

    putProp('Tree', -13.0, -13.08, 1.14, 0.35);
    putProp('Tree', 13.08, -13.02, 1.0, 2.2);
    putProp('Bush', -13.0, 12.98, 1.28, 0.3);
    putProp('Bush', 12.96, 12.9, 1.12, 1.8);
    putProp('Lantern', 13.06, 12.98, 1.22, 0);
    putProp('Rock', -13.12, 12.7, 0.78, 0.8);
    putProp('Mushroom', -12.3, 13.0, 1.42, 0.5);
    putProp('Mushroom', -12.86, 12.3, 1.08, 1.8);
    putProp('Rock', 12.62, -13.02, 0.72, 2.6);
    putProp('FlowerPink', 12.25, -12.9, 1.45, 0);
    putProp('FlowerCream', -12.2, -12.92, 1.45, 1.2);

    const lanternGlow = new THREE.PointLight(0xffc878, 1.5, 7.5, 2);
    lanternGlow.position.set(13.06 + 0.34, 1.16, 12.98);
    scene.add(lanternGlow);

    const scatterRnd = seeded(0x5eed51);
    const placed = decorAll.map(function (d) { return { x: d.m.position.x, z: d.m.position.z }; });
    const smallProps = ['FlowerPink', 'FlowerCream', 'FlowerLilac', 'GrassTuft', 'GrassTuft', 'Mushroom', 'Rock'];
    function tryAddProp(name, x, z, s, minDist) {
        for (let i = 0; i < placed.length; i++) {
            if (Math.hypot(placed[i].x - x, placed[i].z - z) < minDist) return false;
        }
        const m = putProp(name, x, z, s, scatterRnd() * TAU);
        placed.push({ x: x, z: z });
        return true;
    }
    let guard = 0;
    while (decorAll.length < 44 && guard++ < 700) {
        const side = Math.floor(scatterRnd() * 4);
        const t = -12.2 + scatterRnd() * 24.4;
        let x, z, name, s = 1.1 + scatterRnd() * 0.55;
        if (side === 0) { x = t; z = -13.18 - scatterRnd() * 0.2; }
        else if (side === 1) { x = t; z = 13.18 + scatterRnd() * 0.2; }
        else if (side === 2) { x = -13.2 - scatterRnd() * 0.18; z = t; }
        else { x = 13.2 + scatterRnd() * 0.18; z = t; }
        name = smallProps[Math.floor(scatterRnd() * smallProps.length)];
        if (name === 'Rock') s *= 0.66;
        if (name === 'Mushroom') s *= 0.95;
        if (name === 'GrassTuft') s *= 1.12;
        if (!tryAddProp(name, x, z, s, name === 'GrassTuft' ? 0.7 : 0.95)) continue;
    }

    // lucciole
    const fireflyCount = 40;
    const fireflyGeo = new THREE.BufferGeometry();
    const fireflyPos = new Float32Array(fireflyCount * 3);
    const fireflyBase = [];
    const frnd = seeded(0xf1ef11);
    for (let i = 0; i < fireflyCount; i++) {
        const a = frnd() * TAU;
        const rad = 10.5 + frnd() * 5.5;
        const x = Math.cos(a) * rad * 0.95;
        const z = Math.sin(a) * rad * 0.95;
        const y = 0.7 + frnd() * 2.6;
        fireflyBase.push({ x: x, y: y, z: z, p: frnd() * TAU, s: 0.3 + frnd() * 0.5 });
        fireflyPos[i * 3] = x; fireflyPos[i * 3 + 1] = y; fireflyPos[i * 3 + 2] = z;
    }
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
    const fireflyMat = new THREE.PointsMaterial({
        map: softTex, color: 0xffe6a2, size: 0.36, transparent: true, opacity: 0.9,
        depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false
    });
    const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
    fireflies.frustumCulled = false;
    scene.add(fireflies);

    // ------------------------------------------------------------ serpentino
    const bodyGeo = new THREE.SphereGeometry(1, 20, 14);
    const spotGeo = new THREE.SphereGeometry(1, 14, 10);

    function makeBodyRig(palette) {
        const bodyMat = new THREE.MeshStandardMaterial({ color: palette.body, roughness: 0.5, metalness: 0.02 });
        const spotMat = new THREE.MeshStandardMaterial({ color: palette.belly, roughness: 0.68 });
        const body = new THREE.InstancedMesh(bodyGeo, bodyMat, MAX_BODY);
        body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        body.castShadow = true;
        body.frustumCulled = false;
        body.count = 0;
        const spots = new THREE.InstancedMesh(spotGeo, spotMat, MAX_BODY);
        spots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        spots.frustumCulled = false;
        spots.count = 0;
        scene.add(body, spots);
        return { body, spots, bodyMat, spotMat };
    }

    function makeHead(palette) {
        const head = meshFrom('SnakeHead');
        head.traverse(function (o) {
            if (!o.isMesh) return;
            const wasArray = Array.isArray(o.material);
            const cloned = (wasArray ? o.material : [o.material]).map(function (m) {
                const c = m.clone();
                c.name = m.name;
                if (c.name === 'SnakeHead') { c.color.set(palette.head); c.roughness = 0.5; }
                else if (c.name === 'SnakeCheek') { c.color.set(palette.cheek); c.roughness = 0.78; }
                return c;
            });
            o.material = wasArray ? cloned : cloned[0];
        });
        head.scale.setScalar(1.32);
        scene.add(head);
        return head;
    }

    function paintHead(head, palette) {
        head.traverse(function (o) {
            if (!o.isMesh) return;
            (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (m) {
                if (m.name === 'SnakeHead') m.color.set(palette.head);
                else if (m.name === 'SnakeCheek') m.color.set(palette.cheek);
            });
        });
    }

    const playerRig = makeBodyRig(storage.SKINS[storage.data.settings.skin] || storage.SKINS.neon);
    const aiRig = makeBodyRig(AI_PALETTE);
    const playerHead = makeHead(storage.SKINS[storage.data.settings.skin] || storage.SKINS.neon);
    const aiHead = makeHead(AI_PALETTE);

    const dummy = new THREE.Object3D();
    function renderSnake(positions, rig, head, yaw, dt, time, visible) {
        if (!visible || !positions || !positions.length) {
            rig.body.count = 0; rig.spots.count = 0;
            head.visible = false;
            return;
        }
        head.visible = true;
        let bIdx = 0, sIdx = 0;
        const n = positions.length;
        for (let i = 1; i < n && bIdx < MAX_BODY; i++) {
            const p = positions[i];
            const f = i / Math.max(1, n - 1);
            const r = 0.56 - 0.14 * f;
            dummy.position.set(p.x, r * 0.85 + 0.02, p.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(r, r * 0.86, r);
            dummy.updateMatrix();
            rig.body.setMatrixAt(bIdx++, dummy.matrix);
            if (i % 2 === 0) {
                dummy.position.set(p.x, r * 1.52 + 0.03, p.z);
                dummy.scale.set(r * 0.58, r * 0.2, r * 0.42);
                dummy.updateMatrix();
                rig.spots.setMatrixAt(sIdx++, dummy.matrix);
            }
        }
        rig.body.count = bIdx;
        rig.spots.count = sIdx;
        rig.body.instanceMatrix.needsUpdate = true;
        rig.spots.instanceMatrix.needsUpdate = true;

        const h = positions[0];
        if (head.userData.yaw == null) head.userData.yaw = yaw;
        let diff = yaw - head.userData.yaw;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        head.userData.yaw += diff * (1 - Math.exp(-14 * dt));
        const fwdX = Math.sin(head.userData.yaw), fwdZ = Math.cos(head.userData.yaw);
        head.position.set(h.x + fwdX * 0.12, 0.62 + Math.sin(time * 4.2) * 0.014, h.z + fwdZ * 0.12);
        head.rotation.set(0, head.userData.yaw, 0);
    }

    // traccia le posizioni interpolate tra una cella e l'altra
    function makeTrack() { return { lastArr: null, prev: null }; }
    const tracks = { player: makeTrack(), ai: makeTrack() };
    let lastP = { player: 0, ai: 0 };

    function snapshot(arr) { return arr.map(function (s) { return { x: s.x, y: s.y }; }); }

    function interpolate(arr, track, progress, wrap, joint = true) {
        if (!arr || !arr.length) return [];
        if (!track.lastArr) {
            track.lastArr = snapshot(arr);
            track.prev = snapshot(arr);
        }
        const last = track.lastArr;
        const changed = last.length !== arr.length || last[0].x !== arr[0].x || last[0].y !== arr[0].y;
        if (changed) {
            track.prev = last;
            track.lastArr = snapshot(arr);
        }
        const prev = track.prev;
        const p = clamp(progress, 0, 1);
        const out = [];
        for (let i = 0; i < arr.length; i++) {
            const cur = arr[i];
            let pv = prev[i] || prev[prev.length - 1] || cur;
            let px = pv.x, pz = pv.y;
            let dx = cur.x - px, dz = cur.y - pz;
            if (wrap && Math.abs(dx) === COLS - 1) px = cur.x + (dx > 0 ? 1 : -1);
            else if (Math.abs(dx) > 1) px = cur.x;
            if (wrap && Math.abs(dz) === ROWS - 1) pz = cur.y + (dz > 0 ? 1 : -1);
            else if (Math.abs(dz) > 1) pz = cur.y;
            if (!joint && i === 0) { px = pv.x; pz = pv.y; }
            const x = px + (cur.x - px) * p;
            const z = pz + (cur.y - pz) * p;
            out.push({ x: worldX(x), z: worldZ(z) });
        }
        return out;
    }

    // ------------------------------------------------------------ cibo
    const foodGroup = new THREE.Group();
    scene.add(foodGroup);
    let foodSig = null;
    let foodItems = [];
    const honeyTex = softCanvas;
    const glowMatCache = {};
    function glowMaterial(color) {
        const key = String(color);
        if (!glowMatCache[key]) glowMatCache[key] = makeSpriteMaterial(softTex);
        const m = glowMatCache[key].clone();
        m.color.set(color);
        m.opacity = 0.7;
        return m;
    }

    function buildFoodItem(f, index) {
        const grp = new THREE.Group();
        let name;
        if (f.type === 'golden') name = 'HoneyDrop';
        else name = ['Strawberry', 'Apple', 'Acorn'][(f.x * 3 + f.y * 5) % 3];
        const mesh = meshFrom(name);
        mesh.scale.setScalar(f.type === 'golden' ? 1.7 : 1.62);
        mesh.traverse(function (o) { if (o.isMesh) o.receiveShadow = false; });
        grp.add(mesh);
        if (f.type === 'golden') {
            const glow = new THREE.Sprite(makeSpriteMaterial(softTex));
            glow.material.color.set(0xffc65c);
            glow.material.opacity = 0.34;
            glow.scale.setScalar(2.2);
            glow.position.y = 0.34;
            grp.add(glow);
            grp.userData.glow = glow;
            mesh.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
        }
        grp.userData = { mesh: mesh, phase: index * 1.71 + f.x * 0.2, name: name, golden: f.type === 'golden' };
        grp.position.set(worldX(f.x), 0, worldZ(f.y));
        return grp;
    }

    function syncFood(list) {
        const sig = list.map(function (f) { return f.type + ':' + f.x + ':' + f.y; }).join('|');
        if (sig === foodSig) return;
        foodSig = sig;
        while (foodGroup.children.length) foodGroup.remove(foodGroup.children[0]);
        foodItems = list.map(function (f, i) {
            const grp = buildFoodItem(f, i);
            foodGroup.add(grp);
            return { f: f, grp: grp };
        });
    }

    // ------------------------------------------------------------ ostacoli
    const obstacleGroup = new THREE.Group();
    scene.add(obstacleGroup);
    let obstacleSig = null;
    function syncObstacles(list) {
        const sig = list.map(function (o) { return o.x + ',' + o.y; }).join('|');
        if (sig === obstacleSig) return;
        obstacleSig = sig;
        while (obstacleGroup.children.length) obstacleGroup.remove(obstacleGroup.children[0]);
        list.forEach(function (o) {
            const h = hash2(o.x * 7 + 3, o.y * 13 + 5);
            const name = h < 0.24 ? 'Stump' : 'Rock';
            const m = meshFrom(name);
            m.position.set(worldX(o.x), 0, worldZ(o.y));
            m.rotation.y = h * TAU;
            m.scale.setScalar(name === 'Stump' ? 1.04 : 1.1 + h * 0.12);
            m.receiveShadow = false;
            m.traverse(function (c) { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
            obstacleGroup.add(m);
        });
    }

    // ------------------------------------------------------------ power-up
    const powerGroup = new THREE.Group();
    scene.add(powerGroup);
    let powerSig = null;
    const iconTextures = {};
    Object.keys(events.POWERUPS).forEach(function (t) {
        const tex = new THREE.CanvasTexture(drawPowerIcon(t));
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        iconTextures[t] = tex;
    });
    const orbGeo = new THREE.SphereGeometry(0.27, 22, 16);
    const ringGeo = new THREE.TorusGeometry(0.38, 0.034, 8, 32);

    function syncPowerups(list) {
        const sig = list.map(function (p) { return p.type + ':' + p.x + ':' + p.y; }).join('|');
        if (sig === powerSig) return;
        powerSig = sig;
        while (powerGroup.children.length) powerGroup.remove(powerGroup.children[0]);
        list.forEach(function (p, index) {
            const def = events.POWERUPS[p.type];
            if (!def) return;
            const grp = new THREE.Group();
            grp.position.set(worldX(p.x), 0, worldZ(p.y));
            const orb = new THREE.Mesh(orbGeo, new THREE.MeshStandardMaterial({
                color: def.color, emissive: def.color, emissiveIntensity: 0.38, roughness: 0.22, metalness: 0.05
            }));
            orb.position.y = 0.66;
            orb.castShadow = true;
            grp.add(orb);
            const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
                color: def.color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
            }));
            ring.rotation.x = Math.PI / 2;
            ring.position.y = 0.66;
            grp.add(ring);
            const icon = new THREE.Sprite(new THREE.SpriteMaterial({
                map: iconTextures[p.type], transparent: true, depthWrite: false, depthTest: false, toneMapped: false
            }));
            icon.scale.set(0.7, 0.7, 1);
            icon.position.y = 0.66;
            icon.renderOrder = 5;
            grp.add(icon);
            const glow = new THREE.Sprite(makeSpriteMaterial(softTex));
            glow.material.color.set(def.color);
            glow.material.opacity = 0.24;
            glow.scale.setScalar(1.5);
            glow.position.y = 0.62;
            grp.add(glow);
            grp.userData = { orb: orb, ring: ring, icon: icon, glow: glow, phase: index * 1.3, color: def.color };
            powerGroup.add(grp);
        });
    }

    // ------------------------------------------------------------ inseguitore
    const chaser = meshFrom('Chaser');
    chaser.visible = false;
    scene.add(chaser);
    const chaserGlow = new THREE.Sprite(makeSpriteMaterial(softTex));
    chaserGlow.material.color.set(0x9b7bd4);
    chaserGlow.material.opacity = 0.4;
    chaserGlow.scale.setScalar(2.4);
    chaserGlow.visible = false;
    scene.add(chaserGlow);

    // ------------------------------------------------------------ particelle
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(MAX_PARTICLES * 3);
    const pCol = new Float32Array(MAX_PARTICLES * 3);
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    const pMat = new THREE.PointsMaterial({
        map: softTex, size: 0.42, transparent: true, depthWrite: false, vertexColors: true,
        blending: THREE.AdditiveBlending, sizeAttenuation: true, toneMapped: false
    });
    const pPoints = new THREE.Points(pGeo, pMat);
    pPoints.frustumCulled = false;
    scene.add(pPoints);
    const particles = [];
    for (let i = 0; i < MAX_PARTICLES; i++) particles.push({ life: 0 });
    let pCursor = 0;
    const tmpColor = new THREE.Color();

    function burst(gridX, gridY, color, count) {
        if (reducedFx) count = Math.min(count, 4);
        tmpColor.set(color);
        const cx = worldX(gridX), cz = worldZ(gridY);
        const n = Math.min(count || 12, 60);
        for (let i = 0; i < n; i++) {
            const p = particles[pCursor];
            pCursor = (pCursor + 1) % MAX_PARTICLES;
            const a = Math.random() * TAU;
            const sp = 1.2 + Math.random() * 3.4;
            p.x = cx + (Math.random() - 0.5) * 0.2;
            p.y = 0.55 + Math.random() * 0.25;
            p.z = cz + (Math.random() - 0.5) * 0.2;
            p.vx = Math.cos(a) * sp;
            p.vy = 1.6 + Math.random() * 2.8;
            p.vz = Math.sin(a) * sp;
            p.life = 0.55 + Math.random() * 0.55;
            p.max = p.life;
            p.r = tmpColor.r; p.g = tmpColor.g; p.b = tmpColor.b;
            p.sz = 0.6 + Math.random() * 0.7;
        }
    }

    function stepParticles(dt) {
        for (let i = 0; i < MAX_PARTICLES; i++) {
            const p = particles[i];
            const k = i * 3;
            if (p.life > 0) {
                p.life -= dt;
                p.vy -= 5.2 * dt;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.z += p.vz * dt;
                if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.35; p.vx *= 0.7; p.vz *= 0.7; }
                const f = Math.max(0, p.life / p.max);
                const ff = f * f;
                pPos[k] = p.x; pPos[k + 1] = p.y; pPos[k + 2] = p.z;
                pCol[k] = p.r * ff; pCol[k + 1] = p.g * ff; pCol[k + 2] = p.b * ff;
            } else if (pCol[k] !== 0 || pCol[k + 1] !== 0 || pCol[k + 2] !== 0) {
                pCol[k] = 0; pCol[k + 1] = 0; pCol[k + 2] = 0;
            }
        }
        pGeo.attributes.position.needsUpdate = true;
        pGeo.attributes.color.needsUpdate = true;
    }

    // ------------------------------------------------------------ qualità
    let profile = PROFILES.high;
    let reducedFx = !!storage.data.settings.reducedFx;
    function applyQuality(setting) {
        const tier = resolveTier(setting);
        profile = PROFILES[tier];
        renderer.setPixelRatio(profile.dpr);
        sun.castShadow = profile.shadows;
        sun.shadow.mapSize.set(profile.shadow, profile.shadow);
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
        renderer.shadowMap.needsUpdate = true;
        fireflies.geometry.setDrawRange(0, profile.fireflies);
        fireflies.visible = !reducedFx;
        // decorazioni extra: le prime voci restano sempre, le ultime si alleggeriscono
        decorAll.forEach(function (d, i) {
            d.m.visible = i < profile.decor;
        });
    }

    function setSkin() {
        const palette = storage.SKINS[storage.data.settings.skin] || storage.SKINS.neon;
        playerRig.bodyMat.color.set(palette.body);
        playerRig.spotMat.color.set(palette.belly);
        paintHead(playerHead, palette);
    }

    // ------------------------------------------------------------ camera / resize
    const fitPoints = [];
    for (const x of [-14.35, 14.35]) for (const z of [-14.35, 14.35]) fitPoints.push(new THREE.Vector3(x, 0.1, z));
    fitPoints.push(new THREE.Vector3(-13.4, 2.05, -13.4), new THREE.Vector3(13.4, 1.9, -13.4), new THREE.Vector3(13.55, 1.5, 13.1));
    const camDir = new THREE.Vector3(0, 0.94, 0.36).normalize();
    const camTarget = new THREE.Vector3(0, 0.32, 0.25);
    const tmpV = new THREE.Vector3();

    function fitCamera() {
        camera.updateProjectionMatrix();
        let dist = 52;
        for (let it = 0; it < 8; it++) {
            camera.position.copy(camTarget).addScaledVector(camDir, dist);
            camera.lookAt(camTarget);
            camera.updateMatrixWorld(true);
            let maxN = 0;
            for (const p of fitPoints) {
                tmpV.copy(p).project(camera);
                maxN = Math.max(maxN, Math.abs(tmpV.x), Math.abs(tmpV.y));
            }
            if (maxN < 1e-4) break;
            dist *= maxN / 0.965;
        }
        camera.position.copy(camTarget).addScaledVector(camDir, dist);
        camera.lookAt(camTarget);
        camera.updateMatrixWorld(true);
    }

    function resize() {
        const wrap = canvas.parentElement;
        if (!wrap) return;
        const landscapeShort = window.innerWidth > window.innerHeight && window.innerHeight <= 560;
        let size;
        if (landscapeShort) {
            size = Math.max(200, Math.floor(Math.min(window.innerHeight - 98, window.innerWidth * 0.42, 350)));
        } else {
            const fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
            const maxH = (window.innerHeight || 800) * (fine ? 0.64 : 0.58);
            size = Math.max(240, Math.floor(Math.min(wrap.clientWidth || 480, maxH, 660)));
        }
        canvas.style.width = size + 'px';
        canvas.style.height = size + 'px';
        renderer.setPixelRatio(profile.dpr);
        renderer.setSize(size, size, false);
        camera.aspect = 1;
        fitCamera();
    }

    function project(gridX, gridY) {
        tmpV.set(worldX(gridX), 0.55, worldZ(gridY)).project(camera);
        return {
            x: (tmpV.x * 0.5 + 0.5) * (canvas.clientWidth || 400),
            y: (-tmpV.y * 0.5 + 0.5) * (canvas.clientHeight || 400)
        };
    }

    // ------------------------------------------------------------ frame
    const demoSnake = [
        { x: 14, y: 11 }, { x: 15, y: 11 }, { x: 16, y: 11 }, { x: 17, y: 11 }, { x: 18, y: 11 },
        { x: 18, y: 12 }, { x: 17, y: 12 }, { x: 16, y: 12 }, { x: 15, y: 12 }, { x: 14, y: 12 },
        { x: 13, y: 12 }, { x: 12, y: 12 }, { x: 12, y: 13 }, { x: 13, y: 13 }, { x: 14, y: 13 },
        { x: 15, y: 13 }, { x: 16, y: 13 }
    ];
    const demoFood = [{ x: 9, y: 10, type: 'normal' }, { x: 18, y: 16, type: 'normal' }, { x: 16, y: 7, type: 'golden' }];
    const yawOf = function (dx, dz) { return Math.atan2(dx, dz); };

    let lastPhase = game.phase;
    let time = 0;
    let wasMenu = true;

    function frame(dt, now) {
        dt = Math.min(0.05, Math.max(0, dt || 0.016));
        time += dt;
        const g = game;
        const inMenu = g.phase === 'menu' || !g.snake;
        if (inMenu !== wasMenu) {
            wasMenu = inMenu;
            tracks.player.lastArr = null; tracks.player.prev = null;
            tracks.ai.lastArr = null; tracks.ai.prev = null;
        }
        const wrap = inMenu ? true : !!g.mode.wrap;

        // --- giocatore
        let playerPos;
        let playerYaw;
        if (inMenu) {
            playerPos = demoSnake.map(function (c) { return { x: worldX(c.x), z: worldZ(c.y) }; });
            playerYaw = yawOf(-1, 0);
        } else {
            let prog;
            if (g.phase === 'playing') {
                prog = clamp(g.moveTimer / g.currentInterval(), 0, 1);
                lastP.player = prog;
            } else if (g.phase === 'over') {
                prog = 1;
            } else {
                prog = lastP.player;
            }
            playerPos = interpolate(g.snake, tracks.player, prog, wrap);
            const cur = g.snake[0];
            const pv = tracks.player.prev && (tracks.player.prev[0] || cur);
            let dx = cur.x - pv.x, dz = cur.y - pv.y;
            if (wrap && Math.abs(dx) >= COLS - 1) dx = Math.sign(dx) * 1;
            if (wrap && Math.abs(dz) >= ROWS - 1) dz = Math.sign(dz) * 1;
            if (Math.abs(dx) > 1 || Math.abs(dz) > 1 || (dx === 0 && dz === 0)) {
                dx = g.dir ? g.dir.x : 1; dz = g.dir ? g.dir.y : 0;
            }
            playerYaw = yawOf(dx, dz);
        }
        renderSnake(playerPos, playerRig, playerHead, playerYaw, dt, time, true);

        // --- CPU
        const ai = g.ai;
        const aiVisible = !inMenu && ai && ai.alive !== undefined && ai.snake && ai.snake.length;
        if (aiVisible) {
            let aiProg;
            if (g.phase === 'playing') {
                aiProg = clamp(ai.moveTimer / (ai.interval || 125), 0, 1);
                lastP.ai = aiProg;
            } else if (g.phase === 'over') {
                aiProg = 1;
            } else {
                aiProg = lastP.ai;
            }
            const aiPos = interpolate(ai.snake, tracks.ai, aiProg, wrap);
            const acur = ai.snake[0];
            const apv = tracks.ai.prev && (tracks.ai.prev[0] || acur);
            let adx = acur.x - apv.x, adz = acur.y - apv.y;
            if (wrap && Math.abs(adx) >= COLS - 1) adx = Math.sign(adx);
            if (wrap && Math.abs(adz) >= ROWS - 1) adz = Math.sign(adz);
            if (Math.abs(adx) > 1 || Math.abs(adz) > 1 || (adx === 0 && adz === 0)) {
                adx = ai.dir ? ai.dir.x : 1; adz = ai.dir ? ai.dir.y : 0;
            }
            renderSnake(aiPos, aiRig, aiHead, yawOf(adx, adz), dt, time + 1.7, ai.alive);
        } else {
            renderSnake([], aiRig, aiHead, 0, dt, time, false);
        }

        // --- cibo
        syncFood(inMenu ? demoFood : (g.food || []));
        foodItems.forEach(function (item) {
            const f = item.f, grp = item.grp, ud = grp.userData;
            grp.position.x = worldX(f.x);
            grp.position.z = worldZ(f.y);
            const bob = Math.sin(time * 2.1 + ud.phase) * 0.045;
            ud.mesh.position.y = 0.05 + bob;
            ud.mesh.rotation.y = time * 0.65 + ud.phase;
            if (ud.golden) {
                const pulse = 0.94 + Math.sin(time * 3.4 + ud.phase) * 0.06;
                ud.mesh.scale.setScalar(0.98 * pulse);
                if (ud.glow) {
                    ud.glow.material.opacity = 0.28 + 0.12 * Math.sin(time * 3.1 + ud.phase);
                    ud.glow.scale.setScalar(2.1 + 0.25 * Math.sin(time * 2.6));
                }
            }
        });

        // --- ostacoli / power-up / inseguitore
        syncObstacles(inMenu ? [] : (g.obstacles || []));
        syncPowerups(inMenu ? [] : (g.powerups || []));
        powerGroup.children.forEach(function (grp) {
            const u = grp.userData;
            const bob = Math.sin(time * 2.6 + u.phase) * 0.07;
            u.orb.position.y = 0.66 + bob;
            u.icon.position.y = 0.67 + bob;
            u.glow.position.y = 0.62 + bob;
            u.glow.material.opacity = 0.2 + 0.1 * Math.sin(time * 2.4 + u.phase);
            u.orb.rotation.y = time * 1.2 + u.phase;
            u.ring.rotation.z = time * 1.5 + u.phase;
            u.icon.material.rotation = Math.sin(time * 1.4 + u.phase) * 0.12;
        });

        if (!inMenu && g.chaser) {
            const tx = worldX(g.chaser.x), tz = worldZ(g.chaser.y);
            if (!chaser.visible) { chaser.position.set(tx, 0, tz); }
            const k = 1 - Math.exp(-12 * dt);
            chaser.position.x += (tx - chaser.position.x) * k;
            chaser.position.z += (tz - chaser.position.z) * k;
            chaser.position.y = Math.sin(time * 3.2) * 0.08;
            if (playerPos && playerPos[0]) {
                chaser.rotation.y = yawOf(playerPos[0].x - chaser.position.x, playerPos[0].z - chaser.position.z);
            }
            chaser.visible = true;
            chaserGlow.visible = true;
            chaserGlow.position.set(chaser.position.x, 0.5 + chaser.position.y, chaser.position.z);
            chaserGlow.material.opacity = 0.3 + 0.12 * Math.sin(time * 4);
        } else {
            chaser.visible = false;
            chaserGlow.visible = false;
        }

        // --- lucciole e particelle
        const posAttr = fireflyGeo.getAttribute('position');
        const ffCount = fireflies.geometry.drawRange.count;
        for (let i = 0; i < ffCount && i < fireflyCount; i++) {
            const b = fireflyBase[i];
            posAttr.setXYZ(i,
                b.x + Math.sin(time * b.s + b.p) * 1.1,
                b.y + Math.sin(time * b.s * 1.7 + b.p * 2) * 0.5,
                b.z + Math.cos(time * b.s * 0.8 + b.p) * 1.1
            );
        }
        posAttr.needsUpdate = true;
        stepParticles(dt);

        const menuBob = inMenu ? Math.sin(time * 0.6) * 0.15 : 0;
        camera.position.y += menuBob * 0.002;
        renderer.render(scene, camera);
        lastPhase = g.phase;
    }

    function reset() {
        tracks.player.lastArr = null; tracks.player.prev = null;
        tracks.ai.lastArr = null; tracks.ai.prev = null;
        lastP.player = 0; lastP.ai = 0;
        foodSig = null; obstacleSig = null; powerSig = null;
        if (playerHead) playerHead.userData.yaw = null;
        if (aiHead) aiHead.userData.yaw = null;
        particles.forEach(function (p) { p.life = 0; });
    }

    // init
    applyQuality(storage.data.settings.quality || 'auto');
    setSkin();
    resize();

    return {
        kind: '3d',
        canvas: canvas,
        renderer: renderer,
        gpu: gpuName,
        get tier() { return resolveTier(storage.data.settings.quality || 'auto'); },
        resize: resize,
        frame: frame,
        reset: reset,
        burst: burst,
        project: project,
        setSkin: setSkin,
        setQuality: function (setting) {
            applyQuality(setting);
            resize();
        },
        setReducedFx: function (on) {
            reducedFx = !!on;
            fireflies.visible = !reducedFx && profile.fireflies > 0;
            pMat.opacity = reducedFx ? 0.7 : 1;
        },
        dispose: function () {
            scene.traverse(function (o) {
                if (o.isMesh) {
                    if (o.geometry) o.geometry.dispose();
                    const mats = Array.isArray(o.material) ? o.material : [o.material];
                    mats.forEach(function (m) { if (m && m.dispose) m.dispose(); });
                }
            });
            softTex.dispose();
            lawnTex.dispose();
            Object.values(iconTextures).forEach(function (t) { t.dispose(); });
            renderer.dispose();
        }
    };
}

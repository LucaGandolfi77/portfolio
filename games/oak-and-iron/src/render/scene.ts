import * as THREE from 'three';
import { MAP_SIZE } from '../data/constants';
import type { Building, Unit } from '../data/types';
import type { Sim } from '../engine/sim';
import type { World } from '../engine/world';
import { heightAt } from '../engine/world';
import { clamp } from '../lib/math';
import { AssetManager, createTeamMaterial, teamColor, type ModelKey } from './assets';

export type Quality = 'low' | 'medium' | 'high';

const UNIT_SCALE = 0.82;
const BUILDING_SCALE: Record<string, number> = {
  towncenter: 1.7, house: 1.0, barracks: 1.25, archery: 1.25,
  lumbercamp: 1.0, miningcamp: 1.0, farm: 1.0, wall: 0.9
};
const NODE_SCALE: Record<string, number> = { tree: 1.25, oak: 1.2, berry: 0.9, goldmine: 1.15, stonequarry: 1.15 };

interface Marker { x: number; z: number; t: number; color: THREE.Color; }

export class GameRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.OrthographicCamera;
  readonly target = new THREE.Vector3(MAP_SIZE / 2, 0, MAP_SIZE * 0.68);
  zoom = 1;
  private readonly canvas: HTMLCanvasElement;
  private readonly assets: AssetManager;
  private world: World;
  private terrain!: THREE.Mesh;
  private readonly fogData: Uint8Array;
  private readonly fogTexture: THREE.DataTexture;
  private readonly instanced = new Map<string, THREE.InstancedMesh>();
  private readonly ringMesh: THREE.InstancedMesh;
  private readonly markerMesh: THREE.InstancedMesh;
  private readonly ghost: THREE.Group;
  private readonly ghostFill: THREE.Mesh;
  private readonly ghostEdges: THREE.LineSegments;
  private readonly overlay: HTMLCanvasElement;
  private readonly octx: CanvasRenderingContext2D;
  private readonly minimap: HTMLCanvasElement;
  private readonly mctx: CanvasRenderingContext2D;
  private readonly minimapBase: HTMLCanvasElement;
  private readonly markers: Marker[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly tmpM = new THREE.Matrix4();
  private readonly tmpQ = new THREE.Quaternion();
  private readonly tmpP = new THREE.Vector3();
  private readonly tmpS = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private width = 1;
  private height = 1;
  private minimapTimer = 0;

  constructor(canvas: HTMLCanvasElement, minimap: HTMLCanvasElement, assets: AssetManager, quality: Quality, world: World) {
    this.canvas = canvas;
    this.assets = assets;
    this.world = world;
    this.minimap = minimap;
    this.mctx = minimap.getContext('2d')!;
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
    const maxRatio = quality === 'high' ? 1.5 : quality === 'medium' ? 1.25 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio));
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.scene.background = new THREE.Color('#0a0d09');
    this.scene.fog = new THREE.FogExp2(0x0a0d09, 0.018);

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 240);
    this.updateCamera();

    const hemi = new THREE.HemisphereLight(0x9fb8d8, 0x1a2418, 1.5);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffe2b0, 2.6);
    sun.position.set(18, 30, 12);
    this.scene.add(sun);
    const back = new THREE.DirectionalLight(0x6a8ac8, 0.7);
    back.position.set(-14, 16, -20);
    this.scene.add(back);

    this.fogData = new Uint8Array(MAP_SIZE * MAP_SIZE);
    this.fogTexture = new THREE.DataTexture(this.fogData, MAP_SIZE, MAP_SIZE, THREE.RedFormat, THREE.UnsignedByteType);
    this.fogTexture.magFilter = THREE.LinearFilter;
    this.fogTexture.minFilter = THREE.LinearFilter;
    this.fogTexture.needsUpdate = true;

    this.terrain = this.buildTerrain();
    this.scene.add(this.terrain);

    this.ringMesh = this.makeRingMesh(96, 0xffd77a, 0.9);
    this.markerMesh = this.makeRingMesh(24, 0xffffff, 0.55, true);
    this.scene.add(this.ringMesh, this.markerMesh);

    this.ghost = new THREE.Group();
    const box = new THREE.BoxGeometry(1, 1, 1);
    this.ghostFill = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: 0x66cc66, transparent: true, opacity: 0.22, depthWrite: false }));
    this.ghostEdges = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: 0x9fe08a }));
    this.ghost.add(this.ghostFill, this.ghostEdges);
    this.ghost.visible = false;
    this.scene.add(this.ghost);

    this.overlay = document.createElement('canvas');
    this.overlay.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4';
    canvas.parentElement?.append(this.overlay);
    this.octx = this.overlay.getContext('2d')!;

    this.minimapBase = document.createElement('canvas');
    this.minimapBase.width = MAP_SIZE;
    this.minimapBase.height = MAP_SIZE;
    this.paintMinimapBase();

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /** Swap the terrain when a new skirmish or a saved game is loaded. */
  setWorld(world: World): void {
    this.world = world;
    this.scene.remove(this.terrain);
    this.terrain.geometry.dispose();
    (this.terrain.material as THREE.Material).dispose();
    this.terrain = this.buildTerrain();
    this.scene.add(this.terrain);
    for (const mesh of this.instanced.values()) {
      this.scene.remove(mesh);
      (mesh.material as THREE.Material).dispose();
    }
    this.instanced.clear();
    this.paintMinimapBase();
  }

  /* ── camera ─────────────────────────────────────── */
  updateCamera(): void {
    const aspect = this.width / this.height;
    const viewH = 15 / this.zoom;
    const viewW = viewH * aspect;
    this.camera.left = -viewW / 2;
    this.camera.right = viewW / 2;
    this.camera.top = viewH / 2;
    this.camera.bottom = -viewH / 2;
    const pitch = THREE.MathUtils.degToRad(42);
    const dist = 45;
    this.camera.position.set(this.target.x, Math.sin(pitch) * dist, this.target.z + Math.cos(pitch) * dist);
    this.camera.lookAt(this.target);
    this.camera.updateProjectionMatrix();
  }

  resize(): void {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.renderer.setSize(this.width, this.height, false);
    this.overlay.width = Math.round(this.width * Math.min(window.devicePixelRatio || 1, 2));
    this.overlay.height = Math.round(this.height * Math.min(window.devicePixelRatio || 1, 2));
    this.updateCamera();
  }

  panByGround(dx: number, dz: number): void {
    this.target.x = clamp(this.target.x - dx, 2, MAP_SIZE - 2);
    this.target.z = clamp(this.target.z - dz, 2, MAP_SIZE - 2);
    this.updateCamera();
  }

  zoomBy(factor: number): void {
    this.zoom = clamp(this.zoom * factor, 0.65, 2.4);
    this.updateCamera();
  }

  jumpTo(x: number, z: number): void {
    this.target.x = clamp(x, 2, MAP_SIZE - 2);
    this.target.z = clamp(z, 2, MAP_SIZE - 2);
    this.updateCamera();
  }

  screenToGround(px: number, py: number): THREE.Vector3 {
    const ndc = new THREE.Vector2((px / this.width) * 2 - 1, -(py / this.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const out = new THREE.Vector3();
    this.raycaster.ray.intersectPlane(this.groundPlane, out);
    return out;
  }

  project(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    this.tmpP.set(x, y, z).project(this.camera);
    return {
      x: (this.tmpP.x + 1) / 2 * this.width,
      y: (1 - this.tmpP.y) / 2 * this.height,
      visible: this.tmpP.z < 1
    };
  }

  /* ── terrain ───────────────────────────────────── */
  private buildTerrain(): THREE.Mesh {
    const size = this.world.size;
    const geo = new THREE.PlaneGeometry(size, size, size, size);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + size / 2;
      const wz = pos.getZ(i) + size / 2;
      pos.setY(i, heightAt(this.world, wx, wz));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uFog: { value: this.fogTexture },
        uSize: { value: size },
        uGrass: { value: new THREE.Color('#3d4f32') },
        uDirt: { value: new THREE.Color('#5a4a32') },
        uRock: { value: new THREE.Color('#6a6458') }
      },
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uFog;
        uniform float uSize;
        uniform vec3 uGrass, uDirt, uRock;
        varying vec3 vWorld;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          float h = vWorld.y;
          vec3 col = mix(uGrass, uDirt, smoothstep(0.08, 0.46, h));
          col = mix(col, uRock, smoothstep(0.40, 0.78, h));
          float n = hash(floor(vWorld.xz * 2.5));
          col *= 0.80 + n * 0.32;
          vec2 uv = clamp(vWorld.xz / uSize, 0.0, 1.0);
          float fog = texture2D(uFog, uv).r;
          if (fog < 0.25) col = vec3(0.010, 0.013, 0.010);
          else if (fog < 0.75) col = mix(col * 0.30, vec3(0.030, 0.040, 0.030), 0.35);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(size / 2, 0, size / 2);
    return mesh;
  }

  /* ── instancing helpers ────────────────────────── */
  private makeRingMesh(capacity: number, color: number, opacity: number, withColor = false): THREE.InstancedMesh {
    const geo = new THREE.RingGeometry(0.72, 1.0, 24);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const mesh = new THREE.InstancedMesh(geo, mat, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    if (withColor) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    return mesh;
  }

  private meshFor(key: ModelKey, owner: number, capacity: number): THREE.InstancedMesh {
    const id = `${key}:${owner}`;
    let mesh = this.instanced.get(id);
    if (!mesh) {
      const geo = this.assets.get(key);
      const mat = owner >= 0
        ? createTeamMaterial(teamColor(owner))
        : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02 });
      mesh = new THREE.InstancedMesh(geo, mat, capacity);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.scene.add(mesh);
      this.instanced.set(id, mesh);
    }
    return mesh;
  }

  private write(mesh: THREE.InstancedMesh, index: number, x: number, y: number, z: number, rotY: number, scale: number, scaleY = scale): void {
    this.tmpQ.setFromAxisAngle(this.up, rotY);
    this.tmpP.set(x, y, z);
    this.tmpS.set(scale, scaleY, scale);
    this.tmpM.compose(this.tmpP, this.tmpQ, this.tmpS);
    mesh.setMatrixAt(index, this.tmpM);
  }

  /* ── markers ─────────────────────────────────── */
  ping(x: number, z: number, color: number): void {
    this.markers.push({ x, z, t: 0, color: new THREE.Color(color) });
    if (this.markers.length > 22) this.markers.shift();
  }

  showGhost(x: number, z: number, w: number, h: number, valid: boolean): void {
    this.ghost.visible = true;
    this.ghost.position.set(x + w / 2, 0.35, z + h / 2);
    this.ghost.scale.set(w, 0.7, h);
    (this.ghostFill.material as THREE.MeshBasicMaterial).color.set(valid ? 0x66cc66 : 0xcc4444);
    (this.ghostEdges.material as THREE.LineBasicMaterial).color.set(valid ? 0x9fe08a : 0xff7a7a);
  }

  hideGhost(): void {
    this.ghost.visible = false;
  }

  /* ── frame ─────────────────────────────────── */
  render(sim: Sim, alpha: number, selection: ReadonlySet<number>, dt: number): void {
    this.syncFog(sim);
    this.syncInstances(sim, alpha, selection);
    this.syncMarkers(dt);
    this.renderer.render(this.scene, this.camera);
    this.drawOverlay(sim, alpha, selection);
    this.minimapTimer += dt;
    if (this.minimapTimer > 0.1) {
      this.minimapTimer = 0;
      this.drawMinimap(sim, selection);
    }
  }

  private syncFog(sim: Sim): void {
    const fog = sim.fog;
    if (!fog.dirty) return;
    const vis = fog.visible;
    const exp = fog.explored;
    for (let i = 0; i < this.fogData.length; i++) {
      this.fogData[i] = vis[i] ? 255 : exp[i] ? 128 : 0;
    }
    this.fogTexture.needsUpdate = true;
    sim.clearFogDirty();
  }

  private syncInstances(sim: Sim, alpha: number, selection: ReadonlySet<number>): void {
    for (const mesh of this.instanced.values()) mesh.count = 0;

    const counts = new Map<string, number>();
    const slot = (key: ModelKey, owner: number, capacity: number): { mesh: THREE.InstancedMesh; index: number } => {
      const id = `${key}:${owner}`;
      const mesh = this.meshFor(key, owner, capacity);
      const index = counts.get(id) ?? 0;
      counts.set(id, index + 1);
      mesh.count = index + 1;
      return { mesh, index };
    };

    for (const u of sim.units) {
      if (u.state === 'dead' || u.garrisoned) continue;
      if (u.owner !== 0 && !sim.isVisible(u.x, u.z)) continue;
      const x = u.px + (u.x - u.px) * alpha;
      const z = u.pz + (u.z - u.pz) * alpha;
      const y = sim.heightAt(x, z);
      const { mesh, index } = slot(u.kind as ModelKey, u.owner, 260);
      this.write(mesh, index, x, y, z, -u.angle - Math.PI / 2, UNIT_SCALE);
    }

    for (const b of sim.buildings) {
      if (b.hp <= 0) continue;
      if (b.owner !== 0 && !sim.isExplored(b.x, b.z)) continue;
      const key = (b.kind === 'miningcamp' ? 'lumbercamp' : b.kind) as ModelKey;
      const y = sim.heightAt(b.x, b.z);
      const { mesh, index } = slot(key, b.owner, 60);
      const scale = BUILDING_SCALE[b.kind] ?? 1;
      const sy = scale * (0.35 + 0.65 * b.progress);
      this.write(mesh, index, b.x, y, b.z, 0, scale, sy);
    }

    for (const n of sim.world.nodes) {
      if (n.dead) continue;
      if (!sim.isExplored(n.x, n.z)) continue;
      const key: ModelKey = n.kind === 'tree' ? (n.variant === 2 ? 'oak' : 'tree')
        : n.kind === 'berry' ? 'berry' : n.kind === 'gold' ? 'goldmine' : 'stonequarry';
      const y = sim.heightAt(n.x, n.z);
      const { mesh, index } = slot(key, -1, 700);
      const base = NODE_SCALE[key] ?? 1;
      const scale = base * (0.85 + (n.variant % 3) * 0.14);
      this.write(mesh, index, n.x, y, n.z, n.rot, scale);
    }

    for (const mesh of this.instanced.values()) mesh.instanceMatrix.needsUpdate = true;

    /* selection rings */
    let ri = 0;
    for (const u of sim.units) {
      if (!selection.has(u.id) || u.state === 'dead' || u.garrisoned) continue;
      if (ri >= 96) break;
      this.tmpQ.setFromAxisAngle(this.up, 0);
      this.tmpP.set(u.x, sim.heightAt(u.x, u.z) + 0.05, u.z);
      const s = 0.6 + Math.sin(performance.now() / 300 + u.id) * 0.06;
      this.tmpS.set(s, 1, s);
      this.tmpM.compose(this.tmpP, this.tmpQ, this.tmpS);
      this.ringMesh.setMatrixAt(ri, this.tmpM);
      ri++;
    }
    for (const b of sim.buildings) {
      if (!selection.has(b.id) || b.hp <= 0) continue;
      if (ri >= 96) break;
      this.tmpQ.setFromAxisAngle(this.up, 0);
      this.tmpP.set(b.x, sim.heightAt(b.x, b.z) + 0.05, b.z);
      const s = Math.max(b.w, b.h) * 0.62;
      this.tmpS.set(s, 1, s);
      this.tmpM.compose(this.tmpP, this.tmpQ, this.tmpS);
      this.ringMesh.setMatrixAt(ri, this.tmpM);
      ri++;
    }
    this.ringMesh.count = ri;
    this.ringMesh.instanceMatrix.needsUpdate = true;
  }

  private syncMarkers(dt: number): void {
    let i = 0;
    for (let k = this.markers.length - 1; k >= 0; k--) {
      const mk = this.markers[k]!;
      mk.t += dt;
      if (mk.t > 0.9) { this.markers.splice(k, 1); continue; }
    }
    for (const mk of this.markers) {
      if (i >= 24) break;
      this.tmpQ.setFromAxisAngle(this.up, 0);
      this.tmpP.set(mk.x, 0.08, mk.z);
      const s = 0.4 + mk.t * 1.8;
      this.tmpS.set(s, 1, s);
      this.tmpM.compose(this.tmpP, this.tmpQ, this.tmpS);
      this.markerMesh.setMatrixAt(i, this.tmpM);
      this.markerMesh.setColorAt(i, mk.color);
      i++;
    }
    this.markerMesh.count = i;
    this.markerMesh.instanceMatrix.needsUpdate = true;
    if (this.markerMesh.instanceColor) this.markerMesh.instanceColor.needsUpdate = true;
  }

  /* ── 2D overlay: shadows + health bars ─────────── */
  private drawOverlay(sim: Sim, alpha: number, selection: ReadonlySet<number>): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const ctx = this.octx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    const bar = (x: number, y: number, w: number, ratio: number, color: string, selected: boolean) => {
      ctx.fillStyle = 'rgba(4,6,4,.8)';
      ctx.fillRect(x - w / 2, y, w, selected ? 5 : 3.5);
      ctx.fillStyle = color;
      ctx.fillRect(x - w / 2, y, w * Math.max(0, ratio), selected ? 5 : 3.5);
      if (selected) {
        ctx.strokeStyle = 'rgba(240,213,140,.9)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x - w / 2 - 1, y - 1, w + 2, (selected ? 5 : 3.5) + 2);
      }
    };

    for (const u of sim.units) {
      if (u.state === 'dead' || u.garrisoned) continue;
      if (u.owner !== 0 && !sim.isVisible(u.x, u.z)) continue;
      const x = u.px + (u.x - u.px) * alpha;
      const z = u.pz + (u.z - u.pz) * alpha;
      const p = this.project(x, sim.heightAt(x, z), z);
      if (!p.visible) continue;
      ctx.fillStyle = 'rgba(0,0,0,.32)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 2, 11, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      const sel = selection.has(u.id);
      if (sel || u.hp < u.maxHp) bar(p.x, p.y - 34, sel ? 34 : 24, u.hp / u.maxHp, u.owner === 0 ? '#7fb0ff' : '#e05a5a', sel);
    }
    for (const b of sim.buildings) {
      if (b.hp <= 0) continue;
      if (b.owner !== 0 && !sim.isExplored(b.x, b.z)) continue;
      const p = this.project(b.x, sim.heightAt(b.x, b.z), b.z);
      if (!p.visible) continue;
      const sel = selection.has(b.id);
      if (sel || b.hp < b.maxHp) bar(p.x, p.y - 54, sel ? 56 : 40, b.hp / b.maxHp, b.owner === 0 ? '#7fb0ff' : '#e05a5a', sel);
    }
  }

  /* ── minimap ─────────────────────────────────── */
  private paintMinimapBase(): void {
    const ctx = this.minimapBase.getContext('2d')!;
    const img = ctx.createImageData(MAP_SIZE, MAP_SIZE);
    for (let z = 0; z < MAP_SIZE; z++) {
      for (let x = 0; x < MAP_SIZE; x++) {
        const i = (z * MAP_SIZE + x) * 4;
        const h = this.world.heights[z * MAP_SIZE + x] ?? 0;
        const blocked = this.world.blocked[z * MAP_SIZE + x] === 1;
        img.data[i] = blocked ? 28 : 44 + h * 60;
        img.data[i + 1] = blocked ? 46 : 58 + h * 80;
        img.data[i + 2] = blocked ? 32 : 40 + h * 50;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  private drawMinimap(sim: Sim, selection: ReadonlySet<number>): void {
    const ctx = this.mctx;
    const w = this.minimap.width;
    const h = this.minimap.height;
    const sx = w / MAP_SIZE;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.minimapBase, 0, 0, w, h);

    const fog = sim.fog;
    for (let z = 0; z < MAP_SIZE; z++) {
      for (let x = 0; x < MAP_SIZE; x++) {
        const idx = z * MAP_SIZE + x;
        if (!fog.explored[idx]) { ctx.fillStyle = '#050604'; ctx.fillRect(x * sx, z * sx, sx + 0.4, sx + 0.4); }
        else if (!fog.visible[idx]) { ctx.fillStyle = 'rgba(4,6,4,.55)'; ctx.fillRect(x * sx, z * sx, sx + 0.4, sx + 0.4); }
      }
    }

    for (const b of sim.buildings) {
      if (b.hp <= 0) continue;
      if (b.owner !== 0 && !sim.isExplored(b.x, b.z)) continue;
      ctx.fillStyle = b.owner === 0 ? '#5d95e8' : '#c04545';
      ctx.fillRect(b.tx * sx, b.tz * sx, Math.max(2, b.w * sx), Math.max(2, b.h * sx));
    }
    for (const u of sim.units) {
      if (u.state === 'dead' || u.garrisoned) continue;
      if (u.owner !== 0 && !sim.isVisible(u.x, u.z)) continue;
      ctx.fillStyle = selection.has(u.id) ? '#ffe08a' : u.owner === 0 ? '#7fb0ff' : '#ff6a6a';
      ctx.fillRect(u.x * sx - 1, u.z * sx - 1, 2.2, 2.2);
    }

    /* camera footprint */
    const corners = [
      this.screenToGround(0, 0), this.screenToGround(this.width, 0),
      this.screenToGround(this.width, this.height), this.screenToGround(0, this.height)
    ];
    ctx.strokeStyle = 'rgba(240,213,140,.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    corners.forEach((c, i) => { const px = clamp(c.x, 0, MAP_SIZE) * sx; const py = clamp(c.z, 0, MAP_SIZE) * sx; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.closePath();
    ctx.stroke();
    void h;
  }
}

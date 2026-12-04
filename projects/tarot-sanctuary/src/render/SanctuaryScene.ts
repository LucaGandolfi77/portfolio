import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { DrawnCardEntry } from '../data/oracleTools';
import { getMoonPhase } from '../data/oracleTools';
import type { DeckTheme, SpreadDef } from '../data/tarotDeck';
import { getCardBackTexture, getCardFrontTexture } from './cardTextures';

export type SceneMode = 'idle' | 'fan_draw' | 'spread_reveal' | 'oracle';

interface CardActor {
  mesh: THREE.Group;
  targetPos: THREE.Vector3;
  targetRot: THREE.Euler;
  targetScale: number;
  revealed: boolean;
  entry?: DrawnCardEntry;
  fanIndex?: number;
}

export class SanctuaryScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;

  private readonly loader = new GLTFLoader();
  private cardTemplate: THREE.Group | null = null;
  private astrolabe: THREE.Group | null = null;
  private crystalBall: THREE.Group | null = null;
  private candleLight!: THREE.PointLight;
  private orbLight!: THREE.PointLight;
  private sparkles!: THREE.Points;

  private actors: CardActor[] = [];
  private mode: SceneMode = 'idle';
  private fanOffset = 0;
  private tiltX = 0;
  private tiltY = 0;
  private orbPulse = 0;
  private deck: DeckTheme;
  private onCardPicked?: (fanIndex: number) => void;
  private onSpreadCardTapped?: (idx: number) => void;

  private pointerDownPos: { x: number; y: number } | null = null;
  private dragging = false;

  constructor(container: HTMLElement, initialDeck: DeckTheme) {
    this.deck = initialDeck;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#090512');
    this.scene.fog = new THREE.FogExp2('#0d071c', 0.065);

    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 60);
    this.camera.position.set(0, 4.4, 5.2);
    this.camera.lookAt(0, 0.4, 0);

    // Mystical lighting
    const hemi = new THREE.HemisphereLight('#a78bfa', '#1e1033', 0.75);
    const key = new THREE.DirectionalLight('#fef3c7', 1.5);
    key.position.set(3, 7, 4);
    this.candleLight = new THREE.PointLight('#fb923c', 4.5, 11);
    this.candleLight.position.set(-2.2, 1.3, -1.5);
    this.orbLight = new THREE.PointLight('#a855f7', 3.2, 9);
    this.orbLight.position.set(2.2, 1.1, -1.6);
    this.scene.add(hemi, key, this.candleLight, this.orbLight);

    this.buildSparkles();
    this.loadSanctuaryModels();
    this.bindInput();

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    const clock = new THREE.Clock();
    const loop = () => {
      const dt = Math.min(0.05, clock.getDelta());
      this.update(dt, clock.elapsedTime);
      this.renderer.render(this.scene, this.camera);
      requestAnimationFrame(loop);
    };
    loop();
  }

  private buildSparkles(): void {
    const count = 160;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 9;
      positions[i * 3 + 1] = Math.random() * 5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 9;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#fde68a',
      size: 0.045,
      transparent: true,
      opacity: 0.65,
    });
    this.sparkles = new THREE.Points(geo, mat);
    this.scene.add(this.sparkles);
  }

  private loadSanctuaryModels(): void {
    this.loader.load('models/altar_table.glb', (g) => {
      g.scene.position.set(0, 0, 0);
      this.scene.add(g.scene);
    });

    this.loader.load('models/candle_cluster.glb', (g) => {
      g.scene.position.set(-2.15, 0.04, -1.55);
      g.scene.scale.setScalar(1.05);
      this.scene.add(g.scene);
    });

    this.loader.load('models/crystal_ball.glb', (g) => {
      g.scene.position.set(2.15, 0.04, -1.55);
      g.scene.scale.setScalar(1.05);
      this.crystalBall = g.scene;
      this.scene.add(g.scene);
    });

    const moonPhase = getMoonPhase();
    this.loader.load('models/moon_astrolabe.glb', (g) => {
      g.scene.position.set(0, 2.35, -3.1);
      g.scene.scale.setScalar(1.0);
      g.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.material instanceof THREE.MeshStandardMaterial && m.material.name.startsWith('MAT_MoonSphere')) {
          m.material.emissiveIntensity = 0.5 + (moonPhase.illumination / 100) * 2.2;
        }
      });
      this.astrolabe = g.scene;
      this.scene.add(g.scene);
    });

    this.loader.load('models/tarot_card.glb', (g) => {
      this.cardTemplate = g.scene;
      if (this.mode === 'idle') this.showIdleStack();
    });
  }

  setDeckTheme(deck: DeckTheme): void {
    this.deck = deck;
    for (const a of this.actors) {
      this.applyCardMaterials(a.mesh, a.entry);
    }
  }

  pulseCrystalBall(): void {
    this.orbPulse = 1.6;
  }

  private clearCards(): void {
    for (const a of this.actors) this.scene.remove(a.mesh);
    this.actors = [];
  }

  private cloneCardMesh(entry?: DrawnCardEntry): THREE.Group {
    const grp = this.cardTemplate
      ? this.cardTemplate.clone(true)
      : new THREE.Group().add(
          new THREE.Mesh(
            new THREE.BoxGeometry(0.7, 1.2, 0.025),
            new THREE.MeshStandardMaterial({ color: this.deck.cardBack }),
          ),
        );
    this.applyCardMaterials(grp, entry);
    return grp;
  }

  private applyCardMaterials(grp: THREE.Group, entry?: DrawnCardEntry): void {
    const backTex = getCardBackTexture(this.deck);
    const frontTex = entry ? getCardFrontTexture(entry.card, this.deck) : null;

    grp.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const next = mats.map((mat) => {
        const c = mat.clone() as THREE.MeshStandardMaterial;
        if (c.name.startsWith('MAT_CardEdge')) {
          c.color.set(this.deck.edgeColor);
          c.metalness = 0.92;
          c.roughness = 0.22;
        } else if (c.name.startsWith('MAT_CardBack')) {
          c.map = backTex;
          c.color.set('#ffffff');
          c.metalness = 0.22;
          c.roughness = 0.36;
          c.needsUpdate = true;
        } else if (c.name.startsWith('MAT_CardFront') && frontTex) {
          c.map = frontTex;
          c.color.set('#ffffff');
          c.metalness = 0.14;
          c.roughness = 0.35;
          c.needsUpdate = true;
        }
        return c;
      });
      m.material = Array.isArray(m.material) ? next : next[0];
    });
  }

  showIdleStack(): void {
    this.mode = 'idle';
    this.clearCards();
    for (let i = 0; i < 6; i++) {
      const mesh = this.cloneCardMesh();
      mesh.position.set(0, 0.25 + i * 0.032, 0.2);
      mesh.rotation.set(-Math.PI / 2, 0, (i - 2.5) * 0.04);
      this.scene.add(mesh);
      this.actors.push({
        mesh,
        targetPos: new THREE.Vector3(0, 0.25 + i * 0.032, 0.2),
        targetRot: new THREE.Euler(-Math.PI / 2, 0, (i - 2.5) * 0.04),
        targetScale: 1.05,
        revealed: false,
      });
    }
  }

  showOracleFocus(): void {
    this.mode = 'oracle';
    this.clearCards();
    this.pulseCrystalBall();
  }

  startFanDraw(onPicked: (fanIndex: number) => void): void {
    this.mode = 'fan_draw';
    this.onCardPicked = onPicked;
    this.fanOffset = 0;
    this.clearCards();

    const count = 11;
    for (let i = 0; i < count; i++) {
      const mesh = this.cloneCardMesh();
      mesh.position.set(0, 0.2, 0.6);
      this.scene.add(mesh);
      this.actors.push({
        mesh,
        targetPos: new THREE.Vector3(0, 1.0, 0.5),
        targetRot: new THREE.Euler(-0.35, Math.PI, 0),
        targetScale: 0.96,
        revealed: false,
        fanIndex: i,
      });
    }
    this.layoutFan();
  }

  private layoutFan(): void {
    const count = this.actors.length;
    const mid = (count - 1) / 2;
    this.actors.forEach((a, i) => {
      if (a.revealed) return; // already picked
      const rel = i - mid + this.fanOffset;
      const ang = rel * 0.16;
      a.targetPos.set(Math.sin(ang) * 2.8, 1.05 + Math.cos(ang) * 0.25, 0.8 + (1 - Math.cos(ang)) * 1.4 - i * 0.01);
      a.targetRot.set(-0.28, Math.PI - ang * 0.65, -ang * 0.18);
    });
  }

  markFanCardPicked(fanIndex: number): void {
    const actor = this.actors.find((a) => a.fanIndex === fanIndex);
    if (!actor) return;
    actor.revealed = true;
    actor.targetPos.set(0, 0.12, -0.35);
    actor.targetRot.set(-Math.PI / 2, 0, 0);
    actor.targetScale = 0.72;
  }

  showSpread(
    spread: SpreadDef,
    drawn: DrawnCardEntry[],
    revealedSet: Set<number>,
    onCardTap: (idx: number) => void,
  ): void {
    this.mode = 'spread_reveal';
    this.onSpreadCardTapped = onCardTap;
    this.clearCards();

    const scale = spread.cardCount >= 7 ? 0.64 : spread.cardCount >= 5 ? 0.8 : 1.08;

    drawn.forEach((entry, i) => {
      const pos = spread.positions[i] ?? { x: 0, z: 0 };
      const mesh = this.cloneCardMesh(entry);
      const isRev = revealedSet.has(i);
      const y = 0.12 + (pos.rotY ? 0.06 : 0);
      mesh.position.set(0, 1.4, 1.8);
      this.scene.add(mesh);

      const rotZ = (entry.reversed ? Math.PI : 0) + (pos.rotY ?? 0);
      this.actors.push({
        mesh,
        targetPos: new THREE.Vector3(pos.x, y + (isRev ? 0.06 : 0), pos.z),
        targetRot: new THREE.Euler(isRev ? -Math.PI / 2 : Math.PI / 2, 0, rotZ),
        targetScale: scale,
        revealed: isRev,
        entry,
      });
    });
  }

  flipSpreadCard(idx: number): void {
    const actor = this.actors[idx];
    if (!actor || !actor.entry) return;
    actor.revealed = true;
    actor.targetPos.y += 0.08;
    actor.targetRot.x = -Math.PI / 2;
  }

  private bindInput(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.dragging = false;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.pointerDownPos) return;
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 8) this.dragging = true;
      if (this.dragging) {
        if (this.mode === 'fan_draw') {
          this.fanOffset = Math.max(-3.5, Math.min(3.5, this.fanOffset + dx * 0.008));
          this.layoutFan();
        } else {
          this.tiltX = Math.max(-0.55, Math.min(0.55, this.tiltX + dx * 0.0025));
          this.tiltY = Math.max(-0.35, Math.min(0.35, this.tiltY + dy * 0.0025));
        }
        this.pointerDownPos = { x: e.clientX, y: e.clientY };
      }
    });
    window.addEventListener('pointerup', (e) => {
      if (this.pointerDownPos && !this.dragging) {
        this.handleTap(e.clientX, e.clientY);
      }
      this.pointerDownPos = null;
      this.dragging = false;
    });

    // Subtle iPhone gyroscope parallax
    window.addEventListener('deviceorientation', (e) => {
      if (typeof e.gamma === 'number' && typeof e.beta === 'number') {
        this.tiltX = Math.max(-0.4, Math.min(0.4, (e.gamma / 45) * 0.35));
        this.tiltY = Math.max(-0.25, Math.min(0.25, ((e.beta - 45) / 45) * 0.2));
      }
    });
  }

  private handleTap(clientX: number, clientY: number): void {
    if (this.actors.length === 0) return;
    const ndc = new THREE.Vector2(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);

    const hits = ray.intersectObjects(
      this.actors.map((a) => a.mesh),
      true,
    );
    if (hits.length === 0) return;

    let hitObj: THREE.Object3D | null = hits[0].object;
    while (hitObj && !this.actors.some((a) => a.mesh === hitObj)) {
      hitObj = hitObj.parent;
    }
    const idx = this.actors.findIndex((a) => a.mesh === hitObj);
    if (idx < 0) return;

    if (this.mode === 'fan_draw' && !this.actors[idx].revealed && this.actors[idx].fanIndex !== undefined) {
      this.onCardPicked?.(this.actors[idx].fanIndex!);
    } else if (this.mode === 'spread_reveal') {
      this.onSpreadCardTapped?.(idx);
    }
  }

  private update(dt: number, t: number): void {
    // Warm flickering candlelight
    this.candleLight.intensity = 4.2 + Math.sin(t * 9.5) * 0.45 + Math.cos(t * 17.3) * 0.25;

    // Crystal ball mystic pulse
    if (this.orbPulse > 0) this.orbPulse = Math.max(0, this.orbPulse - dt);
    this.orbLight.intensity = 2.8 + Math.sin(t * 2.2) * 0.5 + this.orbPulse * 4.5;
    if (this.crystalBall) this.crystalBall.rotation.y += dt * (0.25 + this.orbPulse * 1.4);

    // Moon astrolabe orbital rotation
    if (this.astrolabe) {
      this.astrolabe.rotation.y = t * 0.22;
      this.astrolabe.position.y = 2.35 + Math.sin(t * 1.1) * 0.08;
    }

    // Rising incense sparkles
    this.sparkles.rotation.y = t * 0.05;

    // Smooth camera framing per mode
    const isPortrait = window.innerHeight > window.innerWidth;
    const baseZ = this.mode === 'oracle' ? 4.2 : this.mode === 'fan_draw' ? (isPortrait ? 5.6 : 4.6) : isPortrait ? 6.1 : 4.9;
    const baseY = this.mode === 'oracle' ? 2.4 : this.mode === 'fan_draw' ? 2.8 : isPortrait ? 4.8 : 4.2;
    const lookX = this.mode === 'oracle' ? 1.5 : 0;
    const lookY = this.mode === 'fan_draw' ? 0.85 : 0.35;

    this.camera.position.lerp(
      new THREE.Vector3(lookX + this.tiltX * 1.4, baseY + this.tiltY * 0.8, baseZ),
      1 - Math.exp(-dt * 4.5),
    );
    this.camera.lookAt(lookX * 0.8, lookY, this.mode === 'oracle' ? -1.4 : 0.1);

    // Smooth card interpolation
    const k = 1 - Math.exp(-dt * 7.5);
    this.actors.forEach((a, i) => {
      const hoverY = this.mode === 'idle' ? Math.sin(t * 1.6 + i * 0.4) * 0.025 : 0;
      a.mesh.position.lerp(new THREE.Vector3(a.targetPos.x, a.targetPos.y + hoverY, a.targetPos.z), k);
      a.mesh.rotation.x += (a.targetRot.x - a.mesh.rotation.x) * k;
      a.mesh.rotation.y += (a.targetRot.y - a.mesh.rotation.y) * k;
      a.mesh.rotation.z += (a.targetRot.z - a.mesh.rotation.z) * k;
      const sc = a.mesh.scale.x + (a.targetScale - a.mesh.scale.x) * k;
      a.mesh.scale.setScalar(sc);
    });
  }
}

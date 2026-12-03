import * as THREE from 'three';
import { BUILDINGS, COMMANDER_WARGEAR, UNITS } from '../data/factions';
import type { ArmyPaintScheme, WargearSlotId } from '../data/types';
import { FOG_RES, type SimEvent, type SimWorld, type SquadState } from '../sim/SimWorld';
import { AssetLoader } from './AssetLoader';
import { SoundEngine } from '../audio/SoundEngine';

interface UnitVisual {
  group: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  clips: Map<string, THREE.AnimationAction>;
  currentAnim: string;
}

interface BuildingVisual {
  group: THREE.Group;
  bar: THREE.Mesh;
}

interface PointVisual {
  group: THREE.Group;
  ring: THREE.Mesh;
}

interface TracerFx {
  line: THREE.Line;
  ttl: number;
}

interface RingFx {
  mesh: THREE.Mesh;
  ttl: number;
  maxTtl: number;
}

export class BattleRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly loader = new AssetLoader();

  camTarget = new THREE.Vector3(-22, 0, 20);
  camDist = 34;
  camYaw = 0;

  private readonly unitVisuals = new Map<number, UnitVisual>();
  private readonly buildingVisuals = new Map<number, BuildingVisual>();
  private readonly pointVisuals = new Map<number, PointVisual>();
  private readonly wreckVisuals = new Map<number, THREE.Group>();
  private readonly selectionRings = new Map<number, THREE.Mesh>();
  private readonly tracers: TracerFx[] = [];
  private readonly ringFxs: RingFx[] = [];
  private readonly schemesByPlayer: Record<number, ArmyPaintScheme>;
  private readonly equippedWargear: WargearSlotId[];
  private readonly sound: SoundEngine;

  private fogData = new Uint8Array(FOG_RES * FOG_RES * 4);
  private fogTex!: THREE.DataTexture;
  private ghostMesh!: THREE.Mesh;
  private shakeTimer = 0;
  private syncKillCamTimer = 0;
  private combatHeat = 0;

  constructor(
    container: HTMLElement,
    world: SimWorld,
    schemesByPlayer: Record<number, ArmyPaintScheme>,
    sound: SoundEngine,
    equippedWargear: WargearSlotId[] = [],
  ) {
    this.schemesByPlayer = schemesByPlayer;
    this.sound = sound;
    this.equippedWargear = equippedWargear;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(world.map.skyColor);
    this.scene.fog = new THREE.FogExp2(world.map.fogColor, 0.008);

    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.5, 220);
    const hq = world.buildings.find((b) => b.playerId === 1);
    const spawn = hq ? { x: hq.x, z: hq.z } : world.map.spawns[0];
    this.camTarget.set(spawn.x * 0.75, 0, spawn.z * 0.75);
    this.updateCamera();

    const sun = new THREE.DirectionalLight('#fff7ed', 2.2);
    sun.position.set(28, 46, 26);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -52;
    sun.shadow.camera.right = 52;
    sun.shadow.camera.top = 52;
    sun.shadow.camera.bottom = -52;
    this.scene.add(sun, new THREE.HemisphereLight('#93c5fd', '#1e293b', 0.92));

    this.buildTerrain(world);
    this.buildFogShroud(world);
    this.buildStrategicPoints(world);
    this.buildCoverProps(world);
    this.buildGhostPreview();
  }

  private buildTerrain(world: SimWorld): void {
    const geo = new THREE.PlaneGeometry(world.map.width, world.map.height, 36, 36);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, world.getHeightAt(x, z));
    }
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ color: world.map.groundPrimary, roughness: 0.9, metalness: 0.1 }),
    );
    ground.receiveShadow = true;
    this.scene.add(ground);

    const grid = new THREE.GridHelper(world.map.width, 24, world.map.accentColor, world.map.groundSecondary);
    grid.position.y = 0.05;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.14;
    this.scene.add(grid);
  }

  private buildFogShroud(world: SimWorld): void {
    this.fogTex = new THREE.DataTexture(this.fogData, FOG_RES, FOG_RES, THREE.RGBAFormat);
    this.fogTex.magFilter = THREE.LinearFilter;
    this.fogTex.minFilter = THREE.LinearFilter;
    const shroud = new THREE.Mesh(
      new THREE.PlaneGeometry(world.map.width, world.map.height),
      new THREE.MeshBasicMaterial({ map: this.fogTex, transparent: true, depthWrite: false }),
    );
    shroud.rotation.x = -Math.PI / 2;
    shroud.position.y = 2.6;
    this.scene.add(shroud);
  }

  private buildGhostPreview(): void {
    const geo = new THREE.RingGeometry(1.6, 2.2, 28);
    geo.rotateX(-Math.PI / 2);
    this.ghostMesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: '#22c55e', transparent: true, opacity: 0.75, side: THREE.DoubleSide }),
    );
    this.ghostMesh.visible = false;
    this.scene.add(this.ghostMesh);
  }

  setGhostPreview(visible: boolean, x = 0, z = 0, valid = true): void {
    this.ghostMesh.visible = visible;
    if (visible) {
      this.ghostMesh.position.set(x, 0.25, z);
      (this.ghostMesh.material as THREE.MeshBasicMaterial).color.set(valid ? '#22c55e' : '#ef4444');
    }
  }

  showOrderMarker(x: number, z: number, kind: 'move' | 'attack' | 'capture'): void {
    const color = kind === 'attack' ? '#ef4444' : kind === 'capture' ? '#fbbf24' : '#38bdf8';
    this.spawnRingFx(x, z, color, 2.2, 0.45);
    this.sound.playVoiceBark(kind);
  }

  private buildStrategicPoints(world: SimWorld): void {
    for (const pt of world.points) {
      const group = new THREE.Group();
      group.position.set(pt.x, world.getHeightAt(pt.x, pt.z), pt.z);

      const ringGeo = new THREE.RingGeometry(2.6, 3.1, 28);
      ringGeo.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: pt.isRelic ? '#a855f7' : '#94a3b8', side: THREE.DoubleSide }),
      );
      ring.position.y = 0.08;
      group.add(ring);

      const url = pt.isRelic ? 'models/core/env_relic_shrine.glb' : 'models/core/env_strategic_point.glb';
      void this.loader.spawnInstance(url).then(({ scene }) => {
        scene.scale.setScalar(pt.isRelic ? 1.0 : 0.95);
        group.add(scene);
      });

      this.scene.add(group);
      this.pointVisuals.set(pt.id, { group, ring });
    }
  }

  private buildCoverProps(world: SimWorld): void {
    for (const cz of world.map.coverZones) {
      const color = cz.type === 'heavy' ? '#22c55e' : cz.type === 'light' ? '#f59e0b' : '#ef4444';
      const ringGeo = new THREE.RingGeometry(cz.radius - 0.16, cz.radius, 28);
      ringGeo.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
      );
      ring.position.set(cz.x, world.getHeightAt(cz.x, cz.z) + 0.06, cz.z);
      this.scene.add(ring);

      if (cz.type === 'heavy' || cz.type === 'light') {
        const url = cz.type === 'heavy' ? 'models/core/env_cover_ruin.glb' : 'models/core/env_cover_crater.glb';
        void this.loader.spawnInstance(url).then(({ scene }) => {
          scene.position.set(cz.x, world.getHeightAt(cz.x, cz.z), cz.z);
          scene.scale.setScalar(cz.type === 'heavy' ? 1.25 : 1.15);
          this.scene.add(scene);
        });
      }
    }

    // Perimeter rock spires
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const rx = Math.cos(ang) * 42;
      const rz = Math.sin(ang) * 42;
      void this.loader.spawnInstance('models/core/env_rock_spire.glb').then(({ scene }) => {
        scene.position.set(rx, world.getHeightAt(rx, rz), rz);
        scene.scale.setScalar(1.3);
        this.scene.add(scene);
      });
    }
  }

  resize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  updateCamera(): void {
    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * 0.45 : 0;
    const shakeZ = this.shakeTimer > 0 ? (Math.random() - 0.5) * 0.45 : 0;
    const effDist = this.syncKillCamTimer > 0 ? Math.max(15, this.camDist - 6.5) : this.camDist;
    const pitch = 0.88;
    const horiz = Math.cos(pitch) * effDist;
    const vert = Math.sin(pitch) * effDist;
    this.camera.position.set(
      this.camTarget.x + Math.sin(this.camYaw) * horiz + shakeX,
      vert,
      this.camTarget.z + Math.cos(this.camYaw) * horiz + shakeZ,
    );
    this.camera.lookAt(this.camTarget.x, 0.5, this.camTarget.z);
  }

  syncAndRender(world: SimWorld, selectedSquadIds: Set<number>, dt: number): void {
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.syncKillCamTimer > 0) this.syncKillCamTimer = Math.max(0, this.syncKillCamTimer - dt);
    if (this.combatHeat > 0) this.combatHeat = Math.max(0, this.combatHeat - dt);

    this.sound.updateAdaptiveMusic(this.combatHeat > 0, dt);
    this.updateFogTexture(world);
    this.updateCamera();

    const aliveMemberIds = new Set<number>();
    const aliveSquadIds = new Set<number>();

    for (const sq of world.squads) {
      aliveSquadIds.add(sq.id);
      const tpl = UNITS[sq.templateId];
      const scheme = this.schemesByPlayer[sq.playerId] ?? this.schemesByPlayer[1];
      const isVisible = world.areAllies(1, sq.playerId) || world.isVisibleTo(1, sq.x, sq.z);

      this.syncSelectionRing(sq, selectedSquadIds.has(sq.id) && isVisible, scheme.emissive, world.getHeightAt(sq.x, sq.z));

      for (const m of sq.members) {
        aliveMemberIds.add(m.id);
        let vis = this.unitVisuals.get(m.id);
        if (!vis) {
          const group = new THREE.Group();
          const h = world.getHeightAt(m.x, m.z);
          group.position.set(m.x, (tpl.domain === 'air' ? 6.4 : 0) + h, m.z);
          this.scene.add(group);
          vis = { group, mixer: null, clips: new Map(), currentAnim: '' };
          this.unitVisuals.set(m.id, vis);

          const modelUrl = m.isAttachedHero ? UNITS[sq.templateId].modelPath : tpl.modelPath;
          void this.loader.spawnInstance(modelUrl, scheme).then(({ scene, animations }) => {
            if (!this.unitVisuals.has(m.id)) return;
            scene.scale.setScalar(tpl.isApex ? 1.5 : tpl.isVehicle ? 1.15 : 1.05);
            group.add(scene);

            // Attach 3D Wargear to Player 1 Hero sockets
            if ((tpl.isHero || m.isAttachedHero) && sq.playerId === 1) {
              this.attachWargearMeshes(scene, scheme);
            }

            if (animations.length > 0) {
              const mixer = new THREE.AnimationMixer(scene);
              for (const clip of animations) {
                vis!.clips.set(clip.name, mixer.clipAction(clip));
              }
              vis!.mixer = mixer;
            }
          });
        }

        vis.group.visible = isVisible;
        const groundY = world.getHeightAt(m.x, m.z);
        const yBase = (tpl.domain === 'air' ? 6.4 + Math.sin(world.elapsed * 3 + m.id) * 0.25 : 0) + groundY;
        vis.group.position.set(m.x, yBase, m.z);
        vis.group.rotation.y = m.yaw;

        if (vis.mixer && isVisible) {
          vis.mixer.update(dt);
          if (vis.currentAnim !== m.anim) {
            const nextAction = vis.clips.get(m.anim) ?? vis.clips.get('Idle');
            if (nextAction) {
              vis.mixer.stopAllAction();
              nextAction.reset().play();
            }
            vis.currentAnim = m.anim;
          }
        }
      }
    }

    for (const [id, vis] of this.unitVisuals) {
      if (!aliveMemberIds.has(id)) {
        this.scene.remove(vis.group);
        this.unitVisuals.delete(id);
      }
    }
    for (const [sid, ring] of this.selectionRings) {
      if (!aliveSquadIds.has(sid)) {
        this.scene.remove(ring);
        this.selectionRings.delete(sid);
      }
    }

    // Buildings
    const aliveBuildingIds = new Set<number>();
    for (const b of world.buildings) {
      aliveBuildingIds.add(b.id);
      let bv = this.buildingVisuals.get(b.id);
      const bt = BUILDINGS[b.templateId];
      const scheme = this.schemesByPlayer[b.playerId] ?? this.schemesByPlayer[1];
      if (!bv) {
        const group = new THREE.Group();
        group.position.set(b.x, world.getHeightAt(b.x, b.z), b.z);
        const bar = new THREE.Mesh(
          new THREE.PlaneGeometry(3.2, 0.26),
          new THREE.MeshBasicMaterial({ color: scheme.emissive, side: THREE.DoubleSide }),
        );
        bar.position.set(0, 3.8, 0);
        bar.rotation.x = -0.6;
        group.add(bar);
        this.scene.add(group);
        bv = { group, bar };
        this.buildingVisuals.set(b.id, bv);

        void this.loader.spawnInstance(bt.modelPath, scheme).then(({ scene }) => {
          if (!this.buildingVisuals.has(b.id)) return;
          group.add(scene);
        });
      }
      bv.group.scale.y = 0.25 + 0.75 * b.buildProgress;
      bv.bar.scale.x = Math.max(0.05, b.hp / b.maxHp);
    }
    for (const [id, bv] of this.buildingVisuals) {
      if (!aliveBuildingIds.has(id)) {
        this.scene.remove(bv.group);
        this.buildingVisuals.delete(id);
      }
    }

    // Vehicle Wreckage
    const aliveWrecks = new Set<number>();
    for (const w of world.wreckages) {
      aliveWrecks.add(w.id);
      if (!this.wreckVisuals.has(w.id)) {
        const grp = new THREE.Group();
        grp.position.set(w.x, world.getHeightAt(w.x, w.z), w.z);
        this.scene.add(grp);
        this.wreckVisuals.set(w.id, grp);
        void this.loader.spawnInstance('models/core/env_wreckage.glb').then(({ scene }) => {
          if (this.wreckVisuals.has(w.id)) grp.add(scene);
        });
      }
    }
    for (const [id, grp] of this.wreckVisuals) {
      if (!aliveWrecks.has(id)) {
        this.scene.remove(grp);
        this.wreckVisuals.delete(id);
      }
    }

    // Strategic Points
    for (const pt of world.points) {
      const pv = this.pointVisuals.get(pt.id);
      if (!pv) continue;
      const mat = pv.ring.material as THREE.MeshBasicMaterial;
      if (pt.ownerId !== null) {
        mat.color.set((this.schemesByPlayer[pt.ownerId] ?? this.schemesByPlayer[1]).emissive);
      } else if (pt.capturerId !== null) {
        mat.color.set('#fbbf24');
      } else {
        mat.color.set(pt.isRelic ? '#a855f7' : '#94a3b8');
      }
    }

    this.consumeEvents(world.events);
    this.updateFx(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private attachWargearMeshes(heroRoot: THREE.Object3D, scheme: ArmyPaintScheme): void {
    for (const wid of this.equippedWargear) {
      const def = COMMANDER_WARGEAR.find((w) => w.id === wid);
      if (!def) continue;
      const socket = heroRoot.getObjectByName(def.socket);
      if (!socket) continue;
      void this.loader.spawnInstance(def.modelPath, scheme).then(({ scene }) => {
        socket.add(scene);
      });
    }
  }

  private updateFogTexture(world: SimWorld): void {
    const fog = world.fogByPlayer.get(1);
    if (!fog) return;
    for (let i = 0; i < fog.length; i++) {
      const v = fog[i];
      const o = i * 4;
      this.fogData[o] = 6;
      this.fogData[o + 1] = 9;
      this.fogData[o + 2] = 17;
      this.fogData[o + 3] = v === 2 ? 0 : v === 1 ? 105 : 195;
    }
    this.fogTex.needsUpdate = true;
  }

  private syncSelectionRing(sq: SquadState, visible: boolean, color: string, y: number): void {
    let ring = this.selectionRings.get(sq.id);
    if (!ring) {
      const geo = new THREE.RingGeometry(1.4, 1.72, 24);
      geo.rotateX(-Math.PI / 2);
      ring = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
      );
      this.scene.add(ring);
      this.selectionRings.set(sq.id, ring);
    }
    ring.visible = visible;
    ring.position.set(sq.x, y + 0.09, sq.z);
    (ring.material as THREE.MeshBasicMaterial).color.set(sq.broken ? '#ef4444' : color);
  }

  private consumeEvents(events: SimEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'shot' && ev.tx !== undefined && ev.tz !== undefined) {
        this.combatHeat = 4.0;
        this.sound.playShot(ev.weaponType);
        const color =
          ev.weaponType === 'Plasma'
            ? '#38bdf8'
            : ev.weaponType === 'FlamerMorale'
              ? '#fb923c'
              : '#fde047';
        const geo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(ev.x, ev.y, ev.z),
          new THREE.Vector3(ev.tx, ev.ty ?? 1, ev.tz),
        ]);
        const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color }));
        this.scene.add(line);
        this.tracers.push({ line, ttl: 0.09 });
      } else if (ev.type === 'explosion' || ev.type === 'drop_pod') {
        this.combatHeat = 5.0;
        this.sound.playExplosion();
        this.spawnRingFx(ev.x, ev.z, ev.type === 'drop_pod' ? '#38bdf8' : '#f97316', 4.5, 0.55);
        this.shakeTimer = 0.25;
      } else if (ev.type === 'hero_ability') {
        this.combatHeat = 5.0;
        this.sound.playVoiceBark('ability');
        this.spawnRingFx(ev.x, ev.z, '#e879f9', 7.5, 0.75);
        this.shakeTimer = 0.35;
      } else if (ev.type === 'sync_kill') {
        this.combatHeat = 5.0;
        this.sound.playSyncKill();
        this.spawnRingFx(ev.x, ev.z, '#fbbf24', 3.4, 0.7);
        this.shakeTimer = 0.38;
        this.syncKillCamTimer = 0.85;
      } else if (ev.type === 'capture') {
        this.sound.playCapture();
        this.spawnRingFx(ev.x, ev.z, '#22c55e', 4.0, 0.5);
      } else if (ev.type === 'reanimate') {
        this.spawnRingFx(ev.x, ev.z, '#10b981', 2.4, 0.45);
      } else if (ev.type === 'wave') {
        this.sound.playVoiceBark('wave');
      }
    }
  }

  private spawnRingFx(x: number, z: number, color: string, maxScale: number, ttl: number): void {
    const geo = new THREE.RingGeometry(0.4, 0.75, 24);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
    );
    mesh.position.set(x, 0.16, z);
    mesh.userData.maxScale = maxScale;
    this.scene.add(mesh);
    this.ringFxs.push({ mesh, ttl, maxTtl: ttl });
  }

  private updateFx(dt: number): void {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].ttl -= dt;
      if (this.tracers[i].ttl <= 0) {
        this.scene.remove(this.tracers[i].line);
        this.tracers[i].line.geometry.dispose();
        this.tracers.splice(i, 1);
      }
    }
    for (let i = this.ringFxs.length - 1; i >= 0; i--) {
      const fx = this.ringFxs[i];
      fx.ttl -= dt;
      const t = 1 - Math.max(0, fx.ttl) / fx.maxTtl;
      const sc = 1 + t * ((fx.mesh.userData.maxScale as number) || 3);
      fx.mesh.scale.setScalar(sc);
      (fx.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
      if (fx.ttl <= 0) {
        this.scene.remove(fx.mesh);
        fx.mesh.geometry.dispose();
        this.ringFxs.splice(i, 1);
      }
    }
  }

  raycastGround(clientX: number, clientY: number): THREE.Vector3 | null {
    const ndc = new THREE.Vector2(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const out = new THREE.Vector3();
    return ray.ray.intersectPlane(plane, out);
  }

  dispose(): void {
    this.loader.dispose();
    this.renderer.dispose();
  }
}

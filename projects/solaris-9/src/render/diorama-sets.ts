import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SOLARIS_BIOMES, type BiomeChapter, type BiomeId, type BotanicalScanSpot } from '../data/biomes-data';
import type { StageModule } from './stage-engine';

export class DioramaStageModule implements StageModule {
  private readonly group = new THREE.Group();
  private readonly scanMeshes: THREE.Mesh[] = [];
  private readonly animObjects: THREE.Object3D[] = [];
  private biome: BiomeChapter = SOLARIS_BIOMES[0];
  private onScanSpot: (spot: BotanicalScanSpot) => void;

  constructor(onScanSpot: (spot: BotanicalScanSpot) => void) {
    this.onScanSpot = onScanSpot;
  }

  setBiome(id: BiomeId): void {
    this.biome = SOLARIS_BIOMES.find((b) => b.id === id) ?? SOLARIS_BIOMES[0];
    if (this.group.parent) {
      this.rebuildDiorama();
    }
  }

  mount(scene: THREE.Scene, camera: THREE.PerspectiveCamera, controls: OrbitControls): void {
    camera.position.set(0, 2.3, 4.4);
    camera.fov = 42;
    camera.updateProjectionMatrix();
    controls.enabled = true;
    controls.target.set(0, 0.65, 0);
    controls.minDistance = 2.0;
    controls.maxDistance = 8.5;

    this.rebuildDiorama();
    scene.add(this.group);
  }

  unmount(scene: THREE.Scene): void {
    scene.remove(this.group);
  }

  private rebuildDiorama(): void {
    this.group.clear();
    this.scanMeshes.length = 0;
    this.animObjects.length = 0;

    const amb = new THREE.AmbientLight(0x475569, 0.9);
    const key = new THREE.DirectionalLight(this.biome.accentColor, 2.2);
    key.position.set(3, 5, 3);
    const fill = new THREE.PointLight(0x14e8b4, 2.0, 9);
    fill.position.set(0, 1.6, 0);
    this.group.add(amb, key, fill);

    // Diorama island plinth
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 1.8, 0.36, 28),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.75, metalness: 0.25 })
    );
    base.position.y = -0.18;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(2.12, 0.025, 10, 48),
      new THREE.MeshStandardMaterial({
        color: this.biome.accentColor,
        emissive: this.biome.accentColor,
        emissiveIntensity: 1.4,
      })
    );
    rim.rotation.x = Math.PI / 2;
    this.group.add(base, rim);

    // Biome-specific miniature props
    if (this.biome.id === 'greenhouse-04') {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.45, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshPhysicalMaterial({ color: 0xf7d788, transparent: true, opacity: 0.24, wireframe: true })
      );
      this.group.add(dome);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const pot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.11, 0.22, 10),
          new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 })
        );
        pot.position.set(Math.cos(ang) * 0.85, 0.11, Math.sin(ang) * 0.85);
        this.group.add(pot);
      }
    } else if (this.biome.id === 'basalt-organ') {
      const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
      for (let i = 0; i < 7; i++) {
        const h = 0.7 + (i % 4) * 0.35;
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.2, h, 6),
          new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.45, metalness: 0.3 })
        );
        pillar.position.set((i - 3) * 0.46, h / 2, Math.sin(i) * 0.35);
        pillar.userData = { musicalFreq: notes[i] };
        this.group.add(pillar);
        this.scanMeshes.push(pillar);
      }
    } else if (this.biome.id === 'twilight-canopy') {
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.09, 1.0 + (i % 2) * 0.4, 8),
          new THREE.MeshStandardMaterial({ color: 0x0f766e, emissive: 0x14e8b4, emissiveIntensity: 0.4 })
        );
        stem.position.set(Math.cos(ang) * 0.8, 0.55, Math.sin(ang) * 0.8);
        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(0.38, 0.28, 12),
          new THREE.MeshStandardMaterial({
            color: 0x2dd4bf,
            emissive: 0x2dd4bf,
            emissiveIntensity: 0.8,
            transparent: true,
            opacity: 0.82,
          })
        );
        cap.position.set(Math.cos(ang) * 0.8, 1.1 + (i % 2) * 0.35, Math.sin(ang) * 0.8);
        this.group.add(stem, cap);
      }
    } else if (this.biome.id === 'orbital-ruin') {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.08, 12, 32, Math.PI * 1.4),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 })
      );
      ring.position.set(0, 1.0, 0);
      ring.rotation.set(0.5, 0.4, 0.3);
      this.group.add(ring);
      this.animObjects.push(ring);
    } else {
      // Meteor fissure or Night-Sea bloom crystalline centerpiece
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.45, 0),
        new THREE.MeshStandardMaterial({
          color: this.biome.accentColor,
          emissive: this.biome.accentColor,
          emissiveIntensity: 1.4,
          transparent: true,
          opacity: 0.85,
        })
      );
      crystal.position.set(0, 0.65, 0);
      this.group.add(crystal);
      this.animObjects.push(crystal);
    }

    // Add interactive Botanical Scan Spots
    for (const spot of this.biome.scanSpots) {
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 1),
        new THREE.MeshStandardMaterial({
          color: spot.color,
          emissive: spot.color,
          emissiveIntensity: 2.2,
          roughness: 0.1,
        })
      );
      orb.position.set(...spot.localPos);
      orb.userData = { scanSpot: spot };
      this.group.add(orb);
      this.scanMeshes.push(orb);
    }
  }

  onPointerTap(raycaster: THREE.Raycaster): void {
    const hits = raycaster.intersectObjects(this.scanMeshes, false);
    if (hits.length === 0) return;
    const data = hits[0].object.userData;
    if (data?.scanSpot) {
      this.onScanSpot(data.scanSpot as BotanicalScanSpot);
    } else if (typeof data?.musicalFreq === 'number') {
      this.onScanSpot({
        id: 'basalt-pillar-note',
        name: { en: 'Basalt Resonance Note', it: 'Nota Risonanza Basalto' },
        speciesCode: 'NOTE',
        frequencyHz: data.musicalFreq,
        unlocksCardId: '',
        localPos: [0, 0, 0],
        color: '#a78bfa',
      });
    }
  }

  update(dt: number, elapsed: number): void {
    for (const obj of this.animObjects) {
      obj.rotation.y += dt * 0.45;
    }
    for (let i = 0; i < this.scanMeshes.length; i++) {
      const m = this.scanMeshes[i];
      if (m.userData?.scanSpot) {
        m.rotation.y += dt * 1.4;
        m.position.y += Math.sin(elapsed * 2.5 + i) * 0.0015;
      }
    }
  }
}

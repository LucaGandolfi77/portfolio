import * as THREE from 'three';
import { HUB_SPOT_LIST, HUB_SPOT_POSITIONS, HUB_RADIUS } from '../data/upgrades';
import type { HubSpotDef, HubSpotId } from '../data/types';
import { buildHubEnvironment, type StageVisual } from '../renderer/stages';
import { createCivilianModel, flatMat } from '../renderer/models';
import type { GameState } from '../game/GameState';

export interface HubMarker {
  def: HubSpotDef;
  group: THREE.Group;
  icon: THREE.Mesh;
  ring: THREE.Mesh;
  position: THREE.Vector3;
}

/** Il santuario di Myriel: diorama caldo con sei postazioni interattive e i salvati. */
export class HubWorld {
  readonly group = new THREE.Group();
  readonly boundsRadius = HUB_RADIUS;
  private readonly visual: StageVisual;
  private readonly markers: HubMarker[] = [];
  private readonly rescuedGroup = new THREE.Group();
  private highlighted: HubSpotId | null = null;

  constructor(state: GameState, lite = false) {
    this.visual = buildHubEnvironment(lite);
    this.group.add(this.visual.group);
    this.group.add(this.rescuedGroup);

    for (const def of HUB_SPOT_LIST) {
      const [x, z] = HUB_SPOT_POSITIONS[def.id];
      const group = new THREE.Group();
      group.position.set(x, 0, z);
      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.52, 0.66, 0.36, 8),
        flatMat(0x3a3038, { roughness: 0.9 }),
      );
      pedestal.position.y = 0.18;
      group.add(pedestal);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.72, 0.88, 26),
        new THREE.MeshBasicMaterial({
          color: 0xe3b45c,
          transparent: true,
          opacity: 0.35,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      group.add(ring);

      const iconTexture = this.iconTexture(def.icon);
      const icon = new THREE.Mesh(
        new THREE.PlaneGeometry(0.72, 0.72),
        new THREE.MeshBasicMaterial({ map: iconTexture, transparent: true, depthWrite: false, color: 0xffe6b0 }),
      );
      icon.position.y = 1.3;
      group.add(icon);
      this.group.add(group);
      this.markers.push({ def, group, icon, ring, position: new THREE.Vector3(x, 0, z) });
    }

    this.refreshRescued(state);
  }

  private iconTexture(symbol: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 58);
      grad.addColorStop(0, 'rgba(255, 226, 160, 0.95)');
      grad.addColorStop(0.6, 'rgba(227, 180, 92, 0.35)');
      grad.addColorStop(1, 'rgba(227, 180, 92, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = '#fff0c2';
      ctx.font = 'bold 64px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(symbol, 64, 68);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  /** Riposiziona le sagome dei salvati attorno al giardino dell'Aube. */
  refreshRescued(state: GameState): void {
    while (this.rescuedGroup.children.length) {
      const child = this.rescuedGroup.children[0];
      this.rescuedGroup.remove(child);
      child.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          node.geometry.dispose();
          (node.material as THREE.Material).dispose();
        }
      });
    }
    const [gx, gz] = HUB_SPOT_POSITIONS.jardin;
    const count = Math.min(12, state.data.rescued.length);
    for (let i = 0; i < count; i += 1) {
      const model = createCivilianModel(i);
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + 0.35;
      const radius = 1.45 + (i % 2) * 0.4;
      model.group.position.set(gx + Math.cos(angle) * radius, 0, gz + Math.sin(angle) * radius);
      model.group.scale.setScalar(0.72);
      model.group.rotation.y = Math.atan2(gx - model.group.position.x, gz - model.group.position.z);
      this.rescuedGroup.add(model.group);
    }
  }

  spotPosition(id: HubSpotId): THREE.Vector3 {
    const [x, z] = HUB_SPOT_POSITIONS[id];
    return new THREE.Vector3(x, 0, z);
  }

  nearestSpot(position: THREE.Vector3): HubMarker | null {
    let best: HubMarker | null = null;
    let bestDist = 1.9;
    for (const marker of this.markers) {
      const dist = Math.hypot(position.x - marker.position.x, position.z - marker.position.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = marker;
      }
    }
    return best;
  }

  setHighlight(id: HubSpotId | null): void {
    if (this.highlighted === id) return;
    this.highlighted = id;
    for (const marker of this.markers) {
      const active = marker.def.id === id;
      marker.group.scale.setScalar(active ? 1.12 : 1);
      const mat = marker.ring.material as THREE.MeshBasicMaterial;
      mat.opacity = active ? 0.85 : 0.35;
    }
  }

  update(dt: number, time: number): void {
    this.visual.update(dt, time);
    for (const marker of this.markers) {
      marker.icon.position.y = 1.3 + Math.sin(time * 2 + marker.position.x) * 0.08;
      marker.ring.rotation.z += dt * 0.35;
    }
  }

  dispose(): void {
    this.visual.dispose();
  }
}

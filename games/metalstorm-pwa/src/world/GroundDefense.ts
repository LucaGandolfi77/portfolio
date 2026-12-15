import * as THREE from 'three';
import { Fighter } from '../aircraft/Fighter';
import { Team } from '../types/game';
import { WorldMap } from './WorldMap';

export interface SamSiteState {
  id: string;
  name: string;
  position: THREE.Vector3;
  hp: number;
  maxHp: number;
  radarRange: number;
  missileRange: number;
  cooldown: number;
  lockedTarget: Fighter | null;
  destroyed: boolean;
  group: THREE.Group;
  dish: THREE.Mesh;
}

export interface GroundDefenseCallbacks {
  onLaunch: (site: SamSiteState, target: Fighter) => void;
  onLock: (site: SamSiteState, target: Fighter) => void;
  onDestroyed: (site: SamSiteState) => void;
}

export interface SamHit {
  hit: boolean;
  destroyed: boolean;
  position: THREE.Vector3;
}

/** Procedural, destructible SAM belt placed around the major city clusters. */
export class GroundDefense {
  public readonly group = new THREE.Group();
  public readonly sites: SamSiteState[] = [];

  private readonly baseMat = new THREE.MeshLambertMaterial({ color: 0x3a4248 });
  private readonly radarMat = new THREE.MeshLambertMaterial({ color: 0x6b7b84, emissive: 0x102028 });
  private readonly launcherMat = new THREE.MeshLambertMaterial({ color: 0x5a3328 });
  private readonly destroyedMat = new THREE.MeshLambertMaterial({ color: 0x211c1a });
  private radarMultiplier = 1;

  constructor(
    private readonly map: WorldMap,
    private readonly callbacks: GroundDefenseCallbacks
  ) {
    this.build();
  }

  private build(): void {
    const cities = this.map.meta.cities;
    const majors = cities.filter((c) => c.tier === 'major').sort((a, b) => a.z - b.z);
    let anchors: Array<{ name: string; x: number; z: number }>;
    if (majors.length >= 3) {
      const n = majors.length;
      anchors = [
        majors[Math.floor(n * 0.15)],
        majors[Math.floor(n * 0.5)],
        majors[Math.floor(n * 0.85)]
      ];
    } else if (cities.length) {
      anchors = [cities[0], cities[Math.floor(cities.length / 2)], cities[cities.length - 1]];
    } else {
      anchors = this.map.meta.repairRingSpecs
        .slice(0, 3)
        .map((r, i) => ({ name: `SITE ${i + 1}`, x: r.x, z: r.z }));
    }

    const seen = new Set<string>();
    const offset = Math.max(220, this.map.mapHalfSize * 0.0035);
    anchors.forEach((anchor, i) => {
      const key = `${Math.round(anchor.x / 500)}:${Math.round(anchor.z / 500)}`;
      if (seen.has(key)) return;
      seen.add(key);
      const x = anchor.x + offset * (1 + i * 0.35);
      const z = anchor.z - offset * (0.85 + i * 0.3);
      const y = Math.max(3, this.map.getTerrainHeight(x, z));
      const site = this.createSite(`sam-${this.map.meta.id}-${i}`, anchor.name, x, y, z);
      this.sites.push(site);
      this.group.add(site.group);
    });
  }

  private createSite(id: string, name: string, x: number, y: number, z: number): SamSiteState {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const base = new THREE.Mesh(new THREE.BoxGeometry(34, 8, 34), this.baseMat);
    base.position.y = 4;
    group.add(base);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.2, 22, 6), this.baseMat);
    mast.position.y = 17;
    group.add(mast);

    const dish = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 2.2, 14, 1, false, 0, Math.PI), this.radarMat);
    dish.rotation.z = Math.PI / 2.6;
    dish.position.set(0, 29, 0);
    group.add(dish);

    const launcher = new THREE.Mesh(new THREE.BoxGeometry(12, 7, 28), this.launcherMat);
    launcher.position.set(25, 6, 0);
    group.add(launcher);
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 24), this.baseMat);
      rail.position.set(25 + side * 3.2, 11, 0);
      group.add(rail);
    }

    const radarRange = Math.max(2200, this.map.mapHalfSize * 0.09);
    return {
      id,
      name: `${name} SAM`,
      position: new THREE.Vector3(x, y + 4, z),
      hp: 180,
      maxHp: 180,
      radarRange,
      missileRange: radarRange * 0.8,
      cooldown: 2 + Math.random() * 3,
      lockedTarget: null,
      destroyed: false,
      group,
      dish
    };
  }

  public setRadarMultiplier(multiplier: number): void {
    this.radarMultiplier = multiplier;
  }

  public update(dt: number, fighters: Fighter[], elapsed: number): void {
    for (const site of this.sites) {
      if (site.destroyed) continue;
      site.dish.rotation.y = elapsed * 1.25 + site.position.x * 0.001;
      site.cooldown = Math.max(0, site.cooldown - dt);

      let best: Fighter | null = null;
      let bestDist = Infinity;
      const effectiveRange = site.radarRange * this.radarMultiplier;
      for (const f of fighters) {
        if (!f.alive || f.team !== 'blue') continue;
        const dist = f.position.distanceTo(site.position);
        const range = f.ecmActive ? effectiveRange * 0.45 : effectiveRange;
        if (dist > range || dist >= bestDist) continue;
        if (!this.map.hasLineOfSight(site.position, f.position)) continue;
        best = f;
        bestDist = dist;
      }

      if (!best) {
        site.lockedTarget = null;
        continue;
      }
      if (site.lockedTarget !== best) {
        site.lockedTarget = best;
        this.callbacks.onLock(site, best);
      }
      if (bestDist <= site.missileRange && site.cooldown <= 0) {
        site.cooldown = 7.5 + Math.random() * 2.5;
        this.callbacks.onLaunch(site, best);
      }
    }
  }

  public getWarning(player: Fighter): SamSiteState | null {
    if (!player.alive) return null;
    let closest: SamSiteState | null = null;
    let bestDist = Infinity;
    for (const site of this.sites) {
      if (site.destroyed || site.lockedTarget !== player) continue;
      const dist = site.position.distanceTo(player.position);
      if (dist < bestDist) {
        bestDist = dist;
        closest = site;
      }
    }
    return closest;
  }

  public tryHit(position: THREE.Vector3, radius: number, damage: number, attackerTeam: Team | null): SamHit | null {
    if (attackerTeam !== 'blue') return null;
    for (const site of this.sites) {
      if (site.destroyed) continue;
      const hitRadius = 34 + radius;
      if (position.distanceToSquared(site.position) > hitRadius * hitRadius) continue;
      site.hp -= damage;
      if (site.hp <= 0) {
        site.destroyed = true;
        site.hp = 0;
        site.lockedTarget = null;
        site.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh) obj.material = this.destroyedMat;
        });
        site.group.scale.setScalar(0.72);
        this.callbacks.onDestroyed(site);
        return { hit: true, destroyed: true, position: site.position.clone() };
      }
      return { hit: true, destroyed: false, position: site.position.clone() };
    }
    return null;
  }
}

import { courtyardObstacles } from './courtyards';
import { ResidentActors, type ResidentView } from './residents';
import { renderProfile, type RenderQuality } from '../rendering/RenderProfiles';
import type { TownLife, ResidentEvent } from '../simulation/Residents';
import { carryUmbrella, environmentMotion, gesture, motionProp, type MotionContext } from '../animation/PersonMotion';
import { ShopLights, terraces, type CafeTable } from './cafes';
import { districtMosaics } from './mosaics';
import { StreetDetails, streetFurniture, villageObstacles } from './village';
import * as THREE from 'three';
import { buildCityColliders, CollisionWorld, type Collider } from '../data/colliders';
import {
  BELL_SPOT,
  BELL_TOWER,
  DELIVERIES,
  FLOWERS,
  LETTERS,
  NPCS,
  OBELISK,
  PROPS,
  TILES
} from '../data/town';
import type { PropSpec, QuestId } from '../data/types';
import { FRANCIGENA_STONES } from '../data/francigena';
import { GeoBatch, glowMaterial, staticMaterial } from './batch';
import { createTreeCells, type TreeCells } from './treeCells';
import { buildCity } from './city';
import { createLighting } from '../rendering/LightingSystem';
import { createNpcActor, type NpcActor } from './npcs';
import { animateWalk, createPerson, type PersonRig } from './person';
import { addProp } from './props';
import { createSky } from './sky';
import { createGround } from './terrain';
import { styleShopColliders } from '../data/styleShops';
import { createPeriphery } from './periphery';

export type ItemKind = 'tile' | 'letter' | 'flower' | 'delivery' | 'bell';

export interface WorldItem {
  id: string;
  kind: ItemKind;
  quest?: QuestId;
  x: number;
  z: number;
  group: THREE.Group | null;
  visual: THREE.Object3D | null;
  phase: number;
  /** Builds the visual only when the player approaches. */
  build?: (anchor:THREE.Group)=>THREE.Object3D;
}

export interface World {
  homes:ReturnType<typeof buildCity>['homes'];
  colliders: CollisionWorld;
  cityMeshes: THREE.Mesh[];
  treeCells: TreeCells;
  stream: ReturnType<typeof buildCity>['stream'];
  renderQuality:RenderQuality;
  setRenderQuality(q:RenderQuality):void;
  setLandmarkLoaded(file:string,loaded:boolean):void;
  climate: THREE.Vector4;
  lamps: {x:number;z:number}[];
  groundMesh: THREE.Mesh;
  propsMesh: THREE.Mesh | null;
  glowMesh: THREE.Mesh | null;
  sky: ReturnType<typeof createSky>;
  lighting: ReturnType<typeof createLighting>;
  npcs: NpcActor[];
  residents: ResidentView[];
  updateResidents(life: TownLife, minute: number, rain: boolean, time: number, player: THREE.Vector3, reduced: boolean, event: ResidentEvent | null): void;
  items: WorldItem[];
  shopLights: ShopLights;
  tables: CafeTable[];
  setDusk(t: number): void;
  setFogLamps(on: boolean): void;
  setWaypoint(x: number, z: number, visible: boolean): void;
  applyBlenderHeroProps(cloneHero: (name: string) => THREE.Object3D | null): void;
  nearbyBench(p: THREE.Vector3): { x: number; z: number; facing: number } | undefined;
  setMotionContext(context: MotionContext, dialogue: boolean): void;
  update(dt: number, time: number, player: THREE.Vector3): void;
  ringBell(): void;
}

export function streetLayout(yardObstacles:Collider[]=courtyardObstacles()) {
  const extras: Collider[] = [
    ...villageObstacles(),
    ...yardObstacles,
    ...styleShopColliders(),
    { kind: 'box', x: BELL_TOWER.x, z: BELL_TOWER.z, hw: BELL_TOWER.w / 2, hd: BELL_TOWER.d / 2 },
    { kind: 'circle', x: OBELISK.x, z: OBELISK.z, r: 1.15 },
    { kind: 'box', x: 379.6, z: 185.9, hw: 5.6, hd: 4.6 },
    { kind: 'box', x: 1386.5, z: 400, hw: 1.2, hd: 1000 },
    { kind: 'box', x: -30, z: 1396.5, hw: 1420, hd: 1.2 },
    { kind: 'box', x: -30, z: -596.5, hw: 1420, hd: 1.2 },
    { kind: 'box', x: -1446.5, z: 400, hw: 1.2, hd: 1000 },
    { kind: 'circle', x: 900, z: 420, r: 4.4 },
    { kind: 'circle', x: 261, z: 1205, r: 3.8 },
    { kind: 'box', x: 978, z: 672, hw: 1.2, hd: 1.2 },
    { kind: 'box', x: 1120, z: 990, hw: 6.2, hd: 4.2 },
    ...FRANCIGENA_STONES.map((stone) => ({
      kind: 'box' as const,
      x: stone.x,
      z: stone.z,
      hw: 0.5,
      hd: 0.42
    }))
  ];
  const base = buildCityColliders(extras);
  const outdoor = new StreetDetails();
  const { obstacles, tables } = terraces(new CollisionWorld(base), outdoor);
  const collision = new CollisionWorld([...base, ...obstacles]);
  return {collision,outdoor,tables};
}

export function buildWorld(scene: THREE.Scene, mobile: boolean): World {
  createGround(scene);
  createPeriphery(scene);

  const shopLights = new ShopLights();
  const {collision,outdoor,tables}=streetLayout();
  outdoor.mount(scene);
  districtMosaics(scene, collision);
  const city = buildCity(scene, collision);

  const batch = new GeoBatch();
  const glow = new GeoBatch();
  const water: THREE.Object3D[] = [];

  const trees = new StreetDetails();
  const canopies: PropSpec[] = [];
  for (const [index, tree] of city.trees.entries()) {
    const scale = THREE.MathUtils.clamp(tree.h / 7.5, 0.7, 1.55);
    if (tree.kind === 'plane' && trees.place('platano', tree.x, 0, tree.z, index * 2.4, scale)) continue;
    canopies.push({
      id: `tree-${index}`,
      kind: tree.kind,
      x: tree.x,
      z: tree.z,
      scale
    });
  }

  trees.mount(scene);
  const treeCells = createTreeCells(scene, canopies);
  const fountainSpots: Array<{ x: number; z: number }> = [];
  const street = streetFurniture(scene, city, glow);
  for (const [index, item] of street.pending.entries()) {
    if (item.type === 'bench') {
      addProp(batch, glow, { id: `furniture-${index}`, kind: 'bench', x: item.x, z: item.z });
    } else if (item.type === 'fountain') {
      fountainSpots.push({ x: item.x, z: item.z });
    } else if (item.type === 'drinking_water') {
      addProp(batch, glow, { id: `water-${index}`, kind: 'pot', x: item.x, z: item.z, scale: 0.8 });
    } else if (item.type === 'monument' || item.type === 'memorial') {
      /* Replaced by the Blender Obelisco a Garibaldi at OBELISK. */
      if (Math.hypot(item.x - OBELISK.x, item.z - OBELISK.z) < 4) continue;
      if (street.place('planter', item.x, item.z)) continue;
      addProp(batch, glow, { id: `monument-${index}`, kind: 'planter', x: item.x, z: item.z });
    }
  }

  street.mount();
  for (const [index, lamp] of street.lamps.entries()) {
    addProp(batch, glow, { id: `lamp-${index}`, kind: 'lantern', x: lamp.x, z: lamp.z });
  }

  for (const prop of PROPS) {
    const waterMesh = addProp(batch, glow, prop);
    if (waterMesh) water.push(waterMesh);
  }

  const propsMesh = batch.build(staticMaterial());
  if (propsMesh) {
    propsMesh.castShadow = true;
    propsMesh.receiveShadow = true;
    scene.add(propsMesh);
  }
  const glowMesh = glow.build(glowMaterial());
  if (glowMesh) {
    glowMesh.visible = false;
    glowMesh.castShadow = false;
    glowMesh.receiveShadow = false;
    scene.add(glowMesh);
  }
  for (const mesh of water) scene.add(mesh);

  const sky = createSky(scene);
  const lighting = createLighting(scene, mobile);

  const npcs = NPCS.map((spec) => {
    const actor = createNpcActor(spec);
    scene.add(actor.group);
    return actor;
  });

  const residents = new ResidentActors(scene, collision);
  const ambient = createAmbient(scene);
  let profile=renderProfile('normal',mobile);
  const items = createItems(scene);
  const bell = createBell(scene);
  const waypoint = createWaypoint(scene);

  let dusk = 0;
  let fogLamps = false;
  let bellSwing = 0;

  const benches = [
    { x: -294.1, z: -1.55, facing: -Math.PI / 2 },
    ...city.furniture.filter((p) => p.type === 'bench').map((p) => ({ x: p.x, z: p.z, facing: 0 }))
  ];
  let motionContext: MotionContext = 'normal';
  let motionDialogue = false;
  return {
    shopLights,
    tables,
    colliders: collision,
    climate: city.climate,
    lamps: city.lamps,
    cityMeshes: city.buildings,
    treeCells,
    stream:city.stream,
    homes:city.homes,
    renderQuality:'normal',
    setRenderQuality(q){city.surfaceDetail.value=Number(q!=='eco');this.renderQuality=q;profile=renderProfile(q,mobile);},
    setLandmarkLoaded:city.setLandmarkLoaded,
    groundMesh: city.ground,
    propsMesh,
    glowMesh,
    sky,
    lighting,
    npcs,
    residents: residents.views,
    updateResidents(life, minute, rain, time, player, reduced, event) {
      residents.update(life, minute, rain, time, player, npcs, reduced, event,profile);
    },
    items,
    setDusk(t: number): void {
      dusk = THREE.MathUtils.clamp(t, 0, 1);
      city.windowLight.value=THREE.MathUtils.smoothstep(dusk,0.35,0.98);
      shopLights.setDusk(dusk);
      lighting.setDusk(dusk);
      sky.setDusk(dusk);
      if (glowMesh) glowMesh.visible = dusk > 0.12 || fogLamps;
    },
    setFogLamps(on: boolean): void {
      // In the thick Bassa fog the street lamps stay lit well into the morning.
      fogLamps = on;
      if (glowMesh) glowMesh.visible = dusk > 0.12 || on;
      if (on) for (const light of lighting.lanterns) light.intensity = Math.max(light.intensity, 22);
    },
    setWaypoint(x: number, z: number, visible: boolean): void {
      waypoint.group.position.set(x, 0, z);
      waypoint.group.visible = visible;
    },
    applyBlenderHeroProps(cloneHero: (name: string) => THREE.Object3D | null): void {
      for (const spot of fountainSpots) {
        const basin = cloneHero('FountainBasin');
        if (!basin) continue;
        basin.position.set(spot.x, 0, spot.z);
        basin.scale.setScalar(0.68);
        scene.add(basin);
      }
    },
    nearbyBench(p: THREE.Vector3) {
      let best: (typeof benches)[number] | undefined;
      let distance = 1.65;
      for (const bench of benches) {
        const d = Math.hypot(p.x - bench.x, p.z - bench.z);
        if (d < distance) { best = bench; distance = d; }
      }
      return best;
    },
    setMotionContext(context: MotionContext, dialogue: boolean): void {
      motionContext = context;
      motionDialogue = dialogue;
    },
    update(dt: number, time: number, player: THREE.Vector3): void {
      sky.update(time);
      // The anchor retains quest visibility while its geometry is streamed independently.
      const pending: {item:WorldItem;distance:number}[]=[];
      for(const item of items){
        if(!item.group || !item.build)continue;
        const distance=Math.hypot(item.x-player.x,item.z-player.z);
        if(item.visual && distance>85){
          const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
          item.group.traverse(o=>{
            if(!(o instanceof THREE.Mesh))return;
            geometries.add(o.geometry);
            for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);
          });
          item.group.clear();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
          item.visual=null;
        }
        if(!item.visual && item.group.visible && distance<55)pending.push({item,distance});
      }
      pending.sort((a,b)=>a.distance-b.distance);
      for(const {item} of pending.slice(0,3))item.visual=item.build!(item.group!);
      for (const item of items) {
        if (!item.group?.visible || !item.visual) continue;
        if (item.kind === 'tile') {
          item.visual.rotation.y += dt * 1.4;
          item.visual.position.y = 0.4 + Math.sin(time * 2.2 + item.phase) * 0.06;
        } else if (item.kind === 'letter') {
          item.visual.rotation.y += dt * 0.9;
          item.visual.position.y = 0.62 + Math.sin(time * 1.9 + item.phase) * 0.07;
        } else if (item.kind === 'flower') {
          item.visual.rotation.z = Math.sin(time * 1.6 + item.phase) * 0.06;
        } else if (item.kind === 'delivery') {
          item.visual.rotation.y = Math.sin(time * 0.8 + item.phase) * 0.12;
          item.visual.position.y = 0.03 + Math.sin(time * 1.7 + item.phase) * 0.025;
          const spark = item.visual.getObjectByName('spark');
          if (spark) {
            spark.rotation.y += dt * 1.6;
            spark.position.y = 1.55 + Math.sin(time * 2.4 + item.phase) * 0.08;
          }
        }
      }

      for (const mesh of water) {
        mesh.rotation.y += dt * 0.18;
        const disc = mesh.userData.disc as THREE.Mesh | undefined;
        if (disc) {
          const wave = 1 + Math.sin(time * 1.3) * 0.008;
          disc.scale.set(wave, 1, wave);
        }
      }

      const speaker = motionDialogue
        ? npcs.reduce<NpcActor | undefined>((best, npc) =>
            Math.hypot(npc.x - player.x, npc.z - player.z) < 3 &&
            (!best || Math.hypot(npc.x - player.x, npc.z - player.z) < Math.hypot(best.x - player.x, best.z - player.z))
              ? npc : best, undefined)
        : undefined;
      for (const npc of npcs) npc.update(dt, time, player, motionContext, npc === speaker);
      const nearbyAmbient=new Set(ambient.map((actor,i)=>({i,d:Math.hypot(
        player.x-actor.rig.group.position.x,player.z-actor.rig.group.position.z)}))
        .filter(a=>a.d<95).sort((a,b)=>a.d-b.d).slice(0,profile.ambientLimit).map(a=>a.i));
      for (const [index,actor] of ambient.entries()) {
        actor.rig.group.visible=dusk<.99 && !city.climate.y && nearbyAmbient.has(index);
        if(!actor.rig.group.visible)continue;
        if (actor.stroll) {
          const s = actor.stroll;
          const phase = time * s.speed + s.phase;
          const wave = Math.sin(phase);
          const dir = Math.cos(phase) >= 0 ? 1 : -1;
          const nx = s.ax + (s.bx - s.ax) * (0.5 + 0.5 * wave);
          const nz = s.az + (s.bz - s.az) * (0.5 + 0.5 * wave);
          actor.rig.group.position.set(nx, 0, nz);
          const vx = (s.bx - s.ax) * dir;
          const vz = (s.bz - s.az) * dir;
          actor.rig.group.rotation.y = Math.atan2(vx, vz);
          const walkRatio = Math.min(1, Math.abs(Math.cos(phase)) * 1.45);
          if (walkRatio > 0.14) {
            animateWalk(actor.rig, time * 5.2 + s.phase, walkRatio * 0.65, dt);
            motionProp(actor.rig, motionContext === 'rain' ? 'rain' : null);
            if (motionContext === 'rain') carryUmbrella(actor.rig, dt);
          } else {
            const kind = environmentMotion(motionContext, time + s.phase);
            gesture(actor.rig, kind, time + s.phase, dt);
            motionProp(actor.rig, kind);
          }
        } else {
          const clock = time + actor.rig.group.position.x * 0.03;
          const kind = environmentMotion(motionContext, clock);
          gesture(actor.rig, kind, clock, dt);
          motionProp(actor.rig, kind);
        }
      }

      if (bellSwing > 0.001) {
        bellSwing = Math.max(0, bellSwing - dt * 0.12);
        bell.group.rotation.z = Math.sin(time * 7.5) * 0.32 * bellSwing;
      } else {
        bell.group.rotation.z = 0;
      }

      waypoint.beam.rotation.y += dt * 0.7;
      waypoint.beam.scale.x = 1 + Math.sin(time * 2.2) * 0.08;
      waypoint.beam.scale.z = waypoint.beam.scale.x;
      const material = waypoint.beam.material as THREE.MeshBasicMaterial;
      material.opacity = 0.1 + Math.sin(time * 2.2) * 0.03;
    },
    ringBell(): void {
      bellSwing = 1;
    }
  };
}


interface AmbientActor {
  rig: PersonRig;
  stroll?: { ax: number; az: number; bx: number; bz: number; speed: number; phase: number };
}

/* A handful of non-interactable citizens keep the squares alive with a gentle
   Emilian passeggiata along Piazza Duomo, Via Cavour, Piazza Garibaldi & Piazza Verdi. */
function createAmbient(scene: THREE.Scene): AmbientActor[] {
  const people: Array<{
    look: 'citizen1' | 'citizen2' | 'citizen3' | 'pilgrim';
    x: number;
    z: number;
    rot: number;
    scale?: number;
    strollTo?: [number, number, number];
  }> = [
    { look: 'pilgrim', x: -302, z: -38, rot: 0.8, strollTo: [-302, 8, 0.18] },
    { look: 'pilgrim', x: -296, z: 16, rot: -1.2 },
    { look: 'pilgrim', x: 71, z: 105, rot: 2.3 },
    { look: 'citizen1', x: -304, z: -12, rot: 0.6, strollTo: [-296, 12, 0.2] },
    { look: 'citizen2', x: -170, z: -38, rot: 2.1, strollTo: [-102, -26, 0.16] },
    { look: 'citizen3', x: -24, z: 18, rot: -0.4, scale: 0.92, strollTo: [-4, 28, 0.22] },
    { look: 'citizen1', x: 27, z: -44, rot: 1.8 },
    { look: 'citizen2', x: -64, z: 92, rot: -1.1, strollTo: [-36, 102, 0.19] },
    { look: 'citizen3', x: 560, z: 150, rot: 0.5, scale: 0.9 },
    { look: 'citizen2', x: 155, z: -95, rot: -1.1, strollTo: [188, -102, 0.18] },
    { look: 'citizen3', x: -26, z: 98, rot: 0.5, scale: 0.9 },
    { look: 'citizen1', x: -4, z: 92, rot: 2.4 },
    { look: 'citizen2', x: 120, z: 74, rot: 0.2, strollTo: [158, 78, 0.17] },
    { look: 'citizen1', x: 415, z: 160, rot: 2.2 },
    { look: 'citizen2', x: -230, z: 610, rot: 0.3 },
    { look: 'citizen3', x: 278, z: 790, rot: -1.2 },
    { look: 'citizen1', x: 600, z: 876, rot: 0.8 },
    { look: 'citizen2', x: -800, z: 260, rot: -0.5 },
    { look: 'citizen3', x: -680, z: 350, rot: 1.1 },
    { look: 'citizen1', x: -680, z: -250, rot: 0.4 },
    { look: 'citizen2', x: -620, z: -176, rot: -1.3 },
    { look: 'citizen3', x: -1270, z: -25, rot: 1.5 },
    { look: 'citizen1', x: -1310, z: 95, rot: -0.7 },
    { look: 'citizen2', x: 1018, z: 845, rot: 2.4 },
    { look: 'citizen3', x: 1038, z: 670, rot: -0.8, scale: 0.92 },
    { look: 'citizen1', x: 1040, z: 1020, rot: 1.2 },
    { look: 'citizen2', x: 928, z: 390, rot: -1.6 },
    { look: 'citizen1', x: -362, z: 1200, rot: 1.4 },
    { look: 'citizen3', x: -330, z: 1308, rot: -0.6, scale: 0.92 },
    { look: 'citizen2', x: 46, z: 1190, rot: 2.2 },
    { look: 'citizen1', x: 261, z: 1218, rot: -1.5 },
    { look: 'citizen3', x: -442, z: 1260, rot: 0.7 },
    { look: 'citizen1', x: 10, z: -335, rot: 1.2 },
    { look: 'citizen2', x: -60, z: -395, rot: -0.4 },
    { look: 'citizen3', x: -350, z: -445, rot: 2.0 },
    { look: 'citizen1', x: 0, z: -470, rot: -1.2 },
    { look: 'citizen2', x: 12, z: -440, rot: 0.4 },
    { look: 'citizen1', x: -648, z: 865, rot: 0.2 },
    { look: 'citizen3', x: -870, z: 910, rot: -1.1 },
    { look: 'citizen2', x: 30, z: 910, rot: 1.4 },
    { look: 'citizen1', x: -451, z: 955, rot: -0.6 },
    { look: 'citizen3', x: 359, z: 135, rot: 2.0 },
    { look: 'citizen2', x: 108, z: 55, rot: -1.8 }
  ];
  const actors: AmbientActor[] = [];
  for (const [idx, person] of people.entries()) {
    const rig = createPerson(person.look);
    rig.group.position.set(person.x, 0, person.z);
    rig.group.rotation.y = person.rot;
    rig.group.scale.setScalar(person.scale ?? 1);
    scene.add(rig.group);
    actors.push({
      rig,
      stroll: person.strollTo
        ? {
            ax: person.x,
            az: person.z,
            bx: person.strollTo[0],
            bz: person.strollTo[1],
            speed: person.strollTo[2],
            phase: idx * 1.15
          }
        : undefined
    });
  }
  return actors;
}

/* ------------------------------------------------------------------- items */

function createItems(scene: THREE.Scene): WorldItem[] {
  const items:WorldItem[]=[];
  const tileColors=[0xd9a441,0x4f8a8b,0xc2603f,0x7e8f56,0x8a6fb0,0x3f7fa8];
  function add(id:string,kind:ItemKind,x:number,z:number,y:number,phase:number,
    build:(anchor:THREE.Group)=>THREE.Object3D,quest?:QuestId){
    const group=new THREE.Group();group.position.set(x,y,z);scene.add(group);
    items.push({id,kind,x,z,phase,quest,group,visual:null,build});
  }
  TILES.forEach((spot,index)=>add(spot.id,'tile',spot.x,spot.z,.04,index,group=>{
    const base=mesh(new THREE.BoxGeometry(.62,.06,.62),0xb7a78a);
    base.receiveShadow=true;group.add(base);
    for(let i=0;i<4;i++){
      const tile=mesh(new THREE.BoxGeometry(.24,.05,.24),tileColors[(index+i)%tileColors.length]);
      tile.position.set(i%2?.13:-.13,.04,i>1?.13:-.13);group.add(tile);
    }
    const glint=new THREE.Mesh(new THREE.OctahedronGeometry(.09,0),
      new THREE.MeshBasicMaterial({color:0xffe1a1,toneMapped:false}));
    glint.position.y=.42;group.add(glint);return glint;
  }));
  LETTERS.forEach((spot,index)=>add(spot.id,'letter',spot.x,spot.z,0,index*1.7,group=>{
    const holder=new THREE.Group();holder.position.y=.62;
    holder.add(mesh(new THREE.BoxGeometry(.42,.025,.3),0xf6eedb),
      offset(mesh(new THREE.SphereGeometry(.055,8,6),0xa53f32),.13,.03,.05),
      offset(mesh(new THREE.BoxGeometry(.44,.028,.08),0x9a8b6f),-.06,0,0));
    group.add(holder);return holder;
  }));
  FLOWERS.forEach((spot,index)=>add(spot.id,'flower',spot.x,spot.z,0,index*.9,group=>{
    const flower=new THREE.Group();
    flower.add(offset(mesh(new THREE.CylinderGeometry(.018,.026,.42,5),0x5d6f43),0,.21,0));
    for(let i=0;i<6;i++){
      const a=i/6*Math.PI*2;
      flower.add(offset(mesh(new THREE.IcosahedronGeometry(.07,0),index%2?0xe8b05c:0xdc7f74),
        Math.sin(a)*.11,.46,Math.cos(a)*.11));
    }
    flower.add(offset(mesh(new THREE.IcosahedronGeometry(.06,0),0xf0d489),0,.47,0));
    const leaf=offset(mesh(new THREE.IcosahedronGeometry(.08,0),0x62764a),.09,.22,0);
    leaf.scale.set(1,.4,.6);flower.add(leaf);group.add(flower);return flower;
  }));
  DELIVERIES.forEach((d,index)=>add(d.id,'delivery',d.x,d.z,.02,index*1.3,group=>{
    const holder=new THREE.Group();
    holder.add(mesh(new THREE.BoxGeometry(.85,.5,.7),0x8a6a45),
      offset(mesh(new THREE.BoxGeometry(.62,.1,.5),0xf0e6cf),0,.3,0));
    if(d.quest==='bread'){
      const loaf=mesh(new THREE.SphereGeometry(.18,8,6),0xd9a45c);
      loaf.scale.set(1.4,.7,.8);loaf.position.y=.42;holder.add(loaf);
    }else if(d.quest==='newspaper'){
      holder.add(offset(mesh(new THREE.BoxGeometry(.45,.03,.32),0xf6eedb),.05,.39,.02),
        offset(mesh(new THREE.BoxGeometry(.44,.03,.31),0xe8dfcc),-.04,.42,-.02));
    }else if(d.quest==='book'){
      holder.add(offset(mesh(new THREE.BoxGeometry(.36,.12,.26),0x8b4d3d),0,.38,0));
    }else{
      holder.add(offset(mesh(new THREE.CylinderGeometry(.13,.1,.2,8),0xf3ead8),0,.4,0),
        offset(mesh(new THREE.TorusGeometry(.08,.025,4,8),0xf3ead8),.15,.4,0));
    }
    const spark=new THREE.Mesh(new THREE.OctahedronGeometry(.1,0),
      new THREE.MeshBasicMaterial({color:0xffd27a,toneMapped:false,transparent:true,opacity:.9}));
    spark.name='spark';spark.position.y=1.55;holder.add(spark);group.add(holder);return holder;
  },d.quest));
  items.push({id:'bell',kind:'bell',x:BELL_SPOT.x,z:BELL_SPOT.z,group:null,visual:null,phase:0});
  return items;
}

function mesh(geometry: THREE.BufferGeometry, color: number): THREE.Mesh {
  return new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({ color, flatShading: true })
  );
}

function offset<T extends THREE.Object3D>(object: T, x: number, y: number, z: number): T {
  object.position.set(x, y, z);
  return object;
}

/* -------------------------------------------------------------------- bell */

function createBell(scene: THREE.Scene): { group: THREE.Group } {
  const group = new THREE.Group();
  group.position.set(BELL_TOWER.x, BELL_TOWER.h - 2.8, BELL_TOWER.z);
  const yoke = mesh(new THREE.BoxGeometry(2.1, 0.22, 0.32), 0x4a3b2a);
  group.add(yoke);
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 1.05, 1.5, 12, 1, true),
    new THREE.MeshLambertMaterial({ color: 0xb58a44, flatShading: true, side: THREE.DoubleSide })
  );
  body.position.y = -0.9;
  group.add(body);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(1.02, 0.1, 5, 12),
    new THREE.MeshLambertMaterial({ color: 0x9c7538, flatShading: true })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -1.65;
  group.add(rim);
  group.add(offset(mesh(new THREE.SphereGeometry(0.16, 6, 5), 0x6d5429), 0, -1.7, 0));
  scene.add(group);

  const rope = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 15.2, 6),
    new THREE.MeshLambertMaterial({ color: 0x8b6a45, flatShading: true })
  );
  rope.position.set(BELL_TOWER.x, 8, BELL_TOWER.z + 2.05);
  scene.add(rope);
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.15, 0.04, 5, 10),
    new THREE.MeshLambertMaterial({ color: 0x6f5236 })
  );
  handle.position.set(BELL_TOWER.x, 0.42, BELL_TOWER.z + 2.05);
  handle.rotation.x = Math.PI / 2;
  scene.add(handle);

  return { group };
}

/* ---------------------------------------------------------------- waypoint */

function createWaypoint(scene: THREE.Scene): {
  group: THREE.Group;
  beam: THREE.Mesh;
} {  const group = new THREE.Group();
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.28, 11, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.13,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  beam.position.y = 5.5;
  group.add(beam);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.7, 0.06, 5, 20),
    new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  group.add(ring);
  group.visible = false;
  scene.add(group);
  return { group, beam };
}

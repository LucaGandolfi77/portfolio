import { yardByBuilding, type Courtyard } from '../simulation/Courtyards';
import { furnishCourtyard } from './courtyards';
import { HouseLife, type HomeWindow } from '../rendering/HouseLife';
import { scheduleColor } from '../rendering/HouseLights';
import { household } from '../simulation/Household';
import { surfaceGrain } from '../rendering/SurfaceGrain';
import { StreetDetails } from './village';
import * as THREE from 'three';
import { FIDENZA, type FidenzaBuilding } from '../data/fidenza';
import { CollisionWorld, pointInPolygon, signedArea } from '../data/colliders';
import { OBELISK, SPAWN, STREET_LABELS } from '../data/town';
import { TriBatch } from './batch';
import { SpatialStream, spatialCells, type StreamCell, type StreamLevel } from './WorldStreaming';

const WALLS = [0xf1e6d0, 0xf8f2e2, 0xe9cdb4, 0xdbc08d, 0xefe0c5, 0xe3c8ac];
const TRIM = 0xf8f1e2;
const DOOR = 0x4b3b28;
const ROOFS = [0xb15f42, 0xa9573e, 0x9e5b45, 0xb96845, 0x95503a, 0xc0714d, 0xa3644a, 0x8c4c38];
/* Facades of the historic centre, after the AGEA 2023 orthophoto and the
   usual Emilian palette: ochre, salmon, brick red, yellow, old rose. */
const HISTORIC_WALLS = [0xe6bf7a, 0xe2a585, 0xcf8463, 0xecd496, 0xf1e4c8, 0xe7c2ab, 0xdcc29a, 0xd99a6c, 0xefd9b0];
const SHUTTERS = [0x4f6b4a, 0x5d7356, 0x6b4a32, 0x7a6a52, 0x4c5f5a];
const STONE = 0xcabda6;
const STONE_DARK = 0xb7aa91;

export interface CityRender {
  homes:HouseLife;
  surfaceDetail: {value:number};
  windowLight: {value:number};
  climate: THREE.Vector4;
  ground: THREE.Mesh;
  buildings: THREE.Mesh[];
  stream: SpatialStream<FidenzaBuilding>;
  setLandmarkLoaded(file:string,loaded:boolean):void;
  signs: THREE.Mesh[];
  trees: Array<{ x: number; z: number; h: number; kind: 'plane' | 'canopy' }>;
  furniture: Array<{ type: string; x: number; z: number }>;
  lamps: Array<{ x: number; z: number }>;
}

const LANDMARK_IDS:Record<string,string>={
  'duomo.glb':'duomo','palazzo_comunale.glb':'comunale','teatro_magnani.glb':'teatro',
  'porta_sandonnino.glb':'porta','stazione_fidenza.glb':'stazione',
  'gran_madre.glb':'granmadre','san_pietro.glb':'sanpietro'
};
interface WindowPlacement extends HomeWindow {width:number;height:number}

export function buildCity(scene: THREE.Scene, collision: CollisionWorld): CityRender {
  const groundBatch = new TriBatch();
  const detailBatch = new TriBatch();
  const signs:THREE.Mesh[]=[];

  addAreas(groundBatch);
  addWaterways(groundBatch);
  addRoads(groundBatch);
  addPiazzas(groundBatch);

  addMuseo(detailBatch);
  addStreetSigns(scene, detailBatch);

  const paving = new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide
    });
  // time, rain, snow, detailed animation. The road and square layers sit above y=.019.
  const climate = new THREE.Vector4();
  const surfaceDetail = {value:0};
  const grain = {value:surfaceGrain()};
  paving.onBeforeCompile = shader => {
    shader.uniforms.uClimate = {value:climate};
    shader.uniforms.uDetail = surfaceDetail;
    shader.uniforms.uGrain = grain;
    shader.vertexShader = 'varying vec3 vStreet;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvStreet=position;');
    shader.fragmentShader = 'varying vec3 vStreet; uniform vec4 uClimate; uniform sampler2D uGrain; uniform float uDetail;\n'+shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float vPaving = step(.019,vStreet.y);
      float wet = uClimate.y*vPaving;
      float nearby = uDetail*vPaving*(1.-smoothstep(12.,38.,vViewPosition.z));
      vec4 grain = vec4(.5);
      if(nearby>0.) grain=texture2D(uGrain,vStreet.xz*.32);
      float patchWet = wet*(1.+nearby*(grain.a-.5));
      roughnessFactor = mix(.92,.24,wet) + nearby*((grain.b-.5)*.11-(grain.a-.5)*wet*.27);
      diffuseColor.rgb *= 1.+nearby*(grain.b-.5)*.17;
      diffuseColor.rgb *= mix(vec3(1.),vec3(.46,.52,.62),min(1.25,patchWet));
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.82,.88,.95),uClimate.z*(.81-.22*vPaving));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(nearby>0.) {
        vec2 slope=(grain.rg-.5)*nearby*mix(.19,.065,wet)*(1.-uClimate.z);
        normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
      }`);
  };
  const ground = groundBatch.build(paving);
  if (!ground) throw new Error('Unable to build the Fidenza ground');
  ground.receiveShadow = true;
  ground.castShadow = false;
  scene.add(ground);

  const buildingMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.87,
    metalness: 0.03,
    side: THREE.DoubleSide
  });
  // Window faces already have a distinct vertex colour in every merged chunk.
  const windowLight={value:0};
  buildingMaterial.onBeforeCompile=shader=>{
    shader.uniforms.uClimate={value:climate};
    shader.uniforms.uGrain=grain;
    shader.uniforms.uDetail=surfaceDetail;
    shader.vertexShader='varying vec3 vHouse;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHouse=position;');
    shader.uniforms.uWindowLight=windowLight;
    shader.fragmentShader='varying vec3 vHouse; uniform sampler2D uGrain; uniform float uDetail; uniform vec4 uClimate; uniform float uWindowLight;\n'+shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float closeWall=uDetail*(1.-smoothstep(10.,32.,vViewPosition.z));
      if(closeWall>0.){
        vec2 facade=vec2(dot(vHouse.xz,vec2(.73,.41)),vHouse.y);
        vec4 plaster=texture2D(uGrain,facade*.64);
        float baseShade=(1.-smoothstep(.0,1.3,vHouse.y))*(.09+.18*plaster.a);
        diffuseColor.rgb*=1.+closeWall*((plaster.b-.5)*.115-baseShade);
        roughnessFactor+=closeWall*((plaster.b-.5)*.1-.14*uClimate.y);
      }`).replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       #ifdef USE_COLOR
         if(distance(vColor.rgb,vec3(0.034340,0.049707,0.056128))<0.00015){
           float light = .53 + .47 * smoothstep(.3,2.18,vHouse.y);
           totalEmissiveRadiance += vec3(1.8,.91,.32) * light * uWindowLight;
         }
         if(distance(vColor.rgb,vec3(0.021219,0.029557,0.033105))<0.00015){
           float floorId=floor(vHouse.y/3.05);
           float tv=step(.73,fract(sin(floorId*12.3+floor((vHouse.x+vHouse.z)/9.0))*87.2));
           float program=.86+.14*sin(uClimate.x*3.+floorId)*uClimate.w;
           vec3 indoors=mix(vec3(1.6,.83,.28),vec3(.43,.88,1.66)*program,tv);
           totalEmissiveRadiance+=indoors*uWindowLight;
           if(uClimate.y*uClimate.w>0. && vViewPosition.z<40.){
             vec2 drops=vec2((vHouse.x+vHouse.z)*14.,vHouse.y*7.+uClimate.x*.94);
             totalEmissiveRadiance+=vec3(.46,.59,.78)*(1.-smoothstep(.035,.13,length(fract(drops+sin(floor(drops.x)*4.))-.5)));
           }
         }
       #endif`
    );
  };
  const buildings: THREE.Mesh[] = [];
  const loadedLandmarks=new Set<string>();
  const cells=spatialCells(FIDENZA.buildings,128);
  const repairs = roadRepairs();
  const cellByLandmark=new Map<string,string>();
  for(const cell of cells)for(const b of cell.items)if(b.landmark)cellByLandmark.set(b.landmark,cell.key);
  const windowGeometry=new THREE.PlaneGeometry(1,1);
  const homes=new HouseLife(climate,windowLight);
  const stream=new SpatialStream(scene,cells,(cell:StreamCell<FidenzaBuilding>,level:StreamLevel,detailed)=>{
    const group=new THREE.Group(), batch=new TriBatch(), details=new StreetDetails(true);
    if (detailed) for (const patch of repairs.get(cell.key) ?? [])
      details.place('rattoppo',patch.x,.032,patch.z,patch.angle);
    const windows:WindowPlacement[]=[];
    const yards:Courtyard[]=[];
    for(const building of cell.items){
      if(building.landmark && loadedLandmarks.has(building.landmark))continue;
      if(level==='near'){
        addGenericBuilding(batch,building,collision,details,windows,detailed);
        const yard=yardByBuilding.get(building.id);
        if(yard){
          furnishCourtyard(yard,batch,details);
          yards.push(yard);
        }
        if(building.landmark==='sanpaolo'||building.landmark==='santantonio'||building.landmark==='sacro-cuore')
          addChurchTower(batch,building,building.landmark==='sanpaolo'?0xd7c7ab:0xd0bea2);
        if(building.landmark==='centro-commerciale')addCentroCommerciale(batch,building);
      } else addDistantBuilding(batch,building);
    }
    const mesh=batch.build(buildingMaterial);
    if(mesh){
      mesh.userData.ownedCellGeometry=true;
      mesh.receiveShadow=true;mesh.castShadow=level==='near';group.add(mesh);
    }
    const mounted=details.mount(group);
    homes.yards.mount(group,yards);
    if(level==='near')homes.mount(group,windows,mounted,details.shutterColors);
    if(windows.length){
      const mesh=new THREE.InstancedMesh(windowGeometry,homes.materials.glass,windows.length);
      const pose=new THREE.Object3D();
      windows.forEach((w,i)=>{
        pose.position.set(w.x,w.y,w.z);pose.rotation.y=w.angle;pose.scale.set(w.width,w.height,1);
        pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,scheduleColor(w.home));
      });
      mesh.receiveShadow=true;group.add(mesh);
    }
    return group;
  });
  const setLandmarkLoaded=(file:string,loaded:boolean)=>{
    const id=LANDMARK_IDS[file];
    if(!id || loadedLandmarks.has(id)===loaded)return;
    if(loaded)loadedLandmarks.add(id);else loadedLandmarks.delete(id);
    const key=cellByLandmark.get(id);
    if(key)stream.invalidate(key);
  };
  const detail = detailBatch.build(buildingMaterial);
  if (detail) {
    detail.receiveShadow = true;
    detail.castShadow = true;
    scene.add(detail);
    buildings.push(detail);
  }

  addLandmarkSigns(scene, signs);

  const lamps = generateLamps(collision);
  for(const light of [{x:-295,z:-3.8},{x:-301,z:6.25},{x:-303,z:-8.5}]){
    if(lamps.every(p=>Math.hypot(p.x-light.x,p.z-light.z)>3))lamps.push(light);
  }
  return {
    homes,
    windowLight,
    surfaceDetail,
    climate,
    ground,
    buildings,
    stream,
    setLandmarkLoaded,
    signs,
    /* OSM trees keep the detailed plane tree; the orthophoto canopies and the
       OSM tree rows use the light 'canopy' tree. */
    trees: FIDENZA.trees.map((tree) => ({
      x: tree.x,
      z: tree.z,
      h: tree.h,
      kind: !tree.source || tree.source === 'osm' ? ('plane' as const) : ('canopy' as const)
    })),
    furniture: FIDENZA.furniture.map((item) => ({ type: item.type, x: item.x, z: item.z })),
    lamps
  };
}

/* ------------------------------------------------------------------ roads */

const AREA_LIFT: Record<string, number> = {
  urban: 0,
  industrial: 0.0002,
  farmland: 0.0005,
  parking: 0.0008,
  school: 0.0009,
  hospital: 0.0009,
  platform: 0.001,
  sport: 0.0011,
  square: 0.0012,
  water: 0.0013,
  park: 0.0015,
  grass: 0.0015,
  forest: 0.0015,
  cemetery: 0.0015
};

function addAreas(batch: TriBatch): void {
  FIDENZA.areas.forEach((area, index) => {
    const lift = AREA_LIFT[area.kind] ?? 0.0008;
    batch.polygonTop(area.poly, 0.0146 + lift + (index % 5) * 0.0001, area.color);
  });
}

function addWaterways(batch: TriBatch): void {
  for (const water of FIDENZA.waterways) {
    if (water.name === 'Torrente Stirone') {
      batch.polygonTop(stironeBand(water.pts, 66, 58), 0.0138, 0x74834c);
      batch.polygonTop(stironeBand(water.pts, 42, 36), 0.0142, 0x849356);
      for (const [x, z, r] of STIRONE_GLADES) {
        batch.polygonTop(irregularPatch(x, z, r), 0.0144, 0x8d9a5b);
      }
    }
    ribbon(batch, water.pts, water.w + 5.5, 0.0175, 0xb3a078);
    ribbon(batch, water.pts, water.w, 0.0185, 0x4f8795);
    ribbon(batch, water.pts, Math.max(1.2, water.w * 0.3), 0.0192, 0x7babb0);
  }
}

const STIRONE_GLADES: ReadonlyArray<readonly [number, number, number]> = [
  [-1306, 18, 16],
  [-1262, -132, 22],
  [-1198, -86, 14],
  [-1328, 142, 18],
  [-1168, 38, 12]
];

function irregularPatch(x: number, z: number, radius: number): number[] {
  const points: number[] = [];
  const steps = 9;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const wobble = 1 + Math.sin(i * 2.7 + x * 0.02) * 0.22 + Math.cos(i * 1.9 + z * 0.03) * 0.14;
    points.push(x + Math.cos(angle) * radius * wobble, z + Math.sin(angle) * radius * wobble);
  }
  return points;
}

function stironeBand(flat: number[], westBase: number, eastBase: number): number[] {
  const count = flat.length / 2;
  const left: number[] = [];
  const right: number[] = [];
  for (let i = 0; i < count; i++) {
    const px = flat[i * 2];
    const pz = flat[i * 2 + 1];
    const a = Math.max(0, i - 1);
    const b = Math.min(count - 1, i + 1);
    const dx = flat[b * 2] - flat[a * 2];
    const dz = flat[b * 2 + 1] - flat[a * 2 + 1];
    const length = Math.hypot(dx, dz) || 1;
    const nx = dz / length;
    const nz = -dx / length;
    const t = count > 1 ? i / (count - 1) : 0;
    const west = westBase + 15 * Math.sin(t * 8.4 + 0.8) + 7 * Math.sin(t * 19.3 + 2.1);
    const east = eastBase + 13 * Math.sin(t * 7.1 + 2.5) + 6 * Math.sin(t * 17.6 + 0.4);
    left.push(px + nx * west, pz + nz * west);
    right.push(px - nx * east, pz - nz * east);
  }
  const poly = [...left];
  for (let i = right.length - 2; i >= 0; i -= 2) poly.push(right[i], right[i + 1]);
  return poly;
}

const ROAD_COLORS: Record<string, number> = {
  primary: 0x69665e,
  secondary: 0x716d63,
  tertiary: 0x777265,
  residential: 0x817b6d,
  living_street: 0x857e6f,
  unclassified: 0x7a7568,
  service: 0x807a6c,
  pedestrian: 0xb9a887,
  footway: 0xb7a98c,
  cycleway: 0x8d846f
};


function addRoads(batch: TriBatch): void {
  FIDENZA.roads.forEach((road, index) => {
    const color = ROAD_COLORS[road.kind] ?? 0x7a7568;
    const y = 0.02 + (index % 9) * 0.0008;
    if (!['footway', 'cycleway', 'pedestrian', 'service'].includes(road.kind)) {
      ribbon(batch, road.pts, road.w + 2.1, y - 0.012, 0xbeae91);
    }
    ribbon(batch, road.pts, road.w, y, color);
  });
}

/* A flat triangle on the ground, wound so it faces up. */
function groundTri(batch: TriBatch, y: number, ax: number, az: number, bx: number, bz: number, cx: number, cz: number, color: number): void {
  const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
  if (ny >= 0) batch.tri(ax, y, az, bx, y, bz, cx, y, cz, color);
  else batch.tri(ax, y, az, cx, y, cz, bx, y, bz, color);
}

/* A fan around (x, z) from angle `from` to angle `to` (radians, |to - from| <= PI). */
function groundArc(batch: TriBatch, y: number, x: number, z: number, radius: number, from: number, to: number, color: number): void {
  const steps = Math.max(1, Math.ceil(Math.abs(to - from) / (Math.PI / 6)));
  for (let k = 0; k < steps; k++) {
    const a = from + ((to - from) * k) / steps, b = from + ((to - from) * (k + 1)) / steps;
    groundTri(batch, y, x, z, x + Math.cos(a) * radius, z + Math.sin(a) * radius, x + Math.cos(b) * radius, z + Math.sin(b) * radius, color);
  }
}

/**
 * A strip along a polyline. Each segment is its own quad; where the line turns, a round join
 * fills the wedge on the outer side, and both ends are rounded, so streets that bend or meet at
 * a junction show no gaps.
 */
function ribbon(batch: TriBatch, flat: number[], width: number, y: number, color: number): void {
  /* Drop repeated points, so every segment has a direction. */
  const pts: number[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    const n = pts.length;
    if (n && Math.hypot(flat[i] - pts[n - 2], flat[i + 1] - pts[n - 1]) < 0.01) continue;
    pts.push(flat[i], flat[i + 1]);
  }
  const count = pts.length / 2;
  if (count < 2) return;
  const half = width / 2;
  const dirs: Array<[number, number]> = [];
  for (let i = 0; i < count - 1; i++) {
    const dx = pts[i * 2 + 2] - pts[i * 2], dz = pts[i * 2 + 3] - pts[i * 2 + 1];
    const length = Math.hypot(dx, dz);
    dirs.push([dx / length, dz / length]);
  }
  for (let i = 0; i < count - 1; i++) {
    const ax = pts[i * 2], az = pts[i * 2 + 1], bx = pts[i * 2 + 2], bz = pts[i * 2 + 3];
    const nx = dirs[i][1] * half, nz = -dirs[i][0] * half;
    batch.quadUp(ax + nx, y, az + nz, bx + nx, y, bz + nz, bx - nx, y, bz - nz, ax - nx, y, az - nz, color);
  }
  /* Joins: only on the outer side of the turn, where the two quads leave a wedge open. */
  for (let i = 1; i < count - 1; i++) {
    const [d1x, d1z] = dirs[i - 1], [d2x, d2z] = dirs[i];
    const turn = Math.atan2(d1x * d2z - d1z * d2x, d1x * d2x + d1z * d2z);
    if (Math.abs(turn) < 0.04) continue;
    const side = (d1z * (d2x - d1x) - d1x * (d2z - d1z)) < 0 ? 1 : -1;
    const from = Math.atan2(-d1x * side, d1z * side);
    groundArc(batch, y, pts[i * 2], pts[i * 2 + 1], half, from, from + turn, color);
  }
  /* Round ends: half a disc beyond each end of the line. */
  const caps: Array<[number, number, number, number]> = [
    [pts[0], pts[1], -dirs[0][0], -dirs[0][1]],
    [pts[count * 2 - 2], pts[count * 2 - 1], dirs[count - 2][0], dirs[count - 2][1]]
  ];
  for (const [x, z, ox, oz] of caps) {
    const out = Math.atan2(oz, ox);
    groundArc(batch, y, x, z, half, out - Math.PI / 2, out + Math.PI / 2, color);
  }
}

function addPiazzas(batch: TriBatch): void {
  /* Historic porphyry/stone polygonal paving for Piazza Garibaldi South
     (framing the 1884 Obelisk and Palazzo Comunale portico) and Piazza Verdi
     (framing Teatro Magnani), plus Piazza Duomo & Piazza della Repubblica. */
  const pavedPolys: Array<{ poly: number[]; color: number; accent?: number }> = [
    {
      /* Piazza Garibaldi South — between Via Cavour/Berenini and Palazzo Comunale. */
      poly: [-32, 10, 4, 24, -4, 48, -36, 36],
      color: 0xd1c19f,
      accent: 0xb9a782
    },
    {
      /* Piazza Giuseppe Verdi — forecourt of Teatro Girolamo Magnani. */
      poly: [-75, 86, -54, 78, -22, 102, -32, 118, -68, 100],
      color: 0xcfbe9c
    },
    {
      /* Piazza della Repubblica — modern travertine/porphyry station forecourt. */
      poly: [132, -124, 212, -96, 202, -74, 124, -102],
      color: 0xcabaa0
    }
  ];
  for (const item of pavedPolys) {
    batch.polygonTop(item.poly, 0.036, item.color);
  }
  /* Subtle radiating stone band around the Garibaldi Obelisk base. */
  batch.disc(OBELISK.x, 0.041, OBELISK.z, 7.6, 28, 0xc4b38e);
  batch.disc(OBELISK.x, 0.043, OBELISK.z, 5.8, 28, 0xd8c8a8);

  const squares = [
    { x: -299, z: -2, r: 22 },
    { x: 14.6, z: -21, r: 24 },
    { x: 44.2, z: 109.2, r: 16 },
    { x: -800, z: 260, r: 20 },
    { x: -700, z: 405, r: 17 },
    { x: -680, z: -215, r: 16 },
    { x: 560, z: 160, r: 18 },
    { x: 600, z: 880, r: 18 },
    { x: 900, z: 420, r: 15 },
    { x: 261, z: 1205, r: 12 }
  ];
  for (const square of squares) {
    batch.disc(square.x, 0.03, square.z, square.r + 1.4, 32, 0xb9a67f);
    batch.disc(square.x, 0.035, square.z, square.r, 32, 0xd3c29e);
    batch.disc(square.x, 0.038, square.z, square.r * 0.72, 26, 0xd9c9a6);
  }
}

/* --------------------------------------------------------------- buildings */

interface EdgeCandidate {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  length: number;
  ox: number;
  oz: number;
  ry: number;
}

function addGenericBuilding(batch: TriBatch, building: FidenzaBuilding, collision: CollisionWorld, details: StreetDetails, windows:WindowPlacement[], detailed:boolean): void {
  if (building.kind === 'roof') { addCanopy(batch, building); return; }
  const pts = building.poly;
  const count = pts.length / 2;
  const ccw = signedArea(pts) > 0;
  const tower = isTower(building);
  const central = !tower && isCentral(building);
  const wall = tower ? 0xd8c8ac : wallColor(building);
  const roof = roofColor(building);
  const candidates: EdgeCandidate[] = [];

  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    const ax = pts[i * 2];
    const az = pts[i * 2 + 1];
    const bx = pts[j * 2];
    const bz = pts[j * 2 + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const length = Math.hypot(dx, dz);
    if (length < 0.4) continue;
    let ox = dz / length;
    let oz = -dx / length;
    if (!ccw) {
      ox = -ox;
      oz = -oz;
    }

    batch.wallQuad(ax, az, bx, bz, 0, 0.75, ox, oz, shade(wall, -0.12));
    batch.wallQuad(ax, az, bx, bz, 0.75, Math.max(0.8, building.h - 0.32), ox, oz, wall);
    batch.wallQuad(ax, az, bx, bz, Math.max(0.8, building.h - 0.32), building.h, ox, oz, TRIM);
    if (central && building.h > 6.5 && length > 1.5) {
      /* String course between the ground floor and the first floor. */
      const o = 0.05;
      batch.wallQuad(ax + ox * o, az + oz * o, bx + ox * o, bz + oz * o, 3.32, 3.52, ox, oz, shade(TRIM, -0.04));
    }

    if (length >= 3.2) {
      const mx = (ax + bx) / 2 + ox * 1.4;
      const mz = (az + bz) / 2 + oz * 1.4;
      if (collision.isFree(mx, mz, 0.04)) {
        candidates.push({ ax, az, bx, bz, length, ox, oz, ry: Math.atan2(-dz, dx) });
      }
    }
  }

  if (tower) {
    addTowerTop(batch, building, pts, candidates);
    return;
  }
  addRoof(batch, building, pts, roof);
  const residential = !building.landmark && building.kind !== 'industrial' && building.h >= 3.5;
  if (detailed && residential) addArchitecture(batch, building, candidates, details, collision);
  addWindowsAndDoor(batch, building, candidates, details,windows,residential);
  addLandmarkDetails(batch, building);
}

// Distant buildings retain their surveyed footprint, height and roof silhouette.
/** Station and market shelters: a thin roof on slender pillars that people walk under. */
function addCanopy(batch: TriBatch, b: FidenzaBuilding): void {
  const pts = b.poly, h = Math.max(3.4, Math.min(4.6, b.h + 0.8));
  batch.polygonTop(pts, h + 0.22, 0x8f8b84);
  const ccw = signedArea(pts) > 0;
  for (let i = 0; i < pts.length; i += 2) {
    const j = (i + 2) % pts.length, ax = pts[i], az = pts[i + 1], bx = pts[j], bz = pts[j + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < .1) continue;
    const ox = (ccw ? 1 : -1) * (bz - az) / len, oz = (ccw ? -1 : 1) * (bx - ax) / len;
    batch.wallQuad(ax, az, bx, bz, h, h + 0.22, ox, oz, 0x6f6b64);
    batch.wallQuad(ax, az, bx, bz, h - 0.01, h, -ox, -oz, 0x5d5a54);
  }
  // Pillars down the middle of the roof, every 9 m along its longest axis.
  let cx = 0, cz = 0;
  for (let i = 0; i < pts.length; i += 2) { cx += pts[i]; cz += pts[i + 1]; }
  cx /= pts.length / 2; cz /= pts.length / 2;
  let best = 0, ux = 1, uz = 0;
  for (let i = 0; i < pts.length; i += 2) {
    const j = (i + 2) % pts.length, len = Math.hypot(pts[j] - pts[i], pts[j + 1] - pts[i + 1]);
    if (len > best) { best = len; ux = (pts[j] - pts[i]) / len; uz = (pts[j + 1] - pts[i + 1]) / len; }
  }
  const inside = (x: number, z: number) => {
    let hit = false;
    for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
      if ((pts[i + 1] > z) !== (pts[j + 1] > z) && x < (pts[j] - pts[i]) * (z - pts[i + 1]) / (pts[j + 1] - pts[i + 1]) + pts[i]) hit = !hit;
    }
    return hit;
  };
  for (let d = -best; d <= best; d += 9) {
    const x = cx + ux * d, z = cz + uz * d;
    if (inside(x, z)) batch.box(0.26, h, 0.26, x, h / 2, z, 0x7d7a73, Math.atan2(ux, uz));
  }
}

function addDistantBuilding(batch:TriBatch,b:FidenzaBuilding) {
  if (b.kind === 'roof') { addCanopy(batch, b); return; }
  const pts=b.poly, ccw=signedArea(pts)>0, wall=isTower(b)?0xd8c8ac:wallColor(b);
  for(let i=0;i<pts.length;i+=2){
    const j=(i+2)%pts.length, ax=pts[i],az=pts[i+1],bx=pts[j],bz=pts[j+1];
    const len=Math.hypot(bx-ax,bz-az);
    if(len<.1)continue;
    const ox=(ccw?1:-1)*(bz-az)/len,oz=(ccw?-1:1)*(bx-ax)/len;
    batch.wallQuad(ax,az,bx,bz,0,b.h,ox,oz,wall);
  }
  if(isTower(b))batch.polygonTop(pts,b.h,STONE);
  else addRoof(batch,b,pts,roofColor(b));
}

/* A slender, tall DBTR volume (a bell tower such as the Duomo's): stone,
   belfry openings and a pyramid cap instead of apartment windows. */
const CHURCHES = FIDENZA.buildings.filter(
  (b) => b.kind === 'church' || /^(Chiesa|Cattedrale|Santuario|Oratorio)\b/.test(b.name)
);

function isTower(building: FidenzaBuilding): boolean {
  if (building.landmark || building.area >= 70 || building.h <= 14) return false;
  return CHURCHES.some((church) => Math.hypot(church.x - building.x, church.z - building.z) < 30);
}

function addTowerTop(batch: TriBatch, building: FidenzaBuilding, pts: number[], edges: EdgeCandidate[]): void {
  const count = pts.length / 2;
  const centre = centroid(pts);
  const bbox = boundsOf(pts);
  const rise = Math.min(6, Math.max(2.5, Math.min(bbox.maxX - bbox.minX, bbox.maxZ - bbox.minZ) * 0.9));
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    batch.tri(
      pts[i * 2], building.h + 0.1, pts[i * 2 + 1],
      pts[j * 2], building.h + 0.1, pts[j * 2 + 1],
      centre.x, building.h + rise, centre.z,
      0x7b7a70
    );
  }
  /* Edges are collected only where the street is free; a tower may stand
     against the church, so fall back to every edge of the footprint. */
  const sides: EdgeCandidate[] = edges.length > 0 ? edges : [];
  if (sides.length === 0) {
    const ccw = signedArea(pts) > 0;
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      const ax = pts[i * 2], az = pts[i * 2 + 1], bx = pts[j * 2], bz = pts[j * 2 + 1];
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 2) continue;
      const sign = ccw ? 1 : -1;
      sides.push({ ax, az, bx, bz, length, ox: (sign * (bz - az)) / length, oz: (sign * -(bx - ax)) / length, ry: Math.atan2(-(bz - az), bx - ax) });
    }
  }
  for (const edge of sides) {
    const x = (edge.ax + edge.bx) / 2 + edge.ox * 0.06;
    const z = (edge.az + edge.bz) / 2 + edge.oz * 0.06;
    batch.box(Math.min(1.6, edge.length * 0.4), 2.6, 0.12, x, building.h - 2.4, z, 0x2b241c, edge.ry);
  }
}

// Assign each repair once, even when a road crosses multiple streaming cells.
function roadRepairs() {
  const patches: {x:number; z:number; angle:number}[] = [];
  for (const {kind, pts, w} of FIDENZA.roads) {
    if (w < 4 || !['residential','secondary','tertiary','primary'].includes(kind)) continue;
    for (let i=2; i<pts.length; i+=2) {
      const dx=pts[i]-pts[i-2], dz=pts[i+1]-pts[i-1], length=Math.hypot(dx,dz);
      if (length < 22) continue;
      const side=(w/2-1.1)/length;
      patches.push({x:pts[i]-dx/2+dz*side,z:pts[i+1]-dz/2-dx*side,angle:Math.atan2(dx,dz)});
    }
  }
  return new Map(spatialCells(patches,128).map(cell=>[cell.key,cell.items]));
}

function pitched(b:FidenzaBuilding) {
  return b.h<=22 && b.poly.length<=24 && b.area<=750 && b.kind!=='industrial';
}

function roofShape(pts:number[]) {
  const bbox=boundsOf(pts);
  const width=Math.min(bbox.maxX-bbox.minX,bbox.maxZ-bbox.minZ);
  return {centre:centroid(pts),factor:Math.max(.34,1-1.9/Math.max(3,width)),rise:Math.min(2.2,Math.max(.9,width*.14))};
}

function addRoof(batch: TriBatch, building: FidenzaBuilding, pts: number[], roof: number): void {
  const count = pts.length / 2;
  if (!pitched(building)) {
    batch.polygonTop(pts, building.h + 0.16, roof);
    return;
  }

  /* Eaves: the roof overhangs the walls by about half a metre; the underside
     is drawn darker so the cornice reads from the street. */
  const eave = offsetRing(pts, 0.45);
  const under = shade(roof, -0.35);
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    quadDown(
      batch,
      pts[i * 2], building.h, pts[i * 2 + 1],
      pts[j * 2], building.h, pts[j * 2 + 1],
      eave[j * 2], building.h - 0.05, eave[j * 2 + 1],
      eave[i * 2], building.h - 0.05, eave[i * 2 + 1],
      under
    );
  }
  const base = eave;
  const {centre,factor,rise} = roofShape(pts);
  const inner: number[] = [];
  for (let i = 0; i < count; i++) {
    inner.push(centre.x + (pts[i * 2] - centre.x) * factor);
    inner.push(centre.z + (pts[i * 2 + 1] - centre.z) * factor);
  }

  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    batch.quadUp(
      base[i * 2],
      building.h - 0.05,
      base[i * 2 + 1],
      base[j * 2],
      building.h - 0.05,
      base[j * 2 + 1],
      inner[j * 2],
      building.h + rise,
      inner[j * 2 + 1],
      inner[i * 2],
      building.h + rise,
      inner[i * 2 + 1],
      roof
    );
  }
  batch.polygonTop(inner, building.h + rise + 0.02, shade(roof, -0.04));
}

function isShopfront(b:FidenzaBuilding, edge?:EdgeCandidate) {
  return isCentral(b) && !!edge && edge.length>=6.5 && hashOf(b.id,13)%3===0;
}

// Enamel numerals in the existing wall batch, without individual textures.
function houseNumber(batch:TriBatch, n:number, x:number, z:number, e:EdgeCandidate) {
  const masks=[63,6,91,79,102,109,125,7,127,111];
  const segments=[[0,1],[1,.5],[1,-.5],[0,-1],[-1,-.5],[-1,.5],[0,0]];
  for (const [i,digit] of [...String(n)].entries()) {
    segments.forEach(([u,v],bit)=>{
      if (!(masks[Number(digit)] & (1<<bit))) return;
      const dx=(i-.5)*.117+u*.036;
      batch.box(u ? .013 : .078,u ? .067 : .013,.01,x+e.oz*dx+e.ox*.077,2.11+v*.071,z-e.ox*dx+e.oz*.077,0x203850,e.ry);
    });
  }
}

function addArchitecture(batch:TriBatch,b:FidenzaBuilding,edges:EdgeCandidate[],details:StreetDetails,collision:CollisionWorld) {
  edges.sort((a,b)=>b.length-a.length);
  const e=edges[0];
  if (!e || e.length<4) return;
  const seed=hashOf(b.id,53);
  const angle=Math.atan2(e.ox,e.oz);
  const x=(e.ax+e.bx)/2, z=(e.az+e.bz)/2;
  const at=(d:number)=>[x+e.oz*d,z-e.ox*d] as const;
  if (!isShopfront(b,e)) {
    const [px,pz]=at(.96);
    if (details.place('posta',px,0,pz,angle)) houseNumber(batch,10+seed%90,px,pz,e);
    if (seed%3 && e.length>5) {
      const [ax,az]=at(1.13-e.length/2);
      details.place('intonaco',ax,0,az,angle,.7+seed%5*.08);
    }
  }
  if (pitched(b)) {
    const {centre,rise,factor}=roofShape(b.poly);
    const top=b.h+rise+.02;
    // Invert the roof inset to test the whole base against a concave footprint.
    const fits=(offset:number)=>[-.4,.4].every(u=>[-.4,.4].every(v=>
      pointInPolygon(centre.x+(offset+u)/factor,centre.z+v/factor,b.poly)));
    const sections=Math.max(1,Math.round(e.length*factor/2));
    const step=e.length*factor/sections;
    for (let i=0;i<sections;i++) {
      const d=(i+.5-sections/2)*step;
      details.place('coppi',centre.x+(x-centre.x)*factor+e.oz*d,top,
        centre.z+(z-centre.z)*factor-e.ox*d,angle,step/2,1,1);
    }
    if (fits(0)) details.place('comignolo',centre.x,top,centre.z,angle);
    if (seed%3===0 && fits(1.4)) details.place('antenna',centre.x+1.4,top,centre.z,angle);
    details.place('gronda',x+e.ox*.45,b.h-.06,z+e.oz*.45,angle,e.length,1,1);
    const [px,pz]=at(e.length/2-.28);
    details.place('pluviale',px,0,pz,angle,1,b.h-.06,1);
  }
  if (isCentral(b)) return;
  if (b.h>=7.8 && seed%2===0) {
    const count=Math.min(3,Math.max(1,Math.floor(e.length/3.4)));
    const [bx,bz]=at(count===2?e.length/6:0);
    details.place('bucato',bx,4.33,bz,angle);
  }
  const yard=edges[1];
  if (!yardByBuilding.has(b.id) && yard && yard.length>5 && seed%3===1) {
    const cx=(yard.ax+yard.bx)/2, cz=(yard.az+yard.bz)/2;
    if ([-.7,0,.7].every(d=>collision.isFree(cx+yard.oz*d+yard.ox*.85,cz-yard.ox*d+yard.oz*.85,.8)))
      details.place('aiuola',cx,.035,cz,Math.atan2(yard.ox,yard.oz));
  }
}

function addWindowsAndDoor(
  batch: TriBatch,
  building: FidenzaBuilding,
  candidates: EdgeCandidate[],
  details: StreetDetails,
  windows:WindowPlacement[],
  residential:boolean
): void {
  candidates.sort((a, b) => b.length - a.length);
  const doorEdge = candidates[0];
  const shopfront = isShopfront(building,doorEdge);
  if (doorEdge) {
    const t = 0.5;
    const x = doorEdge.ax + (doorEdge.bx - doorEdge.ax) * t + doorEdge.ox * 0.09;
    const z = doorEdge.az + (doorEdge.bz - doorEdge.az) * t + doorEdge.oz * 0.09;
    batch.box(1.1, 2.2, 0.13, x, 1.1, z, DOOR, doorEdge.ry);
    batch.box(1.36, 2.38, 0.06, x - doorEdge.ox * 0.03, 1.19, z - doorEdge.oz * 0.03, TRIM, doorEdge.ry);
    batch.box(1.5, 0.1, 0.55, x + doorEdge.ox * 0.22, 0.05, z + doorEdge.oz * 0.22, STONE, doorEdge.ry);
    /* Warm canvas shopfront awnings on historic-centre townhouses. */
    if (shopfront) {
      for (const side of [-1, 1]) {
        const offset = side * 1.71 / doorEdge.length;
        const wx = x + (doorEdge.bx - doorEdge.ax) * offset;
        const wz = z + (doorEdge.bz - doorEdge.az) * offset;
        batch.box(1.66, 2.14, 0.12, wx, 1.28, wz, DOOR, doorEdge.ry);
        batch.box(1.49, 1.86, 0.09, wx + doorEdge.ox * .08, 1.31, wz + doorEdge.oz * .08, 0x343f43, doorEdge.ry);
        for (const h of [0.86, 1.92])
          batch.box(1.53, .048, .068, wx + doorEdge.ox * .13, h, wz + doorEdge.oz * .13, TRIM, doorEdge.ry);
      }
      const awningColors = [0xa94d3b, 0x4f6d52, 0xb88642, 0x7d4c3e];
      const awCol = awningColors[hashOf(building.id, 29) % awningColors.length];
      const design = awCol === 0x4f6d52 || awCol === 0xb88642 ? 'awning_sage' : 'awning_brick';
      if (!details.place(design, x, 2.87, z, Math.atan2(doorEdge.ox, doorEdge.oz)))
        batch.box(2.8, 0.14, 0.95, x + doorEdge.ox * 0.45, 2.65, z + doorEdge.oz * 0.45, awCol, doorEdge.ry);
    }
  }

  // Measured DBTR heights reach 20-25 m on the apartment blocks: up to 8 window rows.
  const floors = Math.min(8, Math.max(1, Math.floor((building.h - 1.8) / 3)));
  const central = isCentral(building);
  const shutter = SHUTTERS[hashOf(building.id, 7) % SHUTTERS.length];
  const hasBalcony = central && hashOf(building.id, 19) % 2 === 0;

  for (const edge of candidates.slice(0, 2)) {
    const count = Math.min(3, Math.max(1, Math.floor(edge.length / 3.4)));
    for (let floor = 0; floor < floors; floor++) {
      const y = 1.9 + floor * 3.05;
      if (y + 0.6 > building.h - 0.4) continue;
      for (let k = 0; k < count; k++) {
        const t = (k + 1) / (count + 1);
        const x = edge.ax + (edge.bx - edge.ax) * t + edge.ox * 0.075;
        const z = edge.az + (edge.bz - edge.az) * t + edge.oz * 0.075;
        // Leave the central doorway clear at ground level.
        if (floor === 0 && edge === doorEdge && (shopfront || Math.abs(t - 0.5) * edge.length < (residential ? 1.84 : 1.36))) continue;
        const home=residential ? household(hashOf(building.id,79)+floor*379) : undefined;
        const balcony=central && hasBalcony && floor===1 && k===Math.floor(count/2);
        windows.push({home,balcony,x:x+edge.ox*.055,y,z:z+edge.oz*.055,angle:Math.atan2(edge.ox,edge.oz),
          width:.62,height:.98});
        if (central) {
          const ux = (edge.bx - edge.ax) / edge.length;
          const uz = (edge.bz - edge.az) / edge.length;
          if (floor > 1 || !details.place('persiane', x, y, z, Math.atan2(edge.ox, edge.oz))) {
            batch.box(0.86, 0.07, 0.2, x + edge.ox * 0.02, y - 0.56, z + edge.oz * 0.02, TRIM, edge.ry);
            batch.box(0.88, 0.08, 0.14, x + edge.ox * 0.02, y + 0.56, z + edge.oz * 0.02, TRIM, edge.ry);
            /* Open shutters on both sides of the window. */
            for (const side of [-0.5, 0.5]) {
              batch.box(0.3, 1.02, 0.05, x + ux * side + edge.ox * 0.02, y, z + uz * side + edge.oz * 0.02, shutter, edge.ry);
            }
          }
          else details.shutterColors.push(scheduleColor(home));
          /* Wrought-iron Juliet balcony on the piano nobile centre window. */
          if (balcony) {
            details.place('balcone', x + edge.ox * 0.62, y - 0.055, z + edge.oz * 0.62, Math.atan2(edge.ox, edge.oz));
            batch.box(1.35, 0.1, 0.55, x + edge.ox * 0.26, y - 0.62, z + edge.oz * 0.26, STONE, edge.ry);
            batch.box(1.3, 0.06, 0.06, x + edge.ox * 0.5, y - 0.02, z + edge.oz * 0.5, 0x2f2d2a, edge.ry);
            for (const rail of [-0.55, -0.2, 0.2, 0.55]) {
              batch.box(0.04, 0.58, 0.04, x + ux * rail + edge.ox * 0.5, y - 0.31, z + uz * rail + edge.oz * 0.5, 0x2f2d2a, edge.ry);
            }
          }
        }
      }
    }
  }
}

function addLandmarkDetails(
  batch: TriBatch,
  building: FidenzaBuilding
): void {
  const landmark = building.landmark;
  if (!landmark) return;

  if (['oratorio', 'santamaria'].includes(landmark)) {
    const top = building.h + 2.4;
    batch.box(0.12, 1.5, 0.12, building.x, top, building.z, 0x4a4035);
    batch.box(0.1, 0.1, 0.9, building.x, top + 0.3, building.z, 0x4a4035);
  }
}

/* -------------------------------------------------------------------- signs */

function addStreetSigns(scene: THREE.Scene, batch: TriBatch): void {
  for (const label of STREET_LABELS) {
    const sign = makeSign(label.name, 2.6, 0.56, label.x, 3.1, label.z, 0);
    scene.add(sign);
    batch.box(0.1, 3.1, 0.1, label.x, 1.55, label.z, 0x4b3f31);
    batch.box(0.1, 0.1, 0.7, label.x, 2.95, label.z, 0x4b3f31);
  }
}

function addLandmarkSigns(scene: THREE.Scene, signs: THREE.Mesh[]): void {
  const entries = [
    { text: 'DUOMO DI SAN DONNINO', x: -294.2, y: 3.9, z: 9.2, ry: -Math.PI / 2, w: 3.8 },
    { text: 'TEATRO MAGNANI', x: -72.2, y: 4.5, z: 86.2, ry: 0.98, w: 3.8 },
    { text: 'PALAZZO COMUNALE', x: -19.2, y: 4.6, z: 44.8, ry: 2.76, w: 4.0 },
    { text: 'PORTA SAN DONNINO', x: -305.2, y: 4.8, z: -42.5, ry: -0.35, w: 3.8 },
    { text: 'STAZIONE DI FIDENZA', x: 172.5, y: 4.9, z: -116.5, ry: -0.35, w: 4.2 },
    { text: 'CHIESA DI SAN PIETRO', x: -256.8, y: 4.0, z: 189.2, ry: 2.42, w: 3.8 },
    { text: 'PIAZZA GARIBALDI', x: -13.4, y: 3.1, z: 22.0, ry: 0, w: 3.8 },
    { text: 'SANTUARIO GRAN MADRE', x: 420.6, y: 5.2, z: 121.6, ry: 2.8, w: 4.2 },
    { text: 'MUSEO MUSINI', x: 379.6, y: 6.2, z: 190.5, ry: 0, w: 3.4 },
    { text: 'CAFFÈ NUOVO', x: -34.2, y: 3.7, z: 26.1, ry: 1.16, w: 3.2 },
    { text: 'PASTICCERIA MADELEINE', x: 139.8, y: 3.7, z: 71.7, ry: -0.43, w: 4.4 },
    { text: 'BAR CAVOUR', x: -96.2, y: 3.7, z: -25.1, ry: -0.35, w: 3.0 },
    { text: 'SAN LAZZARO', x: 560, y: 4.0, z: 148, ry: 0, w: 3.2 },
    { text: 'PARCO VITTORIO VENETO', x: -234, y: 3.0, z: 600, ry: 0, w: 4.4 },
    { text: 'PARCO DELLA PACE', x: 278, y: 3.0, z: 784, ry: 0, w: 4.0 },
    { text: 'COREA', x: 600, y: 3.0, z: 866, ry: 0, w: 2.8 },
    { text: 'LUCE', x: -800, y: 3.4, z: 240, ry: Math.PI, w: 2.4 },
    { text: 'SAN PAOLO', x: -694, y: 4.2, z: 374, ry: Math.PI, w: 3.2 },
    { text: "SANT'ANTONIO", x: -676, y: 4.2, z: -224, ry: Math.PI, w: 3.6 },
    { text: 'LA LUCE', x: -620, y: 3.2, z: -162, ry: Math.PI, w: 2.8 },
    { text: 'LE AZALEE', x: 900, y: 3.2, z: 403, ry: 0, w: 3.0 },
    { text: 'CENTRO', x: 954, y: 6.4, z: 850, ry: -Math.PI / 2, w: 4.2 },
    { text: 'PARCO DELLE AZALEE', x: 900, y: 3.0, z: 758, ry: 0, w: 4.6 },
    { text: 'SKATEPARK', x: 1045, y: 3.0, z: 650, ry: 0, w: 3.2 },
    { text: 'AERMACCHI MB-326', x: 978, y: 3.4, z: 650, ry: 0, w: 4.8 },
    { text: 'CIGALA', x: 1053, y: 3.4, z: 1016, ry: 0, w: 3.0 },
    { text: 'STADIO BALLOTTA', x: -362, y: 3.4, z: 1122, ry: 0, w: 4.8 },
    { text: 'CENTRO BALLOTTA', x: -610, y: 3.2, z: 1176, ry: 0, w: 4.4 },
    { text: 'PALAPRATIZZOLI', x: -502, y: 3.2, z: 1306, ry: Math.PI / 2, w: 5.6 },
    { text: 'PISCINA', x: -466, y: 3.0, z: 1292, ry: -Math.PI / 2, w: 3.2 },
    { text: 'PIAZZA LA PIRA', x: 261, y: 3.2, z: 1186, ry: 0, w: 4.2 },
    { text: 'GIARDINO DI CHARLIE', x: 46, y: 3.0, z: 1165, ry: 0, w: 5.2 },
    { text: 'ISTITUTO AGRARIO', x: -5, y: 4.0, z: -292, ry: 0, w: 5.2 },
    { text: 'SCALO', x: -350, y: 3.2, z: -408, ry: 0, w: 3.2 },
    { text: 'PARCO NORD', x: 0, y: 3.0, z: -500, ry: 0, w: 3.2 },
    { text: 'SACRO CUORE', x: -648, y: 4.4, z: 874, ry: 0, w: 3.4 },
    { text: 'PARCO DEGLI OLMI', x: -870, y: 3.0, z: 920, ry: 0, w: 4.6 },
    { text: 'SANTA MARIA', x: 108, y: 3.8, z: 28, ry: 0, w: 3.2 },
    { text: 'SAN MICHELE', x: 359, y: 3.8, z: 135, ry: 0, w: 3.4 },
    { text: 'PARCO DE GASPERI', x: 30, y: 3.0, z: 860, ry: 0, w: 4.4 },
    { text: 'PARCOBALENO', x: -451, y: 3.0, z: 930, ry: 0, w: 3.6 },
    { text: 'TAVERNA DEL PELLEGRINO', x: 76.6, y: 3.7, z: 104, ry: -Math.PI / 2, w: 4.8 },
    { text: 'BAR DIANA', x: 37.4, y: 3.7, z: 177, ry: Math.PI / 2, w: 3.0 }
  ];
  for (const entry of entries) {
    const sign = makeSign(entry.text, entry.w, 0.6, entry.x, entry.y, entry.z, entry.ry);
    const material = sign.material as THREE.MeshBasicMaterial;
    material.side = THREE.FrontSide;
    scene.add(sign);
    const back = sign.clone();
    back.rotation.y = entry.ry + Math.PI;
    scene.add(back);
    signs.push(sign);
  }
}

function makeSign(
  text: string,
  width: number,
  height: number,
  x: number,
  y: number,
  z: number,
  ry: number
): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((canvas.width * height) / width);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f6edd8';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#3b3126';
    ctx.lineWidth = 7;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
    ctx.fillStyle = '#3b3126';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const size = Math.min(72, Math.floor((canvas.width / Math.max(8, text.length)) * 1.25));
    ctx.font = `600 ${size}px Georgia, "Times New Roman", serif`;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  return mesh;
}

function addChurchTower(batch: TriBatch, building: FidenzaBuilding, stone: number): void {
  const box = boundsOf(building.poly);
  const height = building.h;
  const towerX = box.minX + 2.1;
  const towerZ = box.minZ + 2.1;
  batch.box(2.2, height + 2.6, 2.2, towerX, (height + 2.6) / 2, towerZ, stone);
  batch.box(2.5, 0.3, 2.5, towerX, height + 2.8, towerZ, STONE_DARK);
  batch.tri(towerX - 1.2, height + 2.95, towerZ - 1.2, towerX + 1.2, height + 2.95, towerZ - 1.2, towerX, height + 4.5, towerZ, 0x7b7a70);
  batch.tri(towerX + 1.2, height + 2.95, towerZ - 1.2, towerX + 1.2, height + 2.95, towerZ + 1.2, towerX, height + 4.5, towerZ, 0x7b7a70);
  batch.tri(towerX + 1.2, height + 2.95, towerZ + 1.2, towerX - 1.2, height + 2.95, towerZ + 1.2, towerX, height + 4.5, towerZ, 0x7b7a70);
  batch.tri(towerX - 1.2, height + 2.95, towerZ + 1.2, towerX - 1.2, height + 2.95, towerZ - 1.2, towerX, height + 4.5, towerZ, 0x7b7a70);
  batch.box(0.1, 1.6, 0.1, towerX, height + 5.3, towerZ, 0x4a4035);
  batch.box(0.8, 0.1, 0.1, towerX, height + 5.7, towerZ, 0x4a4035);
}

function addCentroCommerciale(batch: TriBatch, building: FidenzaBuilding): void {
  const box = boundsOf(building.poly);
  const z = building.z;
  const west = box.minX;
  batch.box(8, 0.35, 5, west - 2.0, 5.0, z, 0xd8c7a5);
  batch.box(0.35, 4.2, 7.8, west - 0.9, 2.3, z, 0x9bbfc5);
  for (const offset of [-3.9, -2.6, -1.3, 0, 1.3, 2.6, 3.9]) {
    batch.box(0.12, 4.4, 0.12, west - 1.14, 2.3, z + offset, 0x35474d);
  }
  batch.box(0.16, 0.18, 8.0, west - 1.14, 4.48, z, 0x35474d);
  batch.box(0.16, 0.18, 8.0, west - 1.14, 0.14, z, 0x35474d);
  batch.box(0.2, 2.2, 2.4, west - 1.17, 1.1, z, 0x2b3a3e);
  batch.box(0.2, 0.8, 9.4, west - 0.1, 4.9, z, 0xf1e6d0);
  for (const offset of [-42, -28, 28, 42]) {
    batch.box(0.14, 2.6, 3.4, west - 0.05, 2.2, z + offset, 0x3b4b50);
  }
  for (let offset = -42; offset <= 42; offset += 10) {
    batch.box(0.12, 1.7, 3.0, west - 0.05, 6.7, z + offset, 0x3b4b50);
  }
  batch.box(2.5, 0.16, 1.2, west - 1.4, 0.12, z, 0xb7aa91);
  batch.box(Math.min(42, box.maxX - box.minX - 12), 0.16, 6, building.x + 6, building.h + 0.74, z + 18, 0x7fa9b3);
}

function addMuseo(batch: TriBatch): void {
  const x = 379.6;
  const z = 185.9;
  batch.box(11.2, 5.4, 8.8, x, 2.7, z, 0xe0d0b4);
  batch.box(10.6, 0.3, 8.2, x, 5.5, z, 0xb5684a);
  batch.box(11.8, 0.22, 9.4, x, 5.7, z, 0xd8c7a5);
  for (const offset of [-4.1, 0, 4.1]) {
    batch.box(0.35, 4.1, 0.35, x - 5.75, 2.05, z + offset, 0xc9b99e);
  }
  batch.box(1.5, 0.18, 3.6, x - 6.1, 0.12, z, STONE_DARK);
  batch.box(2.6, 0.08, 0.45, x - 5.75, 3.8, z, 0x3b3126);
}

/* ------------------------------------------------------------- small utils */

function generateLamps(collision: CollisionWorld): Array<{ x: number; z: number }> {
  const lamps: Array<{ x: number; z: number }> = [];
  const seen = new Set<string>();
  for (const road of FIDENZA.roads) {
    if (!['primary', 'secondary', 'tertiary', 'pedestrian', 'residential'].includes(road.kind)) continue;
    if (road.kind === 'residential' && road.name === '') continue;
    const count = road.pts.length / 2;
    for (let i = 0; i < count - 1; i++) {
      const ax = road.pts[i * 2];
      const az = road.pts[i * 2 + 1];
      const bx = road.pts[i * 2 + 2];
      const bz = road.pts[i * 2 + 3];
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 24) continue;
      const mx = (ax + bx) / 2;
      const mz = (az + bz) / 2;
      const centre = mx >= -360 && mx <= 290 && mz >= -230 && mz <= 235;
      const east = mx >= 780 && mx <= 1380 && mz >= -280 && mz <= 1110;
      const south = mx >= -700 && mx <= 420 && mz >= 1050 && mz <= 1390;
      const north = mx >= -800 && mx <= 400 && mz >= -590 && mz <= -250;
      if (!centre && !east && !south && !north) continue;
      const nx = (bz - az) / length;
      const nz = -(bx - ax) / length;
      const x = Math.round((mx + nx * (road.w / 2 + 1.6)) * 2) / 2;
      const z = Math.round((mz + nz * (road.w / 2 + 1.6)) * 2) / 2;
      const key = `${x},${z}`;
      if (seen.has(key)) continue;
      if (!collision.isFree(x, z, 0.45)) continue;
      if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < 28) continue;
      seen.add(key);
      lamps.push({ x, z });
      if (lamps.length >= 48) return lamps;
    }
  }
  return lamps;
}

function hashOf(id: string, seed: number): number {
  let hash = seed;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return hash;
}

/* The historic centre: around the Duomo and around Piazza Garibaldi. */
function isCentral(building: FidenzaBuilding): boolean {
  return Math.hypot(building.x + 280, building.z - 5) < 170 || Math.hypot(building.x - 15, building.z + 21) < 140;
}

/* Outward offset of a polygon ring (mitred, clamped at sharp corners). */
function offsetRing(pts: number[], d: number): number[] {
  const count = pts.length / 2;
  const sign = signedArea(pts) > 0 ? 1 : -1;
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const p = (i - 1 + count) % count;
    const n = (i + 1) % count;
    const e1x = pts[i * 2] - pts[p * 2];
    const e1z = pts[i * 2 + 1] - pts[p * 2 + 1];
    const e2x = pts[n * 2] - pts[i * 2];
    const e2z = pts[n * 2 + 1] - pts[i * 2 + 1];
    const l1 = Math.hypot(e1x, e1z) || 1;
    const l2 = Math.hypot(e2x, e2z) || 1;
    const n1x = (sign * e1z) / l1;
    const n1z = (-sign * e1x) / l1;
    const n2x = (sign * e2z) / l2;
    const n2z = (-sign * e2x) / l2;
    let mx = n1x + n2x;
    let mz = n1z + n2z;
    const ml = Math.hypot(mx, mz);
    if (ml < 1e-6) {
      mx = n1x;
      mz = n1z;
    } else {
      mx /= ml;
      mz /= ml;
    }
    const len = Math.min(d * 2.5, d / Math.max(0.35, mx * n1x + mz * n1z));
    out.push(pts[i * 2] + mx * len, pts[i * 2 + 1] + mz * len);
  }
  return out;
}

/** Like quadUp, with the visible side facing down (eave undersides). */
function quadDown(
  batch: TriBatch,
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number,
  dx: number, dy: number, dz: number,
  color: number
): void {
  const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
  if (ny < 0) batch.quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, color);
  else batch.quad(ax, ay, az, dx, dy, dz, cx, cy, cz, bx, by, bz, color);
}

function wallColor(building: FidenzaBuilding): number {
  if (building.kind === 'church') return 0xf3ead8;
  if (building.kind === 'industrial' || building.kind === 'garage') return 0xc9bda9;
  const hash = hashOf(building.id, 0);
  if (isCentral(building)) return HISTORIC_WALLS[hash % HISTORIC_WALLS.length];
  return WALLS[hash % WALLS.length];
}

const HSL = { h: 0, s: 0, l: 0 };
function roofColor(building: FidenzaBuilding): number {
  if (building.roof !== undefined) {
    /* The aerial photo is hazy: lift the saturation a little so the real
       colour still sits in the golden-hour palette. */
    const color = new THREE.Color(building.roof);
    color.getHSL(HSL);
    color.setHSL(HSL.h, Math.min(1, HSL.s * 1.7 + 0.08), THREE.MathUtils.clamp(HSL.l * 0.86, 0.18, 0.58));
    return color.getHex();
  }
  let hash = 0;
  for (let i = 0; i < building.id.length; i++) hash = (hash * 17 + building.id.charCodeAt(i)) >>> 0;
  return ROOFS[hash % ROOFS.length];
}

function shade(color: number, amount: number): number {
  const c = new THREE.Color(color);
  c.offsetHSL(0, 0, amount);
  return c.getHex();
}

function boundsOf(pts: number[]): { minX: number; maxX: number; minZ: number; maxZ: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i];
    const z = pts[i + 1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, maxX, minZ, maxZ };
}

function centroid(pts: number[]): { x: number; z: number } {
  let x = 0;
  let z = 0;
  const count = pts.length / 2;
  for (let i = 0; i < count; i++) {
    x += pts[i * 2];
    z += pts[i * 2 + 1];
  }
  return { x: x / count, z: z / count };
}


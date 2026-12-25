import { SQUARE_BARS, SQUARE_BAR_BY_ID, type SquareBar } from '../data/squareBars';
import { detachCathedralRoom, installCathedral, releaseCathedral, updateCathedral } from './CathedralAssets';
import type { RenderQuality } from '../rendering/RenderProfiles';
import { catalogById, catalogProps, type PropId, type CatalogInteriorId } from '../data/interiorCatalog';
import { interiorProp } from './interiorProps';
import { buildApartment } from './home';
import { pinnedPhoto } from '../data/photo';
import type { GameState } from '../core/GameState';
import type { VehicleActor } from './vehicles';
import * as THREE from 'three';
import { shopRooms } from '../data/shops';
import { cabinets } from '../gameplay/MinigameSystem';
import { loadPhotos } from '../data/photo';
import { CollisionWorld, type Collider } from '../data/colliders';
import {
  INTERIOR_ACTIVITIES,
  INTERIORS,
  type InteriorId,
  type InteriorSpec
} from '../data/interiors';
import { TriBatch, staticMaterial } from './batch';
import { createPerson } from './person';

export interface InteriorRuntime {
  spec: InteriorSpec;
  group: THREE.Group;
  colliders: CollisionWorld;
  markers: THREE.Mesh[];
}

export interface InteriorWorld {
  rooms: Record<InteriorId, InteriorRuntime>;
  show(id: InteriorId): void;
  hideAll(): void;
  syncHome(state: GameState, vehicles: VehicleActor[]): void;
  petCat(time: number): void;
  activateCatalog(id: InteriorId): void;
  update(time: number, quality?: RenderQuality, position?: { x: number; z: number }): void;
  applyBlenderHeroProps(cloneHero: (name: string) => THREE.Object3D | null): void;
}

const FLOOR: Record<InteriorId, number> = {
  ...Object.fromEntries([...catalogById].map(([id, room]) => [id, room.palette[0]])) as Record<CatalogInteriorId, number>,
  scarlet: 0xb48461, incontro: 0xb48461, virgy: 0xb48461, palta: 0xb48461, giacomazzi: 0xb48461,
  salone: 0xb5987d, boutique: 0xa57b63,
  arcade: 0x332a45,
  casa: 0x76563b,
  museo: 0x76563b,
  centro: 0xcfc2aa,
  stazione: 0xb8afa0,
  pala: 0xb98f62,
  piscina: 0xb8c2bd,
  teatro: 0x6b3f35,
  comunale: 0xd6cbb4,
  taverna: 0x6b4a32,
  bar: 0xd8cbb2,
  duomo: 0xa29078, cripta: 0x9c8970,
  granmadre: 0xc9bea6,
  sanpietro: 0xbcae95,
  caffenuovo: 0xd8ccb4,
  madeleine: 0xe7dcc6,
  barcavour: 0x7d654d,
  ...Object.fromEntries(SQUARE_BARS.map(bar => [bar.id, bar.floor])) as Record<SquareBar['id'], number>
};

const WALL: Record<InteriorId, number> = {
  ...Object.fromEntries([...catalogById].map(([id, room]) => [id, room.palette[1]])) as Record<CatalogInteriorId, number>,
  scarlet: 0xe5d6b7, incontro: 0xe5d6b7, virgy: 0xe5d6b7, palta: 0xe5d6b7, giacomazzi: 0xe5d6b7,
  salone: 0xd8e5d7, boutique: 0xe9d2b6,
  arcade: 0x554263,
  casa: 0xe7d8bd,
  museo: 0xe7d8bd,
  centro: 0xe8d7bb,
  stazione: 0xe1d3b8,
  pala: 0xe3d6c0,
  piscina: 0xdce5e2,
  teatro: 0xe7d2b8,
  comunale: 0xe9ddc4,
  taverna: 0xd8c4a3,
  bar: 0xe8d8bd,
  duomo: 0xd5be9b, cripta: 0xb69b77,
  granmadre: 0xefe5d2,
  sanpietro: 0xebdec4,
  caffenuovo: 0xe7d8bc,
  madeleine: 0xe4eadc,
  barcavour: 0xc58662,
  ...Object.fromEntries(SQUARE_BARS.map(bar => [bar.id, bar.wall])) as Record<SquareBar['id'], number>
};

const CEILING: Record<InteriorId, number> = {
  ...Object.fromEntries([...catalogById].map(([id, room]) => [id, room.palette[2]])) as Record<CatalogInteriorId, number>,
  scarlet: 0xffedcd, incontro: 0xffedcd, virgy: 0xffedcd, palta: 0xffedcd, giacomazzi: 0xffedcd,
  salone: 0xf3edda, boutique: 0xf5e7d2,
  arcade: 0x322538,
  casa: 0xf0e4ce,
  museo: 0xf0e4ce,
  centro: 0xf3e8d4,
  stazione: 0xeee3d0,
  pala: 0xf0e6d4,
  piscina: 0xeef3ee,
  teatro: 0xf3e4cf,
  comunale: 0xf4e9d6,
  taverna: 0xd9c5a6,
  bar: 0xf2e6d2,
  duomo: 0xb9a587, cripta: 0xa99070,
  granmadre: 0xf5eddc,
  sanpietro: 0xf2e7d2,
  caffenuovo: 0xf4e8d2,
  madeleine: 0xf8f3e7,
  barcavour: 0xe2d2ba,
  ...Object.fromEntries(SQUARE_BARS.map(bar => [bar.id, bar.ceiling])) as Record<SquareBar['id'], number>
};

export function createInteriors(scene: THREE.Scene): InteriorWorld {
  const rooms = {} as Record<InteriorId, InteriorRuntime>;
  const built = new Map<InteriorId, InteriorRuntime>();
  type HeroPlacement = { name: string; x: number; y: number; z: number; rotation: number; scale: number };
  const heroPlacements = new Map<InteriorId, HeroPlacement[]>();
  let heroFactory: ((name: string) => THREE.Object3D | null) | null = null;
  function mountHero(room: InteriorRuntime, placement: HeroPlacement) {
    const obj = heroFactory?.(placement.name);
    if (!obj) return;
    obj.position.set(placement.x, placement.y, placement.z);
    obj.rotation.y = placement.rotation;
    obj.scale.setScalar(placement.scale);
    room.group.add(obj);
  }
  // Build each interior on first entry. The city owns only lightweight
  // descriptors until a room is actually requested.
  for (const spec of INTERIORS) {
    Object.defineProperty(rooms, spec.id, { enumerable: true, get() {
      let room = built.get(spec.id);
      if (!room) {
        room = buildRoom(scene, spec);
        built.set(spec.id, room);
        for (const placement of heroPlacements.get(spec.id) ?? []) mountHero(room, placement);
      }
      return room;
    }});
  }
  const cathedralRooms = () => [...built.entries()]
    .filter(([id]) => id === 'duomo' || id === 'cripta').map(([, room]) => room);
  let activeId: InteriorId | null = null;
  let lastTime = 0;
  let pulse: { id: InteriorId; start: number } | null = null;
  const wallPhotos = new THREE.Group();
  const printGeometry = new THREE.PlaneGeometry(1.48, 0.96);
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.03, 2.25),
    new THREE.MeshStandardMaterial({ color: 0xac5941 })
  );
  rug.position.set(5500, 0.14, 0.3);
  rooms.casa.group.add(wallPhotos, rug);

  const apartment = buildApartment(rooms.casa);
  function refreshWallPhotos(state: GameState): void {
    for (const child of [...wallPhotos.children]) {
      const print = child as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
      print.material.map?.dispose();
      print.material.dispose();
      wallPhotos.remove(print);
    }
    const loader = new THREE.TextureLoader();
    const photos = loadPhotos();
    const order = state.life.home.prints;
    const chosen = order.length ? order.flatMap(id=>photos.filter(p=>p.spotId===id)) : photos;
    const pinned = pinnedPhoto();
    const images = [...(pinned ? [pinned] : []), ...chosen.map(p=>p.image)];
    images.slice(0,6).forEach((image, index) => {
      const texture = loader.load(image, loaded => {
        const aspect = loaded.image.width / loaded.image.height;
        const frame = 1.48 / 0.96;
        if (aspect > frame) loaded.repeat.x = frame / aspect;
        else loaded.repeat.y = aspect / frame;
        loaded.offset.set((1-loaded.repeat.x)/2, (1-loaded.repeat.y)/2);
      });
      texture.colorSpace = THREE.SRGBColorSpace;
      const print = new THREE.Mesh(printGeometry, new THREE.MeshBasicMaterial({ map: texture }));
      print.position.set(5500 + (index % 3 - 1) * 1.8, index < 3 ? 2.5 : 1.32, -4.68);
      wallPhotos.add(print);
    });
  }

  return {
    rooms,
    petCat(time) { apartment.pet(time); },
    activateCatalog(id) { pulse = { id, start: lastTime }; },
    syncHome(state, vehicles) {
      const blue = state.life.blueRug;
      apartment.sync(state, vehicles);
      refreshWallPhotos(state);
      rug.material.color.setHex(blue ? 0x4d7182 : 0xac5941);
    },
    show(id: InteriorId): void {
      const previous = activeId;
      activeId = id;
      if ((previous === 'duomo' || previous === 'cripta') && previous !== id) detachCathedralRoom(rooms[previous]);
      if (id === 'duomo' || id === 'cripta') void installCathedral(rooms[id], id);
      else if (previous === 'duomo' || previous === 'cripta') releaseCathedral(cathedralRooms());
      for (const [roomId, room] of built) room.group.visible = roomId === id;
      rooms[id].group.visible = true;
    },
    hideAll(): void {
      if (activeId === 'duomo' || activeId === 'cripta') releaseCathedral(cathedralRooms());
      activeId = null;
      for (const room of built.values()) room.group.visible = false;
    },
    update(time: number, quality: RenderQuality = 'normal', position?: { x: number; z: number }): void {
      lastTime = time;
      if (!activeId) return;
      if (pulse?.id === activeId) {
        const effect = rooms[activeId].group.getObjectByName('catalog-effect') as THREE.PointLight | undefined;
        const exhibit = rooms[activeId].group.getObjectByName('catalog-exhibit');
        const elapsed = time - pulse.start;
        if (effect) effect.intensity = elapsed < 4 ? 12 * Math.sin(Math.PI * Math.max(0, elapsed) / 4) : 0;
        if (exhibit) exhibit.rotation.y = elapsed < 4 ? Math.sin(elapsed * 5) * 0.035 * (1 - elapsed / 4) : 0;
        if (elapsed >= 4) pulse = null;
      }
      if (activeId === 'casa') apartment.tick(time);
      if ((activeId === 'duomo' || activeId === 'cripta') && position) {
        const room = rooms[activeId];
        updateCathedral(room, activeId, quality, Math.hypot(position.x-room.spec.room.x, position.z-room.spec.room.z));
      }
      const room = rooms[activeId];
      for (const marker of room.markers) {
        const pulse = 1 + Math.sin(time * 3.1) * 0.08;
        marker.scale.set(pulse, 1, pulse);
        const mat = marker.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.55 + Math.sin(time * 3.1) * 0.22;
      }
    },
    applyBlenderHeroProps(cloneHero: (name: string) => THREE.Object3D | null): void {
      heroFactory = cloneHero;
      heroPlacements.clear();
      const mount = (id: InteriorId, name: string, x: number, y: number, z: number, rotation = 0, scale = 1) => {
        const placement = { name, x, y, z, rotation, scale };
        const list = heroPlacements.get(id) ?? [];
        list.push(placement); heroPlacements.set(id, list);
        const room = built.get(id);
        if (room) mountHero(room, placement);
      };

      /* Bars & cafés: vintage Italian brass espresso machines & glass pastry vitrines */
      for (const shop of shopRooms) {
        const prop = shop.id === 'giacomazzi' ? 'PastryCase' : 'EspressoMachine';
        mount(shop.id, prop, shop.roomX - 2.3, prop === 'PastryCase' ? 0.12 : 1.18, -4.4);
      }
      mount('caffenuovo', 'EspressoMachine', 5200 - 2.2, 1.18, -4.4, 0, 1.05);
      mount('caffenuovo', 'PastryCase', 5200 + 3.4, 0.12, -4.4, 0, 1.0);
      mount('caffenuovo', 'Chandelier', 5200, 3.05, 0.4, 0, 0.72);

      mount('madeleine', 'EspressoMachine', 5300 - 3.2, 1.18, -4.4, 0, 1.05);
      mount('madeleine', 'PastryCase', 5300 + 1.2, 0.12, -4.4, 0, 1.0);
      mount('madeleine', 'PastryCase', 5300 + 3.5, 0.12, -4.4, 0, 1.0);

      mount('barcavour', 'EspressoMachine', 5400 - 2.2, 1.18, -4.4, 0, 1.05);
      mount('barcavour', 'PastryCase', 5400 + 3.4, 0.12, -4.4, 0, 0.96);

      mount('dolcevita', 'EspressoMachine', 6200 - 3.2, 1.18, -4.4, 0, 1.05);
      mount('dolcevita', 'PastryCase', 6200 + 1.2, 0.12, -4.4, 0, 1.0);
      mount('dolcevita', 'PastryCase', 6200 + 3.5, 0.12, -4.4, 0, 1.0);
      mount('dolcevita', 'Chandelier', 6200, 3.05, 0.4, 0, 0.6);

      mount('lastrega', 'EspressoMachine', 6300 - 2.2, 1.18, -4.4, 0, 1.05);
      mount('lastrega', 'Chandelier', 6300, 3.05, 0.4, 0, 0.55);

      for (const id of ['obelisco', 'meridiana'] as const) {
        const rx = SQUARE_BAR_BY_ID.get(id)!.roomX;
        mount(id, 'EspressoMachine', rx - 2.2, 1.18, -4.4, 0, 1.05);
        mount(id, 'PastryCase', rx + 3.4, 0.12, -4.4, 0, 1.0);
      }

      mount('bar', 'EspressoMachine', 4800 - 2.2, 1.18, -4.6, 0, 1.05);
      mount('bar', 'PastryCase', 4800 + 3.4, 0.12, -4.6, 0, 1.0);

      mount('taverna', 'EspressoMachine', 4700 + 9.1, 1.18, -1.8, -Math.PI / 2, 1.0);
      mount('stazione', 'EspressoMachine', 4200 + 11.0, 1.26, -2.0, -Math.PI / 2, 1.0);

      /* Churches & historic halls: carved high altars & crystal chandeliers */
      mount('granmadre', 'ChurchAltar', 5000, 0.48, -10.6, 0, 1.12);
      mount('granmadre', 'Chandelier', 5000, 7.6, 0, 0, 1.25);

      mount('sanpietro', 'ChurchAltar', 5100, 0.4, -8.2, 0, 1.0);
      mount('sanpietro', 'Chandelier', 5100, 6.2, 0, 0, 0.95);

      mount('teatro', 'Chandelier', 4500, 6.55, 0.5, 0, 1.38);
      mount('comunale', 'Chandelier', 4600, 5.15, -1.0, 0, 1.08);
    }
  };
}

function buildRoom(scene: THREE.Scene, spec: InteriorSpec): InteriorRuntime {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  const batch = new TriBatch();
  const colliders: Collider[] = [];
  const markers: THREE.Mesh[] = [];
  const cx = spec.room.x;
  const cz = spec.room.z;
  const w = spec.room.w;
  const d = spec.room.d;
  const h = spec.room.h;
  const wallColor = WALL[spec.id];
  const floorColor = FLOOR[spec.id];
  const ceilingColor = CEILING[spec.id];

  const box = (
    width: number,
    height: number,
    depth: number,
    x: number,
    y: number,
    z: number,
    color: number,
    collide = false,
    ry = 0
  ): void => {
    batch.box(width, height, depth, x, y, z, color, ry);
    if (collide) {
      colliders.push({ kind: 'box', x, z, hw: width / 2, hd: depth / 2 });
    }
  };

  const wall = (
    width: number,
    height: number,
    depth: number,
    x: number,
    z: number,
    color: number
  ): void => {
    box(width, height, depth, x, height / 2, z, color, true);
  };

  /* Shell */
  batch.box(w, 0.12, d, cx, spec.id === 'duomo' || spec.id === 'cripta' ? -0.06 : 0.06, cz, floorColor);
  batch.box(w, 0.14, d, cx, h, cz, ceilingColor);
  wall(w, h, 0.3, cx, cz - d / 2, wallColor);
  wall(0.3, h, d, cx - w / 2, cz, wallColor);
  wall(0.3, h, d, cx + w / 2, cz, wallColor);

  const doorWidth = 2.4;
  const doorHeight = 2.8;
  const doorX = spec.id === 'casa' ? 5500 : cx;
  const left = doorX - doorWidth / 2 - (cx - w / 2);
  const right = cx + w / 2 - (doorX + doorWidth / 2);
  wall(left, h, 0.3, doorX - doorWidth / 2 - left / 2, cz + d / 2, wallColor);
  wall(right, h, 0.3, doorX + doorWidth / 2 + right / 2, cz + d / 2, wallColor);
  batch.box(doorWidth, h - doorHeight, 0.3, doorX, doorHeight + (h - doorHeight) / 2, cz + d / 2, wallColor);
  batch.box(doorWidth + 0.5, 0.16, 0.55, doorX, 0.08, cz + d / 2 - 0.5, 0xc9a66f);
  batch.box(0.18, 2.9, 0.18, doorX - doorWidth / 2 - 0.15, 1.45, cz + d / 2, 0x4b3b28);
  batch.box(0.18, 2.9, 0.18, doorX + doorWidth / 2 + 0.15, 1.45, cz + d / 2, 0x4b3b28);
  batch.box(doorWidth + 0.6, 0.18, 0.22, doorX, 2.95, cz + d / 2, 0x4b3b28);

  const shop = shopRooms.find(item => item.id === spec.id);
  const catalog = catalogById.get(spec.id as CatalogInteriorId);
  if (catalog) {
    buildCatalogRoom(group, batch, colliders, catalog, cx, cz);
  } else if (shop) {
    if (shop.id === 'giacomazzi' || shop.id === 'virgy') buildMadeleine(batch, box, colliders, cx, cz, w, d);
    else if (shop.id === 'scarlet') buildBarCavour(batch, box, colliders, cx, cz, w, d);
    else buildCaffeNuovo(batch, box, colliders, cx, cz, w, d);
    batch.box(w - 0.5, 0.5, 0.1, cx, 3.35, cz - d / 2 + 0.25, shop.color);
    for (const side of [-1, 1]) {
      batch.box(0.08, 0.65, d - 0.5, cx + side * (w / 2 - 0.25), 1.5, cz, shop.color);
    }
  } else if (spec.id === 'salone') {
    // Mirrors, work stations and hydraulic chairs.
    for (const dx of [-4, 0, 4]) {
      box(2.35,2.25,0.12,cx+dx,2.05,-4.73,0x765846);
      box(2.08,1.98,0.08,cx+dx,2.05,-4.64,0xaec8c7);
      box(2.5,0.12,0.65,cx+dx,0.98,-4.38,0x8c6449);
      box(0.65,0.12,0.65,cx+dx,0.2,-2.8,0x494744,true);
      box(0.16,0.55,0.16,cx+dx,0.49,-2.8,0x777b79);
      box(0.82,0.2,0.82,cx+dx,0.8,-2.8,0x52766d);
      box(0.82,0.7,0.14,cx+dx,1.1,-3.15,0x52766d);
      for (let i=0;i<3;i++) box(0.13,0.27+i*0.04,0.13,cx+dx-0.8+i*0.2,1.16,-4.3, [0x9a583b,0x537e78,0xcba25f][i]);
    }
  } else if (spec.id === 'boutique') {
    for (const dx of [-4, 0, 4]) {
      box(2.8,0.12,0.8,cx+dx,0.19,-3.75,0x795b47,true);
      box(0.075,1.8,0.075,cx+dx-1.25,1.08,-3.75,0x9c825a);
      box(0.075,1.8,0.075,cx+dx+1.25,1.08,-3.75,0x9c825a);
      box(2.6,0.075,0.075,cx+dx,1.94,-3.75,0x9c825a);
      for (let i=0;i<5;i++) {
        const color = [0x52766d,0xc2553a,0xe5d6b7,0x43556c,0x9c674c][i];
        box(0.36,0.77,0.32,cx+dx-0.95+i*0.46,1.46,-3.75,color);
      }
    }
    box(1.5,2.4,0.15,cx-6.65,1.5,0,0x73513a);
    box(1.28,2.15,0.08,cx-6.54,1.5,0,0xb7d0cd);
    box(1.5,2.7,0.12,cx+5.9,1.4,0.4,0x99523e,true);
  } else if (spec.id === 'arcade') {
    for (let index = 0; index < cabinets.length; index++) {
      const cabinet = cabinets[index];
      const x = cx + (index - 1) * 3.3;
      box(1.45, 1.52, 1.05, x, 0.76, -3.55, 0x221f35, true);
      box(1.5, 0.92, 0.87, x, 1.92, -3.64, 0x2d233e);
      box(1.09, 0.60, 0.04, x, 1.87, -3.18, cabinet.color);
      box(1.38, 0.18, 0.06, x, 2.45, -3.19, cabinet.color);
      box(1.48, 0.16, 0.41, x, 1.19, -2.97, 0x6a496e);
      box(0.10, 0.18, 0.10, x - 0.33, 1.34, -2.97, 0xef628f);
    }
    for (let index = -4; index <= 4; index++) {
      box(0.52, 0.035, 0.52, cx + index * 0.78, 0.14, 0, index % 2 ? 0x8c4a78 : 0x4c6a9c);
    }
  } else if (spec.id === 'casa') {
    box(2.4, 0.55, 2.8, 5500 - 3, 0.28, cz - 2.9, 0x78563e, true);
    box(2.3, 0.19, 2.65, 5500 - 3, 0.65, cz - 2.9, 0x6a8b81);
    box(1.7, 0.16, 0.55, 5500 - 3, 0.82, cz - 3.8, 0xf2e5ce);
    box(2.9, 0.95, 0.65, 5500 + 3, 0.48, cz - 2.6, 0x855b3f, true);
    box(0.75, 0.33, 0.32, 5500 + 3, 1.12, cz - 2.52, 0x402c24);
    box(0.43, 0.16, 0.02, 5500 + 3, 1.13, cz - 2.35, 0xd7b37c);
    wall(.24,h,4.8,5506,-2.5,wallColor);
    wall(.24,h,2.7,5506,3.55,wallColor);
    box(.24,.55,2.3,5506,h-.275,1.05,wallColor);
    for(const [x,z,hw,hd] of [[-5.43,2.54,.4,1],[-2.95,4.42,1.4,.34],[8.9,-2.15,1,1.95],[12,-2.15,.42,1.1],[10,4.25,1.65,.38]]) {
      colliders.push({kind:'box',x:5500+x,z,hw,hd});
    }
  } else if (spec.id === 'museo') buildMuseum(batch, box, cx, cz, w, d);
  else if (spec.id === 'centro') buildCentro(batch, box, cx, cz, d);
  else if (spec.id === 'stazione') buildStazione(batch, box, cx, cz, d, h);
  else if (spec.id === 'pala') buildPala(batch, box, cx, cz, d);
  else if (spec.id === 'piscina') buildPiscina(batch, box, cx, cz);
  else if (spec.id === 'teatro') buildTeatro(batch, box, cx, cz, d);
  else if (spec.id === 'comunale') buildPalazzo(batch, box, cx, cz, w, d);
  else if (spec.id === 'taverna') buildTaverna(batch, box, cx, cz, w, d);
  else if (spec.id === 'bar') buildBar(batch, box, colliders, cx, cz, w, d);
  else if (spec.id === 'duomo' || spec.id === 'cripta') {
    // The fallback remains visible until the dedicated Blender asset has loaded.
    const fallback = new TriBatch();
    const fallbackBox = (bw: number, bh: number, bd: number, x: number, y: number, z: number, c: number) =>
      fallback.box(bw, bh, bd, x, y, z, c);
    if (spec.id === 'duomo') {
      buildDuomo(fallback, fallbackBox, cx, cz, w, d, h);
      for (const x of [-4.25, 4.25]) for (const z of [-20,-12,-4,4,12,20])
        colliders.push({ kind: 'box', x: cx+x, z: cz+z, hw: .85, hd: .85 });
      for (const x of [-2.35, 2.35]) for (const z of [-8,-4,0,4,8,12,16])
        colliders.push({ kind: 'box', x: cx+x, z: cz+z, hw: 1.05, hd: .32 });
      colliders.push({ kind: 'box', x: cx, z: cz-22, hw: 4, hd: 3.5 });
    } else {
      for (const x of [-2.25, 2.25]) for (const z of [-9,-4.5,0,4.5,9]) {
        fallbackBox(.8,2.7,.8,cx+x,1.35,cz+z,0xc3ac88);
        colliders.push({ kind: 'box', x: cx+x, z: cz+z, hw: .45, hd: .45 });
      }
      fallbackBox(3.65,1.6,1.55,cx,.8,cz-9,0xc5ac87);
      colliders.push({ kind: 'box', x: cx, z: cz-9, hw: 1.85, hd: .8 });
    }
    const mesh = fallback.build(staticMaterial());
    if (mesh) { mesh.name = 'cathedral-fallback'; group.add(mesh); }
  }
  else if (spec.id === 'granmadre') buildGranMadre(batch, box, cx, cz, w, d, h);
  else if (spec.id === 'sanpietro') buildSanPietro(batch, box, cx, cz, w, d, h);
  else if (spec.id === 'caffenuovo' || spec.id === 'obelisco' || spec.id === 'meridiana') buildCaffeNuovo(batch, box, colliders, cx, cz, w, d);
  else if (spec.id === 'madeleine' || spec.id === 'dolcevita') buildMadeleine(batch, box, colliders, cx, cz, w, d);
  else buildBarCavour(batch, box, colliders, cx, cz, w, d);

  /* Warm interior lighting tuned to room scale and atmosphere. */
  const isChurch = spec.id === 'duomo' || spec.id === 'granmadre' || spec.id === 'sanpietro';
  const lightIntensity = isChurch ? 26 : 18;
  const lightRange = isChurch ? 28 : 18;
  for (const offset of [-Math.min(8, w * 0.25), Math.min(8, w * 0.25)]) {
    const light = new THREE.PointLight(isChurch ? 0xffd59c : 0xffddb0, lightIntensity, lightRange, 1.8);
    light.position.set(cx + offset, h - 0.9, cz);
    group.add(light);
    if (!isChurch) batch.box(2.2, 0.12, 0.5, cx + offset, h - 0.12, cz, 0xf3e4c0);
  }

  if (spec.id === 'cripta') {
    for (const z of [-8,-2,4,9]) {
      const lamp = new THREE.PointLight(0xffd69a, 13, 9, 1.8);
      lamp.position.set(cx, 2.7, cz+z);
      group.add(lamp);
    }
  } else if (spec.id === 'duomo') {
    for (const z of [-18,-6,6,18]) {
      const lamp = new THREE.PointLight(0xffdfb1, 25, 16, 1.8);
      lamp.position.set(cx, 5, cz+z);
      group.add(lamp);
    }
    const altarLight = new THREE.PointLight(0xffcf88, 30, 26, 1.6);
    altarLight.position.set(cx, 6.2, cz - 22);
    group.add(altarLight);
    const candleGlow = new THREE.PointLight(0xff9c42, 16, 12, 1.9);
    candleGlow.position.set(cx - 6.8, 1.8, cz + 2.5);
    group.add(candleGlow);
  } else if (spec.id === 'granmadre') {
    const domeLight = new THREE.PointLight(0xfff0cf, 34, 28, 1.5);
    domeLight.position.set(cx, h - 0.6, cz - 2.0);
    group.add(domeLight);
  } else if (spec.id === 'sanpietro') {
    const altarLight = new THREE.PointLight(0xffd79b, 24, 20, 1.7);
    altarLight.position.set(cx, 5.2, cz - 7.4);
    group.add(altarLight);
  } else if (spec.id === 'taverna') {
    const fire = new THREE.PointLight(0xff9b4a, 14, 10, 2);
    fire.position.set(cx - 5, 1.5, cz - 6.2);
    group.add(fire);
  } else if (spec.id === 'bar' || spec.id === 'caffenuovo' || spec.id === 'madeleine' || spec.id === 'barcavour' || SQUARE_BAR_BY_ID.has(spec.id as never)) {
    const daylight = new THREE.PointLight(0xffe9c8, 11, 14, 1.8);
    daylight.position.set(cx, 2.8, cz - 3.6);
    group.add(daylight);
  }

  /* Interactive indoor spot markers (glowing warm ring on the floor). */
  for (const act of INTERIOR_ACTIVITIES) {
    if (act.interiorId !== spec.id) continue;
    const ring = new THREE.Mesh(
      act.kind === 'home' ? new THREE.RingGeometry(0.33, 0.39, 24) : new THREE.RingGeometry(0.45, 0.72, 24),
      new THREE.MeshBasicMaterial({
        color: act.kind === 'tasting' ? 0xf2b955 : 0xffdf94,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(act.x, 0.18, act.z);
    group.add(ring);
    markers.push(ring);
  }

  /* Inhabitants keep bars, churches and halls alive. */
  if (spec.id === 'centro') {
    group.add(catalogSign('Indice dei locali', cx, 2.2, cz - 3.3, 0x795b3e));
    for (const x of [-0.9, 0.9]) batch.box(0.06, 1.25, 0.06, cx+x, 1.6, cz-3.3, 0x795b3e);
    const directory = interiorProp('desk');
    directory.position.set(cx, 0.12, cz - 3.15);
    group.add(directory);
    const index = interiorProp('books');
    index.position.set(cx, 0.92, cz - 3.15);
    group.add(index);
    colliders.push({ kind: 'box', x: cx, z: cz - 3.15, hw: 0.65, hd: 0.4 });
  }
  const people = roomPeople(spec.id, cx, cz);
  for (const [look, x, z, rot] of people) {
    const person = createPerson(look);
    person.group.position.set(x, 0.02, z);
    person.group.rotation.y = rot;
    group.add(person.group);
  }

  if (spec.id === 'taverna') {
    const musician = createPerson('citizen1');
    musician.group.position.set(cx - 2.8, 0.02, cz - 5.4);
    musician.group.rotation.y = 0.3;
    const instrument = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x9a5a33, flatShading: true, roughness: 0.8 });
    const darkWood = new THREE.MeshStandardMaterial({ color: 0x593a24, flatShading: true, roughness: 0.8 });
    const guitarBody = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.14), wood);
    guitarBody.position.set(0, 1.05, 0.2);
    const guitarNeck = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.08), darkWood);
    guitarNeck.position.set(0.02, 1.6, 0.2);
    guitarNeck.rotation.z = -0.22;
    const soundHole = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.2, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x3a2b20, flatShading: true, roughness: 0.9 })
    );
    soundHole.position.set(0, 1.02, 0.28);
    instrument.add(guitarBody, guitarNeck, soundHole);
    musician.group.add(instrument);
    group.add(musician.group);
  }

  addItalianDetails(group, batch, colliders, spec.id, cx, cz, w, d, h);
  const mesh = batch.build(staticMaterial());
  if (mesh) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const bounds = {
    minX: cx - w / 2 + 0.55,
    maxX: cx + w / 2 - 0.55,
    minZ: cz - d / 2 + 0.55,
    maxZ: cz + d / 2 - 0.55
  };
  const collidersWorld = new CollisionWorld(colliders, bounds);
  return { spec, group, colliders: collidersWorld, markers };
}

type PersonLookParam = Parameters<typeof createPerson>[0];

function roomPeople(id: InteriorId, cx: number, cz: number): Array<[PersonLookParam, number, number, number]> {
  switch (id) {
    case 'arcade':
    case 'casa':
      return [];
    case 'museo':
      return [
        ['citizen3', cx + 5, cz + 1.8, 2.4],
        ['citizen2', cx - 6, cz + 2.2, -1.4]
      ];
    case 'centro':
      return [
        ['citizen1', cx - 9, cz + 4, 1.4],
        ['citizen2', cx + 8, cz - 3, -0.8],
        ['citizen3', cx - 3, cz - 6, 0.5],
        ['citizen1', cx + 4, cz + 6, 2.2]
      ];
    case 'stazione':
      return [
        ['citizen2', cx - 7, cz + 2, 1.2],
        ['citizen1', cx + 6, cz + 3, -1.8],
        ['sara', cx + 12.6, cz - 2, -1.5]
      ];
    case 'pala':
      return [
        ['citizen1', cx - 4, cz - 2, 1.4],
        ['citizen2', cx + 3, cz - 3, -0.6],
        ['citizen3', cx + 1, cz + 2, 2.5],
        ['citizen1', cx + 9.1, cz + 1, -1.5]
      ];
    case 'piscina':
      return [
        ['citizen2', cx - 8.3, cz - 2, 1.2],
        ['citizen1', cx + 8.3, cz + 2, -1.4],
        ['citizen3', cx - 8.5, cz + 4, 0.5]
      ];
    case 'teatro':
      return [
        ['citizen1', cx - 3, cz - 3.4, 1.2],
        ['citizen2', cx + 3, cz - 3.4, -0.8],
        ['citizen3', cx - 11, cz + 2, 2.4],
        ['citizen1', cx + 11, cz + 5.5, -2.1]
      ];
    case 'comunale':
      return [
        ['citizen2', cx - 9.5, cz + 6.2, 0.2],
        ['citizen1', cx - 3.5, cz - 3.5, 2.6],
        ['citizen3', cx + 7.6, cz - 1.6, -1.2],
        ['citizen1', cx + 10.2, cz + 5.2, 2.0]
      ];
    case 'taverna':
      return [
        ['beppe', cx + 10.2, cz - 1.2, -1.5],
        ['pilgrim', cx - 7, cz - 1.0, 1.4],
        ['citizen3', cx - 6.4, cz + 4.1, -1.8],
        ['citizen2', cx + 7.2, cz - 3.2, -1.2]
      ];
    case 'bar':
      return [
        ['sara', cx - 1.6, cz - 5.6, 0.1],
        ['citizen1', cx - 4.8, cz + 1.2, 1.2],
        ['citizen3', cx + 4.0, cz + 1.4, -0.9]
      ];
    case 'duomo':
      return [
        ['pilgrim', cx - 7.8, cz + 6.6, 0.4],
        ['citizen2', cx + 7.6, cz + 1.0, -0.5],
        ['pilgrim', cx + 7.2, cz - 17, -0.2],
        ['citizen3', cx - 7.2, cz - 5.0, 0.6]
      ];
    case 'granmadre':
      return [
        ['citizen2', cx - 5.5, cz + 3.0, 0.5],
        ['pilgrim', cx + 5.2, cz - 1.5, -0.4],
        ['citizen3', cx - 4.2, cz - 5.0, 0.2]
      ];
    case 'sanpietro':
      return [
        ['citizen2', cx - 4.6, cz + 2.2, 0.4],
        ['citizen1', cx + 4.8, cz - 1.8, -0.6]
      ];
    case 'incontro':
    case 'palta':
    case 'obelisco':
    case 'meridiana':
    case 'caffenuovo':
      return [
        ['beppe', cx - 1.5, cz - 5.6, 0.05],
        ['citizen1', cx - 5.2, cz + 1.4, 1.1],
        ['citizen2', cx + 4.8, cz + 1.8, -1.2],
        ['citizen3', cx + 4.6, cz - 1.6, -1.6]
      ];
    case 'giacomazzi':
    case 'virgy':
    case 'madeleine':
      return [
        ['sara', cx - 2.6, cz - 5.6, 0.15],
        ['citizen2', cx - 5.0, cz + 1.6, 1.0],
        ['citizen3', cx + 5.2, cz + 2.0, -1.3],
        ['citizen1', cx - 4.4, cz - 1.4, 0.7]
      ];
    case 'dolcevita':
      /* Gioia behind the counter; the regulars come and go (DolceVitaLife). */
      return [['sara', cx - 2.6, cz - 5.6, 0.15], ['citizen3', cx + 5.2, cz + 2.0, -1.3]];
    case 'scarlet':
    case 'lastrega':
    case 'barcavour':
      return [
        ['sara', cx - 1.5, cz - 5.6, 0.0],
        ['citizen1', cx - 5.0, cz + 1.8, 1.3],
        ['citizen3', cx + 4.8, cz + 1.5, -1.1],
        ['pilgrim', cx - 4.5, cz - 1.6, 0.8]
      ];
    default: return [];
  }
}

function topDisc(
  batch: TriBatch,
  x: number,
  z: number,
  radius: number,
  segments: number,
  y: number,
  color: number
): void {
  const points: number[] = [];
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    points.push(x + Math.cos(angle) * radius, z + Math.sin(angle) * radius);
  }
  batch.polygonTop(points, y, color);
}

/* =================================================================== NEW ROOMS */

function buildDuomo(
  batch: TriBatch,
  box: (w: number, h: number, d: number, x: number, y: number, z: number, color: number, collide?: boolean) => void,
  cx: number,
  cz: number,
  w: number,
  d: number,
  h: number
): void {
  /* Flagstone nave stripes & crimson central ceremonial carpet */
  for (let iz = -14; iz <= 14; iz += 4) {
    batch.box(w - 1.6, 0.015, 0.25, cx, 0.13, cz + iz, 0x8a7962);
  }
  batch.box(2.6, 0.025, 25.0, cx, 0.14, cz + 1.8, 0x8c3b32);
  batch.box(3.0, 0.02, 25.2, cx, 0.135, cz + 1.8, 0xd4a449);

  /* Twin Romanesque stone colonnades separating the 3 naves */
  for (const side of [-1, 1]) {
    const px = cx + side * 5.6;
    for (const pz of [-8.0, -3.6, 0.8, 5.2, 9.6]) {
      box(0.95, 7.2, 0.95, px, 3.6, cz + pz, 0xcab596, true);
      batch.box(1.3, 0.35, 1.3, px, 0.2, cz + pz, 0xb09b7c);
      batch.box(1.35, 0.42, 1.35, px, 7.2, cz + pz, 0xdfd0b4);
    }
    /* Upper clerestory arcade wall & beams */
    batch.box(0.85, 2.8, 22.0, px, 8.8, cz + 0.8, 0xc9ae89);
    for (let kz = -12; kz <= 12; kz += 4.8) {
      batch.box(w - 1.2, 0.35, 0.45, cx, h - 0.35, cz + kz, 0x5c4128);
    }
  }

  /* Raised presbytery dais & marble balustrade */
  box(14.0, 0.56, 6.2, cx, 0.28, cz - 13.6, 0xccbda2, true);
  batch.box(14.8, 0.28, 1.2, cx, 0.14, cz - 10.2, 0xb8a68a);
  for (const side of [-1, 1]) {
    box(4.6, 0.95, 0.42, cx + side * 4.6, 0.48, cz - 10.4, 0xd8cbb2, true);
  }
  /* Semicircular-inspired apse backing & golden pipe organ */
  batch.box(10.5, 8.8, 0.4, cx, 4.4, cz - d / 2 + 0.35, 0xba9e78);
  batch.box(7.2, 4.2, 0.55, cx, 5.8, cz - d / 2 + 0.6, 0x6a482d);
  for (let i = -9; i <= 9; i++) {
    const pipeH = 3.2 - Math.abs(i) * 0.12;
    batch.box(0.18, pipeH, 0.18, cx + i * 0.34, 6.4 + (3.2 - pipeH) * 0.18, cz - d / 2 + 0.92, 0xd9c28a);
  }

  /* Romanesque wooden pews flanking the central aisle */
  for (const side of [-1, 1]) {
    for (let row = 0; row < 5; row++) {
      const rz = cz - 5.5 + row * 2.6;
      box(2.7, 0.82, 0.65, cx + side * 3.1, 0.41, rz, 0x6a492e, true);
    }
  }

  /* Warm stained-glass lancet windows along east & west walls */
  const glassColors = [0xd99e44, 0xc25b3f, 0x4f7f8a, 0xd4a84b];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const wz = cz - 9 + i * 4.5;
      batch.box(0.16, 3.4, 1.35, cx + side * (w / 2 - 0.24), 5.6, wz, glassColors[i % glassColors.length]);
      batch.box(0.22, 3.65, 1.6, cx + side * (w / 2 - 0.18), 5.6, wz, 0x9b866a);
    }
  }

  /* Votive candle chapel in the left aisle */
  box(2.2, 0.95, 0.9, cx - 8.6, 0.48, cz + 2.5, 0x4b3b2c, true);
  batch.box(2.3, 0.1, 1.0, cx - 8.6, 1.0, cz + 2.5, 0xb88b42);
  for (let c = -3; c <= 3; c++) {
    batch.box(0.08, 0.28, 0.08, cx - 8.6 + c * 0.26, 1.18, cz + 2.5, 0xf7f1e0);
    batch.box(0.06, 0.12, 0.06, cx - 8.6 + c * 0.26, 1.36, cz + 2.5, 0xffbe55);
  }
}

function buildGranMadre(
  batch: TriBatch,
  box: (w: number, h: number, d: number, x: number, y: number, z: number, color: number, collide?: boolean) => void,
  cx: number,
  cz: number,
  w: number,
  d: number,
  h: number
): void {
  /* Checkered Baroque marble nave & central runner */
  batch.box(2.4, 0.025, 20.0, cx, 0.14, cz + 1.0, 0x9a3d34);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const pz = cz - 7.5 + i * 5.0;
      /* Paired Baroque pilasters with gilded capitals */
      box(0.85, h - 1.2, 0.85, cx + side * (w / 2 - 0.65), (h - 1.2) / 2, pz, 0xdfd3bc, true);
      batch.box(1.1, 0.35, 1.1, cx + side * (w / 2 - 0.65), h - 1.35, pz, 0xd8a84b);
      /* Side chapel gilded arch panels */
      if (i < 3) {
        batch.box(0.25, 4.4, 3.1, cx + side * (w / 2 - 0.25), 2.5, pz + 2.5, 0xc9a870);
        batch.box(0.18, 3.6, 2.4, cx + side * (w / 2 - 0.32), 2.5, pz + 2.5, 0x4b5c69);
      }
    }
  }
  /* Octagonal skylight ring evoking the grand brick tiburio overhead */
  topDisc(batch, cx, cz - 2.0, 5.2, 8, h - 0.24, 0xd9a84c);
  topDisc(batch, cx, cz - 2.0, 4.3, 8, h - 0.28, 0xfff3d6);

  /* Raised sanctuary & marble altar backing */
  box(11.0, 0.44, 5.4, cx, 0.22, cz - 10.8, 0xd4c7ad, true);
  batch.box(7.8, 6.2, 0.4, cx, 3.4, cz - d / 2 + 0.35, 0xd8b16a);
  batch.box(5.6, 4.8, 0.25, cx, 3.4, cz - d / 2 + 0.52, 0x3b4f6e);

  /* Wooden pews */
  for (const side of [-1, 1]) {
    for (let row = 0; row < 4; row++) {
      box(3.4, 0.82, 0.65, cx + side * 4.0, 0.41, cz - 3.5 + row * 2.5, 0x6b472d, true);
    }
  }
}

function buildSanPietro(
  batch: TriBatch,
  box: (w: number, h: number, d: number, x: number, y: number, z: number, color: number, collide?: boolean) => void,
  cx: number,
  cz: number,
  w: number,
  d: number,
  h: number
): void {
  batch.box(2.0, 0.025, 15.0, cx, 0.14, cz + 0.8, 0x873c33);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const pz = cz - 6.0 + i * 4.2;
      box(0.75, h - 0.9, 0.75, cx + side * (w / 2 - 0.6), (h - 0.9) / 2, pz, 0xd8c8a8, true);
      batch.box(0.95, 0.32, 0.95, cx + side * (w / 2 - 0.6), h - 1.0, pz, 0xd4a448);
    }
  }
  box(9.6, 0.36, 4.4, cx, 0.18, cz - 8.4, 0xcabca0, true);
  batch.box(6.4, 5.2, 0.35, cx, 3.0, cz - d / 2 + 0.35, 0xc99c58);
  batch.box(4.6, 3.8, 0.2, cx, 3.0, cz - d / 2 + 0.5, 0x6a4337);
  for (const side of [-1, 1]) {
    for (let row = 0; row < 4; row++) {
      box(3.0, 0.8, 0.6, cx + side * 3.6, 0.4, cz - 2.6 + row * 2.3, 0x66452d, true);
    }
  }
  /* Marble baptismal font near the entrance */
  box(1.1, 1.05, 1.1, cx + 6.4, 0.52, cz + 5.6, 0xd8cdb8, true);
  topDisc(batch, cx + 6.4, cz + 5.6, 0.58, 12, 1.08, 0x7da4ad);
}

function buildCafeBistroTables(
  batch: TriBatch,
  box: (w: number, h: number, d: number, x: number, y: number, z: number, color: number, collide?: boolean) => void,
  spots: ReadonlyArray<readonly [number, number]>,
  topColor: number,
  chairColor: number
): void {
  for (const [x, z] of spots) {
    box(0.32, 0.8, 0.32, x, 0.4, z, 0x3b322a, true);
    batch.disc(x, 0.9, z, 0.78, 14, 0xb89763);
    batch.disc(x, 0.92, z, 0.72, 14, topColor);
    for (const [dx, dz] of [
      [-1.12, 0],
      [1.12, 0]
    ]) {
      batch.box(0.46, 0.08, 0.46, x + dx, 0.5, z + dz, chairColor);
      batch.box(0.08, 0.5, 0.08, x + dx, 0.25, z + dz, 0x3b322a);
    }
  }
}

function buildCaffeNuovo(
  batch: TriBatch,
  box: (w: number, h: number, d: number, x: number, y: number, z: number, color: number, collide?: boolean) => void,
  colliders: Collider[],
  cx: number,
  cz: number,
  w: number,
  d: number
): void {
  /* Historic 1949 checkered marble floor & dark walnut wainscot */
  for (let ix = 0; ix < 10; ix++) {
    for (let iz = 0; iz < 8; iz++) {
      batch.box(
        1.5,
        0.02,
        1.5,
        cx - 6.75 + ix * 1.5,
        0.13,
        cz - 5.25 + iz * 1.5,
        (ix + iz) % 2 ? 0xebe0ca : 0x45594f
      );
    }
  }
  /* Walnut wainscoting around walls */
  batch.box(w - 0.5, 1.35, 0.14, cx, 0.72, cz - d / 2 + 0.22, 0x543824);
  batch.box(0.14, 1.35, d - 0.5, cx - w / 2 + 0.22, 0.72, cz, 0x543824);
  batch.box(0.14, 1.35, d - 0.5, cx + w / 2 - 0.22, 0.72, cz, 0x543824);

  /* Long marble & walnut espresso counter + Blender PastryCase slot */
  box(7.4, 1.1, 1.15, cx - 1.5, 0.55, cz - 4.4, 0x573823, true);
  batch.box(7.8, 0.12, 1.38, cx - 1.5, 1.12, cz - 4.4, 0xe8ddc6);
  colliders.push({ kind: 'box', x: cx + 3.4, z: cz - 4.4, hw: 1.0, hd: 0.52 });

  /* Backbar walnut shelves, vintage mirror & bottles */
  batch.box(10.6, 2.2, 0.3, cx, 2.25, cz - 6.65, 0x4b3120);
  batch.box(6.4, 1.4, 0.08, cx - 1.2, 2.45, cz - 6.45, 0xbfd4d8);
  const bottles = [0x9e3b2e, 0xd9a441, 0x4a7b56, 0x7b4c2d, 0x4b6a8a];
  for (let i = 0; i < 14; i++) {
    batch.box(0.12, 0.44, 0.12, cx - 4.6 + (i % 7) * 1.45, 1.45 + Math.floor(i / 7) * 0.55, cz - 6.38, bottles[i % bottles.length]);
  }

  /* Street-facing panoramic café window */
  batch.box(0.12, 2.3, 5.2, cx + w / 2 - 0.18, 2.0, cz + 0.8, 0xa8c8cf);
  batch.box(0.18, 0.14, 5.5, cx + w / 2 - 0.15, 3.15, cz + 0.8, 0x543824);

  buildCafeBistroTables(
    batch,
    box,
    [
      [cx - 5.4, cz + 2.0],
      [cx + 5.0, cz + 2.2],
      [cx - 5.2, cz - 1.4],
      [cx + 5.0, cz - 1.2]
    ],
    0xf2e8d4,
    0x8c3b32
  );
}

function buildMadeleine(
  batch: TriBatch,
  box: (w: number, h: number, d: number, x: number, y: number, z: number, color: number, collide?: boolean) => void,
  colliders: Collider[],
  cx: number,
  cz: number,
  w: number,
  d: number
): void {
  /* Bright travertine patisserie floor with terracotta border */
  batch.box(w - 1.2, 0.02, d - 1.2, cx, 0.13, cz, 0xefe5d2);
  batch.box(w - 3.6, 0.025, d - 3.6, cx, 0.135, cz, 0xe2d3b8);

  /* Espresso counter (left) + double Blender PastryCase vitrines (right) */
  box(5.4, 1.1, 1.15, cx - 2.8, 0.55, cz - 4.4, 0x7e8f77, true);
  batch.box(5.8, 0.12, 1.38, cx - 2.8, 1.12, cz - 4.4, 0xf7f1e3);
  colliders.push({ kind: 'box', x: cx + 1.2, z: cz - 4.4, hw: 1.0, hd: 0.52 });
  colliders.push({ kind: 'box', x: cx + 3.5, z: cz - 4.4, hw: 1.0, hd: 0.52 });

  /* Gold-framed patisserie menu board & cake shelves */
  batch.box(9.8, 2.0, 0.28, cx, 2.2, cz - 6.65, 0xf2ead9);
  batch.box(4.6, 1.3, 0.1, cx, 2.35, cz - 6.45, 0x3b463d);
  batch.box(4.85, 1.48, 0.06, cx, 2.35, cz - 6.5, 0xd8a84b);
  for (let i = 0; i < 6; i++) {
    batch.box(0.45, 0.25, 0.35, cx - 4.2 + i * 1.65, 1.45, cz - 6.42, i % 2 ? 0xe5a4a0 : 0xe0b565);
  }

  /* Bright patisserie windows on both side walls */
  for (const side of [-1, 1]) {
    batch.box(0.12, 2.2, 4.4, cx + side * (w / 2 - 0.18), 1.95, cz + 0.6, 0xb7d6dc);
  }

  buildCafeBistroTables(
    batch,
    box,
    [
      [cx - 5.2, cz + 2.2],
      [cx + 5.2, cz + 2.2],
      [cx - 5.0, cz - 1.2],
      [cx + 5.0, cz - 1.2]
    ],
    0xf8f2e6,
    0x6e856d
  );
}

function buildBarCavour(
  batch: TriBatch,
  box: (w: number, h: number, d: number, x: number, y: number, z: number, color: number, collide?: boolean) => void,
  colliders: Collider[],
  cx: number,
  cz: number,
  w: number,
  d: number
): void {
  /* Warm oak floorboards */
  for (let x = -7; x <= 7; x += 2) {
    batch.box(0.08, 0.015, d - 1.2, cx + x, 0.135, cz, 0x5c4632);
  }

  /* Oak & brass aperitivo counter + Blender snack vitrine slot */
  box(7.4, 1.1, 1.15, cx - 1.5, 0.55, cz - 4.4, 0x4b3322, true);
  batch.box(7.8, 0.12, 1.38, cx - 1.5, 1.12, cz - 4.4, 0xd2b484);
  colliders.push({ kind: 'box', x: cx + 3.4, z: cz - 4.4, hw: 1.0, hd: 0.52 });

  /* Glowing Aperol / Lambrusco bottle shelves against exposed brick */
  batch.box(10.2, 2.1, 0.32, cx, 2.2, cz - 6.65, 0x463020);
  const aperitivo = [0xe86c2c, 0xc2352c, 0x4a7b52, 0xdba83d, 0x733240];
  for (let i = 0; i < 16; i++) {
    batch.box(0.13, 0.48, 0.13, cx - 4.6 + (i % 8) * 1.3, 1.48 + Math.floor(i / 8) * 0.56, cz - 6.38, aperitivo[i % aperitivo.length]);
  }
  /* Hanging warm copper pendant lamps over the counter */
  for (const lx of [-4.2, -1.6, 1.0, 3.4]) {
    batch.box(0.05, 0.85, 0.05, cx + lx, 3.25, cz - 4.4, 0x2f2822);
    batch.box(0.32, 0.24, 0.32, cx + lx, 2.75, cz - 4.4, 0xd88e46);
  }
  /* Side window onto pedestrian Via Cavour */
  batch.box(0.12, 2.1, 4.8, cx - w / 2 + 0.18, 1.9, cz + 0.6, 0x9ec0c8);

  buildCafeBistroTables(
    batch,
    box,
    [
      [cx - 5.2, cz + 2.0],
      [cx + 5.0, cz + 2.0],
      [cx - 5.0, cz - 1.4],
      [cx + 5.0, cz - 1.4]
    ],
    0xc99c62,
    0x6e472d
  );
}

/* =============================================================== EXISTING ROOMS */

function buildPala(
  batch: TriBatch,
  box: (w: number, h: number, d: number, x: number, y: number, z: number, color: number, collide?: boolean) => void,
  cx: number,
  cz: number,
  d: number
): void {
  box(20, 0.03, 12, cx, 0.15, cz, 0xc59b68);
  for (const z of [-5.9, 0, 5.9]) box(19, 0.03, 0.12, cx, 0.17, cz + z, 0xeee7d8);
  for (const x of [-9.9, 0, 9.9]) box(0.12, 0.03, 11.8, cx + x, 0.17, cz, 0xeee7d8);
  topDisc(batch, cx, cz, 1.8, 20, 0.18, 0xc59b68);
  topDisc(batch, cx, cz, 1.75, 20, 0.185, 0xeee7d8);
  for (const side of [-1, 1]) {
    box(0.4, 3.2, 0.4, cx + side * 9.6, 1.6, cz - 5.9, 0x4b4034);
    batch.box(1.8, 1.2, 0.18, cx + side * 8.7, 2.7, cz - 5.9, 0xf1ead7);
    batch.box(0.18, 0.18, 0.18, cx + side * 8.7, 3.3, cz - 5.9, 0xf1ead7);
    box(4.0, 0.8, 10, cx + side * 12, 0.4, cz, 0x8e5b4a);
    box(4.0, 0.7, 10, cx + side * 12, 1.0, cz, 0x9a5a46);
  }
  box(10, 2.6, 0.2, cx, 3.6, cz - d / 2 + 0.3, 0x283033);
  batch.box(8.5, 0.12, 0.05, cx, 4.45, cz - d / 2 + 0.42, 0xe9e4d4);
  batch.box(8.5, 0.12, 0.05, cx, 3.55, cz - d / 2 + 0.42, 0xe9e4d4);
  for (const side of [-1, 1]) {
    batch.box(2.0, 2.4, 0.12, cx + side * 10, 2.2, cz + d / 2 - 0.1, 0x35474d);
  }
  box(3.2, 0.9, 0.7, cx - 12, 0.45, cz - 6.5, 0x79563a, true);
  box(3.2, 0.9, 0.7, cx + 12, 0.45, cz + 6.5, 0x79563a, true);
}

function buildPiscina(
  batch: TriBatch,
  box: (w: number, h: number, d: number, x: number, y: number, z: number, color: number, collide?: boolean) => void,
  cx: number,
  cz: number
): void {
  box(14, 0.12, 7, cx, 0.13, cz, 0x6f9fae, true);
  box(14.8, 0.2, 7.8, cx, 0.08, cz, 0xd8d0bb);
  for (let lane = -3; lane <= 3; lane++) {
    box(0.07, 0.03, 6.6, cx + lane * 1.0, 0.23, cz, 0xeee7d8);
  }
  for (const z of [-2.8, -2.3, 2.8, 3.3]) {
    batch.box(13.5, 0.04, 0.06, cx, 0.2, cz + z, 0xe08b4a);
  }
  for (const x of [-6.8, -4.8, 4.8, 6.8]) {
    box(0.5, 0.5, 0.5, cx + x, 0.28, cz - 3.8, 0xd9a441);
  }
  for (const side of [-1, 1]) {
    box(3.6, 0.5, 9, cx + side * 11.5, 0.25, cz, 0x7b6a58);
    box(3.6, 0.6, 9, cx + side * 11.5, 0.7, cz, 0x8e7b62);
    batch.box(3.0, 0.18, 2.2, cx + side * 11.5, 1.1, cz - 2, 0xe9e4d4);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      batch.box(2.2, 0.9, 0.18, cx + side * (10.5 + i * 0.2), 1.8 + i * 0.4, cz - 7.5, 0x9bbfc5);
    }
  }
  box(3.4, 0.8, 0.9, cx - 10, 0.4, cz + 5.5, 0x79563a, true);
  box(3.4, 0.8, 0.9, cx + 10, 0.4, cz + 5.5, 0x79563a, true);
  batch.box(1.2, 2.4, 0.2, cx - 12.5, 3.2, cz - 7.5, 0x35474d);
}

function buildTeatro(
  batch: TriBatch,
  box: (w: number, h: number, d: number, x: number, y: number, z: number, color: number, collide?: boolean) => void,
  cx: number,
  cz: number,
  d: number
): void {
  const pianoX = cx + 5;
  box(2.35, 1.6, 0.66, pianoX, 0.92, cz - 4.65, 0x281e20, true);
  box(2.45, 0.1, 0.78, pianoX, 1.76, cz - 4.65, 0x56372b);
  box(2.35, 0.13, 0.55, pianoX, 0.95, cz - 4.12, 0x442d28, true);
  for (let key = 0; key < 29; key++) {
    const x = pianoX + (key - 14) * 0.076;
    batch.box(0.071, 0.04, 0.39, x, 1.04, cz - 4.08, 0xfff0cc);
    if (key < 28 && ![2, 6].includes(key % 7))
      batch.box(0.046, 0.06, 0.22, x + 0.038, 1.085, cz - 4.16, 0x15121b);
  }
  batch.box(2.2, 0.025, 14.6, cx, 0.145, cz + 2.2, 0x8c3b32);
  batch.box(2.7, 0.02, 0.35, cx, 0.16, cz + 9.7, 0xd9a441);
  box(18, 0.9, 5, cx, 0.45, cz - d / 2 + 3.2, 0x6d3d30, true);
  box(19, 0.3, 5.2, cx, 1.05, cz - d / 2 + 3.2, 0x9e5b45);
  batch.box(18, 6.8, 0.2, cx, 4.4, cz - d / 2 + 0.3, 0x8b3f33);
  for (const x of [-8.5, -4.3, 0, 4.3, 8.5]) {
    batch.box(3.6, 5.8, 0.08, cx + x, 4.0, cz - d / 2 + 0.42, 0xb9553b);
  }
  box(22, 0.3, 0.2, cx, 8.0, cz - d / 2 + 0.5, 0xd9a441);
  for (const x of [-6.8, -3.4, 0, 3.4, 6.8]) {
    batch.box(0.4, 0.2, 0.5, cx + x, 7.7, cz - d / 2 + 1.0, 0xf3e4c0);
    batch.box(0.6, 0.5, 0.6, cx + x, 7.9, cz - d / 2 + 1.0, 0xd9a441);
  }
  for (let row = 0; row < 6; row++) {
    const z = cz - 1.0 + row * 2.2;
    for (const side of [-1, 1]) {
      box(8.0, 0.55, 1.0, cx + side * 5.2, 0.28, z, 0x7c2f2a, true);
      box(8.0, 0.7, 0.22, cx + side * 5.2, 0.65, z + 0.55, 0x8f3a32);
    }
  }
  for (const side of [-1, 1]) {
    batch.box(2.8, 2.2, 0.2, cx + side * 11.5, 3.6, cz - 3.0, 0x4b3b28);
    batch.box(2.4, 1.7, 0.1, cx + side * 11.5, 3.6, cz - 3.1, 0x8a6fb0);
  }
  for (const x of [-12.2, 12.2]) {
    batch.box(0.12, 8.0, 0.12, cx + x, 4.0, cz - d / 2 + 0.6, 0x4b3b28);
  }
}

function buildPalazzo(
  batch: TriBatch,
  box: (w: number, h: number, d: number, x: number, y: number, z: number, color: number, collide?: boolean) => void,
  cx: number,
  cz: number,
  w: number,
  d: number
): void {
  batch.box(w - 1.6, 0.02, d - 1.6, cx, 0.13, cz, 0xd9cfb8);
  batch.box(10, 0.012, 8, cx, 0.142, cz + 1.6, 0xc2b69d);
  batch.box(3.0, 0.025, 10, cx, 0.155, cz + 1.4, 0x8a3b32);
  for (const z of [-3.4, 6.2]) {
    batch.box(3.4, 0.01, 0.16, cx, 0.17, cz + z, 0xd9a441);
  }

  /* Council chamber */
  box(20, 0.3, 4.6, cx, 0.15, cz - 7.4, 0x8b7b64, true);
  box(14, 1.0, 1.6, cx, 0.5, cz - 6.0, 0x594432, true);
  batch.box(14.4, 0.12, 1.8, cx, 1.06, cz - 6.0, 0xcbb58d);
  for (const x of [-6, -4, -2, 0, 2, 4, 6]) {
    box(0.72, 0.8, 0.72, cx + x, 0.4, cz - 8.5, 0x4b3b2a, true);
    batch.box(0.9, 1.2, 0.15, cx + x, 1.05, cz - 8.9, 0x6a4b35);
  }
  box(1.6, 1.2, 1.0, cx, 0.6, cz - 9.2, 0x6a4b35, true);
  batch.box(2.2, 2.0, 0.12, cx, 3.7, cz - d / 2 + 0.24, 0xd9a441);
  batch.box(1.6, 1.4, 0.06, cx, 3.7, cz - d / 2 + 0.32, 0x8a3b32);
  for (const side of [-1, 1]) {
    batch.box(0.08, 3.2, 0.08, cx + side * 7.4, 1.6, cz - 9.0, 0x4b3b28);
    batch.box(0.06, 1.6, 1.1, cx + side * 7.4, 2.6, cz - 8.45, side < 0 ? 0x4f8a5a : 0x4f6f8a);
  }

  /* Portraits and civic crest */
  for (const [x, color] of [
    [-10, 0x6f7f4f],
    [-5, 0xc2603f],
    [5, 0x4f8a8b],
    [10, 0xd9a441]
  ] as const) {
    batch.box(2.2, 2.6, 0.12, cx + x, 3.2, cz - d / 2 + 0.22, 0x4b3b28);
    batch.box(1.8, 2.2, 0.06, cx + x, 3.2, cz - d / 2 + 0.3, color);
  }

  /* Wedding corner */
  for (const x of [8.6, 11.0]) {
    box(0.28, 2.6, 0.28, cx + x, 1.3, cz - 1.0, 0xd9c39b, true);
    for (let i = 0; i < 4; i++) {
      batch.box(0.3, 0.26, 0.3, cx + x + (i % 2 ? 0.2 : -0.2), 2.6 + i * 0.1, cz - 1.0 + (i - 1.5) * 0.25, 0xc2603f);
    }
  }
  batch.box(2.7, 0.22, 0.3, cx + 9.8, 2.65, cz - 1.0, 0xd9a441);
  box(2.4, 0.8, 1.0, cx + 9.5, 0.4, cz + 2.0, 0x6b4a32, true);
  batch.box(2.7, 0.08, 1.2, cx + 9.5, 0.86, cz + 2.0, 0xd8c7a5);
  batch.box(1.5, 0.04, 0.8, cx + 9.5, 0.91, cz + 2.0, 0xf1ead7);

  /* Information desk and benches */
  box(5.0, 1.0, 1.2, cx - 9.5, 0.5, cz + 5.2, 0x6b4a32, true);
  batch.box(5.4, 0.12, 1.4, cx - 9.5, 1.1, cz + 5.2, 0xd8c7a5);
  for (const z of [-2.8, 2.8]) {
    box(2.4, 0.5, 1.0, cx - 12.5, 0.3, cz + z, 0x6b4a32, true);
    box(2.4, 0.5, 1.0, cx + 12.5, 0.3, cz + z, 0x6b4a32, true);
  }
  for (const side of [-1, 1]) {
    box(1.1, 0.45, 1.1, cx + side * 4, 0.28, cz + 8.6, 0x8a3b32, true);
    batch.box(1.0, 0.8, 1.0, cx + side * 4, 0.8, cz + 8.6, 0x5f7046);
    batch.box(0.6, 0.55, 0.6, cx + side * 4, 1.2, cz + 8.6, 0x6f7f4f);
  }
}

function addCat(batch: TriBatch, x: number, z: number): void {
  batch.box(0.5, 0.3, 0.32, x, 0.18, z, 0x8b6b4a);
  batch.box(0.28, 0.26, 0.26, x + 0.25, 0.3, z - 0.08, 0x9a7855);
  batch.box(0.07, 0.14, 0.06, x + 0.2, 0.46, z - 0.14, 0x8b6b4a);
  batch.box(0.07, 0.14, 0.06, x + 0.3, 0.46, z - 0.02, 0x8b6b4a);
  batch.box(0.06, 0.06, 0.08, x + 0.4, 0.28, z - 0.08, 0xc2603f);
  batch.box(0.5, 0.06, 0.06, x - 0.28, 0.14, z + 0.05, 0x8b6b4a);
  batch.box(0.08, 0.08, 0.28, x + 0.05, 0.08, z - 0.12, 0x6a4a32);
}

function buildTaverna(
  batch: TriBatch,
  box: (w: number, h: number, d: number, x: number, y: number, z: number, color: number, collide?: boolean) => void,
  cx: number,
  cz: number,
  w: number,
  d: number
): void {
  batch.box(w - 1.4, 0.02, d - 1.4, cx, 0.13, cz, 0x6b4a32);
  for (const x of [-9, -6, -3, 0, 3, 6, 9]) {
    batch.box(0.08, 0.012, d - 2, cx + x, 0.145, cz, 0x543824);
  }
  batch.box(6.8, 0.02, 4.2, cx - 5, 0.15, cz - 4.6, 0x8a3b32);
  for (const z of [-6, -2, 2, 6]) {
    batch.box(w - 1, 0.16, 0.26, cx, 4.15, cz + z, 0x4b3b28);
  }

  /* Fireplace and chimney breast */
  box(5.2, 3.0, 1.0, cx - 5, 1.5, cz - 8.2, 0x8e806b, true);
  batch.box(3.0, 1.8, 0.12, cx - 5, 1.0, cz - 7.66, 0x2a211c);
  batch.box(2.2, 0.16, 0.26, cx - 5, 0.4, cz - 7.55, 0x5a3a22);
  batch.box(1.5, 0.5, 0.1, cx - 5, 0.7, cz - 7.45, 0xd9742e);
  batch.box(5.8, 0.18, 1.2, cx - 5, 3.02, cz - 8.2, 0x6a4b35);

  /* Bar counter, shelves and bottles */
  box(1.4, 1.1, 9, cx + 9.1, 0.55, cz + 0.8, 0x5b3d28, true);
  batch.box(1.7, 0.12, 9.4, cx + 9.1, 1.12, cz + 0.8, 0xcbb58d);
  batch.box(0.3, 2.0, 9, cx + 11.2, 1.9, cz + 0.8, 0x4b3b28);
  const bottleColors = [0x4f7f5a, 0x8a5b3d, 0x506b8a, 0xd9a441];
  for (let i = 0; i < 10; i++) {
    batch.box(0.14, 0.45, 0.14, cx + 11.0, 1.2 + (i % 2) * 0.5, cz - 3.0 + i * 0.8, bottleColors[i % bottleColors.length]);
  }

  /* Tables, stools and west bench */
  const table = (x: number, z: number): void => {
    box(0.35, 0.9, 0.35, x, 0.45, z, 0x4b3524, true);
    batch.disc(x, 1.0, z, 1.0, 12, 0x8a633f);
    batch.disc(x, 1.02, z, 0.9, 12, 0xc59b68);
    for (const [dx, dz] of [
      [-1.4, 0],
      [1.4, 0],
      [0, -1.2],
      [0, 1.2]
    ]) {
      batch.box(0.5, 0.08, 0.5, x + dx, 0.55, z + dz, 0x6a4a32);
      batch.box(0.08, 0.55, 0.08, x + dx, 0.28, z + dz, 0x4b3524);
    }
  };
  table(cx - 7, cz - 2.2);
  table(cx - 6.5, cz + 2.8);
  table(cx + 2.4, cz - 4.2);
  box(2.8, 0.5, 1.0, cx - 10.4, 0.3, cz + 4.4, 0x6a4a32, true);

  batch.box(1.1, 1.2, 1.1, cx - 10.2, 0.6, cz - 5.6, 0x6a4a32);
  batch.box(0.9, 1.0, 0.9, cx - 8.6, 0.5, cz - 6.6, 0x7a5438);
  batch.box(1.14, 0.1, 1.14, cx - 10.2, 0.9, cz - 5.6, 0x4b3524);
  batch.box(0.94, 0.1, 0.94, cx - 8.6, 0.8, cz - 6.6, 0x4b3524);
  for (const x of [-2, 0, 2]) {
    batch.box(0.08, 0.8, 0.08, cx + x, 3.5, cz - 1.5, 0x4b3b28);
    batch.box(0.24, 0.5, 0.24, cx + x, 3.0, cz - 1.5, 0x8a4b32);
  }
  addCat(batch, cx - 4.0, cz - 6.1);
}

function buildBar(
  batch: TriBatch,
  box: (w: number, h: number, d: number, x: number, y: number, z: number, color: number, collide?: boolean) => void,
  colliders: Collider[],
  cx: number,
  cz: number,
  w: number,
  d: number
): void {
  for (let ix = 0; ix < 8; ix++) {
    for (let iz = 0; iz < 6; iz++) {
      batch.box(
        1.2,
        0.02,
        1.2,
        cx - 4.2 + ix * 1.2,
        0.13,
        cz - 3.0 + iz * 1.2,
        (ix + iz) % 2 ? 0xe7ddc7 : 0x53625d
      );
    }
  }
  batch.box(w - 2, 0.01, d - 2, cx, 0.12, cz, 0xb8a98e);

  /* Counter (Blender EspressoMachine sits atop left, Blender PastryCase beside right) */
  box(7.4, 1.1, 1.1, cx - 1.5, 0.55, cz - 4.6, 0x5b402e, true);
  batch.box(7.8, 0.12, 1.4, cx - 1.5, 1.12, cz - 4.6, 0xcbb58d);
  colliders.push({ kind: 'box', x: cx + 3.4, z: cz - 4.6, hw: 1.0, hd: 0.52 });
  batch.box(10, 1.7, 0.35, cx, 2.3, cz - 6.6, 0x5b4632);
  const bottleColors = [0x4f7f5a, 0x8a5b3d, 0x506b8a, 0xd9a441];
  for (let i = 0; i < 12; i++) {
    batch.box(0.12, 0.45, 0.12, cx - 4.8 + (i % 6) * 1.8, 1.55 + Math.floor(i / 6) * 0.55, cz - 6.45, bottleColors[i % bottleColors.length]);
  }

  /* Window and pendant light */
  batch.box(0.1, 2.2, 4.6, cx + 8.9, 1.9, cz + 1.0, 0x9bbfc5);
  batch.box(0.14, 0.16, 4.9, cx + 8.94, 3.0, cz + 1.0, 0x6b4a32);
  batch.box(0.14, 0.16, 4.9, cx + 8.94, 0.8, cz + 1.0, 0x6b4a32);
  for (const z of [-1.2, 1.0, 3.2]) {
    batch.box(0.14, 2.2, 0.12, cx + 8.94, 1.9, cz + z, 0x6b4a32);
  }
  batch.box(0.08, 0.5, 0.08, cx, 3.25, cz, 0x4b3b28);
  batch.box(0.8, 0.12, 0.8, cx, 3.0, cz, 0xf3e4c0);

  const table = (x: number, z: number): void => {
    box(0.32, 0.8, 0.32, x, 0.4, z, 0x4b3524, true);
    batch.disc(x, 0.92, z, 0.8, 12, 0x8a633f);
    batch.disc(x, 0.94, z, 0.7, 12, 0xc59b68);
    for (const [dx, dz] of [
      [-1.2, 0],
      [1.2, 0],
      [0, -1.0],
      [0, 1.0]
    ]) {
      batch.box(0.44, 0.08, 0.44, x + dx, 0.5, z + dz, 0x6a4a32);
      batch.box(0.08, 0.5, 0.08, x + dx, 0.25, z + dz, 0x4b3524);
    }
  };
  table(cx - 5.2, cz + 2.2);
  table(cx + 4.4, cz + 2.6);
  table(cx - 4.6, cz - 1.5);
}

function buildMuseum(
  batch: TriBatch,
  box: (w: number, h: number, d: number, x: number, y: number, z: number, color: number, collide?: boolean) => void,
  cx: number,
  cz: number,
  w: number,
  d: number
): void {
  batch.box(w - 1.2, 0.02, d - 1.2, cx, 0.13, cz, 0x8b6848);
  const paintings = [0xc2603f, 0x4f8a8b, 0xd9a441, 0x7f8e56];
  for (const [index, color] of paintings.entries()) {
    box(2.6, 1.6, 0.1, cx - 6.5 + index * 4.3, 2.35, cz - d / 2 + 0.23, color);
    batch.box(2.9, 1.9, 0.05, cx - 6.5 + index * 4.3, 2.35, cz - d / 2 + 0.17, 0x4b3b28);
  }
  for (const offset of [-6, 0, 6]) {
    box(2.2, 1.15, 1.1, cx + offset, 0.65, cz - 2, 0x5b4632, true);
    batch.box(1.8, 1.5, 0.08, cx + offset, 1.65, cz - 2.5, 0x9bbfc5);
  }
  box(3.4, 1.1, 1.3, cx + 5.5, 0.62, cz + 2, 0x74533a, true);
  batch.box(3.6, 0.12, 1.5, cx + 5.5, 1.2, cz + 2, 0xd8c7a5);
  box(2.8, 0.5, 0.7, cx - 7, 0.32, cz + 3.2, 0x79563a, true);
  box(2.8, 0.5, 0.7, cx + 2, 0.32, cz + 3.2, 0x79563a, true);
  box(0.55, 2.4, 0.55, cx - 8, 1.2, cz - 3.5, 0xb9553b);
  batch.box(1.0, 1.0, 0.6, cx - 8, 2.6, cz - 3.5, 0xd8c7a5);
  box(1.8, 1.2, 0.9, cx - 2, 0.68, cz - 5.4, 0xcfc3ac, true);
  batch.box(1.6, 0.1, 0.8, cx - 2, 1.33, cz - 5.4, 0x9bbfc5);
}

function buildCentro(
  batch: TriBatch,
  box: (w: number, h: number, d: number, x: number, y: number, z: number, color: number, collide?: boolean) => void,
  cx: number,
  cz: number,
  d: number
): void {
  const shopColors = [0x4f8a8b, 0xc2603f, 0xd9a441, 0x7f8e56];
  for (const [index, color] of shopColors.entries()) {
    const x = cx - 12 + index * 8;
    box(7, 2.5, 0.18, x, 1.35, cz - d / 2 + 0.28, color);
    batch.box(7.6, 0.32, 1.4, x, 2.8, cz - d / 2 + 0.65, 0xe7d1a7);
    batch.box(5.2, 0.95, 0.12, x, 1.7, cz - d / 2 + 0.22, 0xe8eadf);
    box(5.4, 1.0, 1.0, x, 0.55, cz - d / 2 + 1.25, 0x6b5338, true);
    batch.box(5.6, 0.12, 1.1, x, 1.08, cz - d / 2 + 1.25, 0xd8c7a5);
  }
  for (const [x, z] of [
    [cx - 9, cz + 2],
    [cx + 9, cz + 2],
    [cx - 9, cz - 4],
    [cx + 9, cz - 4]
  ] as const) {
    box(2.4, 0.72, 1.4, x, 0.4, z, 0x7b5b3d, true);
    batch.box(2.5, 0.1, 1.5, x, 0.79, z, 0xc7a56b);
    for (const side of [-1.2, 1.2]) {
      batch.box(0.45, 0.5, 0.45, x + side, 0.25, z + 0.8, 0x5b4632);
      batch.box(0.45, 0.5, 0.45, x + side, 0.25, z - 0.8, 0x5b4632);
    }
  }
  for (const [x, z] of [
    [cx - 13, cz - 4],
    [cx + 12, cz - 5],
    [cx - 13, cz + 6],
    [cx + 13, cz + 6]
  ] as const) {
    box(1.2, 0.8, 1.2, x, 0.42, z, 0x6b5338, true);
    batch.box(0.9, 1.3, 0.9, x, 1.45, z, 0x5f7046);
  }
  box(3.8, 1.0, 1.2, cx + 12, 0.58, cz + 9, 0x74533a, true);
  batch.box(4.0, 0.12, 1.4, cx + 12, 1.12, cz + 9, 0xd8c7a5);
  batch.box(0.5, 3.2, 0.5, cx - 15, 1.6, cz + 8.5, 0x4b4034);
  batch.box(2.4, 0.18, 2.4, cx - 15, 3.25, cz + 8.5, 0x9e5b45);
}

function buildStazione(
  batch: TriBatch,
  box: (w: number, h: number, d: number, x: number, y: number, z: number, color: number, collide?: boolean) => void,
  cx: number,
  cz: number,
  d: number,
  h: number
): void {
  for (const [index, x] of [-8, 0, 8].entries()) {
    box(5.2, 1.2, 1.0, cx + x, 0.65, cz - d / 2 + 1.3, 0x6b5338, true);
    batch.box(5.4, 0.12, 1.1, cx + x, 1.3, cz - d / 2 + 1.3, 0xd8c7a5);
    batch.box(4.2, 1.6, 0.12, cx + x, 2.3, cz - d / 2 + 0.2, 0x9bbfc5);
    batch.box(1.4, 1.2, 0.12, cx + x, 2.4, cz - d / 2 + 0.14, 0x35474d);
    if (index === 1) {
      batch.box(10.5, 1.7, 0.18, cx, h - 0.75, cz - d / 2 + 0.22, 0x283033);
      for (let row = 0; row < 3; row++) {
        batch.box(8.8, 0.08, 0.05, cx, h - 1.2 + row * 0.32, cz - d / 2 + 0.34, 0xe9e4d4);
      }
    }
  }
  for (const [x, z] of [
    [cx - 11, cz + 3],
    [cx - 5, cz + 3],
    [cx + 5, cz + 3],
    [cx + 11, cz + 3]
  ] as const) {
    box(3.0, 0.5, 0.7, x, 0.32, z, 0x79563a, true);
    batch.box(3.1, 0.12, 0.8, x, 0.6, z, 0xd8c7a5);
  }
  box(7.0, 1.1, 1.2, cx + 11, 0.62, cz - 2, 0x74533a, true);
  batch.box(7.2, 0.12, 1.4, cx + 11, 1.2, cz - 2, 0xd8c7a5);
  batch.box(3.0, 2.2, 0.2, cx + 11, 2.4, cz - 5.8, 0x4f8a8b);
  box(2.2, 0.8, 1.0, cx - 11, 0.48, cz - 4, 0x6b5338, true);
  batch.box(2.4, 0.12, 1.1, cx - 11, 0.95, cz - 4, 0xd8c7a5);
  batch.box(3.6, 3.4, 0.3, cx - 13, 1.7, cz - d / 2 + 0.2, 0x5b4632);
  batch.box(2.8, 0.7, 0.05, cx - 13, 2.4, cz - d / 2 + 0.37, 0xe9e4d4);
  batch.box(2.8, 0.7, 0.05, cx - 13, 1.45, cz - d / 2 + 0.37, 0xd9a441);
}

// The main exhibit sits at the back. The two side displays leave the
// entrance and the central interaction path clear.
function buildCatalogRoom(group: THREE.Group, batch: TriBatch, colliders: Collider[],
  room: NonNullable<ReturnType<typeof catalogById.get>>, cx: number, cz: number) {
  const slots = [[0,-3.7],[-5.5,-4.8],[5.5,-4.8],[-6.2,0.4],[6.2,0.4]];
  room.props.forEach((id, i) => {
    const [dx,dz] = slots[i];
    const [w,d,,tabletop] = catalogProps[id];
    const x = cx + dx, z = cz + dz;
    if (id === 'awning') {
      const awning = interiorProp(id);
      awning.position.set(cx + dx, 3.05, cz - 6.25);
      group.add(awning);
      return;
    }
    const base = tabletop ? 0.88 : 0.12;
    const width = Math.max(w + 0.22, tabletop ? 1.15 : 0);
    const depth = Math.max(d + 0.22, tabletop ? 0.85 : 0);
    if (tabletop) {
      batch.box(width, 0.78, depth, x, 0.51, z, 0x735138);
      batch.box(width + 0.06, 0.08, depth + 0.06, x, 0.86, z, 0xc3a475);
    }
    const model = interiorProp(id);
    model.position.set(x, base + 0.04, z);
    if (i === 0) {
      model.name = 'catalog-exhibit';
      const light = new THREE.PointLight(0xffdb91, 0, 5);
      light.name = 'catalog-effect';
      light.position.set(x, base + 1.5, z + 0.6);
      group.add(light);
    }
    group.add(model);
    colliders.push({ kind: 'box', x, z, hw: width / 2, hd: depth / 2 });
  });
  group.add(catalogSign(room.name.it, cx, 3.48, cz - 6.78, room.palette[1]));
  const addFloor = (id: PropId, x: number, z: number, angle = 0) => {
    const obj = interiorProp(id);
    obj.position.set(x, 0.12, z);
    obj.rotation.y = angle;
    group.add(obj);
    const [w,d] = catalogProps[id];
    const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
    colliders.push({ kind: 'box', x, z, hw: (w*c+d*s)/2, hd: (d*c+w*s)/2 });
  };
  if (room.id === 'catalog-biblioteca') {
    for (const z of [-3.6, 0, 3.6]) {
      addFloor('shelves', cx - 8.25, cz + z, Math.PI/2);
      addFloor('shelves', cx + 8.25, cz + z, -Math.PI/2);
    }
  }
  if (room.id === 'catalog-scuola') {
    for (const x of [-3.1, 3.1]) {
      addFloor('desk', cx+x, cz+1.5);
      addFloor('chair', cx+x, cz+2.35);
    }
  }
  if (room.id === 'catalog-cinema') {
    for (const x of [-7.4, 7.4]) {
      batch.box(1.3, 3.45, 0.16, cx+x, 1.86, cz-6.75, 0x7d2637);
      for (let i=0;i<6;i++) batch.box(0.10, 3.35, 0.12, cx+x-0.52+i*.21, 1.86, cz-6.62, 0xa4424c);
    }
  }
  if (room.id === 'catalog-officina' || room.id === 'catalog-ferramenta') {
    for (const x of [-3.4, 3.4]) {
      const tools = interiorProp('tools');
      tools.position.set(cx+x, 1.65, cz-6.68);
      group.add(tools);
    }
  }
  if (room.id === 'catalog-parrucchiere') {
    for (const x of [-3, 3]) {
      const mirror = interiorProp('mirror');
      mirror.position.set(cx+x, 1.25, cz-6.66);
      group.add(mirror);
    }
  }
  if (room.id === 'catalog-cinema') {
    batch.box(5.1, 2.45, 0.08, cx, 2.65, cz - 6.77, 0x403544);
    batch.box(4.8, 2.15, 0.09, cx, 2.65, cz - 6.71, 0xd7d8c6);
  }
  if (room.id === 'catalog-ballo') {
    for (let i=-3;i<=3;i++) for (let j=-2;j<=2;j++)
      batch.box(0.94, 0.012, 0.94, cx+i, 0.128, cz+j, (i+j)%2 ? 0xb58257 : 0xd1a878);
  }
  // Timber skirting and a painted cornice distinguish each room.
  for (const side of [-1,1]) {
    batch.box(0.09, 0.18, 13.5, cx+side*8.81, 0.23, cz, 0x73513a);
    batch.box(0.12, 0.18, 13.5, cx+side*8.8, 3.85, cz, room.palette[1]);
  }
}

function addItalianDetails(group: THREE.Group, batch: TriBatch, colliders: Collider[], id: InteriorId, cx: number, cz: number,
  w: number, d: number, h: number) {
  const bar = ['bar','caffenuovo','madeleine','barcavour',...SQUARE_BARS.map(bar => bar.id),'scarlet','incontro','virgy','palta','giacomazzi','taverna'].includes(id);
  const sets: Partial<Record<InteriorId, PropId[]>> = {
    casa: ['moka','doily','family','telephone','fridge','rug','shutters','radio'],
    scarlet: ['scale','crates','salumi','bags','labels','awning']
  };
  if (bar) {
    batch.box(0.58, 0.09, d-2.4, cx-w/2+0.38, 1.12, cz, 0x805b3b);
    const list: PropId[] = ['cups','sandwiches','bottles','cash','calendar','television','pinball','fan','refrigerated'];
    // Keep floor-standing pieces against the side wall and small props on
    // shelves. Each room uses its own wall length.
    list.forEach((prop, i) => {
      const obj = interiorProp(prop);
      if (prop === 'fan') obj.position.set(cx, h-0.42, cz);
      else if (prop === 'pinball' || prop === 'refrigerated') {
        obj.position.set(cx + w/2 - 0.6 - catalogProps[prop][1]/2, 0.12, cz + (prop === 'pinball' ? 1.8 : -1.1));
        obj.rotation.y = -Math.PI/2;
        const [width, depth] = catalogProps[prop];
        colliders.push({ kind: 'box', x: obj.position.x, z: obj.position.z, hw: depth/2, hd: width/2 });
      } else {
        obj.position.set(cx - w/2 + 0.35 + catalogProps[prop][1]/2, 1.18,
          cz - d/2 + 1.3 + i * Math.min(1.05, (d-2)/9));
        obj.rotation.y = Math.PI/2;
      }
      group.add(obj);
    });
  }
  const list = sets[id];
  if (!list) return;
  if (id === 'scarlet') batch.box(0.58, 0.09, d-2.4, cx-w/2+0.38, 1.14, cz, 0x805b3b);
  list.forEach((prop, i) => {
    const obj = interiorProp(prop);
    if (id === 'casa') {
      const positions = [[3.5,1.02,-2.55],[3,1.0,-2.55],[2.25,1.0,-2.55],[3.9,1.0,-2.55],
        [5.1,0.12,-2.8],[-3,0.13,0.8],[0,1.3,-4.8],[3.1,1.02,-2.55]];
      const [x,y,z] = positions[i];
      obj.position.set(cx+x,y,cz+z);
      if (prop === 'fridge') colliders.push({ kind: 'box', x: cx+x, z: cz+z, hw: 0.38, hd: 0.375 });
    } else {
      obj.position.set(cx-w/2+0.38, 1.2, cz-d/2+1.3+i*1.25);
      obj.rotation.y = Math.PI/2;
    }
    group.add(obj);
  });
}

function catalogSign(text: string, x: number, y: number, z: number, color: number): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.42, 0.055),
    new THREE.MeshLambertMaterial({ color }));
  group.add(frame);
  if (typeof document === 'undefined') return group;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  if (!ctx) return group;
  ctx.fillStyle = '#49382a';
  ctx.fillRect(0, 0, 512, 80);
  ctx.strokeStyle = '#d4ae6e';
  ctx.strokeRect(5, 5, 502, 70);
  ctx.fillStyle = '#f1dfba';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 42, 480);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.62, 0.38),
    new THREE.MeshBasicMaterial({ map: texture }));
  face.position.z = 0.03;
  group.add(face);
  return group;
}

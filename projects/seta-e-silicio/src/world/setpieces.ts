import * as THREE from "three";
import type { Chapter } from "../data/types";
import type { Solid } from "./collision";
import type { Placement } from "./layout";
import {
  createBamboo, createBanner, createBush, createCalligraphyTable, createClinic, createCourtWall, createDeliveryBike,
  createGardenWall, createHouse, createLabPavilion, createLanternPole, createLanternPost, createLoom, createPhotoStand, createStoneLantern,
  createTeaHouse, createTeaTable, createTerminal, createUmbrella, createWillow
} from "./props";

/** Costruisce l'oggetto di una voce di LAYOUT; la carpiera animata resta a `World`. */
export function buildPlacement(place: Placement, chapter: Chapter): THREE.Object3D | null {
  const { accent } = chapter.palette;
  const make = (): THREE.Object3D | null => {
    switch (place.kind) {
      case "house": return createHouse(5, 4.2, 3.4, 0xe8ddc8, 0x394240, accent);
      case "wallSide":
      case "parapet": return createCourtWall(place.kind, accent);
      case "loom": return createLoom();
      case "teaTable": return createTeaTable();
      case "photo": return createPhotoStand();
      case "teaHouse": return createTeaHouse(accent);
      case "calligraphyTable": return createCalligraphyTable();
      case "clinic": return createClinic();
      case "deliveryBike": return createDeliveryBike();
      case "labPavilion": return createLabPavilion();
      case "gardenWall": return createGardenWall(accent);
      case "terminal": return createTerminal();
      case "willow": return createWillow(1, 0x6f8f62);
      case "bamboo": return createBamboo();
      case "bush": return createBush(accent);
      case "lanternPost": return createLanternPost(accent);
      case "lanternPole": return createLanternPole(accent);
      case "stoneLantern": return createStoneLantern(accent);
      case "banner": return createBanner(accent);
      case "umbrella": {
        // aperto e appoggiato a terra sul bordo
        const rest = new THREE.Group();
        const umbrella = createUmbrella(accent);
        umbrella.rotation.z = -1.02;
        umbrella.position.set(-0.36, 0.13, 0);
        rest.add(umbrella);
        return rest;
      }
      case "koiPond": return null;
    }
  };
  const object = make();
  if (!object) return null;
  object.position.set(place.x, object.position.y, place.z);
  object.rotation.y = place.rot ?? 0;
  if (place.scale) object.scale.multiplyScalar(place.scale);
  return object;
}

/** Ingombri in trasparenza (`?colliders=1`): rosso ferma i corpi, blu solo la telecamera. */
export function createColliderOverlay(solids: readonly Solid[], hard: readonly Solid[]): THREE.Group {
  const group = new THREE.Group();
  const lines = (color: number): THREE.LineBasicMaterial => new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true });
  const red = lines(0xff3b30);
  const blue = lines(0x3b82ff);
  for (const solid of solids) {
    const height = solid.y1 - solid.y0;
    const shape = solid.r !== undefined
      ? new THREE.CylinderGeometry(solid.r, solid.r, height, 20)
      : new THREE.BoxGeometry((solid.hw ?? 0) * 2, height, (solid.hd ?? 0) * 2);
    const mesh = new THREE.LineSegments(new THREE.EdgesGeometry(shape), hard.includes(solid) ? red : blue);
    shape.dispose();
    mesh.position.set(solid.x, solid.y0 + height / 2, solid.z);
    mesh.rotation.y = solid.rot ?? 0;
    mesh.renderOrder = 999;
    group.add(mesh);
  }
  return group;
}

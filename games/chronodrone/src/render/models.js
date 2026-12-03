/* Loads the Blender models. Any failure leaves the procedural stand-ins in place. */
import { DRONES } from '../worlds/drones.js';

const BASE = new URL('../../models/', import.meta.url).href;

export async function loadModels(T) {
  const loader = new T.GLTFLoader();
  const [drones, props, hangar] = await Promise.all(['drones', 'props', 'hangar'].map(name => loader.loadAsync(`${BASE}${name}.glb`)));
  const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.2, side: T.DoubleSide });
  const glow = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  for (const { scene } of [drones, props, hangar]) {
    scene.traverse(o => { if (o.isMesh) o.material = o.material.name === 'glow' ? glow : paint; });
  }

  const find = (gltf, name) => {
    const node = gltf.scene.children.find(o => o.name === name);
    if (!node) throw new Error(`missing model ${name}`);
    return node;
  };
  const prop = name => find(props, name).clone();

  /* A gate with its own light material, so passing one does not recolour the others. */
  function gate() {
    const group = new T.Group();
    const light = new T.MeshBasicMaterial({ vertexColors: true, color: 0x4de8ff });
    const lamps = prop('gate_light');
    lamps.traverse(o => { if (o.isMesh) o.material = light; });
    group.add(prop('gate_race'), lamps);
    group.userData.light = light;
    return group;
  }

  /* A flying drone and its four spinning props (glTF drops the dot in `id.prop_fl`). */
  function drone(id) {
    const model = find(drones, `drone_${id}`).clone();
    const spinners = ['fl', 'fr', 'bl', 'br'].map(key => model.children.find(o => o.name.endsWith(`prop_${key}`)));
    if (spinners.some(s => !s)) throw new Error(`drone_${id}: props missing`);
    return { drone: model, props: spinners };
  }

  /* The six classes on their plinths, with the light stand-in from far away. */
  function lineup(bays) {
    return DRONES.map((spec, i) => {
      const lod = new T.LOD();
      lod.addLevel(drone(spec.id).drone, 0);
      lod.addLevel(find(drones, `drone_${spec.id}_lod1`).clone(), 9);
      lod.position.set(bays.x, bays.h + 0.12, bays.z + i * bays.step);
      lod.scale.setScalar(2);
      lod.rotation.y = -0.7;
      return lod;
    });
  }

  /* One open-air world, fetched when first visited. */
  async function world(id) {
    const { scene } = await loader.loadAsync(`${BASE}world_${id}.glb`);
    // the painted shading is made for a lit interior: in the open the same paint needs a lift
    const open = paint.clone();
    open.color.setScalar(1.65);
    open.metalness = 0;
    scene.traverse(o => { if (o.isMesh) o.material = o.material.name === 'glow' ? glow : open; });
    return scene;
  }

  return { hangar: hangar.scene, prop, gate, drone, lineup, world };
}

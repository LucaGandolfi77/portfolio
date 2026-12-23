/* ===== MORFALIA 3D · the cast, modelled in Blender for this game =====
 * models/mimo.glb     Gemma (blender/build_mimo.py): rig, six clips, a glowing core
 * models/orsola.glb   Orsola the bell-keeper (blender/build_cast.py): rig, her own clips
 * models/custodi.glb  the seven Custodi: one `rig_<id>` each, no clips of their own
 * All share seven bone names and rest directions, so the Custodi play Gemma's
 * clips (rotations only: their bones sit elsewhere). Packed by scripts/pack.mjs.
 * If a file does not load, the sculpted Gemma and Orsola of models3d.js stay.
 */
import * as THREE from '../../vendor/three.js';

const BASE = new URL('../../models/', import.meta.url).href;
export const HEIGHT = 0.95;   // Gemma without her leaves, in tiles
/** How tall each one stands, hat included. */
export const TALL = { mimo: HEIGHT * 1.15, prof: 1.36, marco: 1.12, chiara: 1.05, nives: 1.13, leo: 1.09, silvia: 1.16, elena: 1.2, tobia: 0.94 };

/** Loads the three files; resolves to a factory of animated characters. */
export async function loadCharacters() {
  const loader = new THREE.GLTFLoader().setMeshoptDecoder(THREE.MeshoptDecoder);
  const [gemma, orsola, custodi] = await Promise.all(['mimo', 'orsola', 'custodi'].map((f) => loader.loadAsync(`${BASE}${f}.glb`)));
  const byName = (list) => Object.fromEntries(list.map((c) => [c.name, c]));
  const clips = byName(gemma.animations);
  const ringing = byName(orsola.animations);
  // GLTFLoader writes `bone.property`: keep how the bones turn, and how the whole body bobs
  const borrowed = byName(gemma.animations.map((c) => {
    const k = c.clone();
    k.tracks = k.tracks.filter((t) => /\.quaternion$/.test(t.name) || t.name === 'root.position');
    return k;
  }));

  const cast = {};
  const add = (scene, clipsOf) => scene.traverse((rig) => {
    if (!rig.name.startsWith('rig_')) return;
    const id = rig.name === 'rig_orsola' ? 'prof' : rig.name.slice(4);
    rig.position.set(0, 0, 0);
    const box = new THREE.Box3().setFromObject(rig);
    const h = box.max.y - box.min.y;
    rig.traverse((o) => {
      // GLTFLoader makes repeated names unique ("torso_3"): the clips want the plain bone names
      if (o.isBone) o.name = o.name.replace(/_\d+$/, '');
      if (o.isSkinnedMesh) {
        o.castShadow = true;
        o.receiveShadow = false;
        // a fixed bound: no per-frame skinning bounds, still culled off screen
        o.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, h / 2, 0), h * 0.8);
        o.boundingSphere = o.geometry.boundingSphere;
      }
    });
    cast[id] = { rig, clips: clipsOf, scale: TALL[id] / h };
  });
  add(gemma.scene, clips);
  add(orsola.scene, ringing);
  add(custodi.scene, borrowed);

  return {
    ids: Object.keys(cast),
    clips,
    /** A new animated character: a Group at the feet, facing +Z. */
    make(id) {
      const root = new THREE.Group();
      const { rig, clips, scale } = cast[id];
      const body = THREE.cloneSkinned(rig);
      body.position.set(0, 0, 0);
      body.scale.multiplyScalar(scale);
      root.add(body);
      let mesh = null;
      let core = null;
      const bones = {};
      body.traverse((o) => {
        if (o.isSkinnedMesh) {
          if (o.material && o.material.name === 'nucleo') core = o;
          else mesh = o;
        }
        if (o.isBone) bones[o.name] = o;
      });
      const mixer = new THREE.AnimationMixer(body);
      const actor = { root, body, mesh, core, bones, mixer, current: null, currentName: '', once: null };
      actor.play = (name, fade = 0.2, speed = 1) => {
        if (actor.once || !clips[name]) return;
        const a = mixer.clipAction(clips[name]);
        a.timeScale = speed;
        if (actor.currentName === name) return;
        a.reset().setLoop(THREE.LoopRepeat, Infinity).play();
        if (actor.current) a.crossFadeFrom(actor.current, fade, false);
        actor.current = a;
        actor.currentName = name;
      };
      /** A gesture played once, then back to the loop that was running. */
      actor.gesture = (name, speed = 1.4) => {
        if (!clips[name]) return;
        const a = mixer.clipAction(clips[name]);
        a.reset().setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
        a.timeScale = speed;
        a.play();
        if (actor.current) a.crossFadeFrom(actor.current, 0.12, false);
        actor.once = a;
        const back = actor.current;
        const done = (e) => {
          if (e.action !== a) return;
          mixer.removeEventListener('finished', done);
          actor.once = null;
          if (back) {
            back.reset().play();
            back.crossFadeFrom(a, 0.2, false);
          }
        };
        mixer.addEventListener('finished', done);
      };
      actor.update = (dt) => mixer.update(dt);
      /** Fixes an object to a bone, placed in the character's own frame (rest pose). */
      actor.attach = (boneName, obj, x = 0, y = 0, z = 0) => {
        const bone = bones[boneName];
        root.updateMatrixWorld(true);
        const inv = new THREE.Matrix4().copy(bone.matrixWorld).invert();
        const world = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
        const local = inv.multiply(root.matrixWorld.clone().multiply(world));
        local.decompose(obj.position, obj.quaternion, obj.scale);
        bone.add(obj);
        return obj;
      };
      return actor;
    }
  };
}

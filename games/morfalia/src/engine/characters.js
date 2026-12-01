/* ===== MORFALIA 3D · Kenney Mini Characters (CC0, www.kenney.nl) =====
 * models/personaggi.glb holds one skinned mesh `char_<id>` on a 7-bone rig
 * `rig_<id>` per character, all sharing one material and one 64x64 texture;
 * models/animazioni.glb holds the clips once, for every rig (same bone names).
 * Built by blender/build_kenney.py and scripts/pack.mjs.
 */
import * as THREE from '../../vendor/three.js';

const BASE = new URL('../../models/', import.meta.url).href;
export const HEIGHT = 0.95;   // Mimo, in tiles; the others are scaled the same

/** Loads both files; resolves to a factory of animated characters. */
export async function loadCharacters() {
  const loader = new THREE.GLTFLoader().setMeshoptDecoder(THREE.MeshoptDecoder);
  const [people, anims] = await Promise.all([
    loader.loadAsync(BASE + 'personaggi.glb'),
    loader.loadAsync(BASE + 'animazioni.glb')
  ]);
  const clips = {};
  for (const c of anims.animations) clips[c.name] = c;

  const rigs = {};
  people.scene.traverse((o) => {
    if (o.name.startsWith('rig_') && !rigs[o.name.slice(4)]) rigs[o.name.slice(4)] = o;
  });
  for (const rig of Object.values(rigs)) {
    // GLTFLoader makes repeated names unique ("torso_3"): the clips want the plain bone names
    rig.traverse((o) => {
      if (o.isBone) o.name = o.name.replace(/_\d+$/, '');
      if (o.isSkinnedMesh) {
        o.castShadow = true;
        o.receiveShadow = false;
        // a fixed bound: no per-frame skinning bounds, still culled off screen
        o.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.35, 0), 0.6);
      }
    });
  }
  // one scale for all: Mimo stands HEIGHT tall
  const box = new THREE.Box3().setFromObject(rigs.mimo);
  const scale = HEIGHT / (box.max.y - box.min.y);

  return {
    ids: Object.keys(rigs),
    clips,
    /** A new animated character: a Group at the feet, facing +Z. */
    make(id, size = 1) {
      const root = new THREE.Group();
      const body = THREE.cloneSkinned(rigs[id]);
      body.position.set(0, 0, 0);
      body.scale.multiplyScalar(scale * size);
      root.add(body);
      let mesh = null;
      const bones = {};
      body.traverse((o) => {
        if (o.isSkinnedMesh) mesh = o;
        if (o.isBone) bones[o.name] = o;
      });
      const mixer = new THREE.AnimationMixer(body);
      const actor = { root, body, mesh, bones, mixer, current: null, currentName: '', once: null };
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

/* ===== MORFALIA 3D · Kenney Mini Characters (CC0, www.kenney.nl) =====
 * models/personaggi.glb holds one skinned mesh `char_<id>` on a 7-bone rig
 * `rig_<id>` per character, all sharing one material and one 64x64 texture;
 * models/animazioni.glb holds the clips once, for every rig (same bone names).
 * Built by blender/build_kenney.py and scripts/pack.mjs.
 *
 * models/mimo.glb is the protagonist's own model (blender/build_mimo.py): an
 * original bud spirit with the same 7 bone names and its own six clips. It is
 * optional: if it fails to load, or the page has ?mimo=kenney, the Kenney
 * figure is used as before.
 */
import * as THREE from '../../vendor/three.js';

const BASE = new URL('../../models/', import.meta.url).href;
export const HEIGHT = 0.95;   // Mimo, in tiles; the others are scaled the same

/** Loads both files; resolves to a factory of animated characters. */
export async function loadCharacters() {
  const loader = new THREE.GLTFLoader().setMeshoptDecoder(THREE.MeshoptDecoder);
  const wantOwn = !(typeof location !== 'undefined' && /[?&]mimo=kenney\b/.test(location.search));
  const [people, anims, own] = await Promise.all([
    loader.loadAsync(BASE + 'personaggi.glb'),
    loader.loadAsync(BASE + 'animazioni.glb'),
    wantOwn
      ? loader.loadAsync(BASE + 'mimo.glb').catch((err) => { console.warn('Morfalia: mimo.glb not loaded, Kenney Mimo kept', err); return null; })
      : Promise.resolve(null)
  ]);
  const clips = {};
  for (const c of anims.animations) clips[c.name] = c;
  const sharedClips = clips;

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

  // the protagonist's own model, when present: own rig, own clips, own scale
  let ownMimo = null;
  if (own) {
    let rig = null;
    own.scene.traverse((o) => { if (o.name === 'rig_mimo') rig = o; });
    if (rig) {
      const ownBox = new THREE.Box3().setFromObject(rig);
      const h = ownBox.max.y - ownBox.min.y;
      rig.traverse((o) => {
        if (o.isSkinnedMesh) {
          o.castShadow = true;
          o.receiveShadow = false;
          o.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, h / 2, 0), h * 0.75);
        }
      });
      const ownClips = {};
      for (const c of own.animations) ownClips[c.name] = c;
      // its leaves and tendril stand above the head: a little taller than HEIGHT keeps the body as big as the others
      ownMimo = { rig, clips: ownClips, scale: (HEIGHT * 1.15) / h };
    }
  }

  return {
    ids: Object.keys(rigs),
    clips,
    ownMimo: !!ownMimo,
    /** A new animated character: a Group at the feet, facing +Z. */
    make(id, size = 1) {
      const root = new THREE.Group();
      const custom = id === 'mimo' && ownMimo;
      const clips = custom ? ownMimo.clips : sharedClips;
      const body = THREE.cloneSkinned(custom ? ownMimo.rig : rigs[id]);
      body.position.set(0, 0, 0);
      body.scale.multiplyScalar((custom ? ownMimo.scale : scale) * size);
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
      const actor = { root, body, mesh, core, custom: !!custom, bones, mixer, current: null, currentName: '', once: null };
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

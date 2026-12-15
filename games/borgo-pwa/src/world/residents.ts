import * as THREE from 'three';
import { advanceTownLife, profiles, places, type TownLife, type SeenCitizen, type ResidentEvent } from '../simulation/Residents';
import { ResidentRoutes } from '../simulation/ResidentRoutes';
import { animateWalk, createBlobShadow, type PersonRig } from './person';
import { createGeneratedPerson } from '../rendering/CharacterFactory';
import { gaitAdvance, gesture, motionProp, carryUmbrella, type Gesture } from '../animation/PersonMotion';
import type { CollisionWorld } from '../data/colliders';
import type { RenderProfile } from '../rendering/RenderProfiles';

export interface ResidentView extends SeenCitizen { name: string; visible: boolean }

function dog(): THREE.Group {
  const group = new THREE.Group();
  const fur = new THREE.MeshLambertMaterial({ color: 0xad7040, flatShading: true });
  const dark = new THREE.MeshLambertMaterial({ color: 0x4a3327 });
  const sphere = new THREE.SphereGeometry(1, 8, 6);
  function oval(x: number, y: number, z: number, a: number, b: number, c: number, mat = fur) {
    const m = new THREE.Mesh(sphere, mat);
    m.position.set(x,y,z); m.scale.set(a,b,c); group.add(m); return m;
  }
  oval(0,0.31,0,0.14,0.16,0.28);
  oval(0,0.44,0.23,0.15,0.15,0.15);
  oval(0,0.41,0.35,0.095,0.08,0.13);
  oval(0,0.44,0.45,0.06,0.05,0.045,dark);
  for (const side of [-1,1]) {
    oval(side*0.13,0.43,0.22,0.055,0.13,0.075,dark);
    for (const z of [-0.16,0.16]) oval(side*0.09,0.15,z,0.045,0.15,0.045);
  }
  const tail = oval(0,0.39,-0.28,0.045,0.16,0.045);
  tail.rotation.x = -0.8;
  return group;
}

export class ResidentActors {
  readonly views: ResidentView[] = profiles.map(p => ({ id: p.id, name: p.name, x: places[p.home].x, z: places[p.home].z, visible: false }));
  private actors: { rig: PersonRig; dog?: THREE.Group }[];
  private readonly phases = profiles.map((_,i) => i);
  private routes: ResidentRoutes;
  constructor(scene: THREE.Scene, collision: CollisionWorld) {
    this.routes = new ResidentRoutes((x,z,r) => collision.isFree(x,z,r));
    this.actors = profiles.map(p => {
      const rig = createGeneratedPerson(p.look, p.id);
      if (p.age < 16) rig.group.scale.setScalar(0.75);
      const shadow = createBlobShadow(0.9);
      shadow.position.y = 0.03;
      rig.group.add(shadow);
      rig.group.visible = false;
      scene.add(rig.group);
      const pet = p.dog ? dog() : undefined;
      if (pet) { pet.visible = false; scene.add(pet); }
      return { rig, dog: pet };
    });
  }

  update(life: TownLife, minute: number, rain: boolean, time: number,
    player: THREE.Vector3, story: SeenCitizen[], reduced: boolean, event: ResidentEvent | null,
    profile:RenderProfile) {
    advanceTownLife(life, minute, rain, this.routes, story, player, event);
    const nearest=this.views.map((_v,i)=>({i,d:Math.hypot(player.x-life.people[i].x,player.z-life.people[i].z)}))
      .filter(v=>v.d<profile.residentRadius).sort((a,b)=>a.d-b.d);
    const visible=new Set(nearest.filter((v,i)=>i<profile.residentLimit||v.d<8).map(v=>v.i));
    for (let i=0; i<this.actors.length; i++) {
      const s = life.people[i], actor = this.actors[i], view = this.views[i];
      if (!s || !actor || !view) continue;
      const alpha = s.lastStep === Math.floor(minute) ? minute - Math.floor(minute) : 1;
      const x = s.previous.x + (s.x-s.previous.x)*alpha;
      const z = s.previous.z + (s.z-s.previous.z)*alpha;
      const distance = Math.hypot(view.x-x,view.z-z);
      view.x = x; view.z = z;
      const near = visible.has(i);
      actor.rig.group.visible = near && !(s.action === 'rest' && s.destination === profiles[i].home &&
        Math.hypot(x-places[profiles[i].home].x,z-places[profiles[i].home].z) < 1);
      view.visible = actor.rig.group.visible;
      actor.rig.group.position.set(x,0,z);
      actor.rig.group.rotation.y = s.heading;
      const moving = distance > .0001 && distance < 2;
      if (actor.rig.group.visible) {
        const clock = reduced ? 0 : time+i;
        const goal = places[s.destination];
        const arrived = goal && Math.hypot(goal.x-x,goal.z-z)<1;
        const covered = arrived && (goal.shelter || goal.cafe || s.action==='shop');
        const chatting = s.pauseUntil > minute;
        const pose:Gesture = rain && !covered ? 'rain'
          : chatting ? 'talk'
          : !arrived ? 'idle'
          : s.action==='drinkCoffee' ? 'sip'
          : s.action==='buyNewspaper' ? 'read'
          : s.action==='work' && profiles[i].occupation==='fotografo' ? 'photo'
          : s.action==='shop' ? 'receive' : 'idle';
        motionProp(actor.rig, moving && pose!=='rain' ? null : pose, clock);
        if (moving && !reduced) {
          this.phases[i] += gaitAdvance(distance / actor.rig.group.scale.y, 1);
          animateWalk(actor.rig, this.phases[i], 1);
          if (pose==='rain') carryUmbrella(actor.rig,1/30);
        }
        else gesture(actor.rig, pose, clock);
      }
      if (actor.dog) {
        actor.dog.visible = actor.rig.group.visible && s.action === 'walkDog';
        const side = s.heading + Math.PI/2;
        actor.dog.position.set(x+Math.sin(side)*0.7, 0.03, z+Math.cos(side)*0.7);
        actor.dog.rotation.y = s.heading;
      }
    }
  }
}

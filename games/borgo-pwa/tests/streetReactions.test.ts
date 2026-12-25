import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MobilityGraph } from '../src/simulation/MobilityGraph';
import { StreetMobility, type StreetActor, type StreetRoute } from '../src/simulation/StreetMobility';
import { SkidMarks, SKID_CAPACITY } from '../src/world/SkidMarks';

const road=(id:string,pts:number[],kind='residential',w=6)=>({id,pts,kind,w});
const square=()=>new MobilityGraph([road('south',[0,0,100,0]),road('north',[0,100,100,100]),road('west',[0,0,0,100]),road('east',[100,0,100,100])]);
const line:StreetRoute={points:[{x:0,z:0,width:6},{x:100,z:0,width:6},{x:0,z:0,width:6}],lengths:[0,100,200],length:200,stops:[]};
const car=():StreetActor=>({id:'c',kind:'car',route:line,at:20,speed:7,desired:8.5,wait:0,lastStop:-1,parked:0,x:20,z:0,heading:Math.PI/2,visible:true});
const walker=():StreetActor=>({id:'w',kind:'walker',route:line,at:50,speed:1,desired:1.35,wait:0,lastStop:-1,parked:0,x:50,z:0,heading:Math.PI/2,visible:true});
// Minute 28 keeps the empty signal list irrelevant; a day-time minute with no rush hour.
const MINUTE=1440*5+600;

describe('street reactions',()=>{
  it('brakes and honks when the player stands in the lane, then gives it a few seconds',()=>{
    const sim=new StreetMobility(square());sim.actors.length=0;
    const a=car();sim.actors.push(a);
    let braked=false,horns=0;
    for(let i=0;i<80;i++){
      sim.update(.1,MINUTE,{x:30,z:0});
      if(a.braking)braked=true;
      horns+=sim.drainEvents().horns.length;
    }
    expect(braked).toBe(true);
    expect(a.speed).toBeLessThan(1);
    // About 8 s of waiting: one horn, then a second after the cooldown.
    expect(horns).toBeGreaterThanOrEqual(1);
    expect(horns).toBeLessThanOrEqual(2);
    // With the lane clear the car drives off and the lamps go dark.
    for(let i=0;i<30;i++)sim.update(.1,MINUTE,{x:500,z:500});
    expect(a.speed).toBeGreaterThan(2);
    expect(a.braking).toBe(false);
  });
  it('makes a walker jump aside from a fast car and then return to the path',()=>{
    const sim=new StreetMobility(square());sim.actors.length=0;
    const w=walker();sim.actors.push(w);
    sim.update(.05,MINUTE,{x:500,z:500},{x:42,z:.4,vx:12,vz:0});
    const e=sim.drainEvents();
    expect(e.startles).toHaveLength(1);
    for(let i=0;i<10;i++)sim.update(.05,MINUTE,{x:500,z:500},null);
    expect(w.dodge!).toBeGreaterThan(.8);
    expect(w.speed).toBe(0);
    // The car was on the +z side of the walker's line, so the walker steps toward -z.
    expect(w.dodgeZ!).toBeLessThan(0);
    for(let i=0;i<200;i++)sim.update(.05,MINUTE,{x:500,z:500},null);
    expect(w.dodge!).toBeLessThan(.05);
    // A slow or distant vehicle does not startle anyone.
    sim.update(.05,MINUTE,{x:500,z:500},{x:w.x-3,z:0,vx:2,vz:0});
    sim.update(.05,MINUTE,{x:500,z:500},{x:w.x-40,z:0,vx:12,vz:0});
    expect(sim.drainEvents().startles).toHaveLength(0);
  });
  it('keeps a bounded ring of tyre marks that fade away',()=>{
    const scene=new THREE.Scene(), skids=new SkidMarks(scene);
    for(let i=0;i<SKID_CAPACITY+40;i++)skids.add(i*.5,0,0,1);
    expect(skids.live(2)).toBe(SKID_CAPACITY);
    skids.update(30);
    expect(skids.live(30)).toBe(0);
    const m=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),sc=new THREE.Vector3();
    skids.mesh.getMatrixAt(0,m);m.decompose(p,q,sc);
    expect(sc.x).toBe(0);
    skids.dispose();
  });
});

describe('level crossing', () => {
  it('holds cars before a short closure instead of sending them on a detour, then lets them go', () => {
    const sim = new StreetMobility(square()); sim.actors.length = 0;
    const a = car(); sim.actors.push(a);
    const route = a.route;
    sim.setClosures([{ x: 60, z: 0, radius: 6, hold: true }]);
    for (let i = 0; i < 150; i++) sim.update(.1, MINUTE, { x: 500, z: 500 });
    // Waiting before the barrier, on the same route (no detour).
    expect(a.route).toBe(route);
    expect(a.x).toBeLessThan(54);
    expect(a.speed).toBeLessThan(0.5);
    sim.setClosures([]);
    for (let i = 0; i < 80; i++) sim.update(.1, MINUTE, { x: 500, z: 500 });
    expect(a.x).toBeGreaterThan(66);
  });
});

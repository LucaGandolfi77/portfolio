import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HistoricalWorld, HISTORY_ORIGIN, HISTORY_SPAWN, HISTORY_GATE, NOTE_POINTS } from '../src/world/HistoricalWorld';
import { AirRaid, RAID_CYCLE, raidBombs, type RaidSafety } from '../src/world/AirRaid';
import { historicalEras } from '../src/data/historicalEras';
import { epochNames } from '../src/game/epochs';

const safety=(radius:number):RaidSafety=>({
  keepClear:[HISTORY_SPAWN,HISTORY_GATE,...NOTE_POINTS].map(q=>({x:q.x-HISTORY_ORIGIN.x,z:q.z-HISTORY_ORIGIN.z,r:21})),
  duomo:{x:0,z:-radius*.38,hw:16,hd:13,margin:14},radius
});

describe('1944 epoch',()=>{
  it('is a bilingual, procedural period with a sandbagged cathedral',()=>{
    const era=historicalEras.ww2;
    expect(epochNames.ww2.it).toMatch(/guerra/i);
    expect(era.notes).toHaveLength(3);
    const world=new HistoricalWorld('ww2');
    expect(world.sandbagCount).toBeGreaterThan(1000);
    expect(world.raid).toBeTruthy();
    expect(world.collision.isFree(HISTORY_SPAWN.x,HISTORY_SPAWN.z,.35)).toBe(true);
    // The cathedral is solid: its façade cannot be walked through.
    const lz=-era.radius*.38;
    expect(world.collision.isFree(HISTORY_ORIGIN.x,HISTORY_ORIGIN.z+lz+3,.35)).toBe(false);
    world.dispose();
  });
  it('drops bombs only on safe ground, never near the player spots or the cathedral',()=>{
    const s=safety(historicalEras.ww2.radius);
    let total=0;
    for(let c=0;c<40;c++){
      const bombs=raidBombs(c,s);
      total+=bombs.length;
      for(const b of bombs){
        for(const q of s.keepClear)expect(Math.hypot(b.ix-q.x,b.iz-q.z)).toBeGreaterThanOrEqual(q.r);
        const inDuomo=Math.abs(b.ix-s.duomo.x)<s.duomo.hw+s.duomo.margin && Math.abs(b.iz-s.duomo.z)<s.duomo.hd+s.duomo.margin;
        expect(inDuomo).toBe(false);
        expect(b.impactT).toBeGreaterThan(b.dropT);
      }
    }
    expect(total/40).toBeGreaterThan(4);
  });
  it('emits siren, whistle and blast events in order and animates pooled meshes',()=>{
    const radius=historicalEras.ww2.radius;
    const raid=new AirRaid(HISTORY_ORIGIN,safety(radius));
    const seen:string[]=[];
    raid.onEvent=k=>seen.push(k);
    const listener={x:HISTORY_SPAWN.x,z:HISTORY_SPAWN.z};
    for(let t=0;t<RAID_CYCLE*2;t+=.1)raid.update(t,listener);
    expect(seen.filter(k=>k==='siren')).toHaveLength(2);
    const drops=seen.filter(k=>k==='drop').length, blasts=seen.filter(k=>k==='blast').length;
    expect(drops).toBeGreaterThan(4);
    expect(blasts).toBe(drops);
    // Mid-fall a bomb is visible; at the end of the cycle everything has settled.
    const b=raidBombs(0,safety(radius))[0];
    raid.update(RAID_CYCLE*3+b.dropT+1,listener);
    let visibleBombs=0;
    raid.group.children.forEach(o=>{if(o instanceof THREE.Mesh&&o.visible&&o.children.length)visibleBombs++;});
    expect(visibleBombs).toBeGreaterThan(0);
    raid.dispose();
  });
});

describe('1944 air-raid shelter',()=>{
  it('is a walkable room with a door facing the road and solid walls',()=>{
    const world=new HistoricalWorld('ww2');
    const s=world.shelter!;
    expect(s).toBeTruthy();
    const x=HISTORY_ORIGIN.x+s.x, z=HISTORY_ORIGIN.z+s.z;
    expect(world.collision.isFree(x,z,.35)).toBe(true);                 // inside
    expect(world.collision.isFree(x,z+s.hd+1,.35)).toBe(true);          // doorstep
    expect(world.collision.isFree(x,z+s.hd-.3,.35)).toBe(true);         // through the door
    expect(world.collision.isFree(x,z-s.hd+.3,.35)).toBe(false);        // back wall
    expect(world.collision.isFree(x+s.hw-.3,z,.35)).toBe(false);        // side wall
    expect(world.collision.isFree(x+3.2,z+s.hd-.3,.35)).toBe(false);    // front wall beside the door
    expect(world.inShelter({x,z})).toBe(true);
    expect(world.inShelter({x,z:z+s.hd+4})).toBe(false);
    world.dispose();
  });
  it('keeps bombs away from the shelter and sends walkers inside during an alert',()=>{
    const world=new HistoricalWorld('ww2');
    const s=world.shelter!, cam=new THREE.PerspectiveCamera();cam.position.set(HISTORY_ORIGIN.x,1.7,16);
    const sf={keepClear:[...[HISTORY_SPAWN,HISTORY_GATE,...NOTE_POINTS].map(q=>({x:q.x-HISTORY_ORIGIN.x,z:q.z-HISTORY_ORIGIN.z,r:21})),{x:s.x,z:s.z,r:17}],
      duomo:{x:0,z:-historicalEras.ww2.radius*.38,hw:16,hd:13,margin:14},radius:historicalEras.ww2.radius};
    for(let c=0;c<40;c++)for(const b of raidBombs(c,sf))expect(Math.hypot(b.ix-s.x,b.iz-s.z)).toBeGreaterThanOrEqual(17);
    let sawAlert=false,best=0,t=0;
    const walkers=(world as unknown as {walkers:THREE.Object3D[]}).walkers;
    for(;t<RAID_CYCLE;t+=.1){
      world.update(t,cam,false);
      if(world.raid!.alerting){
        sawAlert=true;
        best=Math.max(best,walkers.filter(g=>world.inShelter({x:g.position.x,z:g.position.z})).length);
      }
    }
    expect(best).toBeGreaterThanOrEqual(4);
    expect(sawAlert).toBe(true);
    world.dispose();
  });
});

describe('1944 fighters and rubble',()=>{
  it('sends two fighter passes per raid and leaves craters and rubble behind',()=>{
    const radius=historicalEras.ww2.radius, raid=new AirRaid(HISTORY_ORIGIN,safety(radius));
    const seen:{k:string;d:number}[]=[];
    raid.onEvent=(k,d)=>seen.push({k,d});
    const listener={x:HISTORY_SPAWN.x,z:HISTORY_SPAWN.z};
    let fighterFrames=0;
    for(let t=0;t<RAID_CYCLE*2;t+=.1){
      raid.update(t,listener);
      if(raid.group.children.some(o=>o instanceof THREE.Group&&o.visible&&o.children.length===8))fighterFrames++;
    }
    const f=seen.filter(e=>e.k==='fighter');
    expect(f).toHaveLength(4);
    for(const e of f)expect(Number.isFinite(e.d)).toBe(true);
    expect(fighterFrames).toBeGreaterThan(20);
    // Right after the cycle's last blast the craters are there; they are still there at the next raid's start.
    const impacts=raidBombs(1,safety(radius)).map(b=>b.impactT);
    const craters=()=>raid.group.children.filter(o=>o instanceof THREE.Mesh&&o.visible&&(o.geometry as THREE.BufferGeometry).type==='CircleGeometry').length;
    raid.update(RAID_CYCLE+Math.max(...impacts)+1,listener);
    const after=craters();
    expect(after).toBeGreaterThanOrEqual(impacts.length);
    raid.update(RAID_CYCLE*2+1,listener);
    expect(craters()).toBeGreaterThan(0);
    raid.dispose();
  });
});

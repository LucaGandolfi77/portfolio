import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HistoricalWorld, HISTORY_ORIGIN } from '../src/world/HistoricalWorld';
import { EraEvents, eraEventPlan } from '../src/world/EraEvents';
import { historicalEras } from '../src/data/historicalEras';
import { epochOrder, type AlternateEpoch } from '../src/game/epochs';

const alternates=epochOrder.filter(e=>e!=='present'&&e!=='eighties') as AlternateEpoch[];
const withEvents=alternates.filter(e=>eraEventPlan(e,historicalEras[e].radius));

describe('era set pieces',()=>{
  it('give the middle and late eras a recurring event and leave the earliest quiet',()=>{
    for(const e of ['bronze','iron','donnino'] as const)expect(eraEventPlan(e,historicalEras[e].radius)).toBeNull();
    expect(withEvents).toEqual(['roman','medieval','ottocento','fifties','seventies','nineties','future']);
    for(const e of withEvents){
      const plan=eraEventPlan(e,historicalEras[e].radius)!;
      expect(plan.cycle).toBeGreaterThan(20);
      expect(plan.title.it.length).toBeGreaterThan(8);expect(plan.title.en.length).toBeGreaterThan(8);
      expect(plan.calls.filter(c=>c.announce)).toHaveLength(1);
      for(const c of plan.calls){expect(c.at).toBeGreaterThanOrEqual(0);expect(c.at).toBeLessThan(plan.cycle);}
    }
  });
  it('fires its calls in order, once per cycle, with a finite distance',()=>{
    for(const e of withEvents){
      const radius=historicalEras[e].radius,ev=new EraEvents(e,radius,HISTORY_ORIGIN),plan=ev.plan;
      const seen:number[]=[];let announced=0;
      ev.onEvent=(_k,_v,d,a)=>{expect(Number.isFinite(d)).toBe(true);seen.push(d);if(a)announced++;};
      for(let t=0;t<=plan.cycle*2.5;t+=.25)ev.update(t,{x:HISTORY_ORIGIN.x,z:16});
      expect(seen.length).toBeGreaterThanOrEqual(plan.calls.length*2);
      expect(announced).toBeGreaterThanOrEqual(2);
      ev.dispose();
    }
  });
  it('moves actors across the scene without NaN, and builds inside every world',()=>{
    for(const e of withEvents){
      const world=new HistoricalWorld(e);
      expect(world.events).toBeTruthy();
      const cam=new THREE.PerspectiveCamera();cam.position.set(HISTORY_ORIGIN.x,1.7,16);
      let visibleFrames=0;
      for(let t=0;t<world.events!.plan.cycle*1.5;t+=.5){
        world.update(t,cam,false);
        world.events!.group.traverse(o=>{
          expect(Number.isFinite(o.position.x+o.position.y+o.position.z)).toBe(true);
        });
        if(world.events!.group.children.some(c=>c.visible))visibleFrames++;
      }
      expect(visibleFrames).toBeGreaterThan(5);
      world.dispose();
    }
  });
});

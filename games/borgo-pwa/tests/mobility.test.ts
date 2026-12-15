import { describe, expect, it } from 'vitest';
import { MobilityGraph, laneRoute, segmentDistance, type MapPoint } from '../src/simulation/MobilityGraph';
import { StreetMobility, busDepartures, busService, deliveryHours, makeStreetRoute,
  sampleStreetRoute, schoolRush, signalPhase, type StreetActor, type StreetRoute } from '../src/simulation/StreetMobility';

const road=(id:string,pts:number[],kind='residential',w=6)=>({id,pts,kind,w});
const square=()=>new MobilityGraph([
  road('south',[0,0,100,0]),road('north',[0,100,100,100]),
  road('west',[0,0,0,100]),road('east',[100,0,100,100]),
  road('walk',[50,-20,50,120],'footway',1.8)
]);
const route:StreetRoute={points:[{x:0,z:0,width:6},{x:100,z:0,width:6},{x:0,z:0,width:6}],
  lengths:[0,100,200],length:200,stops:[{at:50,kind:'signal',node:0,axis:'x'}]};
const actor=():StreetActor=>({id:'test',kind:'car',route,at:40,speed:5,desired:8,
  wait:0,lastStop:-1,parked:0,x:40,z:0,heading:Math.PI/2,visible:true});

describe('shared street graph',()=>{
  it('connects geometric intersections and respects mode restrictions',()=>{
    const g=square();
    expect(g.route({x:50,z:-19},{x:50,z:119},'foot').length).toBeGreaterThan(1);
    const car=g.route({x:0,z:0},{x:100,z:0},'car',[],1);
    expect(car.length).toBeGreaterThan(1);
    expect(g.route({x:50,z:-20},{x:50,z:120},'car',[],1)).toEqual([]);
    const lane=laneRoute(car,'car');
    expect(lane[0].z).toBeLessThan(0);
  });
  it('routes around closures and refuses obstructed lanes',()=>{
    const g=square(), closure={x:50,z:0,radius:12};
    const path=g.route({x:0,z:0},{x:100,z:0},'car',[closure],2);
    expect(path.length).toBeGreaterThan(2);
    for(let i=1;i<path.length;i++)expect(segmentDistance(closure,path[i-1],path[i]).distance).toBeGreaterThanOrEqual(12);
    g.applyClearance((x,z)=>Math.hypot(x-50,z)<10?false:true);
    expect(g.routeClear([{x:0,z:0},{x:100,z:0}],'car')).toBe(false);
  });
  it('samples continuous routes in both directions',()=>{
    const r=makeStreetRoute(square(),[{x:0,z:0},{x:100,z:0},{x:100,z:100},{x:0,z:0}],'car')!;
    expect(r.length).toBeGreaterThan(300);
    expect(sampleStreetRoute(r,0).x).toBeCloseTo(r.points[0].x);
    expect(sampleStreetRoute(r,r.length).z).toBeCloseTo(r.points.at(-1)!.z);
  });
});

describe('street operation',()=>{
  it('uses exclusive signal phases, service hours and weekday school peaks',()=>{
    for(let minute=0;minute<56;minute+=0.1) {
      expect(signalPhase(0,'x',minute)==='green' && signalPhase(0,'z',minute)==='green').toBe(false);
    }
    expect(signalPhase(0,'x',11)).toBe('amber');
    expect(signalPhase(0,'z',13.5)).toBe('red');
    expect(schoolRush(780)).toBe(true);
    expect(schoolRush(5*1440+780)).toBe(false);
    expect(deliveryHours(480)).toBe(true);
    expect(deliveryHours(780)).toBe(false);
    expect(busService(1380)).toBe(false);
  });
  it('holds a car at red, then releases it on green',()=>{
    const sim=new StreetMobility(square());sim.actors.length=0;
    const a=actor();sim.actors.push(a);
    for(let i=0;i<200;i++)sim.update(0.05,14,{x:500,z:500});
    expect(a.at).toBeLessThanOrEqual(50);
    sim.update(0.05,28,{x:500,z:500});
    for(let i=0;i<30;i++)sim.update(0.05,28,{x:500,z:500});
    expect(a.at).toBeGreaterThan(50);
  });
  it('publishes the next departures and skips the night',()=>{
    const departures=busDepartures(route,0,23*60+5,60);
    expect(departures[0]).toBe(1440+360);
    expect(departures).toHaveLength(3);
  });
  it('creates moving actors, mapped stops and crossings on the actual city network',()=>{
    const sim=new StreetMobility();
    expect(sim.actors.some(a=>a.kind==='car')).toBe(true);
    expect(sim.actors.some(a=>a.kind==='bike')).toBe(true);
    expect(sim.actors.some(a=>a.kind==='van')).toBe(true);
    expect(sim.actors.some(a=>a.kind==='bus')).toBe(true);
    expect(sim.busStops.length).toBeGreaterThan(0);
    expect(sim.crossings.length).toBeGreaterThan(0);
    const far:MapPoint={x:1400,z:1400};
    for(let i=0;i<40;i++)sim.update(0.05,1020+i*0.05,far);
    expect(sim.actors.every(a=>Number.isFinite(a.x+a.z+a.speed))).toBe(true);
  });
});

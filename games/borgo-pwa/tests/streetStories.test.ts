import { describe, expect, it } from 'vitest';
import { MAINLINE_CYCLE, highspeedNear } from '../src/game/mainline';
import { STREET_MISSIONS, CHARACTERS, missionReady, hoursLabel, advance, nextMission, pathPoint, readStreets, startRun, timeLeft, stepTarget, failReason, type Pt } from '../src/game/streetStories';
import { mobilityGraph } from '../src/simulation/MobilityGraph';
import { makeStreetRoute } from '../src/simulation/StreetMobility';

describe('Storie di strada',()=>{
  it('is a bilingual chain of five missions with three recurring characters',()=>{
    expect(STREET_MISSIONS.length).toBeGreaterThanOrEqual(5);
    expect(new Set(STREET_MISSIONS.map(m=>m.id)).size).toBe(STREET_MISSIONS.length);
    const voices=new Set(STREET_MISSIONS.flatMap(m=>[...m.intro,...m.outro].map(l=>l.who)));
    expect([...voices].sort()).toEqual(Object.keys(CHARACTERS).sort());
    for(const m of STREET_MISSIONS){
      expect(m.title.it&&m.title.en).toBeTruthy();
      for(const l of [...m.intro,...m.outro]){expect(l.text.it.length).toBeGreaterThan(5);expect(l.text.en.length).toBeGreaterThan(5);}
      expect(m.steps[0].kind).toBe('board');
    }
  });
  it('places every meeting point and destination on the real road network',()=>{
    const g=mobilityGraph();
    const meets=STREET_MISSIONS.map(m=>m.meet);
    for(const p of meets)expect(g.project(p,'foot',10),JSON.stringify(p)).not.toBeNull();
    const pts:Pt[]=STREET_MISSIONS.flatMap(m=>[...m.steps.flatMap(s=>s.kind==='reach'||s.kind==='careful'?[s.at]:s.kind==='follow'?s.path:[])]);
    for(const p of pts)expect(g.project(p,'car',8),JSON.stringify(p)).not.toBeNull();
    const follow=STREET_MISSIONS.find(m=>m.id==='pedinamento')!.steps.find(s=>s.kind==='follow')!;
    if(follow.kind!=='follow')throw new Error();
    const snapped=follow.path.map(p=>g.project(p,'car',35)!);
    expect(makeStreetRoute(g,snapped,'car')).not.toBeNull();
  });
  it('gives every timed leg enough time to drive it along the roads at a city pace',()=>{
    const g=mobilityGraph();
    for(const m of STREET_MISSIONS){
      let from=g.project(m.meet,'car',40)!;
      for(const s of m.steps){
        if(s.kind!=='reach'&&s.kind!=='careful')continue;
        const to=g.project(s.at,'car',8)!, route=makeStreetRoute(g,[from,to],'car');
        expect(route,m.id+' '+s.label.it).not.toBeNull();
        // 9 m/s average (about 32 km/h, well under the car's 54 km/h top speed) plus a margin.
        if(s.kind==='reach'&&s.limit)expect(s.limit,m.id+' '+s.label.it+' '+Math.round(route!.length)).toBeGreaterThanOrEqual(route!.length/9+10);
        from=to;
      }
    }
  });
  it('remembers completed missions and offers them in order',()=>{
    expect(nextMission(readStreets(null))!.id).toBe('chiavi');
    const p=readStreets({done:['chiavi','corsa','bogus']});
    expect(p.done).toEqual(['chiavi','corsa']);
    expect(nextMission(p)!.id).toBe('pedinamento');
    expect(nextMission(readStreets({done:STREET_MISSIONS.map(m=>m.id)}))).toBeNull();
  });
  it('runs a timed drive: board, reach in a car, fail on time and retry from the first drive',()=>{
    const m=STREET_MISSIONS[0], run=startRun(m), far={x:999,z:999};
    expect(advance(run,{pos:far,inCar:false,bumped:false},.1)).toBe('none');
    expect(advance(run,{pos:far,inCar:true,bumped:false},.1)).toBe('step');
    const s1=m.steps[1];if(s1.kind!=='reach')throw new Error();
    // Arriving on foot does not count.
    expect(advance(run,{pos:s1.at,inCar:false,bumped:false},.1)).toBe('none');
    expect(stepTarget(run)).toEqual(s1.at);
    expect(timeLeft(run)).toBeCloseTo(s1.limit!-.1,5);
    expect(advance(run,{pos:far,inCar:true,bumped:false},s1.limit!)).toBe('fail');
    expect(failReason(run,'it')).toMatch(/Tempo/);
    expect(run.step).toBe(1);
    expect(advance(run,{pos:s1.at,inCar:true,bumped:false},.1)).toBe('step');
    const s2=m.steps[2];if(s2.kind!=='reach')throw new Error();
    expect(advance(run,{pos:s2.at,inCar:true,bumped:false},.1)).toBe('complete');
  });
  it('counts bumps on the careful drive and judges the follow distance',()=>{
    const careful=startRun(STREET_MISSIONS[3]);careful.step=1;
    const far={x:999,z:999};
    for(let i=0;i<2;i++)expect(advance(careful,{pos:far,inCar:true,bumped:true},.1)).toBe('none');
    expect(advance(careful,{pos:far,inCar:true,bumped:true},.1)).toBe('fail');
    const follow=startRun(STREET_MISSIONS[2]);follow.step=1;
    const t={x:0,z:0};
    expect(advance(follow,{pos:{x:20,z:0},inCar:true,bumped:false,target:t},1)).toBe('none');
    for(let i=0;i<6;i++)expect(advance(follow,{pos:{x:200,z:0},inCar:true,bumped:false,target:t},1)).toBe('none');
    expect(advance(follow,{pos:{x:200,z:0},inCar:true,bumped:false,target:t},1)).toBe('fail');
    follow.step=1;
    expect(advance(follow,{pos:{x:10,z:0},inCar:true,bumped:false,target:t,targetDone:true},.1)).toBe('complete');
  });
  it('walks a polyline with a heading and reports the end',()=>{
    const path=[{x:0,z:0},{x:10,z:0},{x:10,z:10}];
    expect(pathPoint(path,5).p).toEqual({x:5,z:0});
    expect(pathPoint(path,15).p).toEqual({x:10,z:5});
    expect(pathPoint(path,15).heading).toBeCloseTo(0);
    expect(pathPoint(path,25).done).toBe(true);
  });
});

describe('Storie di strada · the east side',()=>{
  it('adds a dawn delivery, a sunset race on Via Coduro and the high-speed shot, in that order',()=>{
    const ids=STREET_MISSIONS.map(m=>m.id);
    const at=(id:string)=>ids.indexOf(id);
    expect(at('giornali')).toBeGreaterThan(at('nebbia'));
    expect(at('coduro-sera')).toBeGreaterThan(at('giornali'));
    expect(at('alta-velocita')).toBeGreaterThan(at('coduro-sera'));
    const byId=(id:string)=>STREET_MISSIONS.find(m=>m.id===id)!;
    expect(missionReady(byId('giornali'),6)).toBe(true);
    expect(missionReady(byId('giornali'),12)).toBe(false);
    expect(missionReady(byId('coduro-sera'),19)).toBe(true);
    expect(hoursLabel(byId('coduro-sera'),'it')).toMatch(/tramonto/);
  });
  it('only takes the photo on foot, at the crossing, with the train in shot — and the train does pass',()=>{
    const m=STREET_MISSIONS.find(x=>x.id==='alta-velocita')!;
    const photo=m.steps.find(s=>s.kind==='photo')!;
    if(photo.kind!=='photo')throw new Error();
    let seen=0;
    for(let t=0;t<MAINLINE_CYCLE;t+=.5)if(highspeedNear(t,photo.at,75))seen+=.5;
    expect(seen).toBeGreaterThan(5);
    const run=startRun(m);run.step=m.steps.indexOf(photo);
    expect(advance(run,{pos:photo.at,inCar:true,bumped:false,subject:true},.1)).toBe('none');
    expect(advance(run,{pos:photo.at,inCar:false,bumped:false,subject:false},.1)).toBe('none');
    expect(advance(run,{pos:photo.at,inCar:false,bumped:false,subject:true},.1)).toBe('complete');
  });
});

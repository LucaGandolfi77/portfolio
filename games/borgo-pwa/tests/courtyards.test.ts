import * as THREE from 'three';
import {expect,it} from 'vitest';
import {ballPass,courtyardActivity,courtyards,yardPoint} from '../src/simulation/Courtyards';
import {CourtyardLife} from '../src/rendering/CourtyardLife';
import {streetLayout} from '../src/world/world';
import {FIDENZA} from '../src/data/fidenza';

const afternoon={hour:16.5,season:0,rain:false,snow:false};
const site=courtyards[0];

it('protects furniture and keeps the play area and approach clear on the Fidenza map',()=>{
  const {collision}=streetLayout();
  const ids=new Set(FIDENZA.buildings.map(b=>b.id));
  expect(courtyards.length).toBeGreaterThan(50);
  for(const s of courtyards){
    expect(ids.has(s.id)).toBe(true);
    for(const [a,d,free] of [[-2.14,.49,0],[2.12,.41,0],[-2.14,3.54,1],[2.14,3.54,1],[0,3.54,1],[2.4,1.97,1],[0,6,1]]){
      const p=yardPoint(s,a,d);
      expect(collision.isFree(p.x,p.z,.33),s.id).toBe(!!free);
    }
    expect(courtyards.some(other=>other!==s && Math.hypot(s.x-other.x,s.z-other.z)<154)).toBe(false);
  }
});

it('stages conversation, games and seasonal watering around the weather',()=>{
  const at=(hour:number,season=0)=>courtyardActivity(site,{...afternoon,hour,season});
  expect(at(9).talking).toBe(true);
  expect(at(16.5).playing).toBe(true);
  expect(at(18.75).watering).toBe(true);
  expect(at(16.5,3).watering).toBe(false);
  expect(Object.values(at(3)).some(Boolean)).toBe(false);
  for(const wet of [{rain:true},{snow:true}])
    expect(Object.values(courtyardActivity(site,{...afternoon,...wet})).some(Boolean)).toBe(false);
});

it('keeps passes continuous and the ball above the paving',()=>{
  expect(ballPass(0).x).toBe(-1.75);
  expect(ballPass(1.45).x).toBe(1.75);
  let prev=ballPass(0);
  for(let i=1;i<=300;i++){
    const p=ballPass(i*.01);
    expect(Math.abs(p.x-prev.x)).toBeLessThan(.05);
    expect(p.height).toBeGreaterThanOrEqual(0);
    expect(p.height).toBeLessThanOrEqual(.4);
    prev=p;
  }
});

it('stops movement on request and reuses the cast across streamed cells',()=>{
  const scene=new THREE.Scene(),cell=new THREE.Group(),life=new CourtyardLife();
  scene.add(cell);
  life.mount(cell,[site]);
  life.update(site,afternoon,3,true,true);
  const ball=scene.getObjectByName('Pallone')!;
  expect(ball.visible).toBe(true);
  const first=ball.position.clone();
  life.update(site,afternoon,4,true,true);
  expect(ball.position.equals(first)).toBe(true);
  life.update(site,afternoon,5,false,false);
  expect(ball.visible).toBe(false);
  life.update(site,{...afternoon,rain:true},6,true,false);
  expect(scene.getObjectByName('Pallone')).toBeUndefined();
  life.update(site,afternoon,7,true,false);
  cell.removeFromParent();
  expect(cell.children.length).toBe(0);
  scene.add(cell);
  life.mount(cell,[courtyards[1]]);
  life.update(courtyards[1],afternoon,8,true,false);
  expect(scene.getObjectByName('Pallone')===ball).toBe(true);
});

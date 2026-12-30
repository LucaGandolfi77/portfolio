import test from 'node:test';
import assert from 'node:assert/strict';
import {islands,bridges,distance,walk,walkable,capture,incubate,spawnEgg,flee,regionAt} from '../journey.js';
import {habitats} from '../wildlife.js';
test('all islands reachable by foot from the meadow',()=>{
 const reached=new Set([0]);
 assert.equal(bridges.length,13);
 for(let pass=0;pass<10;pass++)for(const a of islands)for(const b of islands){
  if(!reached.has(a.id)||reached.has(b.id)||distance(a,b)>38)continue;
  const p={...a};
  for(let n=0;n<310&&distance(p,b)>.25;n++)walk(p,b.x-p.x,b.z-p.z,1/60);
  assert.ok(distance(p,b)<.25);
  reached.add(b.id);
 }
 assert.equal(reached.size,10);
 assert.equal(walkable(100,100),false);
});
test('eggs stay on their home island and cannot be caught at range or during cooldown',()=>{
 for(const home of islands){
  const egg=spawnEgg(home,0);
  const state={egg:null,pets:[],coins:0};
  assert.ok(!capture(state,egg,0,{x:200,z:120}));
  for(let i=0;i<800;i++){
   flee(egg,home,i/60,1/60);assert.equal(regionAt(egg.x,egg.z).id,home.id);
  }
  assert.ok(capture(state,egg,20,egg));
  assert.ok(!capture(state,egg,21,egg));
  assert.equal(incubate(state,24),null);
  const {id}=incubate(state,1);
  assert.ok(habitats[home.id][2].includes(id));assert.equal(state.buddy,id);
  assert.equal(incubate(state,1),null);assert.equal(state.coins,35);
  assert.ok(!capture(state,egg,24,egg));
  assert.ok(capture(state,egg,37,egg));
  assert.notEqual(state.egg.id,id);
 }
});
test('pushing into the ocean does not advance incubation',()=>{
 const p={x:38,z:8.6},state={egg:{left:25}};
 for(let i=0;i<60;i++)incubate(state,walk(p,0,1,1/60));
 assert.equal(state.egg.left,25);
});

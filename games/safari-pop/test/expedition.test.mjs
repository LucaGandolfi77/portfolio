import test from 'node:test';
import assert from 'node:assert/strict';
import {track,buy,deposit,upgrade,unlocked,secretId,names} from '../expedition.js';
import {prepare} from '../ranch.js';
import {capture,claim,incubate,spawnEgg,islands,flee} from '../journey.js';
import {habitats} from '../wildlife.js';

function save(){
 const s={book:{},coins:1000,pets:[1]};
 prepare(s);
 return s;
}
const high=()=>.99;

test('legacy saves keep pets and the best pending egg per species',()=>{
 const s=save();
 assert.deepEqual(s.variants[1].ranks,{0:0});
 for(const stars of [1,2,3])assert.equal(track(s,0,0,stars,false,0,high).tier,stars-1);
 const best=track(s,0,0,3,true,90,high);
 assert.equal(best.tier,4);
 assert.equal(track(s,0,0,1,false,0,high),best);
 const loaded=JSON.parse(JSON.stringify(s));
 const egg={...spawnEgg(islands[0],0),track:loaded.tracks[0]};
 assert.equal(capture(loaded,egg,0,egg),true);
 assert.equal(incubate(loaded,25).id,0);
 assert.equal(capture(loaded,egg,0,egg),false);
});
test('each guardian requires all six local species',()=>{
 const s=save();
 assert.equal(new Set(names).size,70);
 habitats.forEach((zone,area)=>{
  for(const id of zone[2]){
   assert.equal(unlocked(s,area),false);s.book[id]={stars:1};
  }
  assert.equal(unlocked(s,area),true);
  assert.equal(track(s,secretId(area),area,1,false,0,high).tier,6);
 });
});
test('incubator survives reload, never replaces a carried egg or pays twice',()=>{
 const s=save();
 s.egg={id:0,tier:3,form:1,left:25};
 assert.equal(upgrade(s),true);assert.equal(upgrade(s),true);assert.equal(upgrade(s),false);
 const rolls=[0,.99];
 assert.equal(deposit(s,100,()=>rolls.shift()),true);
 s.egg={id:2,left:25};
 assert.equal(deposit(s),false);
 const loaded=JSON.parse(JSON.stringify(s));
 assert.equal(claim(loaded,20099),null);
 assert.equal(claim(loaded,20100).form,5);
 assert.equal(loaded.egg.id,2);
 assert.equal(claim(loaded,20101),null);
 assert.equal(loaded.coins,535);
});
test('legendary eggs blink and the long net works only after purchase',()=>{
 const s=save();
 const e={...spawnEgg(islands[0],0),track:track(s,0,0,3,true,90,high),blink:3};
 flee(e,{x:0,z:0},4,.01);
 assert.ok(Math.abs(e.x)>4);
 const p={x:e.x+4,z:e.z};
 assert.equal(capture(s,e,4,p),false);
 assert.equal(buy(s,'net'),true);assert.equal(buy(s,'net'),false);
 assert.equal(capture(s,e,4,p),true);
 assert.equal(s.coins,910);
});

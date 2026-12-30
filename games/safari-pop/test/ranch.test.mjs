import test from 'node:test';
import assert from 'node:assert/strict';
import {accrue,collect,expand,prepare,production,remember,quality,roll,shower,atBase} from '../ranch.js';
import {walk,incubate} from '../journey.js';

test('legacy pets, album and incubating egg survive migration',()=>{
 const s={pets:[1,3,7],egg:{id:5,left:2},coins:2,book:{1:{stars:3}}};
 prepare(s);
 assert.deepEqual(s.pen,[1,3]);
 assert.equal(production(s),2);
 incubate(s,2);
 assert.deepEqual(quality(s,5),{tier:0,form:0});
 assert.equal(s.book[1].stars,3);
});
test('idle income stops at four hours and cannot be collected twice',()=>{
 const s={pets:[0,1],coins:0};
 prepare(s,0);
 accrue(s,18e6);
 assert.equal(collect(s),480);
 accrue(s,18e6);
 assert.equal(collect(s),0);
 assert.equal(expand(s),true);
 assert.equal(s.coins,380);
});
test('all rarities and forms can roll, during the event rare traits are easier to find',()=>{
 const rolls=[.8,.4,.2,.08,.03,.01,.001].map(n=>roll(0,()=>n));
 assert.deepEqual(rolls.map(v=>v.tier),[0,1,2,3,4,5,6]);
 assert.equal(new Set(rolls.map(v=>v.form)).size,5);
 assert.equal(shower(80),true);assert.equal(shower(110),false);
 assert.ok(roll(270,()=>.6).tier>roll(0,()=>.6).tier);
});
test('a weaker duplicate never replaces the best rank of a mutation',()=>{
 const s={pets:[1]};prepare(s);
 remember(s,1,{tier:5,form:3});remember(s,1,{tier:2,form:3});
 assert.equal(production(s),12);
 assert.deepEqual(s.variants[1].ranks,{0:0,3:5});
});
test('reach the base from the meadow without fast travel',()=>{
 const p={x:0,z:0};
 for(let i=0;i<230;i++)walk(p,0,1,1/60);
 assert.ok(atBase(p.x,p.z));
});

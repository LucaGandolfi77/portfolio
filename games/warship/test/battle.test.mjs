import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBattle, tick, fire, repair, focusNext, lock, wave, classes, BOUND, islands, distance} from '../battle.js';

const step = (g, n, throttle=0, turn=0) => {
  for(let i=0;i<n;i++) tick(g,1/60,throttle,turn);
};

test('all seven Blender exports have vertex colours and independent moving parts',()=>{
  for(const name of ['flagship',...Object.keys(classes),'beacon','reef']){
    const b=readFileSync(new URL('../models/'+name+'.glb',import.meta.url));
    assert.equal(b.toString('ascii',0,4),'glTF');
    assert.equal(b.readUInt32LE(8),b.length);
    const gltf=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
    for(const m of gltf.meshes)assert.ok('COLOR_0' in m.primitives[0].attributes);
    if(['reef','beacon'].includes(name))continue;
    const nodes=gltf.nodes.map(n=>n.name);
    for(const part of ['Radar','Hull','Battery0'])assert.ok(nodes.includes(part));
    if(name==='heavy')assert.ok(nodes.includes('Battery1'));
  }
});

test('one opening salvo scores once, never during reload',()=>{
  const g=createBattle();
  assert.equal(lock(g).kind,'normal');
  assert.ok(fire(g));assert.ok(!fire(g));
  step(g,100);
  assert.equal(g.events.filter(e=>e.kind==='flash').length,3);
  assert.equal(g.score,100);
  assert.equal(g.enemies.length,1);
  assert.ok(!fire(g));
  step(g,51);
  assert.ok(fire(g));
});
test('island cover prevents lock and absorbs shots',()=>{
  const g=createBattle();
  g.enemies.length=1;
  Object.assign(g.enemies[0],{x:6,z:-104});
  assert.equal(lock(g),null);
  fire(g);step(g,120);
  assert.equal(g.enemies[0].hp,75);
  assert.equal(g.shells.length,0);
});
test('repair is capped, consumes its cooldown only when needed',()=>{
  const g=createBattle();
  assert.ok(!repair(g));g.player.hp=82;
  assert.ok(repair(g));assert.equal(g.player.hp,100);
  g.player.hp=60;assert.ok(!repair(g));
});
test('player cannot leave the map or sail through a reef',()=>{
  const g=createBattle();
  for(let i=0;i<800;i++){
    step(g,1,1);
    assert.ok(Math.abs(g.player.z)<=BOUND);
    for(const [x,z,r] of islands)assert.ok(distance(g.player,{x,z})>=r);
  }
});
function campaign(evade){
  const g=createBattle();
  for(let i=0;i<90*60&&!g.result;i++){
    if(!lock(g)&&!g.focus)focusNext(g);
    if(lock(g)&&!g.player.reload)fire(g);
    if(g.player.hp<72)repair(g);
    step(g,1,evade&&g.strike?1:0);
  }
  return g;
}
test('three waves can be won, then play continues in endless mode',()=>{
  const g=campaign(true);
  assert.equal(g.result,'won');assert.equal(g.score,900);
  g.result='';wave(g);
  assert.equal(g.wave,4);assert.equal(g.enemies.length,4);
  assert.equal(g.score,900);
});
test('stationary ship is vulnerable to the barrage and defeat stops simulation',()=>{
  const g=campaign(false);
  assert.equal(g.result,'lost');assert.equal(g.player.hp,0);
  const end=g.time;
  step(g,120);assert.equal(end,g.time);assert.ok(!fire(g));
});

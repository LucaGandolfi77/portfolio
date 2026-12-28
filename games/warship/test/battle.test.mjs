import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBattle, tick, fire, repair, focusNext, lock, wave, fleet, zone, classes, BOUND, islands, distance} from '../battle.js';

const step = (g, n, throttle=0, turn=0) => {
  for(let i=0;i<n;i++) tick(g,1/60,throttle,turn);
};

test('all Blender exports have vertex colours and independent moving parts',()=>{
  for(const name of [...Object.keys(fleet),...Object.keys(classes),'beacon','reef']){
    const b=readFileSync(new URL('../models/'+name+'.glb',import.meta.url));
    assert.equal(b.toString('ascii',0,4),'glTF');
    assert.equal(b.readUInt32LE(8),b.length);
    const gltf=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
    for(const m of gltf.meshes)assert.ok('COLOR_0' in m.primitives[0].attributes);
    if(['reef','beacon'].includes(name))continue;
    const nodes=gltf.nodes.map(n=>n.name);
    for(const part of ['Radar','Hull','Battery0','Barrels0'])assert.ok(nodes.includes(part));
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

test('all hulls fire their own salvo and heal up to their own armour',()=>{
  for(const [kind,ship] of Object.entries(fleet)){
    const g=createBattle('campaign',kind);
    g.player.hp-=10;
    assert.ok(repair(g)); assert.equal(g.player.hp,ship.hp);
    fire(g);step(g,40);
    assert.equal(g.events.filter(e=>e.kind==='flash').length,ship.rounds);
    assert.ok(g.player.reload>0);
  }
});
test('capture needs five seconds in each sector even after clearing the fleet',()=>{
  const g=createBattle('capture');
  for(let i=1;i<=3;i++){
    assert.equal(g.wave,i);
    g.enemies=[];
    step(g,320);
    assert.equal(g.capture,0);
    Object.assign(g.player,zone(g));
    step(g,290);assert.equal(g.wave,i);
    step(g,12);
  }
  assert.equal(g.result,'won');
  assert.equal(g.score,750);
});
test('hunt ends as soon as the flagship sinks, even with live escorts',()=>{
  const g=createBattle('hunt');
  assert.equal(lock(g).kind,'fortress');
  lock(g).hp=25;
  fire(g);step(g,90);
  assert.equal(g.result,'won');
  assert.equal(g.enemies.length,4);
});
test('blitz rewards twelve kills or ends at the deadline',()=>{
  const g=createBattle('blitz');
  g.score=1100;fire(g);step(g,100);
  assert.equal(g.result,'won');
  const late=createBattle('blitz');
  late.time=89.99;step(late,1);
  assert.equal(late.result,'lost');
});
test('survival keeps spawning past wave three and caps concurrent ships',()=>{
  const g=createBattle('endless');
  for(let i=1;i<=10;i++){
    assert.equal(g.enemies.length,Math.min(8,i+2));
    g.enemies=[];step(g,182);
    assert.equal(g.result,'');
  }
});

test('each shot resets recoil and the barrel settles without moving the hitbox',()=>{
  const g=createBattle();
  fire(g);step(g,1);
  assert.equal(g.player.recoil,1);
  step(g,8);assert.ok(g.player.recoil<1);
  step(g,3);assert.equal(g.player.recoil,1);
  step(g,42);assert.equal(g.player.recoil,0);
  assert.equal(g.player.x,0);assert.equal(g.player.z,8);
});
test('outer sectors are reachable in open water and navigation stops at the new edge',()=>{
  const g=createBattle('capture');
  assert.equal(BOUND,480);
  assert.equal(islands.length,79);
  for(g.wave=1;g.wave<=3;g.wave++){
    const obj=zone(g);
    if(g.wave>1)assert.ok(Math.abs(obj.x)>240);
    for(const [x,z,r] of islands)assert.ok(distance(obj,{x,z})>r+20);
  }
  const sea=createBattle();
  sea.player.z=-BOUND+1;
  step(sea,60,1);
  assert.equal(sea.player.z,-BOUND);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { HEIGHT, WIDTH, STEP, RADII, advance, step, guide, drop, createGame, bubble } from '../physics.js';

function simulate(g,seconds) {
  for (let i=0; i<Math.round(seconds/STEP); i++) step(g);
}

test('same fall, impact and rolling at 30, 60 and 120 Hz', () => {
  function run(hz) {
    const g = createGame();
    g.balls.push(bubble(3,180,HEIGHT-32), bubble(0,193,40));
    const trace = [];
    for (let i=1;i<=hz*2;i++) {
      advance(g,1/hz);
      if (i%(hz/10) === 0) trace.push(g.balls.map(b=>[b.x,b.y,b.vx,b.vy]));
    }
    return trace;
  }
  assert.deepEqual(run(30),run(120));
  assert.deepEqual(run(60),run(120));
});

test('one launch per cooldown and a single opening merge', () => {
  const g = createGame();
  assert.ok(drop(g,180));
  assert.ok(!drop(g,180));
  simulate(g,.7);
  assert.ok(drop(g,180));
  simulate(g,2);
  assert.equal(g.score,20);
  assert.ok(g.balls.length <= 1);
  assert.ok(!g.over);
});

test('impact transfers momentum only when approaching', () => {
  for (const speed of [100,-100]) {
    const g = createGame();
    const a = bubble(0,100,300), b = bubble(1,151,300);
    a.vx = speed;
    g.balls.push(a,b);
    step(g);
    if (speed > 0) assert.ok(b.vx>0);
    else assert.equal(b.vx,0);
    assert.ok(b.x-a.x>=a.r+b.r-.001);
  }
});

test('walls and predicted landing respect the full radius', () => {
  const g = createGame();
  g.current = 6;
  g.balls.push(bubble(0,170,HEIGHT-26));
  assert.equal(guide(g,-3).x,RADII[6]);
  assert.equal(guide(g,WIDTH+3).x,WIDTH-RADII[6]);
  assert.equal(guide(g,170).y,HEIGHT-52-RADII[6]);
  drop(g,WIDTH);
  simulate(g,4);
  assert.ok(g.balls.every(b=>b.x>=b.r && b.x+b.r<=WIDTH && b.y+b.r<=HEIGHT));
  assert.ok(g.idle>=.6);
});

test('overlapping last-level pair clears and wakes the unsupported bubble', () => {
  const g = createGame();
  const upper = bubble(0,180,420);
  g.balls.push(bubble(6,180,500),bubble(6,180,500),upper);
  simulate(g,2);
  assert.equal(g.score,20);
  assert.equal(g.balls.length,1);
  assert.equal(upper.y,HEIGHT-upper.r);
});

test('temporary overflow recovers but a persistent stack ends play', () => {
  const g = createGame();
  let bottom = HEIGHT;
  for (let i=0;i<9;i++) {
    const level = i%2;
    g.balls.push(bubble(level,180,bottom-RADII[level]));
    bottom -= 2*RADII[level];
  }
  simulate(g,1.3);
  assert.ok(g.danger>0 && !g.over);
  const stack = structuredClone(g);
  g.balls.pop();
  simulate(g,2);
  assert.equal(g.danger,0);
  assert.ok(!g.over);
  simulate(stack,2);
  assert.ok(stack.over);
  assert.ok(!drop(stack,40));
});

import { test, eq, ok, near, summary } from '../../_kit/test-harness.js';
import { aim, dt, floor, fruit, landing, radii, release, start, step, W } from '../js/game.js';

let passed = 0, total = 0;
const run = (n, f) => { total++; if (test(n, f)) passed++; };
function advance(g, seconds) {
  for (let i=0; i<Math.round(seconds/dt); i++) step(g);
}

run('starting fruit stay separated and score starts at zero', () => {
  const g=start();
  advance(g,5);
  eq(g.score,0);
  eq(g.balls.length,10);
});
run('aim respects walls and predicts first contact', () => {
  const g=start();
  g.balls=[fruit(4,100,floor-49)];
  eq(aim(g,-40),radii[0]);
  eq(aim(g,500),W-radii[0]);
  near(landing(g,100),floor-98-radii[0]);
  eq(landing(g,300),floor-radii[0]);
});
run('one drop consumes one move and advances the preview', () => {
  const g=start('limited');
  const next=g.next;
  ok(release(g,210));
  ok(!release(g,100));
  eq(g.current,next);
  eq(g.left,29);
});
run('opening sequence teaches a three-step combo', () => {
  const g=start();
  for (const score of [10,90,360]) {
    ok(release(g,210));
    advance(g,.8);
    eq(g.score,score);
  }
  advance(g,2);
  eq(g.chain,0);
});
run('daily seed produces the same sequence and result', () => {
  function replay() {
    const g=start('daily',20261225);
    for(let i=0;i<50;i++){
      ok(release(g,210));
      advance(g,.7);
    }
    advance(g,5);
    eq(g.result,'done');
    eq(g.left,0);
    ok(!release(g,210));
    return g.score;
  }
  eq(replay(),replay());
});
run('last drop still earns points before the round ends', () => {
  const g=start('limited');
  g.left=1;
  release(g,210);
  advance(g,.7);
  eq(g.score,10);
  eq(g.result,'');
  advance(g,4);
  eq(g.result,'done');
});
run('a watermelon wins and a pair clears after continuing', () => {
  const g=start();
  g.balls=[fruit(7,120,400),fruit(7,280,400)];
  step(g);
  eq(g.result,'win');
  eq(g.balls.length,1);
  eq(g.balls[0].level,8);
  g.result='';
  g.balls.push(fruit(8,50,400));
  step(g);
  eq(g.balls.length,0);
  eq(g.result,'');
});
run('overfilled basket gets a grace period then stops play', () => {
  const g=start();
  g.balls=[fruit(8,98,494),fruit(7,83,314),fruit(8,98,134),
           fruit(7,264,509),fruit(8,279,329),fruit(7,264,149)];
  advance(g,1);
  eq(g.result,'');
  ok(g.danger>0);
  advance(g,3);
  eq(g.result,'full');
  ok(!release(g,210));
});
summary(passed,total);

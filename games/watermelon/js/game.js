import { clamp, dailySeed, seededRandom } from '../../_kit/core.js';

export const radii = [19,25,32,40,49,59,70,83,98];
export const W = 420, floor = 592, line = 130, spawn = 54, dt = 1/120;
export const modes = ['classic','limited','daily'];
export const fruit = (level,x,y) => ({ level,x,y,r:radii[level],vx:0,vy:0,age:0,angle:0 });

export function start(mode='classic', seed=dailySeed()) {
  const g = {
    mode, random:mode==='daily' ? seededRandom(seed) : Math.random,
    balls:[], score:0, combo:0, chain:0, current:0, next:1, drops:0,
    left:mode==='classic'?Infinity:mode==='daily'?50:30,
    danger:0,cool:0,quiet:0,result:'',events:[],won:false
  };
  // Starting arrangement teaches the first match without a tutorial screen.
  for(const [l,x,y] of [[4,50,540],[2,130,555],[5,220,530],[1,305,562],[3,376,550],
      [1,26,450],[3,110,453],[0,212,437],[2,315,470],[4,369,439]]) {
    g.balls.push(fruit(l,x,y));
  }
  for(let i=0;i<220;i++) step(g);
  return g;
}

export function aim(g,x) {
  const r=radii[g.current];
  return clamp(x,r,W-r);
}
export function landing(g,x) {
  const r=radii[g.current];
  let y=floor-r;
  for(const b of g.balls) {
    const h=(b.r+r)**2-(x-b.x)**2;
    if(h>0) y=Math.min(y,b.y-Math.sqrt(h));
  }
  return y;
}
export function release(g,x) {
  if(g.result || g.cool>0 || !g.left) return false;
  x=aim(g,x);
  if(landing(g,x)<spawn) return false;
  const b=fruit(g.current,x,spawn);
  b.vy=160;
  g.balls.push(b);
  g.current=g.next;
  g.next=g.drops===0?2:Math.floor(g.random()*4);
  g.drops++;
  g.left--;
  g.cool=.43;
  g.quiet=0;
  return true;
}

function merge(g,a,b,i,j) {
  const level=a.level+1;
  const x=(a.x+b.x)/2, y=(a.y+b.y)/2;
  g.balls.splice(j,1);
  g.balls.splice(i,1);
  if(level<radii.length) {
    const c=fruit(level,x,y);
    c.vy=-110;
    c.vx=(a.vx+b.vx)*.25;
    g.balls.push(c);
  }
  g.combo=g.chain>0?Math.min(5,g.combo+1):1;
  g.chain=1.6;
  g.quiet=0;
  const points=10*level*level*g.combo;
  g.score+=points;
  g.events.push({x,y,level,points,combo:g.combo});
  if(level===radii.length-1 && !g.won) {
    g.won=true;
    g.result='win';
  }
}

function contacts(g) {
  const balls=g.balls;
  for(let i=0;i<balls.length;i++) {
    const a=balls[i];
    for(let j=i+1;j<balls.length;j++) {
      const b=balls[j], dx=b.x-a.x,dy=b.y-a.y,rr=a.r+b.r;
      const d2=dx*dx+dy*dy;
      if(d2>rr*rr) continue;
      if(a.level===b.level) {
        merge(g,a,b,i,j);
        return;
      }
      const d=Math.sqrt(d2), nx=d?dx/d:1, ny=d?dy/d:0;
      const k=b.r*b.r/(a.r*a.r+b.r*b.r);
      const push=rr-d;
      const impulse=Math.max(0,((a.vx-b.vx)*nx+(a.vy-b.vy)*ny)*1.12);
      a.x-=nx*push*k; a.y-=ny*push*k;
      b.x+=nx*push*(1-k); b.y+=ny*push*(1-k);
      a.vx-=nx*impulse*k; a.vy-=ny*impulse*k;
      b.vx+=nx*impulse*(1-k); b.vy+=ny*impulse*(1-k);
    }
    if(a.x<a.r || a.x>W-a.r) {
      a.x=clamp(a.x,a.r,W-a.r);
      a.vx*=-.24;
    }
    if(a.y>floor-a.r) {
      a.y=floor-a.r;
      a.vy=-Math.abs(a.vy)*.16;
      a.vx*=.93;
    }
  }
}

export function step(g) {
  if(g.result) return;
  g.cool=Math.max(0,g.cool-dt);
  g.chain=Math.max(0,g.chain-dt);
  g.quiet+=dt;
  for(const b of g.balls) {
    b.age+=dt;
    b.vx*=.988;
    b.vy+=1750*dt;
    b.x+=b.vx*dt;
    b.y+=b.vy*dt;
    b.angle=clamp(b.angle*.996+b.vx*dt/b.r*.48,-.62,.62);
  }
  for(let i=0;i<6 && !g.result;i++) contacts(g);
  if(g.result) return;
  const high=g.balls.some(b=>b.age>.6 && b.y-b.r<line);
  g.danger=high?g.danger+dt:0;
  if(g.danger>=2.5) g.result='full';
  if(!g.left && g.quiet>1 && (g.quiet>4 || g.balls.every(b=>Math.abs(b.vx)+Math.abs(b.vy)<30))) g.result='done';
}

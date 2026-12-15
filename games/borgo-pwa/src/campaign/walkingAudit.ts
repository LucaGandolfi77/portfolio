type Point={x:number;z:number};
type Free=(x:number,z:number,r:number)=>boolean;
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);

function clear(a:Point,b:Point,free:Free) {
  const n=Math.max(1,Math.ceil(dist(a,b)/.75));
  for(let i=0;i<=n;i++)if(!free(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,.35))return false;
  return true;
}
function access(p:Point,free:Free):Point|null {
  for(let r=0;r<=20;r+=2)for(let i=0;i<(r?16:1);i++) {
    const a=i*Math.PI/8, q={x:p.x+Math.cos(a)*r,z:p.z+Math.sin(a)*r};
    if(free(q.x,q.z,.35))return q;
  }
  return null;
}
/** Collision-only pedestrian audit. Each segment and diagonal is checked. */
export function walkingPath(from:Point,to:Point,free:Free):Point[] {
  const a=access(from,free),b=access(to,free);
  if(!a || !b)return [];
  if(clear(a,b,free))return [a,b];
  const step=2, pad=55, minX=Math.min(a.x,b.x)-pad,minZ=Math.min(a.z,b.z)-pad;
  const nx=Math.ceil((Math.abs(a.x-b.x)+pad*2)/step)+1;
  const nz=Math.ceil((Math.abs(a.z-b.z)+pad*2)/step)+1;
  if(nx*nz>80000)return [];
  const point=(id:number):Point=>({x:minX+(id%nx)*step,z:minZ+Math.floor(id/nx)*step});
  const closest=(p:Point)=>Math.round((p.z-minZ)/step)*nx+Math.round((p.x-minX)/step);
  const start=closest(a),goal=closest(b);
  if(!clear(a,point(start),free) || !clear(point(goal),b,free))return [];
  const cost=new Float64Array(nx*nz).fill(Infinity),prev=new Int32Array(nx*nz).fill(-1);
  const open=new Set([start]),closed=new Set<number>();cost[start]=0;
  while(open.size) {
    let current=-1,best=Infinity;
    for(const id of open){const score=cost[id]+dist(point(id),point(goal));if(score<best){best=score;current=id;}}
    if(current<0)break;
    if(current===goal) {
      const raw:Point[]=[b];
      for(let id=goal;id!==-1;id=prev[id])raw.push(point(id));
      raw.push(a);raw.reverse();
      const smooth:Point[]=[raw[0]];
      for(let i=0;i<raw.length-1;) {
        let j=raw.length-1;while(j>i+1 && !clear(raw[i],raw[j],free))j--;
        smooth.push(raw[j]);i=j;
      }
      return smooth;
    }
    open.delete(current);closed.add(current);
    const x=current%nx,z=Math.floor(current/nx),p=point(current);
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++) {
      if((!dx && !dz) || x+dx<0 || x+dx>=nx || z+dz<0 || z+dz>=nz)continue;
      const next=current+dx+dz*nx;
      if(closed.has(next))continue;
      const q=point(next),n=cost[current]+dist(p,q);
      if(n>=cost[next] || !clear(p,q,free))continue;
      cost[next]=n;prev[next]=current;open.add(next);
    }
  }
  return [];
}

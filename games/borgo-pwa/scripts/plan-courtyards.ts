// Run with vite-node scripts/plan-courtyards.ts
import { FLOWERS, LETTERS, NPCS, TILES, VEHICLES } from '../src/data/town';
import { INTERIORS } from '../src/data/interiors';
import { FIDENZA } from '../src/data/fidenza';
import { writeFileSync } from 'node:fs';
import { streetLayout } from '../src/world/world';
import { signedArea } from '../src/data/colliders';

// Exclude only the previous plan, keeping the actual world limits and extra obstacles.
const {collision:world}=streetLayout([]);
const streets=FIDENZA.roads.flatMap(({pts,w})=>{
  const segments=[];
  for(let i=2;i<pts.length;i+=2){
    const x=pts[i-2], z=pts[i-1], dx=pts[i]-x,dz=pts[i+1]-z;
    if(dx || dz)segments.push({x,z,dx,dz,w});
  }
  return segments;
});
function roadDistance(x:number,z:number){
  let nearest=Infinity;
  for(const s of streets){
    const dx=x-s.x,dz=z-s.z;
    const t=Math.max(0,Math.min(1,(dx*s.dx+dz*s.dz)/(s.dx*s.dx+s.dz*s.dz)));
    nearest=Math.min(nearest,Math.hypot(dx-t*s.dx,dz-t*s.dz)-s.w/2);
  }
  return nearest;
}

const keepClear=[...NPCS,...VEHICLES,...TILES,...FLOWERS,...LETTERS,...FIDENZA.furniture,
  ...INTERIORS.filter(room=>!room.indoorOnly).map(room=>room.exterior)];
const sites:{id:string;x:number;z:number;angle:number}[]=[];
const centre=(b:{x:number;z:number})=>Math.hypot(b.x+280,b.z);
for(const b of [...FIDENZA.buildings].sort((a,b)=>centre(a)-centre(b))){
  if(b.landmark || b.name || b.h<5 || b.area>510 ||
    !['yes','residential','house','apartments','detached','terrace','semidetached_house'].includes(b.kind))continue;
  const p=b.poly, sign=Math.sign(signedArea(p));
  const walls=[];
  for(let i=0;i<p.length;i+=2){
    const j=(i+2)%p.length,dx=p[j]-p[i],dz=p[j+1]-p[i+1];
    const length=Math.hypot(dx,dz);
    if(length<3.2)continue;
    const u=sign*dz/length,v=-sign*dx/length;
    const x=(p[j]+p[i])/2,z=(p[j+1]+p[i+1])/2;
    if(world.isFree(x+1.4*u,z+1.4*v,.04))walls.push({x,z,u,v,length});
  }
  // The longest exposed wall hosts the entrance in city.ts.
  for(const {x,z,u,v,length} of walls.sort((a,b)=>b.length-a.length).slice(1)){
    if(length<8 || sites.some(s=>Math.hypot(x-s.x,z-s.z)<155)) continue;
    if(![-3,-2,-1,0,1,2,3].every(d=>[.85,2.1,3.4,4.7].every(f=>
      world.isFree(x+d*v+f*u,z-d*u+f*v,.8))))continue;
    if(keepClear.some(s=>Math.hypot(x+2.7*u-s.x,z+2.7*v-s.z)<9))continue;
    const gap=roadDistance(x+u*2.7,z+v*2.7);
    if(gap<5 || gap>16)continue;
    if(!world.isFree(x+u*6,z+v*6,1.3))continue;
    sites.push({id:b.id,x:+x.toFixed(3),z:+z.toFixed(3),angle:+Math.atan2(u,v).toFixed(6)});
    break;
  }
}
writeFileSync('src/content/courtyards.json','[\n'+sites.map(s=>'  '+JSON.stringify(s)).join(',\n')+'\n]\n');

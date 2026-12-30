import {reach} from './expedition.js';
import {atBase,roll,accrue,remember} from './ranch.js';
import {habitats} from './wildlife.js';

export const islands=habitats.map((_,id)=>{
 const index=[5,4,3,2,6,8,7,0,1,9].indexOf(id);
 return {id,x:(index%5-2)*38,z:index<5?-30:0};
});
export const bridges=[];
for(const a of islands)for(const b of islands){
 if((b.x-a.x===38&&a.z===b.z)||(b.z-a.z===30&&a.x===b.x)){
  bridges.push({x:(a.x+b.x)/2,z:(a.z+b.z)/2,horizontal:a.z===b.z});
 }
}
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function regionAt(x,z){
 return islands.find(i=>((x-i.x)/14.35)**2+((z-i.z)/8.65)**2<=1);
}
export function walkable(x,z){
 return atBase(x,z)||(Math.abs(x)<1.9&&z>=8&&z<=22)||!!regionAt(x,z)||bridges.some(b=>Math.abs(x-b.x)<(b.horizontal?6:1.9)&&Math.abs(z-b.z)<(b.horizontal?1.9:8));
}
export function walk(p,dx,dz,dt){
 const speed=dt*7.8/Math.max(1,Math.hypot(dx,dz));
 const x=p.x,z=p.z;
 if(walkable(x+dx*speed,z))p.x+=dx*speed;
 if(walkable(p.x,z+dz*speed))p.z+=dz*speed;
 return distance({x,z},p);
}
export function spawnEgg(home,slot){
 return {home,slot,x:home.x+[0,-7,7][slot],z:home.z+[-1,2,-3][slot],cool:0};
}
export function flee(e,p,t,dt,trap=false){
 const d=distance(e,p);
 const a=d<5.4?Math.atan2(e.x-p.x,e.z-p.z)+Math.sin(t*4)*.43:t*.9+e.slot*2;
 const tier=e.track?.tier??0;
 const v=(d<5.4?3.5+tier*.46:.65)*(trap&&d<6?.48:1);
 if(tier>=4&&d<5&&t>=e.blink){
  e.x=e.home.x+(e.x>e.home.x?-5:5);
  e.z=e.home.z+Math.sin(t)*3;
  e.blink=t+6;
 }
 const x=e.x-e.home.x+Math.sin(a)*dt*v,z=e.z-e.home.z+Math.cos(a)*dt*v;
 const scale=Math.max(1,Math.hypot(x/10.6,z/5.45));
 e.x=e.home.x+x/scale;e.z=e.home.z+z/scale;
 return a;
}
export function incubate(state,meters){
 if(!state.egg)return null;
 state.egg.left-=meters;
 if(state.egg.left>0)return null;
 const egg=state.egg;state.egg=null;
 return hatch(state,egg);
}
export function claim(state,now=Date.now()){
 if(!state.machine||now<state.machine.ready)return null;
 const egg=state.machine.egg;state.machine=null;
 return hatch(state,egg);
}
function hatch(state,egg){
 const id=egg.id;
 const fresh=!state.pets.includes(id);
 accrue(state);
 remember(state,id,egg);
 if(fresh)state.pets.push(id);
 const {tier=0,form=0}=egg;
 const reward=fresh?35:15;
 state.coins+=reward;state.buddy=id;
 return {id,reward,tier,form};
}
export function capture(state,egg,t,p){
 if(!egg||egg.cool>t||distance(egg,p)>reach(state)||state.egg)return false;
 if(egg.track){
  if(state.tracks[egg.track.id]!==egg.track)return false;
  state.egg={...egg.track,left:25};
  delete state.tracks[egg.track.id];
  if(state.lastTrack===egg.track.id)state.lastTrack=null;
  return true;
 }
 const species=habitats[egg.home.id][2];
 const missing=species.filter(i=>!state.pets.includes(i));
 const pool=missing.length?missing:species;
 state.egg={id:pool[Math.floor(Math.random()*pool.length)],left:25,...roll(t)};
 egg.cool=t+16;
 return true;
}

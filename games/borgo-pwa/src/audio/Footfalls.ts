import { FIDENZA } from '../data/fidenza';
import { pointInPolygon, polygonBBox } from '../data/colliders';
import type { Point } from './Acoustics';

export const surfaces = {
  stone: [1180, .11, 1.65], marble: [1760,.16,2.2], wood: [430,.14,2.6],
  grass: [360,.19,.68], gravel: [2270,.21,.9], asphalt: [690,.12,1.3],
  snow: [520,.24,.8], wet: [1460,.19,.78]
} as const;
export type Surface = keyof typeof surfaces;
const green=FIDENZA.areas.filter(a=>['grass','park','forest','farmland'].includes(a.kind))
  .map(a=>({...polygonBBox(a.poly),poly:a.poly}));
const roads=FIDENZA.roads.map(r=>({...polygonBBox(r.pts),r}));

export function groundAt({x,z}:Point,room:string|undefined,epoch:string,rain:boolean,snow:boolean):Surface {
  if(room)return ['duomo','cripta','sanpietro'].includes(room)?'marble':'wood';
  if(epoch==='bronze')return 'wood';
  if(['donnino','iron','medieval','ottocento'].includes(epoch))return 'gravel';
  if(epoch==='roman')return 'stone';
  if(snow)return 'snow';
  for(const {minX,maxX,minZ,maxZ,r} of roads){
    const w=r.w/2;
    if(x<minX-w || x>maxX+w || z<minZ-w || z>maxZ+w)continue;
    const a=r.pts;
    for(let i=2;i<a.length;i+=2){
      const dx=a[i]-a[i-2],dz=a[i+1]-a[i-1],px=x-a[i-2],pz=z-a[i-1];
      const f=Math.max(0,Math.min(1,(px*dx+pz*dz)/(dx*dx+dz*dz||1)));
      if((px-dx*f)**2+(pz-dz*f)**2>w*w)continue;
      if(r.kind==='path'||r.kind==='track')return 'gravel';
      if(rain)return 'wet';
      return ['pedestrian','footway','steps'].includes(r.kind)?'stone':'asphalt';
    }
  }
  if(green.some(a=>x>=a.minX && x<=a.maxX && z>=a.minZ && z<=a.maxZ && pointInPolygon(x,z,a.poly)))return 'grass';
  return rain?'wet':'stone';
}

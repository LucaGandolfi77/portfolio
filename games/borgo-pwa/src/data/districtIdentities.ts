import { TRAIN_PLATFORM, ZONES } from './town';
import { FIDENZA } from './fidenza';

export type SceneKind = 'pilgrim'|'candles'|'artist'|'market'|'bikes'|'aperitivo'|'shop'|'station'|
  'theatre'|'music'|'fishing'|'fossil'|'skate'|'stadium'|'farm'|'woodland'|'courtyard'|'park'|'civic'|'tractor'|'moped';
export type SoundKind = 'bells'|'market'|'shops'|'rail'|'music'|'river'|'skate'|'crowd'|'farm'|'forest'|'home'|'park'|'civic';
export type Period = 'all'|'morning'|'afternoon'|'evening'|'night';
export interface DistrictIdentity {
  color: number;
  sound: SoundKind;
  scenes: readonly [SceneKind, SceneKind, SceneKind];
}
const profile = (color:number,sound:SoundKind,...scenes:[SceneKind,SceneKind,SceneKind]):DistrictIdentity =>
  ({color,sound,scenes});

// The local vocabulary is also used by the ambient soundscape and street scenes.
export const identities: Record<string,DistrictIdentity> = {
  'piazza-duomo':profile(0xa55741,'bells','pilgrim','candles','artist'),
  'via-emilia':profile(0x9b6946,'shops','shop','bikes','aperitivo'),
  garibaldi:profile(0x728052,'market','market','bikes','aperitivo'),
  teatro:profile(0x79516b,'music','theatre','music','theatre'),
  stazione:profile(0x526c7c,'rail','station','station','civic'),
  porta:profile(0xa06d48,'bells','pilgrim','civic','candles'),
  sanpietro:profile(0x997d54,'bells','candles','pilgrim','civic'),
  parco:profile(0x64804b,'park','park','bikes','woodland'),
  oratorio:profile(0x94735e,'civic','courtyard','civic','park'),
  monica:profile(0x627985,'home','courtyard','station','bikes'),
  'san-lazzaro':profile(0x73845d,'home','courtyard','shop','park'),
  'gran-madre':profile(0x88765d,'civic','civic','theatre','park'),
  'parco-vittorio':profile(0x668552,'park','park','bikes','woodland'),
  'parco-pace':profile(0x64855f,'park','park','courtyard','bikes'),
  corea:profile(0x94735f,'home','courtyard','shop','bikes'),
  luce:profile(0x806d55,'home','courtyard','shop','civic'),
  'san-paolo':profile(0x887450,'home','courtyard','bikes','candles'),
  'sant-antonio':profile(0x92745d,'bells','candles','courtyard','pilgrim'),
  stirone:profile(0x55858b,'river','fishing','fossil','woodland'),
  pioppi:profile(0x4d7554,'forest','woodland','woodland','fossil'),
  azalee:profile(0x8b6286,'skate','skate','bikes','moped'),
  'fidenza-est':profile(0x788657,'home','courtyard','bikes','shop'),
  cigala:profile(0x927861,'home','courtyard','farm','bikes'),
  stadio:profile(0x8a583e,'crowd','stadium','stadium','bikes'),
  'centro-ballotta':profile(0x86603e,'crowd','stadium','park','bikes'),
  pala:profile(0x687d8c,'crowd','stadium','civic','bikes'),
  'piazza-la-pira':profile(0x8a7554,'home','courtyard','shop','park'),
  'giardino-charlie':profile(0x748957,'park','park','courtyard','woodland'),
  'istituto-agrario':profile(0x82894c,'farm','farm','tractor','farm'),
  scalo:profile(0x687581,'rail','station','civic','shop'),
  'parco-nord':profile(0x64834d,'park','park','bikes','woodland'),
  'sacro-cuore':profile(0x917156,'bells','candles','courtyard','pilgrim'),
  'parco-olmi':profile(0x698254,'park','park','woodland','bikes'),
  'santa-maria':profile(0x92785c,'bells','candles','courtyard','pilgrim'),
  'san-michele':profile(0x8c785f,'bells','civic','candles','courtyard'),
  'parco-degasperi':profile(0x718651,'park','park','bikes','courtyard'),
  parcobaleno:profile(0x81729a,'park','park','skate','bikes'),
  coduro:profile(0x7d6a52,'shops','shop','bikes','aperitivo'),
  casella:profile(0x8d8a4e,'farm','farm','tractor','woodland'),
  cavour:profile(0x95633e,'shops','shop','shop','aperitivo')
};

export const cavour = {id:'cavour',x:-135,z:-36,r:29};
const cavourSegments: {x:number;z:number;dx:number;dz:number;length:number}[]=[];
for(const road of FIDENZA.roads.filter(r=>/cavour/i.test(r.name))) {
  for(let i=0;i+3<road.pts.length;i+=2) {
    const x=road.pts[i],z=road.pts[i+1],dx=road.pts[i+2]-x,dz=road.pts[i+3]-z;
    const length=Math.hypot(dx,dz);
    if(length>0)cavourSegments.push({x,z,dx,dz,length});
  }
}
export function cavourDistance(p:{x:number;z:number}):number {
  let nearest=Infinity;
  for(const s of cavourSegments) {
    const t=Math.max(0,Math.min(1,((p.x-s.x)*s.dx+(p.z-s.z)*s.dz)/(s.length*s.length)));
    nearest=Math.min(nearest,Math.hypot(p.x-s.x-t*s.dx,p.z-s.z-t*s.dz));
  }
  return nearest;
}
export function cavourPoint(fraction:number):{x:number;z:number;nx:number;nz:number} {
  let d=Math.max(0,Math.min(1,fraction))*cavourSegments.reduce((sum,s)=>sum+s.length,0);
  for(const s of cavourSegments) {
    if(d<=s.length) return {x:s.x+s.dx*d/s.length,z:s.z+s.dz*d/s.length,nx:s.dz/s.length,nz:-s.dx/s.length};
    d-=s.length;
  }
  return {...cavour,nx:1,nz:0};
}
export interface IdentityWeight { id:string; weight:number }

/** Smooth spatial blend, with a small street identity inside the larger district. */
export function districtMix(p:{x:number;z:number}):IdentityWeight[] {
  const smooth = (d:number,r:number) => {
    const t=Math.max(0,Math.min(1,(1.18*r-d)/(.55*r)));
    return t*t*(3-2*t);
  };
  const weights = ZONES.map(z=>{
    const distance=Math.hypot(p.x-z.x,p.z-z.z);
    const proximity=1/(1+Math.pow(distance/(z.r*.42),4));
    return {id:z.id,weight:smooth(distance,z.r)*proximity};
  })
    .filter(w=>w.weight>0 && identities[w.id]);
  const overlay=(id:string,strength:number)=>{
    for(const w of weights) w.weight*=1-strength;
    const existing=weights.find(w=>w.id===id);
    if(existing)existing.weight+=strength;
    else if(strength>0)weights.push({id,weight:strength});
  };
  overlay('stazione',smooth(Math.hypot(p.x-TRAIN_PLATFORM.x,p.z-TRAIN_PLATFORM.z),28));
  overlay('cavour',smooth(cavourDistance(p),18));
  weights.sort((a,b)=>b.weight-a.weight);
  const top=weights.filter(w=>w.weight>0).slice(0,3);
  const total=top.reduce((s,w)=>s+w.weight,0);
  return top.map(w=>({id:w.id,weight:w.weight/Math.max(1,total)}));
}

export function sceneActive(kind:SceneKind,hour:number,rain:boolean,season:number):boolean {
  if(kind==='market') return hour>=7 && hour<14 && !rain;
  if(kind==='aperitivo') return hour>=17 && hour<22 && !rain;
  if(kind==='theatre'||kind==='music') return hour>=16 && hour<23;
  if(kind==='fishing') return hour>=6 && hour<19 && !rain;
  if(kind==='skate') return hour>=14 && hour<21 && !rain;
  if(kind==='stadium') return hour>=15 && hour<22;
  if(kind==='farm'||kind==='tractor') return hour>=7 && hour<18;
  if(kind==='woodland') return !rain && (hour>=19 || hour<6 || season===2);
  if(kind==='artist') return hour>=10 && hour<19 && !rain;
  if(kind==='candles') return hour>=16 || hour<8;
  return true;
}

/** A restrained pitch and filter variation gives related districts individual signatures. */
export function identityVariation(id:string):{pitch:number;filter:number;interval:number} {
  const color=identities[id]?.color??0;
  const seed=[...id].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,color);
  return {pitch:Math.pow(2,((seed%7)-3)/12),filter:.86+((seed>>>4)%9)*.035,
    interval:.85+((seed>>>9)%9)*.035};
}

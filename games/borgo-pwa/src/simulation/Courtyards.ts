import sites from '../content/courtyards.json';

export const courtyards=sites.map((site,index)=>({...site,index,side:index%2 ? -1 : 1}));
export type Courtyard=typeof courtyards[number];
export const yardByBuilding=new Map(courtyards.map(y=>[y.id,y]));

export function yardPoint(site:Courtyard,along:number,depth:number) {
  const u=Math.sin(site.angle),v=Math.cos(site.angle);
  return {x:site.x+along*site.side*v+depth*u,z:site.z-along*site.side*u+depth*v};
}

export interface YardClock {hour:number; season:number; rain:boolean; snow:boolean}
export function courtyardActivity(site:Courtyard,c:YardClock) {
  const open=!c.rain && !c.snow;
  const winter=c.season===3;
  const shift=((site.index*7)%13)/16;
  const h=c.hour-shift;
  const dusk=[18.6,19.5,17.4,16.3][c.season];
  const watering=open && !winter && h>=dusk && h<dusk+.65;
  const sitting=open && ((h>=8.2 && h<11.8) || (h>=15.4 && h<dusk+1));
  return {
    watering, sitting,
    talking:sitting && !watering && (h<10.8 || h>=17),
    playing:open && ((c.season===1 && h>=9 && h<11) || (h>=15.7 && h<dusk-.12)),
    cat:open && (c.hour>6 && c.hour<22.5)
  };
}

// A kick travels 3.5 m, with two diminishing bounces before the return pass.
export function ballPass(time:number) {
  const beat=time/1.45, t=beat%1, dir=Math.floor(beat)%2 ? -1 : 1;
  const progress=Math.min(1,t/.9);
  const bounce=t<.48 ? t/.48 : (t-.48)/.26;
  const height=Math.max(0,4*bounce*(1-bounce))*(t<.48 ? .40 : .11);
  return {x:dir*1.75*(progress*(2.45-.45*progress)-1),height,dir,t};
}

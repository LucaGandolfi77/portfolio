import { FIDENZA } from './fidenza';

export const fairRides = [
  { id:'ferris', node:'RideFerris', distance:35, length:17, width:7, name:{it:'Ruota panoramica',en:'Ferris wheel'} },
  { id:'slide', node:'RideSlide', distance:64, length:13, width:4, name:{it:'Scivolo gigante',en:'Giant slide'} },
  { id:'barrels', node:'RideBarrels', distance:88, length:10, width:9, name:{it:'Botte rotanti',en:'Spinning barrels'} },
  { id:'cages', node:'RideCages', distance:114, length:12, width:8, name:{it:'Gabbie rotanti',en:'Rotating cages'} },
  { id:'carousel', node:'RideCarousel', distance:143, length:11, width:11, name:{it:'Giostra dei cavalli',en:'Horse carousel'} },
  { id:'bumper', node:'RideBumper', distance:173, length:17, width:11, name:{it:'Autoscontro',en:'Bumper cars'} }
] as const;
export type FairRideId = typeof fairRides[number]['id'];
export const fairExtras = {
  candy:{node:'FairCotton',distance:201,length:8,width:5},
  arcade:{node:'FairArcade',distance:228,length:22,width:11}
} as const;
export const fairEntranceEnd = 247;
// The fair continues through the night into the following game day.
export function fairgroundOpen(day:number,hour:number):boolean {
  const slot=((day%12)+12)%12;
  return (slot===7 && hour>=8) || (slot===8 && hour<6);
}
export const fairRideById = (id: FairRideId) => fairRides.find(r => r.id === id)!;
const road = FIDENZA.roads.find(r => r.id === '103578318')!;
export interface RoadPose { x:number; z:number; angle:number }
// Local +x follows Via Oreste Emanuelli. Local +z points towards the boarding side.
export function fairRoadPose(distance: number): RoadPose {
  for (let i=0;i<road.pts.length-2;i+=2) {
    const [x,z,bx,bz]=road.pts.slice(i,i+4), length=Math.hypot(bx-x,bz-z);
    if (distance<=length || i===road.pts.length-4) {
      const t=Math.max(0,Math.min(1,distance/length));
      return {x:x+(bx-x)*t,z:z+(bz-z)*t,angle:Math.atan2(-(bz-z),bx-x)};
    }
    distance-=length;
  }
  return {x:road.pts[0],z:road.pts[1],angle:0};
}
export function fairLocal(p: RoadPose, x: number, z: number) {
  return {x:p.x+Math.cos(p.angle)*x+Math.sin(p.angle)*z,
    z:p.z-Math.sin(p.angle)*x+Math.cos(p.angle)*z};
}
export function fairRoadContains(p: {x:number;z:number}, margin = 0): boolean {
  let along=0;
  for (let i=0;i<road.pts.length-2;i+=2) {
    const [x,z,bx,bz]=road.pts.slice(i,i+4), dx=bx-x,dz=bz-z, len=Math.hypot(dx,dz);
    const t=Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/(len*len)));
    if (along+t*len>=15-margin && along+t*len<=fairEntranceEnd+margin &&
      Math.hypot(p.x-x-t*dx,p.z-z-t*dz)<7+margin) return true;
    along+=len;
  }
  return false;
}

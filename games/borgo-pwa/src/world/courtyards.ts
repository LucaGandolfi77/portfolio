import {polygonBBox,signedArea,type Collider} from '../data/colliders';
import {courtyards,yardPoint,type Courtyard} from '../simulation/Courtyards';
import type { TriBatch } from './batch';
import type { StreetDetails } from './village';

export function courtyardObstacles():Collider[] {
  return courtyards.flatMap(site=>{
    function strip(left:number,right:number,back:number,front:number):Collider {
      const pts=[ [left,back],[right,back],[right,front],[left,front] ].flatMap(([a,b])=>{
        const {x,z}=yardPoint(site,a,b);
        return [x,z];
      });
      const {x,z}=yardPoint(site,(left+right)/2,(back+front)/2);
      return {kind:'polygon',x,z,pts,...polygonBBox(pts),ccw:signedArea(pts)>0};
    }
    const obstacles=[strip(-3.14,-1.13,0,.81),strip(1.11,3.17,0,.76),strip(1.67,3.14,.76,1.26),strip(-2.87,-2.27,1.25,1.85)];
    if(site.index%4!==3)obstacles.push(strip(-1,1,0,.68));
    return obstacles;
  });
}

// +Z points into the yard. Mirror the layout, keeping lettering and models upright.
export function furnishCourtyard(site:Courtyard,batch:TriBatch,details:StreetDetails) {
  const box=(a:number,b:number,y:number,w:number,d:number,h:number,color:number)=>{
    const p=yardPoint(site,a,b);
    batch.box(w,h,d,p.x,y,p.z,color,site.angle);
  };
  const floor=[0x897c70,0x897c6b,0x9c8b7b,0x948677][site.index%4];
  box(0,2.4,.011,7.2,4.78,.05,floor);
  for(const a of [-3.48,3.48])box(a,2.4,.04,.16,4.75,.012,0x956044);
  // Worn joints between the paving slabs.
  for(let i=-4;i<=4;i++)box(i*.75,2.4,.037,.014,4.76,.002,0x62574f);
  for(let i=1;i<8;i++)box(0,i*.6,.037,6.8,.014,.002,0x62574f);
  if(site.index%3!==2){
    // Chalk hopscotch, alternating single and double squares.
    for(let i=0;i<6;i++)for(const d of (i%2 ? [-.18,.18] : [0])){
      const a=-.9+i*.36,b=2.2+d;
      const chalk=[0xfff3e6,0xe8b682,0xffebbe][i%3];
      for(const side of [-.16,.16]){
        box(a+side,b,.04,.034,.34,.005,chalk);
        box(a,b+side,.04,.30,.034,.005,chalk);
      }
    }
  }
  box(-2.57,1.55,.455,.58,.58,.058,0xb17141);
  for(const a of [-2.79,-2.35])for(const d of [1.33,1.77])box(a,d,.23,.055,.055,.41,0x514537);
  const bench=yardPoint(site,-2.14,.49);
  if(!details.place('bench',bench.x,.037,bench.z,site.angle)){
    box(-2.14,.49,.5,1.94,.45,.10,0x98603f);
    for(const a of [-2.9,-1.38])box(a,.49,.26,.12,.43,.48,0x53463c);
  }
  if(site.index%4!==3){
    const p=yardPoint(site,0,.34), facing=site.angle+site.side*Math.PI/2;
    if(details.place('cycleFrame',p.x,.037,p.z,facing)){
      for(const d of [-.62,.62]){
        const wheel=yardPoint(site,d,.34);
        details.place('cycleWheel',wheel.x,.387,wheel.z,facing);
      }
    } else box(0,.34,.28,1.8,.53,.49,0x94684a);
  }
  const brick=[0xad6344,0xc17a56,0x9d5238][site.index%3];
  box(2.14,.41,.337,2,.56,.6,brick);
  for(let i=0;i<4;i++)box(2.14,.41,.15+i*.13,2.01,.57,.014,0xd7b598);
  box(2.14,.41,.677,2.06,.69,.08,0xe1c49b);
  const pot=yardPoint(site,2.41,.76);
  if(!details.place('aiuola',pot.x,.037,pot.z,site.angle))
    box(2.41,1,.21,1.45,.46,.36,0x698144);
}

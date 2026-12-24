import { DonninoJourneyWorld } from './DonninoJourneyWorld';
import * as THREE from 'three';
import { CollisionWorld, overlapsCircle, type Collider } from '../data/colliders';
import { historicalEras } from '../data/historicalEras';
import type { AlternateEpoch } from '../game/epochs';
import { GeoBatch, TriBatch, staticMaterial } from './batch';
import { createSky } from './sky';
import { AirRaid, type RaidSafety } from './AirRaid';
import { EraEvents, eraEventPlan } from './EraEvents';
import { sandbags, buildWarCathedral, buildRuin, buildFlakPit, searchlights, buildShelter } from './WarScenery';
import { createHistoricalWalker, placeHistoricalModel, type HistoricalModelId, type HistoricalWalker } from './HistoricalAssets';

export const HISTORY_ORIGIN = {x:-300,z:0};
export const HISTORY_SPAWN = {x:-300,z:16};
export const HISTORY_GATE = {x:-304,z:17};
export const NOTE_POINTS = [{x:-307,z:12},{x:-293,z:12},{x:-300,z:-4}];
const seed = (n:number) => {const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};

/** A self-contained, walkable interpretation. Modern city geometry never enters this scene. */
export class HistoricalWorld {
  readonly scene=new THREE.Scene();
  readonly collision:CollisionWorld;
  readonly donninoJourney: DonninoJourneyWorld | null;
  private sky=createSky(this.scene);
  private meshes:THREE.Object3D[]=[];
  private walkers:THREE.Object3D[]=[];
  private walkerRigs:(HistoricalWalker|null)[]=[];
  private rings:THREE.Group[]=[];
  /** Bombers and explosions of the 1944 scene. */
  raid:AirRaid|null=null;
  events:EraEvents|null=null;
  /** The 1944 air-raid shelter, scene-relative centre and half sizes. */
  shelter:{x:number;z:number;hw:number;hd:number}|null=null;
  /** The Roman marching camp, scene-relative centre and half size. */
  camp:{x:number;z:number;half:number}|null=null;
  private walkerState:{x:number;z:number;door:boolean}[]=[];
  private lastTime:number|null=null;
  /** Sandbags laid in the 1944 scene (0 elsewhere). */
  sandbagCount=0;
  private extras:{dispose():void}[]=[];
  private flightRoofs:{x:number;z:number;hw:number;hd:number;top:number}[]=[];
  canFlyAt=(x:number,y:number,z:number)=>{
    const r=.55;
    return !this.flightRoofs.some(b=>y < b.top+.2 &&
      Math.abs(x-b.x)<b.hw+r && Math.abs(z-b.z)<b.hd+r);
  };
  constructor(readonly epoch:AlternateEpoch) {
    const era=historicalEras[epoch], radius=era.radius;
    const batch=new TriBatch(), detail=new GeoBatch(), obstacles:Collider[]=[];
    const ox=HISTORY_ORIGIN.x, oz=HISTORY_ORIGIN.z;
    const ancient=['bronze','iron','roman','donnino','medieval'].includes(epoch);
    const timber=epoch==='bronze'||epoch==='iron'||epoch==='donnino';
    const modern=!ancient;
    const palette=epoch==='ww2'?[0xb9ad98,0xa59a86,0xc4b8a2,0x9b9382]:
      epoch==='future'?[0xc3e0d0,0x88b6ae,0xe5e3d2,0x80a1b7]:
      epoch==='seventies'?[0xd39252,0xc0ad77,0xa96850,0xdbc38c]:
      epoch==='nineties'?[0xcebba4,0xa7bab8,0xc69e89,0xe0cdb6]:
      epoch==='fifties'?[0xd9b78e,0xe5d0ae,0xbca18c,0xc7c5a6]:
      epoch==='roman'?[0xd5a47a,0xe2c495,0xc59070,0xdac6a0]:
      timber?[0x9b7049,0xb39465,0xa78455,0xc3a475]:[0xc9ae87,0xb89773,0xd6c19a,0xbfa183];
    const box=(w:number,h:number,d:number,x:number,y:number,z:number,c:number,a=0)=>
      batch.box(w,h,d,ox+x,y,oz+z,c,a);
    const cyl=(top:number,bottom:number,h:number,n:number,x:number,y:number,z:number,c:number,rx=0)=>
      detail.cylinder(top,bottom,h,n,ox+x,y,oz+z,c,rx);
    const sphere=(r:number,x:number,y:number,z:number,c:number)=>
      detail.sphere(r,ox+x,y,oz+z,c,1);
    const grass=epoch==='bronze'?0x879467:epoch==='future'?0x91aa87:0x9da276;
    box(1400,.18,1400,0,-.21,0,grass);
    // Unbuilt land remains visible outside the settlement.
    for(let i=0;i<36;i++){
      const a=i/36*Math.PI*2, r=Math.max(180,radius*1.55)+seed(i+2)*95;
      const hill=new THREE.Mesh(new THREE.IcosahedronGeometry(1,1),
        new THREE.MeshStandardMaterial({color:i%2?0x758866:0x829370,flatShading:true}));
      hill.scale.set(35+seed(i)*45,8+seed(i+7)*19,32+seed(i+4)*38);
      hill.position.set(ox+Math.cos(a)*r,-2,Math.sin(a)*r);this.scene.add(hill);
    }
    const riverX=-radius*.64;
    if(epoch==='bronze') {
      box(61,.045,46,0,-.105,-17,0x648e88);
      // Water blocks movement between the walkways.
      const xs=[-30.5,-1.15,1.15,30.5], zs=[-40,-25.95,-24.05,-10.95,-9.05,6];
      for(let ix=0;ix<xs.length-1;ix++)for(let iz=0;iz<zs.length-1;iz++){
        if(ix===1 || iz===1 || iz===3)continue;
        obstacles.push({kind:'box',x:ox+(xs[ix]+xs[ix+1])/2,z:(zs[iz]+zs[iz+1])/2,
          hw:(xs[ix+1]-xs[ix])/2,hd:(zs[iz+1]-zs[iz])/2});
      }
      // Narrow timber walkways above the wet ground.
      for(let z=-35;z<20;z+=.7)box(2.1,.10,.65,0,-.035,z,seed(z)> .5?0x96734b:0xa48255);
      for(const z of [-25,-10,12]) for(let x=-25;x<26;x+=.7)
        box(.65,.10,1.8,x,-.035,z,seed(x+z)>.5?0x96734b:0xa48255);
      for(let i=0;i<90;i++){
        const x=(seed(i+2)-.5)*75,z=-38+seed(i+50)*48;
        if(Math.abs(x)<2)continue;
        cyl(.022,.035,.65,5,x,.22,z,0x74834a);
      }
    } else {
      box(radius*2.7,.045,7,0,-.09,0,modern?0x777871:0xa18b69);
      box(7,.045,radius*2.2,0,-.088,0,modern?0x82817a:0xaa9673);
      if(ancient || epoch==='ottocento') {
        // Shallow paving courses distinguish the Via Emilia and medieval lanes.
        const step=epoch==='roman'?1.1:.78, rows=epoch==='roman'?5:7;
        for(let x=-radius*1.25, n=0;x<radius*1.25;x+=step,n++)for(let row=0;row<rows;row++){
          const z=(row-(rows-1)/2)*.88;
          if(ancient && Math.abs(x-riverX)<5.5)continue;
          const tones=epoch==='roman'?[0xa79a83,0x948a77,0xb0a18a]:
            epoch==='ottocento'?[0x9b8e79,0xa49982,0x918674]:[0xa39277,0xb0a087,0x99886c];
          box(step*.94,.025,.81,x+(row%2)*step*.23,-.047,z,tones[(n+row*2)%3]);
        }
      }
      if(ancient){
        box(7,.04,radius*2.5,riverX,-.105,0,0x648b89);
        if(epoch==='roman'||epoch==='donnino'||epoch==='medieval'){
          const half=radius*1.25;
          for(const [a,b] of [[-half,-3],[3,half]])
            obstacles.push({kind:'box',x:ox+riverX,z:(a+b)/2,hw:3.5,hd:(b-a)/2});
        } else obstacles.push({kind:'box',x:ox+riverX,z:0,hw:3.5,hd:radius*1.25});
        if(epoch==='roman'||epoch==='donnino'||epoch==='medieval'){
          const wood=epoch==='donnino'||epoch==='medieval';
          if(!placeHistoricalModel(this.scene,wood?'timber_bridge':'roman_bridge',
            ox+riverX,0,10,6,wood?1.2:1.55,wood?-.12:-.75))
            box(10,.25,6,riverX,.02,0,wood?0x947047:0xb6a287);
          for(const z of [-2.8,2.8]) for(let x=-4;x<=4;x+=2){
            box(.22,wood?1.15:.5,.22,riverX+x,.5,z,wood?0x785633:0xb7a58b);
          }
        }
      }
    }
    const roof=(x:number,z:number,w:number,d:number,y:number,rise:number,c:number)=>{
      batch.quadUp(ox+x-w/2,y,oz+z-d/2, ox+x+w/2,y,oz+z-d/2,
        ox+x+w/2,y+rise,oz+z, ox+x-w/2,y+rise,oz+z,c);
      batch.quadUp(ox+x-w/2,y+rise,oz+z, ox+x+w/2,y+rise,oz+z,
        ox+x+w/2,y,oz+z+d/2, ox+x-w/2,y,oz+z+d/2,c);
      batch.tri(ox+x-w/2,y,oz+z-d/2,ox+x-w/2,y+rise,oz+z,ox+x-w/2,y,oz+z+d/2,c);
      batch.tri(ox+x+w/2,y,oz+z+d/2,ox+x+w/2,y+rise,oz+z,ox+x+w/2,y,oz+z-d/2,c);
    };
    const houseModel:Record<AlternateEpoch,HistoricalModelId>={
      bronze:'bronze_hut',iron:'iron_hut',roman:'roman_domus',donnino:'donnino_cottage',
      medieval:'medieval_cottage',ottocento:'ottocento_shop',fifties:'fifties_shop',
      seventies:'seventies_shop',nineties:'nineties_shop',future:'future_hall',ww2:'ottocento_shop'
    };
    const alternateHouse:Record<AlternateEpoch,HistoricalModelId>={
      bronze:'bronze_store',iron:'iron_workshop',roman:'roman_taberna',donnino:'donnino_hospice',
      medieval:'medieval_hall',ottocento:'ottocento_palazzo',fifties:'fifties_bar',
      seventies:'seventies_cinema',nineties:'nineties_video',future:'future_garden',ww2:'ottocento_palazzo'
    };
    let bags=0;
    const house=(x:number,z:number,w:number,d:number,h:number,i:number,stilt=false)=>{
      if(epoch==='ww2'&&i%5===4){
        buildRuin(batch,ox,oz,x,z,w,d,h,i);
        obstacles.push({kind:'box',x:ox+x,z:oz+z,hw:w/2,hd:d/2});
        this.flightRoofs.push({x:ox+x,z:oz+z,hw:(w+.5)/2,hd:(d+.5)/2,top:h});
        return;
      }
      this.flightRoofs.push({x:ox+x,z:oz+z,hw:(w+.5)/2,hd:(d+.5)/2,
        top:h+(stilt?2.45:modern?.25:1.15)});
      if(placeHistoricalModel(this.scene,i%3===0 ? alternateHouse[epoch] : houseModel[epoch],ox+x,oz+z,w+.5,d+.5,
        h+(stilt?2.45:modern?.25:1.15))) {
        obstacles.push({kind:'box',x:ox+x,z:oz+z,hw:w/2,hd:d/2});
        return;
      }
      const base=stilt?1.05:0, wall=palette[i%palette.length];
      if(stilt){
        for(const dx of [-w*.4,w*.4])for(const dz of [-d*.4,d*.4])
          cyl(.14,.19,1.4,6,x+dx,.35,z+dz,0x694b30);
        box(w+.4,.18,d+.4,x,base,z,0x84613b);
      }
      box(w,h,d,x,base+h/2,z,wall);
      if(epoch==='future'){
        box(w+.45,.24,d+.45,x,h+.13,z,0x506e70);
        box(w*.8,.45,d*.8,x,h+.42,z,0x668d53);
        for(let k=0;k<3;k++)sphere(.45,x-w*.3+k*w*.3,h+.8,z,0x699653);
      } else if(epoch==='fifties'||epoch==='seventies'||epoch==='nineties'){
        box(w+.25,.22,d+.25,x,h+.1,z,0xa99c86);
      } else roof(x,z,w+.65,d+.7,base+h,stilt?1.3:1.15,timber?0x8c704a:0xa96040);
      box(.9,1.85,.08,x,base+.93,z+d/2+.045,timber?0x684b32:0x594431);
      if(stilt || epoch==='iron'){
        for(const dx of [-w/2+.08,w/2-.08]){
          box(.17,h,.15,x+dx,base+h/2,z+d/2+.07,0x68492f);
        }
        box(w,.15,.16,x,base+h-.12,z+d/2+.07,0x765034);
        for(let row=1;row<=4;row++){
          const y=base+row*h/5;
          for(const dx of [-1,1])box((w-.95)/2,.045,.06,x+dx*(w+.95)/4,y,z+d/2+.06,0x856440);
        }
      }
      if(!timber && !modern){
        // Eaves and alternating stone courses.
        box(w+.25,.19,.28,x,base+h-.05,z+d/2+.08,0xb7a180);
        for(let row=0;row<3;row++)
          box(w,.055,.06,x,base+.25+row*.36,z+d/2+.05,0xb29b7a);
      }
      if(!timber)for(const dx of [-w*.29,w*.29]){
        box(.8,1.0,.10,x+dx,base+1.6,z+d/2+.06,modern?0x4e656a:0x655440);
        box(1,.08,.23,x+dx,base+1.05,z+d/2+.09,0xb9a484);
        if(modern || epoch==='ottocento' || epoch==='medieval'){
          for(const side of [-1,1])box(.24,1.08,.12,x+dx+side*.54,base+1.6,z+d/2+.10,
            epoch==='future'?0x668d77:0x597362);
        }
      }
      if(modern){
        if(i%3===0){
          box(w*.9,.38,.16,x,2.55,z+d/2+.10,[0x9a5142,0x476c78,0x817044][i%3]);
          if(epoch==='seventies'||epoch==='nineties'){
            box(w*.9,.12,.8,x,2.35,z+d/2+.39,epoch==='seventies'?0xc7773b:0x537b83);
          }
        }
        for(let f=1;f*2.7+1<h;f++)for(const dx of [-w*.28,w*.28])
          box(.9,1.05,.10,x+dx,f*2.7+1,z+d/2+.07,0x49616a);
        if(i%2===0 && epoch!=='future' && epoch!=='ww2'){
          cyl(.035,.035,1.8,5,x,h+.9,z,0x716d61);
          box(1.3,.04,.05,x,h+1.5,z,0x716d61);
        }
      }
      if(epoch==='ww2'){
        // Sandbags against the door and a taped-over shop window.
        bags+=sandbags(batch,{x:ox+x,z:oz+z+d/2+.45,len:Math.min(w,3.4),h:1.1,layers:2,alongX:true,dir:1,taper:2,seed:40+i});
        box(w*.5,1.1,.05,x+w*.18,1.6,z+d/2+.1,0x2c302f);
      }
      obstacles.push({kind:'box',x:ox+x,z:oz+z,hw:w/2,hd:d/2});
    };
    if(epoch==='bronze'){
      let i=0;
      for(const z of [-25,-10])for(const x of [-21,-10,10,21])house(x,z,5.6,4.2,2.4,i++,true);
      // Clay pots on a timber platform beside the walkway.
      box(2.4,.15,2,-3.5,.04,-10,0x80613e);
      for(let j=0;j<4;j++){
        const x=-4.3+(j%2)*.85,z=-10.5+Math.floor(j/2)*.85;
        cyl(.18,.27,.38,10,x,.31,z,0xb36a44);
        cyl(.20,.20,.045,10,x,.51,z,0x714832);
      }
    } else {
      const landmarkZ=-radius*.38;
      // The landmark has its own footprint, leaving the central path open.
      const landmark:Partial<Record<AlternateEpoch,[HistoricalModelId,number,number,number]>>={
        roman:['roman_portico',16,9,5.6],donnino:['donnino_church',13,8,7.4],
        medieval:['medieval_church',15,8,11.5],
        ottocento:['ottocento_theatre',16,10,8.5],fifties:['fifties_station',13,7,6.3],
        seventies:['seventies_cinema',15,8,8],nineties:['nineties_video',14,8,8],
        future:['future_garden',15,9,10]
      };
      const model=landmark[epoch];
      if(model && placeHistoricalModel(this.scene,model[0],ox,landmarkZ,model[1],model[2],model[3])){
        // Footprint is registered below, as for the procedural landmark.
      } else if(epoch==='ww2'){
        const duomo=buildWarCathedral(batch,detail,ox,oz,landmarkZ);
        bags+=duomo.bags;
        for(const f of duomo.footprints){
          obstacles.push({kind:'box',x:ox+f.x,z:oz+f.z,hw:f.hw,hd:f.hd});
          this.flightRoofs.push({x:ox+f.x,z:oz+f.z,hw:f.hw,hd:f.hd,top:f.top});
        }
      } else if(epoch==='roman'){
        box(15,4,8,0,2,landmarkZ,0xd4b68e);
        roof(0,landmarkZ,16,9,4,1.6,0xa96242);
        for(let i=0;i<7;i++)cyl(.22,.27,3.8,10,-6+i*2,1.9,landmarkZ+4.4,0xdac4a1);
        box(16,.4,2,0,3.9,landmarkZ+4.3,0xe0c5a0);
      } else if(epoch==='donnino'||epoch==='medieval'){
        box(12,5.4,7,0,2.7,landmarkZ,0xc8b598);
        roof(0,landmarkZ,13,8,5.4,2,0x9e593e);
        box(3.2,epoch==='medieval'?10:6.5,3.2,-6,epoch==='medieval'?5:3.25,landmarkZ,0xb29b7c);
        if(epoch==='medieval')roof(-6,landmarkZ,3.8,3.8,10,1.4,0x9e593e);
        box(1.6,2.8,.15,0,1.4,landmarkZ+3.55,0x60452f);
        cyl(.65,.65,.14,18,0,4.1,landmarkZ+3.6,0x687b78,Math.PI/2);
      } else if(epoch==='iron'){
        house(0,landmarkZ,7,5,2.8,1);
      } else {
        const h=epoch==='future'?13:7;
        house(0,landmarkZ,12,7,h,2);
      }
      if(model) {
        const [,w,d,h]=model;
        obstacles.push({kind:'box',x:ox,z:oz+landmarkZ,hw:w/2,hd:d/2});
        this.flightRoofs.push({x:ox,z:oz+landmarkZ,hw:w/2,hd:d/2,top:h});
      }
      const candidates:{x:number;z:number;score:number}[]=[];
      const spacing=epoch==='iron'?12:13;
      for(let x=-radius*.85;x<=radius*.85;x+=spacing)for(let z=-radius*.85;z<=radius*.85;z+=spacing){
        if(Math.hypot(x,z)>radius*.86 || Math.abs(z)<9 || Math.abs(x)<9 && z> -9 ||
          Math.abs(x)<12 && Math.abs(z-landmarkZ)<11 || ancient && Math.abs(x-riverX)<7 ||
          [...NOTE_POINTS,HISTORY_SPAWN,HISTORY_GATE].some(q=>Math.hypot(ox+x-q.x,oz+z-q.z)<8))continue;
        candidates.push({x,z,score:Math.hypot(x,z)+seed(x+z)*3});
      }
      candidates.sort((a,b)=>a.score-b.score);
      for(const [i,p] of candidates.slice(0,era.houses-(epoch==='iron'||modern?1:0)).entries()){
        const w=timber?5.3:modern?7.2:7, d=timber?4.8:6;
        house(p.x,p.z,w,d,timber?2.7:modern?4+seed(i)*3:3.8,i);
      }
    }
    // Trees and fields beyond the settlement, kept clear of the playable paths.
    for(let i=0;i<95;i++){
      const a=i*2.39996,r=radius+7+seed(i+80)*52,x=Math.cos(a)*r,z=Math.sin(a)*r;
      cyl(.12,.22,2.1,6,x,1,z,0x745637);
      sphere(1.3+seed(i)*.8,x,2.7,z,i%2?0x678653:0x78945e);
    }
    if(modern || epoch==='medieval' || epoch==='roman'){
      for(const x of [-12,12])for(const z of [-6,6]){
        if(epoch==='roman'||epoch==='medieval'||epoch==='ww2')continue;
        cyl(.08,.14,3.4,8,x,1.7,z,0x5d584b);
        box(.43,.58,.43,x,3.4,z,0xf2ce84);
        cyl(.05,.4,.24,8,x,3.8,z,0x5d584b);
      }
    }
    // Distinctive objects at the golden markers give each period its own street scene.
    if(epoch==='iron' || epoch==='roman'){
      for(const x of [-10,10]){
        box(2.1,.16,1.3,x,.92,9,0x886440);
        for(const dx of [-.8,.8])for(const dz of [-.45,.45])box(.12,.9,.12,x+dx,.45,9+dz,0x755436);
        if(epoch==='iron'){
          for(let j=0;j<3;j++)cyl(.18,.26,.4,10,x-.65+j*.65,1.2,9,0xb5714d);
          box(2.5,.12,1.7,x,2.5,9,0xb3986c);
          for(const dx of [-1,1])box(.1,2.5,.1,x+dx,1.25,9,0x765633);
        } else {
          for(let j=0;j<3;j++){
            if(!placeHistoricalModel(this.scene,'roman_amphora',ox+x-.65+j*.65,9,.48,.48,.55,1)){
              cyl(.12,.27,.48,10,x-.65+j*.65,1.26,9,0xb7764e);
              cyl(.15,.15,.07,10,x-.65+j*.65,1.51,9,0x9b593c);
            }
          }
        }
      }
    }
    if(epoch==='medieval') placeHistoricalModel(this.scene,'medieval_well',ox+10,-12,2.5,2,3.2);
    if(epoch==='donnino' || epoch==='medieval'){
      // A simple way marker and pilgrim shelter, interpreted from the local tradition.
      box(.17,2.8,.17,-10,1.4,9,0x795534);
      box(1.1,.15,.15,-10,2.35,9,0x795534);
      box(2,.15,1,-10,.65,9,0x886440);
      if(epoch==='medieval'){
        for(const x of [-3,3])box(.38,3.8,.65,x,1.9,-8,0xa79476);
        box(6.7,.65,.65,0,3.8,-8,0xa79476);
      }
    }
    if(epoch==='ottocento'){
      // A carriage with spoked wheels.
      box(2.4,.5,1.45,11,.95,9,0x654735);
      box(1.25,.85,1.4,11.3,1.55,9,0x855840);
      for(const x of [10.2,11.8])for(const z of [8.2,9.8]){
        cyl(.43,.43,.09,14,x,.45,z,0x4f4132,Math.PI/2);
        cyl(.13,.13,.11,10,x,.45,z,0xb79a67,Math.PI/2);
      }
    }
    if(epoch==='fifties'||epoch==='seventies'||epoch==='nineties'){
      for(const x of [-10,10]){
        // Period car silhouette with glazed cabin and wheels.
        const body=epoch==='fifties'?0x599a93:epoch==='seventies'?0xd47e40:0x71879a;
        box(2.8,.65,1.35,x,.72,9,body);
        box(1.55,.65,1.2,x+.1,1.32,9,body);
        box(1.35,.43,1.23,x+.1,1.37,9,0x536973);
        for(const dx of [-.9,.9])for(const dz of [-.7,.7]){
          cyl(.29,.29,.12,12,x+dx,.37,9+dz,0x363735,Math.PI/2);
          cyl(.13,.13,.14,10,x+dx,.37,9+dz,0xb1a991,Math.PI/2);
        }
      }
      if(epoch==='nineties'){
        if(!placeHistoricalModel(this.scene,'nineties_booth',ox-5,10,1.1,1.1,2.5)){
          box(.9,2.25,.85,-5,1.13,10,0x9d4540);
          box(.72,1.45,.87,-5,1.35,10,0x7d9899);
          box(1,.17,.95,-5,2.3,10,0xb75c47);
        }
      } else if(epoch==='seventies'){
        box(1,1.9,.65,-5,.95,10,0xcb7839);
        box(.72,1.15,.68,-5,1.23,10,0x445861);
      } else {
        for(const x of [-5,5]){
          for(const dx of [-.6,.6])cyl(.37,.37,.06,12,x+dx,.4,10,0x514b3d,Math.PI/2);
          box(1.2,.06,.06,x,.7,10,0x647b79);
        }
      }
    }
    if(modern && epoch!=='ww2'){
      // Painted shop signs, posters and period street furniture.
      const colors=epoch==='future'?[0x61dfc7,0x4b8599]:epoch==='seventies'?[0xd46e3d,0xe1b84e]:[0xa04e48,0x527c8d];
      for(const x of [-13,13]){
        box(.95,1.9,.65,x,.95,9,colors[0]);
        box(.72,1.2,.06,x,1.22,9.36,0x50656b);
        box(.65,.12,.08,x,.51,9.4,colors[1]);
      }
    }
    // Period objects occupy clear ground and participate in collision and flight checks.
    const streetProps:Partial<Record<AlternateEpoch,[HistoricalModelId,number,number,number][]>>={
      iron:[['iron_kiln',2.5,2.5,1.9],['iron_market',2.4,1.7,2.2]],
      roman:[['roman_milestone',1,1,1.8],['roman_fountain',1.9,1.9,1.55]],
      donnino:[['donnino_marker',1,1,2.2]],
      medieval:[['medieval_stall',2.6,1.8,2.25]],
      ottocento:[['ottocento_carriage',3.3,1.8,2.2],['gas_lamp',.8,.8,4.1],['ottocento_kiosk',1.9,1.5,2.2]],
      fifties:[['fifties_bicycle',1.7,.45,1.25],['fifties_phone',1.1,1.1,2.35]],
      seventies:[['seventies_scooter',1.7,.7,1.3],['seventies_vending',1,.7,1.95]],
      nineties:[['nineties_rack',1.7,.7,2.2],['nineties_atm',1,.7,1.95]],
      future:[['future_solar_tree',3.1,3.1,3.3],['future_bench',2.2,.9,1.3]]
    };
    if(epoch==='bronze') {
      // The loom sits on the existing raised craft platform.
      placeHistoricalModel(this.scene,'bronze_loom',ox-3.5,-10,1.8,.35,2.05,.12);
      placeHistoricalModel(this.scene,'bronze_fishing_dryer',ox+3.5,-10,1.8,.5,1.95,.12);
    }
    for(const [id,w,d,h] of streetProps[epoch] ?? []) {
      const r=Math.hypot(w,d)/2+.15;
      const candidates=[[8,-5],[-8,-5],[13,-5],[-13,-5],[8,5],[-8,5],[17,-5],[-17,-5],[20,5],[-20,5]];
      for(const [x,z] of candidates) {
        const px=ox+x,pz=oz+z;
        if(Math.abs(x-riverX)<3.5+r && ancient ||
          [...NOTE_POINTS,HISTORY_SPAWN,HISTORY_GATE].some(q=>Math.hypot(px-q.x,pz-q.z)<r+2) ||
          obstacles.some(c=>overlapsCircle(px,pz,r,c)))continue;
        if(!placeHistoricalModel(this.scene,id,px,pz,w,d,h))break;
        obstacles.push({kind:'box',x:px,z:pz,hw:w/2,hd:d/2});
        this.flightRoofs.push({x:px,z:pz,hw:w/2,hd:d/2,top:h});
        break;
      }
    }
    // Longer roads need more light: lamp posts march out toward the edge of the larger towns.
    if(epoch==='ottocento'||epoch==='fifties'||epoch==='seventies'||epoch==='nineties'||epoch==='future'){
      for(let x=26;x<radius*.92;x+=26)for(const sx of [-1,1])for(const sz of [-1,1]){
        cyl(.07,.11,3.6,8,sx*x,1.8,sz*5.2,0x5d584b);
        box(.38,.5,.38,sx*x,3.7,sz*5.2,epoch==='future'?0x9ee8d8:0xf2ce84);
      }
    }
    if(epoch==='roman'){
      // Milestones along the Via Emilia, one every Roman mile is too far: one at each end of town.
      for(const [x,z] of [[-30,4.3],[34,-4.3],[64,4.3]] as [number,number][]){
        if(obstacles.some(c=>overlapsCircle(ox+x,oz+z,.7,c)))continue;
        cyl(.34,.4,1.7,12,x,.85,z,0xd2c6ad);
        box(.95,.18,.95,x,.09,z,0xb7aa90);
        obstacles.push({kind:'circle',x:ox+x,z:oz+z,r:.5});
      }
      // A small marching camp (castra) outside the houses: bank, palisade, tents and a standard.
      const half=10;
      const free=(x:number,z:number)=>!obstacles.some(c=>overlapsCircle(ox+x,oz+z,half+1.5,c)) &&
        ![...NOTE_POINTS,HISTORY_SPAWN,HISTORY_GATE].some(q=>Math.hypot(ox+x-q.x,oz+z-q.z)<half+4) &&
        Math.abs(x)+half<radius-2 && Math.abs(z)+half<radius-2;
      const spot=([[58,56],[58,-56],[36,58],[36,-58],[-14,60],[-14,-60]] as [number,number][]).find(([x,z])=>free(x,z));
      if(spot){
        const [cx,cz]=spot, gateSide=cz>0?-1:1;
        for(const side of [-1,1]){
          // East and west walls.
          box(.5,1.6,half*2,cx+side*half,.8,cz,0x7a5a37);
          box(1.6,.4,half*2+1.6,cx+side*(half+.9),.2,cz,0x8f7a55);
          obstacles.push({kind:'box',x:ox+cx+side*half,z:oz+cz,hw:.35,hd:half});
          // North and south walls; the one facing the road has a gate.
          const wz=cz+side*half;
          if(side===gateSide){
            for(const gx of [-1,1]){
              box(half-2,1.6,.5,cx+gx*(half/2+1),.8,wz,0x7a5a37);
              obstacles.push({kind:'box',x:ox+cx+gx*(half/2+1),z:oz+wz,hw:(half-2)/2,hd:.35});
              box(.7,3.2,.7,cx+gx*2.2,1.6,wz,0x6a4c2e);
            }
            box(5.1,.4,.7,cx,3.1,wz,0x6a4c2e);
          } else {
            box(half*2,1.6,.5,cx,.8,wz,0x7a5a37);
            obstacles.push({kind:'box',x:ox+cx,z:oz+wz,hw:half,hd:.35});
          }
        }
        // Pointed stakes along the top of the palisade.
        for(let t=-half;t<=half;t+=.7){
          for(const side of [-1,1]){
            box(.3,.5,.3,cx+side*half,1.85,cz+t,0x6a4c2e,Math.PI/4);
            if(side!==gateSide || Math.abs(t)>2.6) box(.3,.5,.3,cx+t,1.85,cz+side*half,0x6a4c2e,Math.PI/4);
          }
        }
        // Rows of leather tents.
        for(let i=0;i<6;i++){
          const tx=cx-6+(i%3)*6, tz=cz-gateSide*(3+Math.floor(i/3)*4.2);
          box(2.6,.06,2.2,tx,.03,tz,0x8d7a5a);
          roof(tx,tz,2.4,2.2,.05,1.55,i%2?0xb59a6c:0xa88c60);
          obstacles.push({kind:'box',x:ox+tx,z:oz+tz,hw:1.25,hd:1.15});
        }
        // The standard and a fire by the gate.
        cyl(.06,.06,4.2,6,cx,2.1,cz+gateSide*2.5,0x5b4128);
        box(1.1,1.3,.05,cx,3.4,cz+gateSide*2.5,0xa3302a);
        sphere(.18,cx,4.3,cz+gateSide*2.5,0xd9b54a);
        for(let k=0;k<6;k++){const a=k/6*Math.PI*2;box(.32,.22,.32,cx+3.6+Math.cos(a)*.6,.11,cz+gateSide*4.2+Math.sin(a)*.6,0x8a8478);}
        cyl(.05,.25,.5,6,cx+3.6,.3,cz+gateSide*4.2,0xe0812f);
        this.camp={x:cx,z:cz,half};
      }
    }
    let flakCount=0;
    if(epoch==='ww2'){
      const free=(x:number,z:number,r:number)=>
        !obstacles.some(c=>overlapsCircle(ox+x,oz+z,r,c)) &&
        ![...NOTE_POINTS,HISTORY_SPAWN,HISTORY_GATE].some(q=>Math.hypot(ox+x-q.x,oz+z-q.z)<r+3) &&
        Math.abs(x)>=1 && Math.hypot(x,z)<radius*.9;
      // Sandbag barricades across the side lanes.
      for(const [x,z,alongX] of [[-30,8.4,true],[30,-8.4,true],[-52,-9,true],[52,9,true],[14,-30,false],[-18,34,false],[24,40,false]] as [number,number,boolean][]){
        const len=5.8;
        const hw=alongX?len/2:1.2, hd=alongX?1.2:len/2;
        if(!free(x,z,Math.max(hw,hd)+.6))continue;
        bags+=sandbags(batch,{x:ox+x,z:oz+z,len,h:1.5,layers:3,alongX,dir:1,taper:3,seed:60+x});
        obstacles.push({kind:'box',x:ox+x+(alongX?0:.4),z:oz+z+(alongX?.4:0),hw,hd});
      }
      // Anti-aircraft pits at the edge of the square, and crossing searchlights.
      for(const [x,z] of [[-44,-24],[46,-20],[-48,28],[50,32],[-70,4],[72,-6]] as [number,number][]){
        if(flakCount>=4)break;
        if(!free(x,z,3.4))continue;
        const half=buildFlakPit(batch,detail,ox,oz,x,z,flakCount);
        obstacles.push({kind:'box',x:ox+x,z:oz+z,hw:half,hd:half});
        flakCount++;
      }
      // Nearest free plot north of the main road, so the door faces the walkers' side.
      const plots:[number,number][]=[];
      for(let x=-84;x<=84;x+=6)for(let z=-14;z>=-46;z-=4)if(Math.abs(x)>=18)plots.push([x,z]);
      plots.sort((p,q)=>Math.hypot(p[0],p[1]+6)-Math.hypot(q[0],q[1]+6));
      for(const [x,z] of plots){
        if(!free(x,z,7.5))continue;
        const sh=buildShelter(batch,detail,ox,oz,x,z);
        obstacles.push(...sh.obstacles);
        this.flightRoofs.push({x:ox+x,z:oz+z,hw:sh.hw+.5,hd:sh.hd+.5,top:3.3});
        this.shelter={x,z,hw:sh.hw,hd:sh.hd};
        break;
      }
      const lights=searchlights(this.scene,ox,oz,[
        {x:-40,z:50,lean:.5,yaw:.5},{x:42,z:46,lean:.5,yaw:-.45},{x:60,z:-40,lean:.4,yaw:2.7}]);
      this.extras.push(lights);
      this.sandbagCount=bags;
    }
    const detailMesh=detail.build(staticMaterial());
    if(detailMesh){this.scene.add(detailMesh);this.meshes.push(detailMesh);}
    const mesh=batch.build(staticMaterial());
    if(mesh){mesh.receiveShadow=true;this.scene.add(mesh);this.meshes.push(mesh);}
    this.collision=new CollisionWorld(obstacles,{minX:ox-radius,maxX:ox+radius,minZ:-radius,maxZ:radius});
    this.donninoJourney=epoch==='donnino'?new DonninoJourneyWorld(this.scene,this.collision):null;
    const fog=epoch==='bronze'?0xd4d8b5:epoch==='future'?0xb3d5d3:epoch==='ww2'?0xb8a08c:0xe2cda7;
    if(epoch==='ww2')this.sky.setDusk(.9);
    this.scene.background=new THREE.Color(fog);
    this.scene.fog=new THREE.Fog(fog,Math.max(28,radius*.65),Math.max(125,radius*2.4));
    this.scene.add(new THREE.HemisphereLight(epoch==='ww2'?0xe6cdb5:0xffead1,epoch==='ww2'?0x8d8a78:0xa5ad87,epoch==='ww2'?1.35:1.9));
    const sun=new THREE.DirectionalLight(epoch==='ww2'?0xffbb82:0xffe2ae,epoch==='ww2'?1.5:2.1);sun.position.set(ox-30,55,18);this.scene.add(sun);
    for(const [i,p] of NOTE_POINTS.entries()) {
      const group=new THREE.Group();
      const ring=new THREE.Mesh(new THREE.RingGeometry(.42,.55,32),new THREE.MeshBasicMaterial({color:0xf6c66e,side:THREE.DoubleSide}));
      ring.rotation.x=-Math.PI/2;ring.position.y=.045;group.add(ring);
      const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.15),new THREE.MeshBasicMaterial({color:0xffdd91}));
      gem.position.y=1.65;group.add(gem);group.position.set(p.x,0,p.z);
      group.userData.index=i;this.scene.add(group);this.rings.push(group);
    }
    const portal=new THREE.Mesh(new THREE.TorusGeometry(1.3,.045,8,48),
      new THREE.MeshBasicMaterial({color:0x77dfff}));
    portal.position.set(HISTORY_GATE.x,1.4,HISTORY_GATE.z);this.scene.add(portal);
    if(epoch==='ww2'){
      const rel=(q:{x:number;z:number})=>({x:q.x-ox,z:q.z-oz,r:21});
      const safety:RaidSafety={
        keepClear:[...[HISTORY_SPAWN,HISTORY_GATE,...NOTE_POINTS].map(rel),...(this.shelter?[{x:this.shelter.x,z:this.shelter.z,r:17}]:[])],
        duomo:{x:0,z:-radius*.38,hw:16,hd:13,margin:14},radius
      };
      this.raid=new AirRaid(HISTORY_ORIGIN,safety);
      this.scene.add(this.raid.group);
    }
    if(eraEventPlan(epoch,radius)){
      this.events=new EraEvents(epoch,radius,HISTORY_ORIGIN);
      this.scene.add(this.events.group);
    }
    for(let i=0;i<6;i++){
      const rig=createHistoricalWalker(epoch,i%2===1);
      this.walkerRigs.push(rig);
      if(rig) {
        rig.group.scale.setScalar(.91+(i%4)*.045);
        this.scene.add(rig.group);this.walkers.push(rig.group);continue;
      }
      const g=new THREE.Group(), robe=new THREE.Mesh(new THREE.CylinderGeometry(.20,modern?.23:.28,modern?.55:.8,8),
        new THREE.MeshStandardMaterial({color:palette[i%palette.length]}));
      robe.position.y=modern?1.06:.95;g.add(robe);
      for(const side of [-1,1]){
        const arm=new THREE.Mesh(new THREE.CylinderGeometry(.065,.055,.5,6),
          new THREE.MeshStandardMaterial({color:palette[i%palette.length]}));
        arm.position.set(side*.24,1.02,0);arm.rotation.z=side*.16;g.add(arm);
      }
      const head=new THREE.Mesh(new THREE.SphereGeometry(.16,8,6),new THREE.MeshStandardMaterial({color:0xc38d66}));
      head.position.y=1.52;g.add(head);
      for(const x of [-.11,.11]){
        const leg=new THREE.Mesh(new THREE.CylinderGeometry(.08,.07,modern?.76:.53,6),new THREE.MeshStandardMaterial({color:0x65513f}));
        leg.position.set(x,modern?.42:.31,0);g.add(leg);
      }
      this.scene.add(g);this.walkers.push(g);
    }
  }
  nearestNote(p:{x:number;z:number}) {
    let index=-1, distance=2.2;
    NOTE_POINTS.forEach((n,i)=>{const d=Math.hypot(n.x-p.x,n.z-p.z);if(d<distance){index=i;distance=d;}});
    return index;
  }
  /** Is this world position under the shelter roof? */
  inShelter(p:{x:number;z:number}){
    const s=this.shelter;if(!s)return false;
    return Math.abs(p.x-(HISTORY_ORIGIN.x+s.x))<s.hw-.3&&Math.abs(p.z-(HISTORY_ORIGIN.z+s.z))<s.hd-.3;
  }
  nearGate(p:{x:number;z:number}) {return Math.hypot(p.x-HISTORY_GATE.x,p.z-HISTORY_GATE.z)<3;}
  update(time:number,camera:THREE.PerspectiveCamera,reduced:boolean){
    this.sky.mesh.scale.setScalar((camera.far-10)/900);this.sky.mesh.position.copy(camera.position);this.sky.update(time);
    for(const [i,g] of this.walkers.entries()){
      const a=reduced?i:time*.10+i*1.1;
      this.walkerRigs[i]?.pose(time*(this.epoch==='bronze'?1.8:this.raid?.alerting?4.6:2.7)+i*1.7,reduced);
      if(this.epoch==='bronze'){
        // Keep villagers on the boardwalk instead of crossing the marsh.
        const walk=(a*2+i*7)%92;
        g.position.set(HISTORY_ORIGIN.x+(i%2?.32:-.32),.03,-29+(walk<46?walk:92-walk));
        g.rotation.y=walk<46?0:Math.PI;
        continue;
      }
      if(!this.shelter){
        g.position.set(HISTORY_ORIGIN.x+Math.sin(a)*5.6,0,3+Math.cos(a)*1.1);
        g.rotation.y=Math.atan2(Math.cos(a)*5.6,-Math.sin(a)*1.1);
        continue;
      }
      const ox=HISTORY_ORIGIN.x, orbitX=ox+Math.sin(a)*5.6, orbitZ=3+Math.cos(a)*1.1;
      const st=this.walkerState[i]??(this.walkerState[i]={x:orbitX,z:orbitZ,door:false});
      const dt=this.lastTime===null?0:Math.min(.25,Math.max(0,time-this.lastTime));
      const run=!!this.raid?.alerting;
      let tx=orbitX,tz=orbitZ,speed=3.2;
      if(run){
        const sh=this.shelter,sx=ox+sh.x,sz=HISTORY_ORIGIN.z+sh.z;
        speed=5.6;
        if(!st.door&&Math.hypot(st.x-sx,st.z-(sz+sh.hd+1.6))<1.3)st.door=true;
        if(st.door){tx=sx+(i-2.5)*1.05;tz=sz-sh.hd+1.6+(i%2)*1.1;}
        else{tx=sx;tz=sz+sh.hd+1.6;}
      } else st.door=false;
      const dx=tx-st.x,dz=tz-st.z,dist=Math.hypot(dx,dz),step=Math.min(dist,speed*dt);
      if(dist>.001&&(run||dist>.2)){st.x+=dx/dist*step;st.z+=dz/dist*step;}
      if(!run&&dist<=.2){st.x=orbitX;st.z=orbitZ;}
      g.position.set(st.x,0,st.z);
      if(run||dist>.2){if(dist>.05)g.rotation.y=Math.atan2(dx,dz);}
      else g.rotation.y=Math.atan2(Math.cos(a)*5.6,-Math.sin(a)*1.1);
    }
    this.lastTime=time;
    this.raid?.update(time,camera.position,reduced);
    this.events?.update(time,camera.position,reduced);
    for(const g of this.rings)g.children[1].position.y=1.65+(reduced?0:Math.sin(time*2+g.userData.index)*.12);
  }
  dispose(){
    this.donninoJourney?.dispose();
    this.raid?.dispose();this.raid=null;
    this.events?.dispose();this.events=null;
    for(const e of this.extras)e.dispose();this.extras.length=0;
    this.scene.traverse(o=>{
      if(o instanceof THREE.Mesh && !o.userData.sharedHistoricalAsset){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms)m.dispose();}
    });
    this.meshes.length=0;
  }
}

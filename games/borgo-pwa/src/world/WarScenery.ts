import * as THREE from 'three';
import { GeoBatch, TriBatch } from './batch';

const BAG = [0xc2ab7d, 0xb39d71, 0xa8946a, 0xbfa97f];
const seed = (n:number) => {const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};

export interface SandbagWall {
  /** Scene-absolute centre of the wall's base line. */
  x:number; z:number; len:number; h:number; layers:number;
  /** Wall runs along X (true) or along Z (false). */
  alongX:boolean;
  /** Layers pile up toward +1 or -1 on the perpendicular axis. */
  dir:1|-1;
  /** Rows per layer that are removed as the pile rises (0 = straight wall). */
  taper?:number;
  seed?:number;
}
export const BAG_LENGTH = .72, BAG_ROW = .25, BAG_LAYER = .38;

/** Stacked, staggered sandbags. Returns the number of bags laid. */
export function sandbags(batch:TriBatch, w:SandbagWall): number {
  const rows=Math.max(1,Math.round(w.h/BAG_ROW));
  let count=0;
  for(let r=0;r<rows;r++){
    const layers=w.taper?Math.max(1,w.layers-Math.floor(r/w.taper)):w.layers;
    const y=BAG_ROW/2+r*BAG_ROW, stagger=(r%2)*BAG_LENGTH/2;
    const n=Math.floor(w.len/BAG_LENGTH);
    for(let l=0;l<layers;l++)for(let k=0;k<n;k++){
      const u=-w.len/2+BAG_LENGTH/2+k*BAG_LENGTH+stagger-(l%2)*BAG_LENGTH*.25;
      if(Math.abs(u)>w.len/2)continue;
      const s=(w.seed??0)*131+r*17+l*5+k;
      const v=l*BAG_LAYER*w.dir;
      const color=BAG[Math.floor(seed(s)*4)];
      const tilt=(seed(s+.5)-.5)*.1;
      // Bags are lumpy: slightly different lengths and heights, never perfect boxes.
      const len=BAG_LENGTH*(.93+seed(s+1)*.1), hgt=BAG_ROW*(.92+seed(s+2)*.12);
      if(w.alongX)batch.box(len,hgt,BAG_LAYER*.96,w.x+u,y,w.z+v,color,tilt);
      else batch.box(BAG_LAYER*.96,hgt,len,w.x+v,y,w.z+u,color,tilt);
      count++;
    }
  }
  return count;
}

export interface WarCathedral {
  bags:number;
  /** Footprints for collision and low-flight checks. */
  footprints:{x:number;z:number;hw:number;hd:number;top:number}[];
}
/** The cathedral façade, wrapped in sandbags up to the cornice. It faces +Z. */
export function buildWarCathedral(batch:TriBatch, detail:GeoBatch, ox:number, oz:number, lz:number): WarCathedral {
  const stone=0xcdb892, stoneDark=0xb69f7b, roofC=0x9a5b43, wood=0x7a5a38;
  const box=(w:number,h:number,d:number,x:number,y:number,z:number,c:number)=>batch.box(w,h,d,ox+x,y,oz+z,c);
  const fz=lz+5;
  box(13.6,9.4,9.6,0,4.7,lz-.2,stone);
  // Façade slab with a horizontal gallery stripe and a gable.
  box(14.6,9.8,1.1,0,4.9,fz-.55,stone);
  for(const y of [6.3,9.6])box(14.8,.32,1.3,0,y,fz-.5,stoneDark);
  const gx=7.3, gy=9.8, peak=13.4;
  batch.tri(ox-gx,gy,oz+fz,ox+gx,gy,oz+fz,ox,peak,oz+fz,stone);
  batch.tri(ox+gx,gy,oz+fz,ox-gx,gy,oz+fz,ox,peak,oz+fz,stone);
  // Nave roof: ridge along Z.
  const rw=14, rd=10.4, ry=9.3, rise=3.4;
  batch.quadUp(ox-rw/2,ry,oz+lz-rd/2, ox-rw/2,ry,oz+lz+rd/2, ox,ry+rise,oz+lz+rd/2, ox,ry+rise,oz+lz-rd/2,roofC);
  batch.quadUp(ox+rw/2,ry,oz+lz-rd/2, ox+rw/2,ry,oz+lz+rd/2, ox,ry+rise,oz+lz+rd/2, ox,ry+rise,oz+lz-rd/2,roofC);
  // Rose window, three portals and the belt of arches.
  detail.cylinder(1.05,1.05,.12,20,ox,8.0,oz+fz+.05,0x4f5a60,Math.PI/2);
  detail.cylinder(.55,.55,.14,16,ox,8.0,oz+fz+.07,0x8b9aa0,Math.PI/2);
  for(const px of [-4.3,0,4.3]){
    const wide=px===0?2.8:2.1;
    box(wide,4,.2,px,2,fz+.02,0x3c352d);
  }
  // Bell tower on the left and the dome of the crossing behind the nave.
  box(3.4,17,3.4,-9.4,8.5,lz-2.4,stone);
  box(3.8,.4,3.8,-9.4,17.2,lz-2.4,stoneDark);
  const tz=oz+lz-2.4, tx=ox-9.4;
  batch.tri(tx-1.9,17.4,tz-1.9,tx+1.9,17.4,tz-1.9,tx,21,tz,roofC);
  batch.tri(tx+1.9,17.4,tz+1.9,tx-1.9,17.4,tz+1.9,tx,21,tz,roofC);
  batch.tri(tx-1.9,17.4,tz+1.9,tx-1.9,17.4,tz-1.9,tx,21,tz,roofC);
  batch.tri(tx+1.9,17.4,tz-1.9,tx+1.9,17.4,tz+1.9,tx,21,tz,roofC);
  detail.cylinder(3,3.2,2.6,14,ox,10.8,oz+lz-1,stoneDark);
  detail.sphere(3.1,ox,12.1,oz+lz-1,0x8f9a8b,1,.85);
  let bags=0;
  // Façade wrapped up to ~6.4 m; the pile steps back as it rises.
  bags+=sandbags(batch,{x:ox,z:oz+fz+.2,len:14.4,h:6.5,layers:5,alongX:true,dir:1,taper:5,seed:1});
  // Flanks and the base of the tower.
  for(const sx of [-1,1])
    bags+=sandbags(batch,{x:ox+sx*(6.8+.25),z:oz+lz,len:9.4,h:3.3,layers:2,alongX:false,dir:sx as 1|-1,taper:6,seed:2+sx});
  bags+=sandbags(batch,{x:tx,z:oz+lz-2.4+1.9+.2,len:3.4,h:5,layers:3,alongX:true,dir:1,taper:3,seed:5});
  bags+=sandbags(batch,{x:tx-1.9-.2,z:oz+lz-2.4,len:3.4,h:5,layers:2,alongX:false,dir:-1,taper:3,seed:6});
  // Timber bracing and a dark sheet over the rose window.
  for(const px of [-6.2,-3.1,3.1,6.2])box(.22,2.4,.16,px,7.7,fz+.35,wood);
  box(14.2,.2,.16,0,6.75,fz+.4,wood);
  box(2.6,2.4,.1,0,8.0,fz+.28,0x4a4d44);
  return {bags,footprints:[
    {x:0,z:lz+1.1,hw:8.2,hd:6.9,top:13},
    {x:-9.4,z:lz-2.4,hw:2.2,hd:2.2,top:21}
  ]};
}

/** A bombed-out house: broken walls, rubble and scorched stone. */
export function buildRuin(batch:TriBatch, ox:number, oz:number, x:number, z:number, w:number, d:number, h:number, i:number) {
  const box=(bw:number,bh:number,bd:number,bx:number,by:number,bz:number,c:number,ry=0)=>batch.box(bw,bh,bd,ox+bx,by,oz+bz,c,ry);
  const walls=[0xb9a98e,0xa89a82,0x9c8f7a];
  box(w,.3,d,x,.15,z,0x6a6256);
  box(w,h*(.55+seed(i)*.25),.5,x,h*.3,z-d/2,walls[i%3]);
  box(.5,h*(.4+seed(i+3)*.4),d,x-w/2,h*.25,z,walls[(i+1)%3]);
  box(w*.38,h*(.25+seed(i+5)*.2),.5,x+w*.28,h*.18,z+d/2,walls[(i+2)%3]);
  box(w*.5,h*.3,.52,x-w*.1,h*.5,z-d/2,0x4a443d);
  for(let k=0;k<14;k++){
    const a=seed(i*31+k)*Math.PI*2, r=seed(i*17+k)*Math.min(w,d)*.4;
    box(.5+seed(k+i)*.9,.25+seed(k*3+i)*.45,.4+seed(k*7+i)*.7,x+Math.cos(a)*r,.3+seed(k+9)*.25,z+Math.sin(a)*r,
      [0x8d8171,0x6f665a,0x9a8b73,0x4f4a43][k%4],seed(k+i*5)*3);
  }
  for(const bx of [-.3,.3])box(.18,h*.9,.18,x+bx*w,h*.5,z-d/2+.3,0x2d2a26,bx*.5);
}

/** Anti-aircraft gun inside a ring of sandbags. Returns its half-extent. */
export function buildFlakPit(batch:TriBatch, detail:GeoBatch, ox:number, oz:number, x:number, z:number, i:number): number {
  const ax=ox+x, az=oz+z;
  sandbags(batch,{x:ax,z:az-2.4,len:5.4,h:1.25,layers:2,alongX:true,dir:-1,seed:20+i});
  sandbags(batch,{x:ax,z:az+2.4,len:5.4,h:1.25,layers:2,alongX:true,dir:1,seed:21+i});
  sandbags(batch,{x:ax-2.4,z:az,len:4.2,h:1.25,layers:2,alongX:false,dir:-1,seed:22+i});
  sandbags(batch,{x:ax+2.4,z:az,len:4.2,h:1.25,layers:2,alongX:false,dir:1,seed:23+i});
  detail.cylinder(.55,.7,.5,10,ax,.25,az,0x555a50);
  detail.cylinder(.22,.28,.8,8,ax,.9,az,0x4a4f46);
  // A barrel raised toward the sky, pointing roughly where the bombers come from.
  detail.cylinder(.1,.12,3.2,8,ax-.7,2.1,az,0x383c36,0,0,.95);
  detail.cylinder(.1,.12,3.2,8,ax-.55,2.15,az+.3,0x383c36,0,0,.95);
  return 3.1;
}

/** Faint crossing searchlight beams over the town. */
export function searchlights(scene:THREE.Object3D, ox:number, oz:number, points:{x:number;z:number;lean:number;yaw:number}[]) {
  const geo=new THREE.ConeGeometry(7,150,14,1,true).rotateX(Math.PI).translate(0,75,0);
  const mat=new THREE.MeshBasicMaterial({color:0xfff1c0,transparent:true,opacity:.1,depthWrite:false,side:THREE.DoubleSide});
  const base=new THREE.BoxGeometry(1.4,1.1,1.4), baseMat=new THREE.MeshStandardMaterial({color:0x4d5249,flatShading:true});
  const group=new THREE.Group();
  for(const p of points){
    const beam=new THREE.Mesh(geo,mat);
    beam.position.set(ox+p.x,1,oz+p.z);
    beam.rotation.set(p.lean,p.yaw,0,'YXZ');
    beam.renderOrder=3;
    const b=new THREE.Mesh(base,baseMat);b.position.set(ox+p.x,.55,oz+p.z);
    group.add(beam,b);
  }
  scene.add(group);
  return {group,dispose(){geo.dispose();mat.dispose();base.dispose();baseMat.dispose();group.removeFromParent();}};
}

export interface ShelterBuild {
  /** Collision boxes (scene-absolute) and the interior (scene-relative to the given centre). */
  obstacles:{kind:'box';x:number;z:number;hw:number;hd:number}[];
  hw:number; hd:number;
}
/** A walkable concrete air-raid shelter. Its door faces +Z, toward the main road. */
export function buildShelter(batch:TriBatch, detail:GeoBatch, ox:number, oz:number, x:number, z:number): ShelterBuild {
  const W=9, D=6, T=.6, DOOR=2.4, H=2.7;
  const ax=ox+x, az=oz+z, wall=0xb4b1a6, dark=0x8d8a82;
  const seg=(w:number,d:number,px:number,pz:number)=>{
    batch.box(w,H,d,ax+px,H/2,az+pz,wall,0);
  };
  const side=(W-DOOR)/2;
  seg(W,T,0,-D/2+T/2);
  seg(T,D,-W/2+T/2,0);seg(T,D,W/2-T/2,0);
  seg(side,T,-(DOOR/2+side/2),D/2-T/2);seg(side,T,DOOR/2+side/2,D/2-T/2);
  batch.box(DOOR+.4,.5,T,ax,H-.25,az+D/2-T/2,wall,0);
  batch.box(W+.8,.5,D+.8,ax,H+.25,az,dark,0);
  batch.box(W-T*2,.06,D-T*2,ax,.03,az,0x57554f,0);
  // Benches and crates inside, a lantern, and a painted board above the door.
  batch.box(W-T*2-.6,.18,.5,ax,.45,az-D/2+T+.4,0x7a5a38,0);
  batch.box(.5,.18,D-T*2-1.6,ax-W/2+T+.4,.45,az-.2,0x7a5a38,0);
  batch.box(.5,.18,D-T*2-1.6,ax+W/2-T-.4,.45,az-.2,0x7a5a38,0);
  batch.box(.7,.6,.7,ax+2.2,.3,az-1.2,0x6f5b3a,0);batch.box(.6,.45,.6,ax+2.9,.22,az-.6,0x5f6a4d,0);
  detail.cylinder(.025,.025,.9,5,ax,H-.5,az,0x2f2f2f);
  batch.box(.3,.34,.3,ax,H-1.1,az,0xffe7a8,0);
  batch.box(3.2,.7,.08,ax,H+.05,az+D/2+.02,0xe9e4d6,0);
  for(const dx of [-1,-.5,0,.5,1])batch.box(.14,.5,.1,ax+dx,H+.05,az+D/2+.07,0x20201f,0);
  // Blue lamp: the beacon that tells walkers where to run.
  detail.cylinder(.03,.03,1.2,5,ax,H+1.1,az+D/2-.3,0x2f2f2f);
  batch.box(.6,.6,.6,ax,H+1.9,az+D/2-.3,0x6fb7ff,0);
  return {hw:W/2,hd:D/2,obstacles:[
    {kind:'box',x:ax,z:az-D/2+T/2,hw:W/2,hd:T/2},
    {kind:'box',x:ax-W/2+T/2,z:az,hw:T/2,hd:D/2},{kind:'box',x:ax+W/2-T/2,z:az,hw:T/2,hd:D/2},
    {kind:'box',x:ax-(DOOR/2+side/2),z:az+D/2-T/2,hw:side/2,hd:T/2},
    {kind:'box',x:ax+(DOOR/2+side/2),z:az+D/2-T/2,hw:side/2,hd:T/2}]};
}

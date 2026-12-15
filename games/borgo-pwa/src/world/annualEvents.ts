import * as THREE from 'three';
import type { AnnualEvent } from '../simulation/AnnualCalendar';
import type { Collider, CollisionWorld } from '../data/colliders';
import { GeoBatch, glowMaterial, staticMaterial } from './batch';
import { animateWalk, createPerson, createBlobShadow, type PersonRig } from './person';
import { gesture } from '../animation/PersonMotion';

const wood = 0x80563b, cream = 0xf2dfb6, dark = 0x40342e;
const palettes: Record<AnnualEvent['theme'], number[]> = {
  antique: [0x845d43,0x596c74], flowers: [0x739755,0xdf8294], sport: [0x387d57,0xe7dcb8],
  cinema: [0x4c597a,0xe9d9b1], food: [0xb34e39,0xf0d197], night: [0x4f4885,0xe29956],
  saint: [0xb24738,0xe6b54d], halloween: [0xcf6928,0x59436f], lights: [0x536d98,0xf6d580],
  christmas: [0x9e3b38,0x4e774c], newyear: [0x505781,0xe8c264], carnival: [0xd76458,0x5b83b2]
};

// Find an open patch near the square before placing furniture or closing it to cars.
export function findAnnualEventSite(event: AnnualEvent, collision: CollisionWorld): { x: number; z: number } | null {
  const clear = (x: number, z: number) => {
    for (let dx=-5; dx<=5; dx+=2) for (let dz=-4; dz<=6; dz+=2)
      if (!collision.isFree(x+dx,z+dz,0.7)) return false;
    return true;
  };
  if (clear(event.x,event.z)) return { x:event.x,z:event.z };
  for (let radius=3; radius<=24; radius+=3) for (let i=0; i<16; i++) {
    const a=i*Math.PI/8, x=event.x+Math.cos(a)*radius, z=event.z+Math.sin(a)*radius;
    if (clear(x,z)) return { x,z };
  }
  return null;
}

export class AnnualEventWorld {
  private root = new THREE.Group();
  private crowd: PersonRig[] = [];
  private peoplePool: PersonRig[] = [];
  private current: AnnualEvent | null = null;
  private site: { x:number; z:number } | null = null;
  private blocks: Collider[] = [];
  private soundTimer = 0;
  private holiday = new THREE.Group();
  private sparks: THREE.Points;
  private fireworkAge = -1;
  private fired = false;
  private fireworkOrigin = new THREE.Vector3();
  private projection: { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; frame: number } | null = null;
  private sportBall: THREE.Mesh | null = null;
  constructor(scene: THREE.Scene, private collision: CollisionWorld, private mobile: boolean) {
    scene.add(this.root);
    const wire = new GeoBatch(), bulbs = new GeoBatch();
    for (const z of [12, 24]) {
      for (let i=0;i<=40;i++) {
        const x=-16+i*0.5, y=4.4-0.8*Math.sin(i/40*Math.PI);
        bulbs.sphere(0.085,x,y,z,i%5===0?0xffe6a3:0xffbd66);
      }
      for (const x of [-16,4]) if (collision.isFree(x,z,0.2)) wire.cylinder(0.05,0.07,4.4,6,x,2.2,z,wood);
    }
    const posts=wire.build(staticMaterial()), lights=bulbs.build(glowMaterial());
    if (posts) this.holiday.add(posts);
    if (lights) this.holiday.add(lights);
    this.holiday.visible=false;
    scene.add(this.holiday);
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(150*3),3));
    const colors=new Float32Array(150*3);
    const palette=[0xffcf70,0xef7770,0x88bcff,0xd8f48e].map(c=>new THREE.Color(c));
    for (let i=0;i<150;i++) palette[i%4].toArray(colors,i*3);
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
    this.sparks=new THREE.Points(geometry,new THREE.PointsMaterial({size:0.23,vertexColors:true,
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));
    this.sparks.frustumCulled=false;
    this.sparks.visible=false;
    scene.add(this.sparks);
  }
  setHolidayTime(day: number, hour: number) {
    const slot=((day%12)+12)%12;
    this.holiday.visible=(slot===9 && hour>=16) || slot===10;
  }
  updateFireworks(dt: number, hour: number, player: {x:number;z:number}): boolean {
    if (this.current?.theme==='newyear' && this.site && hour>=23+59/60 && !this.fired) {
      this.fired=true;
      this.fireworkAge=0;
      this.fireworkOrigin.set(this.site.x,8,this.site.z);
    }
    if (this.fireworkAge<0) return false;
    const before=this.fireworkAge;
    this.fireworkAge+=dt;
    if (this.fireworkAge>6) { this.fireworkAge=-1; this.sparks.visible=false; return false; }
    this.sparks.visible=true;
    const positions=this.sparks.geometry.getAttribute('position') as THREE.BufferAttribute;
    const t=Math.max(0,this.fireworkAge-1);
    for (let i=0;i<150;i++) {
      const a=i*2.399963, v=2.4+(i%11)*0.23, up=1-2*(i+0.5)/150;
      const horizontal=Math.sqrt(1-up*up)*v*t*2;
      positions.setXYZ(i,this.fireworkOrigin.x+Math.cos(a)*horizontal,
        this.fireworkOrigin.y+up*v*t*2-0.65*t*t,this.fireworkOrigin.z+Math.sin(a)*horizontal);
    }
    positions.needsUpdate=true;
    (this.sparks.material as THREE.PointsMaterial).opacity=Math.min(1,(6-this.fireworkAge)/2);
    return before<1 && this.fireworkAge>=1 && Math.hypot(player.x-this.fireworkOrigin.x,player.z-this.fireworkOrigin.z)<90;
  }
  get obstacles(): Collider[] { return this.blocks; }
  get location() { return this.site; }

  private clear() {
    this.root.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      // Character geometry and materials may be shared by the person factory.
      if (node.userData.eventOwned) {
        node.geometry.dispose();
        const material=node.material as THREE.MeshBasicMaterial;
        material.map?.dispose(); material.dispose();
      }
    });
    this.root.clear();
    this.crowd = [];
    this.blocks = [];
    this.site = null;
    this.projection=null;
    this.sportBall=null;
  }

  private language: 'it' | 'en' = 'it';
  setEvent(event: AnnualEvent | null, lang: 'it' | 'en' = 'it'): boolean {
    if (this.current?.id === event?.id && this.language === lang) return false;
    this.clear();
    this.current = event;
    this.language=lang;
    this.fired=false;
    if (!event) return true;
    const site = findAnnualEventSite(event,this.collision);
    if (!site) return true;
    this.site = site;
    const { x,z } = site;
    const [primary,secondary] = palettes[event.theme];
    const b = new GeoBatch(), glow = new GeoBatch();
    const box = (w:number,h:number,d:number,dx:number,y:number,dz:number,c:number,rz=0) =>
      b.box(w,h,d,x+dx,y,z+dz,c,0,0,rz);
    const sphere = (r:number,dx:number,y:number,dz:number,c:number) => b.sphere(r,x+dx,y,z+dz,c,1);
    const light = (dx:number,y:number,dz:number) => glow.sphere(0.10,x+dx,y,z+dz,0xffdc91);
    const cylinder = (top:number,bottom:number,h:number,dx:number,y:number,dz:number,c:number) =>
      b.cylinder(top,bottom,h,8,x+dx,y,z+dz,c);
    const stall = (dx:number,dz:number) => {
      box(2.4,0.12,1.3,dx,0.95,dz,wood);
      box(2.1,0.75,0.85,dx,0.42,dz,primary);
      for (const ox of [-1.1,1.1]) for (const oz of [-0.56,0.56]) box(0.07,2.4,0.07,dx+ox,1.2,dz+oz,wood);
      for (let i=0;i<6;i++) box(0.42,0.12,1.6,dx-1.05+i*0.42,2.4,dz,i%2?primary:secondary);
      this.blocks.push({kind:'box',x:x+dx,z:z+dz,hw:1.2,hd:0.65});
    };
    if (event.theme === 'cinema') {
      box(5.8,3.2,0.17,0,2.2,-4,dark);
      box(5.4,2.8,0.19,0,2.2,-3.9,cream);
      for (const dx of [-2.4,2.4]) box(0.16,1.1,0.18,dx,0.55,-4,wood);
      for (let row=0;row<3;row++) for (let col=0;col<4;col++) {
        const dx=(col-1.5)*1.15,dz=-1+row*1.35;
        box(0.7,0.12,0.68,dx,0.48,dz,primary);
        box(0.7,0.56,0.1,dx,0.76,dz+0.3,primary);
        box(0.09,0.45,0.09,dx,0.22,dz,wood);
      }
      this.blocks.push({kind:'box',x,z:z-4,hw:2.9,hd:0.2});
      const canvas=document.createElement('canvas'); canvas.width=384; canvas.height=192;
      const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
      const screen=new THREE.Mesh(new THREE.PlaneGeometry(5.3,2.7),new THREE.MeshBasicMaterial({map:texture}));
      screen.position.set(x,2.2,z-3.78); screen.userData.eventOwned=true;
      this.root.add(screen);
      this.projection={canvas,texture,frame:-1};
    } else if (event.theme === 'sport') {
      box(9,0.035,5,0,0.035,0,primary);
      for (const dx of [-4.3,0,4.3]) box(0.065,0.025,4.8,dx,0.065,0,cream);
      for (const dz of [-2.4,2.4]) box(8.7,0.025,0.065,0,0.065,dz,cream);
      for (const dx of [-4.4,4.4]) {
        for (const dz of [-1,1]) box(0.12,1.7,0.12,dx,0.85,dz,cream);
        box(0.12,0.12,2.1,dx,1.7,0,cream);
      }
      sphere(0.18,0,0.22,0,cream);
      const ball=new THREE.Mesh(new THREE.IcosahedronGeometry(0.18,1),new THREE.MeshStandardMaterial({color:cream,flatShading:true}));
      ball.userData.eventOwned=true;
      ball.position.set(x,0.22,z);
      this.root.add(ball); this.sportBall=ball;
    } else if (['night','newyear','lights'].includes(event.theme)) {
      if (event.theme !== 'lights') {
        box(4.5,0.32,2.3,0,0.16,-3,wood);
        for (const dx of [-2,2]) {
          box(0.6,1.5,0.6,dx,0.95,-3,dark);
          sphere(0.21,dx,1.1,-2.67,secondary);
        }
        this.blocks.push({kind:'box',x,z:z-3,hw:2.25,hd:1.15});
      }
    } else {
      for (const dx of [-3.4,0,3.4]) {
        stall(dx,-3);
        for (let j=0;j<3;j++) {
          const ox=dx+(j-1)*0.55;
          if (event.theme === 'flowers') {
            cylinder(0.16,0.12,0.25,ox,1.13,-3,wood);
            sphere(0.19,ox,1.42,-3,j%2?primary:secondary);
          } else if (event.theme === 'halloween') {
            sphere(0.24,ox,1.2,-3,0xdf7225);
            cylinder(0.035,0.04,0.13,ox,1.46,-3,0x557043);
          } else if (event.theme === 'christmas' || event.theme === 'saint') {
            b.cone(0.23,0.5,7,x+ox,1.3,z-3, j%2?primary:secondary);
          } else if (event.theme === 'food') {
            cylinder(0.23,0.19,0.22,ox,1.12,-3,0x85817a);
          } else if (event.theme === 'antique') {
            box(0.36,0.42,0.18,ox,1.2,-3,dark);
            sphere(0.14,ox,1.25,-2.89,cream);
          } else if (event.theme === 'carnival') {
            box(0.38,0.25,0.12,ox,1.25,-3,j%2?primary:secondary);
            for (const eye of [-0.09,0.09]) sphere(0.045,ox+eye,1.28,-2.92,dark);
          } else {
            sphere(0.19,ox,1.2,-3,j%2?primary:secondary);
          }
        }
      }
    }
    // Strings of lights or pennants span the gathering space.
    for (const dx of [-5,5]) cylinder(0.06,0.09,3.4,dx,1.7,1,wood);
    for (let i=0;i<=24;i++) {
      const dx=-5+i*10/24, y=3.35-0.44*Math.sin(i/24*Math.PI);
      if (['carnival','flowers','saint','food'].includes(event.theme))
        b.cone(0.13,0.3,3,x+dx,y-0.14,z+1,i%2?primary:secondary);
      else light(dx,y,1);
    }
    if (event.pedestrian) {
      for (const dx of [-9,9]) {
        if (!this.collision.isFree(x+dx,z,1.5)) continue;
        for (const dz of [-1.3,1.3]) cylinder(0.09,0.12,0.95,dx,0.475,dz,0xd97543);
        box(0.13,0.16,2.7,dx,0.74,0,cream);
        this.blocks.push({kind:'box',x:x+dx,z,hw:0.13,hd:1.35});
      }
    }
    cylinder(0.05,0.07,1.7,-4.4,0.85,5.4,wood);
    for (const [batch,material] of [[b,staticMaterial()],[glow,glowMaterial()]] as const) {
      const mesh=batch.build(material);
      if (!mesh) { material.dispose(); continue; }
      mesh.userData.eventOwned=true;
      mesh.castShadow=batch===b;
      mesh.receiveShadow=batch===b;
      this.root.add(mesh);
    }
    const canvas=document.createElement('canvas');
    canvas.width=512; canvas.height=160;
    const ctx=canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle='#372b24'; ctx.fillRect(0,0,512,160);
      ctx.strokeStyle='#e4bb70'; ctx.lineWidth=7; ctx.strokeRect(5,5,502,150);
      ctx.fillStyle='#fff0ce'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.font='bold 34px Georgia, serif'; ctx.fillText(event.name[lang],256,65,475);
      ctx.font='22px Georgia, serif'; ctx.fillText(event.place[lang],256,115,475);
      const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
      const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.6,0.82),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));
      sign.position.set(x-4.4,1.7,z+5.4); sign.userData.eventOwned=true;
      this.root.add(sign);
    }
    const count=this.mobile?3:6;
    for (let i=0;i<count;i++) {
      const dx=(i%3-1)*1.9, dz=2.3+Math.floor(i/3)*1.7;
      if (!this.collision.isFree(x+dx,z+dz,0.4)) continue;
      let rig=this.peoplePool[i];
      if (!rig) {
        rig=createPerson((['citizen1','citizen2','citizen3','citizen4'] as const)[i%4]);
        const shadow=createBlobShadow(0.85); shadow.position.y=0.025; rig.group.add(shadow);
        this.peoplePool[i]=rig;
      }
      rig.group.position.set(x+dx,0,z+dz);
      rig.group.rotation.y=2.5+i*0.55;
      this.root.add(rig.group); this.crowd.push(rig);
    }
    this.soundTimer=0;
    return true;
  }

  update(dt: number, time: number, player: {x:number;z:number}, audible: boolean, reduced: boolean): boolean {
    if (!this.site || !this.current) return false;
    const distance=Math.hypot(player.x-this.site.x,player.z-this.site.z);
    if (this.projection && distance<70) {
      const frame=Math.floor(time*(reduced?1:10));
      if (frame!==this.projection.frame) {
        this.projection.frame=frame;
        const ctx=this.projection.canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle='#d8b786'; ctx.fillRect(0,0,384,192);
          ctx.fillStyle='#f6d69d'; ctx.beginPath(); ctx.arc(300,42,22,0,Math.PI*2); ctx.fill();
          ctx.fillStyle='#9b947e'; ctx.beginPath(); ctx.moveTo(0,122);
          for(let x=0;x<=384;x+=8) ctx.lineTo(x,92+Math.sin(x*0.025)*15+Math.sin(x*0.05)*7);
          ctx.lineTo(384,192); ctx.lineTo(0,192); ctx.fill();
          ctx.fillStyle='#766c57'; ctx.fillRect(0,139,384,53);
          ctx.fillStyle='#484a43'; ctx.fillRect(0,149,384,3);
          const train=(frame*2%520)-130;
          ctx.fillStyle='#594337'; ctx.fillRect(train,126,108,20);
          ctx.fillStyle='#e2bf86';
          for(let x=0;x<8;x++) ctx.fillRect(train+5+x*12,129,8,7);
          this.projection.texture.needsUpdate=true;
        }
      }
    }
    if (distance<70 && this.current.theme==='sport') {
      const t=reduced?0:time;
      this.crowd.forEach((rig,i) => {
        const a=t*0.8+i*1.6;
        rig.group.position.set(this.site!.x+3.1*Math.cos(a),0,this.site!.z+1.6*Math.sin(a));
        rig.group.rotation.y=Math.atan2(-3.1*Math.sin(a),1.6*Math.cos(a));
        if (reduced) gesture(rig,'idle',0,dt); else animateWalk(rig,time*7+i,0.9,dt);
      });
      if (this.sportBall) {
        this.sportBall.position.set(this.site.x+3*Math.sin(t*1.2),0.22+Math.abs(Math.sin(t*2))*0.16,this.site.z+1.4*Math.cos(t*1.2));
        this.sportBall.rotation.set(t*3,t*2,0);
      }
    } else if (distance<70) this.crowd.forEach((rig,i) => gesture(rig,i%3===0?'talk':'idle',reduced?0:time+i,dt));
    if (!audible || distance>32) { this.soundTimer=0; return false; }
    this.soundTimer-=dt;
    if (this.soundTimer>0) return false;
    this.soundTimer=14;
    return true;
  }

  // Cars may leave the closed area if a clock change starts an event around them.
  trafficMove(from: {x:number;z:number}, delta: {x:number;z:number}, radius: number) {
    const moved=this.collision.move(from,delta,radius);
    if (!this.site || !this.current?.pedestrian) return moved;
    const before=Math.hypot(from.x-this.site.x,from.z-this.site.z);
    const after=Math.hypot(moved.x-this.site.x,moved.z-this.site.z);
    if (after<10+radius && after<before) return { ...from, collided:true };
    return moved;
  }
}

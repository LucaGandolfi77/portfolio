import * as THREE from 'three';
import { shops } from '../data/shops';
import type { CollisionWorld } from '../data/colliders';
import type { Conversation } from '../data/types';
import { GeoBatch, staticMaterial } from './batch';

type Point={x:number;z:number};
const greetings:Conversation['lines'][]=[
  [
    {it:'Cra-cra! Filippo Scarlius, mascotte dello Scarlet. Ti aspettavo sulla mia foglia.',en:'Ribbit! Filippo Scarlius, mascot of the Scarlet. I was waiting for you on my leaf.'},
    {it:'Il mio aperitivo preferito? Una goccia di rugiada con vista su Piazza Duomo.',en:'My favourite aperitif? A drop of dew with a view of Cathedral Square.'}
  ],
  [
    {it:'Sai perché lo Scarlet è il mio posto del cuore? Qui perfino le pozzanghere hanno stile.',en:'Why is the Scarlet my favourite place? Even the puddles here have style.'},
    {it:'Se senti un cra-cra durante l’aperitivo, sto solo dando il benvenuto agli ospiti.',en:'If you hear a ribbit during aperitivo, I’m just welcoming the guests.'}
  ],
  [
    {it:'Oggi sono di turno alla foglia. Domani? Ancora alla foglia. È un lavoro impegnativo.',en:'I’m on leaf duty today. Tomorrow? More leaf duty. It’s demanding work.'},
    {it:'Fai un giro per il borgo e poi torna a raccontarmi cosa hai visto!',en:'Take a walk around town and come back to tell me what you saw!'}
  ]
];
export class FrogMascot {
  readonly position:Point;
  private root=new THREE.Group();
  private frog=new THREE.Group();
  private head=new THREE.Group();
  private eyes=new THREE.Group();
  private throat:THREE.Mesh;
  private talks=0;
  constructor(scene:THREE.Scene,collision:CollisionWorld){
    const shop=shops.find(s=>s.id==='scarlet')!;
    const fx=Math.sin(shop.angle),fz=Math.cos(shop.angle);
    const candidates:Point[]=[];
    for(const across of [3.1,-3.1,4.2,-4.2,5.4,-5.4])for(const depth of [2.1,3.2,1.3,4.2]){
      candidates.push({x:shop.x+fx*depth+fz*across,z:shop.z+fz*depth-fx*across});
    }
    const p=candidates.find(p=>collision.isFree(p.x,p.z,.8) && Math.hypot(p.x-shop.x,p.z-shop.z)>2.6)
      ??candidates.find(p=>collision.isFree(p.x,p.z,.4))??candidates[0];
    this.position=p;this.root.position.set(p.x,0,p.z);this.root.rotation.y=shop.angle;
    scene.add(this.root);this.root.visible=false;
    const mat=staticMaterial(),b=new GeoBatch();
    const oval=(batch:GeoBatch,x:number,y:number,z:number,a:number,h:number,d:number,c:number,rx=0,ry=0,rz=0)=>
      batch.add(new THREE.IcosahedronGeometry(1,2),c,batch.matrix(x,y,z,rx,ry,rz,a,h,d));
    // A small stone basin, water and a floating lily pad.
    b.cylinder(.73,.79,.18,24,0,.10,0,0x806f58);
    b.cylinder(.67,.67,.035,24,0,.205,0,0x568b91);
    b.cylinder(.49,.49,.035,20,0,.235,0,0x568044);
    for(let i=0;i<18;i++){
      const a=i*Math.PI*2/18;
      oval(b,Math.sin(a)*.70,.20,Math.cos(a)*.70,.09,.07,.08,i%2?0xa89475:0x958263);
    }
    const basin=b.build(mat);if(basin)this.root.add(basin);
    const body=new GeoBatch();
    oval(body,0,.18,0,.26,.18,.27,0x568541);
    for(const side of [-1,1]){
      oval(body,side*.23,.11,-.11,.16,.12,.19,0x638d3f,0,side*.3);
      oval(body,side*.21,.055,.12,.085,.055,.16,0x82a34e);
      for(let toe=0;toe<3;toe++)oval(body,side*(.14+toe*.06),.035,.25,.038,.03,.075,0xa5ad58);
    }
    const bodyMesh=body.build(mat);if(bodyMesh)this.frog.add(bodyMesh);
    const scarf=new THREE.Mesh(new THREE.TorusGeometry(.205,.035,8,24),new THREE.MeshStandardMaterial({color:0xb53f37}));
    scarf.rotation.x=Math.PI/2;scarf.position.set(0,.27,.055);this.frog.add(scarf);
    const scarfTail=new THREE.Mesh(new THREE.BoxGeometry(.08,.035,.20),scarf.material);
    scarfTail.position.set(.13,.27,-.16);scarfTail.rotation.y=-.4;this.frog.add(scarfTail);
    this.head.position.set(0,.29,.12);this.frog.add(this.head);
    const face=new GeoBatch();
    oval(face,0,.04,.03,.26,.15,.23,0x739c47);
    oval(face,0,-.015,.15,.21,.065,.13,0xb6b46a);
    oval(face,0,.025,.244,.145,.012,.024,0x52603c);
    for(const side of [-1,1])oval(face,side*.15,.15,.07,.105,.105,.105,0x739c47);
    const faceMesh=face.build(mat);if(faceMesh)this.head.add(faceMesh);
    this.eyes.position.set(0,.17,.13);this.head.add(this.eyes);
    const eyeBatch=new GeoBatch();
    for(const side of [-1,1]){
      oval(eyeBatch,side*.15,0,0,.082,.078,.073,0xe5b658);
      oval(eyeBatch,side*.15,.005,.061,.045,.026,.025,0x28251c);
      oval(eyeBatch,side*.15-.014,.027,.077,.014,.014,.012,0xffe6a2);
    }
    const eyeMesh=eyeBatch.build(mat);if(eyeMesh)this.eyes.add(eyeMesh);
    this.throat=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),new THREE.MeshStandardMaterial({color:0xc2b969}));
    this.throat.position.set(0,.26,.26);this.throat.scale.set(.12,.07,.08);this.frog.add(this.throat);
    this.frog.position.y=.26;this.root.add(this.frog);
    // Nameplate faces the same side as the mascot.
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;
    const ctx=canvas.getContext('2d');
    if(ctx){
      ctx.fillStyle='#542a2a';ctx.fillRect(0,0,512,160);
      ctx.strokeStyle='#e2b66e';ctx.lineWidth=7;ctx.strokeRect(6,6,500,148);
      ctx.fillStyle='#fff0d4';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='bold 43px Georgia';ctx.fillText('Filippo Scarlius',256,59);
      ctx.font='italic 25px Georgia';ctx.fillText('Mascotte dello Scarlet',256,112);
    }
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.05,.33),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));
    sign.position.set(0,.48,-.64);this.root.add(sign);
    const post=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.48,6),new THREE.MeshStandardMaterial({color:0x74533c}));
    post.position.set(0,.24,-.64);this.root.add(post);
  }
  update(time:number,player:Point,enabled:boolean,reduced:boolean){
    this.root.visible=enabled;
    if(!enabled)return;
    const t=reduced?0:time,dx=player.x-this.position.x,dz=player.z-this.position.z;
    const angle=Math.atan2(dx,dz)-this.root.rotation.y;
    this.head.rotation.y=Math.atan2(Math.sin(angle),Math.cos(angle))*.24;
    this.frog.position.y=.26+Math.max(0,Math.sin(t*1.7))*.014;
    this.eyes.scale.y=!reduced && t%5.3>5.12?.12:1;
    const croak=Math.max(0,Math.sin(t*2.1))**12;
    this.throat.scale.set(.12+croak*.025,.07+croak*.055,.08+croak*.025);
  }
  near(p:Point){return this.root.visible && Math.hypot(p.x-this.position.x,p.z-this.position.z)<2.35;}
  conversation():Conversation {
    const lines=greetings[this.talks++%greetings.length];
    return {speaker:'Filippo Scarlius',lines};
  }
}

import * as THREE from 'three';
import { LOST_BALL, favoriteOrder, type TownMemory } from '../game/townMemory';
import { INTERIOR_BY_ID } from '../data/interiors';
import { NEWSSTAND } from '../data/townFixtures';

export class TownMemoryProps {
  private ball = new THREE.Group();
  private reserved = new THREE.Group();
  constructor(scene: THREE.Scene) {
    const kiosk = new THREE.Group();
    kiosk.position.set(NEWSSTAND.x, 0, NEWSSTAND.z);
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshStandardMaterial({ color }));
      mesh.position.set(x,y,z); kiosk.add(mesh); return mesh;
    };
    box(2.2, 1.0, 1.1, 0, .5, 0, 0x35685c);
    box(2.35, .1, 1.22, 0, 1.03, 0, 0xa57948);
    for (const x of [-1.03, 1.03]) for (const z of [-.47,.47]) box(.07,1.65,.07,x,1.83,z,0x35685c);
    box(2.5,.15,1.5,0,2.68,0,0x35685c);
    for (let i=0;i<5;i++) box(.48,.1,.7,-.9+i*.45,2.58,-.12,i%2 ? 0xf2deb1 : 0x35685c);
    for (let i=0;i<4;i++) box(.39,.045,.58,-.72+i*.48,1.12,-.05,[0xe9d9b6,0xc17b4c,0x87a9ae,0xe8c06a][i]);
    const sign = document.createElement('canvas'); sign.width=512; sign.height=96;
    const signCtx=sign.getContext('2d');
    if (signCtx) {
      signCtx.fillStyle='#35685c'; signCtx.fillRect(0,0,512,96);
      signCtx.fillStyle='#fff0c8'; signCtx.textAlign='center'; signCtx.font='bold 54px Georgia';
      signCtx.fillText('EDICOLA',256,66);
    }
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7,.32),
      new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(sign),side:THREE.DoubleSide}));
    signMesh.position.set(0,2.42,-.57); signMesh.rotation.y=Math.PI; kiosk.add(signMesh);
    scene.add(kiosk);
    const leather = new THREE.MeshStandardMaterial({ color: 0xf0ad42, roughness: .8 });
    const stripe = new THREE.MeshStandardMaterial({ color: 0x9d3828, roughness: .8 });
    this.ball.add(new THREE.Mesh(new THREE.SphereGeometry(.23, 18, 12), leather));
    for (const rotation of [0, Math.PI / 2]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(.226, .012, 5, 28), stripe);
      band.rotation.y = rotation;
      this.ball.add(band);
    }
    this.ball.position.set(LOST_BALL.x, .24, LOST_BALL.z);
    this.ball.visible = false;
    scene.add(this.ball);
    const base = new THREE.Mesh(new THREE.BoxGeometry(.37, .035, .21),
      new THREE.MeshStandardMaterial({ color: 0x76513a }));
    this.reserved.add(base);
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#f6e1ab'; ctx.fillRect(0,0,256,128);
      ctx.fillStyle = '#503426'; ctx.textAlign = 'center'; ctx.font = 'bold 29px Georgia';
      ctx.fillText('RISERVATO',128,75);
    }
    const card = new THREE.Mesh(new THREE.PlaneGeometry(.34,.17),
      new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(canvas), side: THREE.DoubleSide }));
    card.rotation.x = -Math.PI / 3; card.position.y = .085; this.reserved.add(card);
    const room = INTERIOR_BY_ID.get('scarlet')!.room;
    // The existing west-side table in the Scarlet café, beside the window.
    this.reserved.position.set(room.x - 5, .95, room.z - 1.4);
    this.reserved.visible = false;
    scene.add(this.reserved);
  }
  update(memory: TownMemory, outdoor: boolean) {
    this.ball.visible = outdoor && memory.ball === 'search';
    this.reserved.visible = !outdoor && !!favoriteOrder(memory, 'scarlet');
  }
}

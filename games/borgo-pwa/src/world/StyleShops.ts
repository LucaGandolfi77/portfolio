import * as THREE from 'three';
import { styleShops } from '../data/styleShops';
import type { TriBatch } from './batch';

export function addStyleShops(scene: THREE.Scene, batch: TriBatch) {
  for (const shop of styleShops) {
    const { x, z, color } = shop;
    const front = z - 0.9, middle = z - 3.8;
    batch.box(7.3,0.18,5.8,x,0.09,middle,0xb7a58d);
    batch.box(7.3,3.8,5.8,x,1.9,middle,0xd4b89a);
    batch.box(7.65,0.22,6.1,x,3.83,middle,0x765543);
    batch.box(7.5,0.45,0.22,x,3.56,front,color);
    batch.box(1.6,2.8,0.13,x,1.42,front+0.07,0x493a30);
    batch.box(1.27,2.3,0.08,x,1.58,front+0.15,0x91a9a4);
    batch.box(0.07,0.4,0.12,x+0.49,1.25,front+0.22,0xc5a15e);
    for (const side of [-1,1]) {
      const wx = x+side*2.15;
      batch.box(2.35,2.22,0.14,wx,1.65,front+0.07,color);
      batch.box(2.08,1.92,0.08,wx,1.65,front+0.16,0xa9bbb1);
      batch.box(2.25,0.14,0.38,wx,0.61,front+0.15,0x826348);
      batch.box(0.045,1.9,0.09,wx,1.65,front+0.22,0x73523c);
    }
    batch.box(7.55,0.13,1.05,x,3.04,front+0.42,color);
    for (let i=0;i<12;i++)
      batch.box(0.28,0.025,1.03,x-3.45+i*0.63,3.115,front+0.42,0xe9d6ad);
    if (typeof document === 'undefined') continue;
    const canvas = document.createElement('canvas');
    canvas.width = 768; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    ctx.fillStyle = '#' + color.toString(16).padStart(6,'0');
    ctx.fillRect(0,0,768,128);
    ctx.strokeStyle = '#e9c281'; ctx.lineWidth = 5; ctx.strokeRect(7,7,754,114);
    ctx.fillStyle = '#fff3d4'; ctx.font = 'bold 57px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(shop.name,384,65,720);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.5,0.91),
      new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
    sign.position.set(x,3.54,front+0.13);
    scene.add(sign);
  }
}

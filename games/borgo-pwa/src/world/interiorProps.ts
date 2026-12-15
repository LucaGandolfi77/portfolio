import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { catalogProps, type PropId } from '../data/interiorCatalog';

const meshes = new Map<string, THREE.BufferGeometry>();
const material = new THREE.MeshLambertMaterial({ vertexColors: true });
const printed = new Map<string, THREE.MeshBasicMaterial>();
const fallback = new THREE.MeshLambertMaterial({ color: 0xb58a5d });
export function installInteriorProps(root: THREE.Object3D) {
  meshes.clear();
  root.traverse(node => {
    if (node instanceof THREE.Mesh) meshes.set(node.name, node.geometry);
  });
}
export async function prepareInteriorProps() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetch('./models/interiors.glb', { signal: controller.signal });
    if (!response.ok) throw Error(String(response.status));
    installInteriorProps((await new GLTFLoader().parseAsync(await response.arrayBuffer(), '')).scene);
  } catch (error) {
    console.warn('[BORGO] Interior catalog unavailable', error);
  } finally { clearTimeout(timeout); }
}
export function interiorProp(id: PropId): THREE.Mesh {
  const geometry = meshes.get(id);
  const [w, d, h] = catalogProps[id];
  const mesh = geometry ? new THREE.Mesh(geometry, material)
    : new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h/2, 0), fallback);
  if ((id === 'labels' || id === 'calendar') && typeof document !== 'undefined') {
    let ink = printed.get(id);
    if (!ink) {
      const canvas = document.createElement('canvas');
      canvas.width = 256; canvas.height = 192;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#e9d8b1'; ctx.fillRect(0, 0, 256, 192);
        ctx.fillStyle = '#59402e';
        ctx.font = 'italic 31px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(id === 'labels' ? 'Prodotti del borgo' : 'Dicembre', 128, 45, 240);
        ctx.strokeStyle = '#775337'; ctx.lineWidth = 3;
        for (let row=0; row<3; row++) {
          ctx.beginPath();
          for (let x=22; x<230; x+=4) {
            const y = 73 + row*32 + 4*Math.sin(x*0.22+row);
            if (x===22) ctx.moveTo(x,y); else ctx.lineTo(x,y);
          }
          ctx.stroke();
        }
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        ink = new THREE.MeshBasicMaterial({ map: texture });
        printed.set(id, ink);
      }
    }
    if (ink) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(w*0.76, h*0.66), ink);
      face.position.set(0, h*0.52, d/2+0.006);
      mesh.add(face);
    }
  }
  mesh.name = 'prop-' + id;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

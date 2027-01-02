/** Development page: draws any clip of any unit as a strip of frames with the game's own shaders. */
import { BufferAttribute, BufferGeometry, Color, Mesh, PerspectiveCamera, Scene, ShaderMaterial, Vector3, WebGLRenderer } from 'three';
import { Pack, boneTexture, type UnitHeader } from '../src/render/gl/pack';
import { UnitBatch } from '../src/render/gl/UnitBatch';
import { COMMON, LIGHT, globals } from '../src/render/gl/shading';

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
document.body.append(renderer.domElement);
globals.uShadow.value.x = 0;
const pack = await Pack.load<UnitHeader>('../models/units.ckp');
const textures: Record<string, ReturnType<typeof boneTexture>> = {};
for (const rig of Object.keys(pack.header.rigs)) textures[rig] = boneTexture(pack, rig);

function floor() {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-60, 0, -60, -60, 0, 60, 60, 0, 60, -60, 0, -60, 60, 0, 60, 60, 0, -60]), 3));
  return new Mesh(g, new ShaderMaterial({ uniforms: globals, vertexShader: `${COMMON} varying vec3 vP; void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader: `${COMMON}${LIGHT} varying vec3 vP; void main(){vec2 g=abs(fract(vP.xz*2.)-.5);float l=step(.485,max(g.x,g.y));gl_FragColor=vec4(finish(surface(mix(vec3(.16,.22,.09),vec3(.1,.13,.06),l),0.,vec3(0,1,0),vP,1.,1.,.9),vP,vec2(1.)),1.);}` }));
}

const api = {
  units: Object.keys(pack.header.units),
  clips: (unit: string) => pack.header.rigs[pack.header.units[unit]!.rig]!.clips,
  /** rows: [{unit, clip, mask, yaw, team}] each drawn as `cols` frames */
  sheet(rows: { unit: string; clip: string; mask: number; yaw?: number; team?: number }[], cols = 8, w = 1800, cellH = 220, elev = 14, zoom = 1, lod = 0, times?: number[]) {
    const H = rows.length * cellH;
    renderer.setPixelRatio(1);
    renderer.setSize(w, H);
    renderer.autoClear = false;
    renderer.setScissorTest(true);
    rows.forEach((row, r) => {
      const def = pack.header.units[row.unit]!;
      const clip = pack.header.rigs[def.rig]!.clips[row.clip]!;
      for (let c = 0; c < cols; c += 1) {
        const scene = new Scene();
        const batch = new UnitBatch(pack.geometry(def.lods[lod]!), textures[def.rig]!, pack.header.rigs[def.rig]!.rest, def.scale, lod > 0, 2);
        const o = batch.push();
        const t = times ? times[c]! : clip.loop ? c / cols : c / (cols - 1);
        const frame = clip.start + Math.min(t * clip.n, clip.n - 0.001);
        batch.floats.set([0, 0, 0, row.yaw ?? 0.9, frame, frame, 0, row.mask, row.team ?? 0, 1, c === -1 ? 0 : r * 3.7 + 1, 0], o);
        batch.end();
        scene.add(floor(), batch.mesh);
        const W = w / cols;
        const camera = new PerspectiveCamera(22, W / cellH, 0.1, 200);
        const e = (elev * Math.PI) / 180;
        const d = 7.2 / zoom;
        camera.position.set(0, 0.85 + Math.sin(e) * d, Math.cos(e) * d);
        camera.lookAt(new Vector3(0, 0.95, 0));
        globals.uCam.value.copy(camera.position);
        renderer.setViewport(c * W, H - (r + 1) * cellH, W, cellH);
        renderer.setScissor(c * W, H - (r + 1) * cellH, W, cellH);
        renderer.setClearColor(new Color(0x9fb4c0));
        renderer.clear();
        renderer.render(scene, camera);
        batch.dispose();
      }
    });
  },
};
(window as never as { viewer: typeof api }).viewer = api;

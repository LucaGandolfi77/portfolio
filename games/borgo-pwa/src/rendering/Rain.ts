import * as THREE from 'three';
import type { InteriorSpec } from '../data/interiors';
import type { VehicleActor } from '../world/vehicles';
import type { Point } from '../content/catalog';
import type { World } from '../world/world';

// Mirror the light source below the pavement. No reflection camera or render target.
const puddleFragment = `
varying vec3 vSurface;
varying vec2 vLocal;
uniform vec4 climate;
uniform float lamps;
void main(){
  vec2 q=vLocal;
  float edge=length(q*vec2(.72,1.))+.07*sin(q.x*13.)*cos(q.y*9.);
  float alpha=1.-smoothstep(.72,.93,edge);
  if(alpha<.005) discard;
  vec3 eye=normalize(cameraPosition-vSurface);
  vec2 ripple=.018*vec2(sin(72.*q.y+climate.x*5.),sin(31.*q.x-climate.x*3.));
  vec3 reflected=reflect(-eye, normalize(vec3(ripple.x,1.,ripple.y)));
  vec3 light=normalize(vec3(-q.x,2.38,-q.y));
  float shine=pow(max(0.,dot(reflected,light)),86.);
  vec3 base=mix(vec3(.22,.31,.39),vec3(.035,.06,.12),lamps);
  vec2 toward=normalize(eye.xz+vec2(.0001));
  float streak=abs(dot(vec2(toward.y,-toward.x),q))+ripple.x;
  float glow=exp(-streak*14.)*smoothstep(-.06,.1,dot(q,toward));
  base+=lamps*vec3(1.,.51,.13)*(.13/(.36+edge)+shine*2.+glow*.91);
  gl_FragColor=vec4(base,alpha*.76);
  #include <colorspace_fragment>
}`;
const paneFragment = `
varying vec2 vUv;
uniform vec4 climate;
uniform float mist;
void main(){
  vec2 cell=vUv*vec2(34.,14.);
  float n=fract(sin(floor(cell.x)*43.12)*1234.1);
  cell.y+=n*8.+climate.x*(.31+n*n*1.7);
  vec2 q=fract(cell)-.5;
  float bead=1.-smoothstep(.06,.17,length(q));
  float edge=smoothstep(.15,.55,length(vUv-.5));
  float alpha=mist*(.06+.45*edge)+climate.y*(.08+bead*.7);
  gl_FragColor=vec4(vec3(.76,.88,1.)-bead*q.y*2.,alpha);
  #include <colorspace_fragment>
}`;
export function rainEffects(scene: THREE.Scene, world: World) {
  const climate = { value: world.climate };
  const lamps = { value: 0 },
    mist = { value: 0 };
  const water = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(3, 2).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { climate, lamps },
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec3 vSurface; varying vec2 vLocal;
 void main(){vLocal=position.xz;vec4 p=instanceMatrix*vec4(position,1.);vSurface=p.xyz;
 gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: puddleFragment
    }),
    world.lamps.length
  );
  water.frustumCulled = false;
  const transform = new THREE.Matrix4();
  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(),
    new THREE.ShaderMaterial({
      uniforms: { climate, mist },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: paneFragment
    })
  );
  const other = pane.clone();
  scene.add(water, pane, other);
  const windscreen = new THREE.Group();
  const glass = pane.clone();
  glass.scale.set(1.34, 0.4, 1);
  windscreen.add(glass);
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.35, 0.019),
    new THREE.MeshBasicMaterial({ color: 0x172125 })
  );
  blade.geometry.translate(0, 0.175, 0);
  const second = blade.clone();
  blade.position.set(-0.37, -0.19, 0.018);
  second.position.set(0.28, -0.19, 0.018);
  windscreen.add(blade, second);
  windscreen.position.set(0, 1.045, 0.793);
  const rear = new THREE.Group();
  const rearBlade = blade.clone();
  rearBlade.position.x = 0;
  rear.add(glass.clone(), rearBlade);
  rear.rotation.y = Math.PI;
  rear.position.set(0, 1.045, -1.078);
  return function update(
    p: Point,
    time: number,
    rain: boolean,
    autumn: boolean,
    dusk: number,
    eco: boolean,
    animate: boolean,
    room: InteriorSpec | null,
    car: VehicleActor | null,
    outside: boolean
  ) {
    lamps.value = dusk;
    water.visible = outside && rain;
    if (water.visible) {
      let n = 0;
      for (const light of world.lamps) {
        if (Math.hypot(light.x - p.x, light.z - p.z) > (eco ? 26 : 70)) continue;
        water.setMatrixAt(n++, transform.makeTranslation(light.x, 0.049, light.z));
      }
      water.count = n;
      water.instanceMatrix.needsUpdate = true;
    }
    mist.value = Number(autumn);
    windscreen.visible = rain && !!car && car.kind === 'car';
    rear.visible = windscreen.visible && !eco;
    if (windscreen.visible && car) {
      if (windscreen.parent !== car.group) car.group.add(windscreen, rear);
      blade.rotation.z = second.rotation.z = animate ? 0.995 * Math.cos(time * 4) : 0.86;
      rearBlade.rotation.z = animate ? 1.23 * Math.cos(time * 2.7) : 1.23;
    }
    pane.visible = other.visible = false;
    if (!room || (!rain && !autumn) || outside) return;
    const { x, z, w } = room.room;
    const home = room.id === 'casa',
      both = ['giacomazzi', 'virgy', 'madeleine', 'dolcevita'].includes(room.id);
    const left = ['scarlet', 'barcavour', 'lastrega'].includes(room.id);
    const right = ['incontro', 'palta', 'caffenuovo', 'obelisco', 'meridiana'].includes(room.id);
    if (!home && !left && !right && !both) return;
    pane.visible = true;
    pane.rotation.y = Math.PI / 2;
    pane.position.set(
      x + (home ? -5.59 : (left ? -1 : 1) * (w / 2 - 0.25)),
      home ? 1.75 : 1.98,
      z + (home ? -0.49 : right ? 0.8 : 0.6)
    );
    pane.scale.set(home ? 0.84 : both ? 4.38 : right ? 5.18 : 4.78, home ? 2.14 : 2.1, 1);
    if (home || both) {
      other.visible = true;
      other.rotation.copy(pane.rotation);
      other.scale.copy(pane.scale);
      other.position.copy(pane.position);
      if (home) other.position.z = z + 0.49;
      else other.position.x = x - w / 2 + 0.25;
    }
  };
}

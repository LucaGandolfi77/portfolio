import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FAR_HOUSES } from "./layout";
import { SPANS, STRING_LAMPS, sag, type Lamp } from "./lightscene";
import { glowDot } from "./props";

/**
 * La festa del quinto capitolo: fili di lanterne, lanterne sull'acqua, aloni e
 * riflessi. Ogni famiglia è un solo disegno (istanze), qualunque sia il numero.
 */
const WATER_Y = 0.02;

/**
 * Carta accesa da dentro: più chiara dove c'è la fiamma, più scura sulle
 * stecche di bambù e ai bordi. Ogni lanterna tremola per conto suo.
 */
function paper(time: { value: number }, ribs: number, flameY: number, reach: number, intensity: number): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: intensity, roughness: 0.75, side: THREE.DoubleSide });
  material.userData.base = 0; // il tremolio è nello shader, non in World
  material.onBeforeCompile = (shader) => {
    shader.uniforms.setaTime = time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vPaper;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPaper = vec2(position.y, instanceMatrix[3].x * 7.3 + instanceMatrix[3].z * 5.1);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vPaper;\nuniform float setaTime;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float setaFacing = abs(dot(normalize(vViewPosition), normal));
        float setaHeight = (vPaper.x - ${flameY.toFixed(3)}) / ${reach.toFixed(3)};
        float setaCore = exp(-setaHeight * setaHeight) * setaFacing * setaFacing;
        float setaRib = mix(0.72, 1.0, smoothstep(0.0, 0.45, abs(sin(vPaper.x * ${ribs.toFixed(1)}))));
        float setaFlicker = 0.93 + 0.05 * sin(setaTime * 3.1 + vPaper.y) + 0.03 * sin(setaTime * 11.0 + vPaper.y * 2.0);
        totalEmissiveRadiance *= mix(vColor * 0.5, mix(vColor, vec3(1.0, 0.74, 0.38), 0.5) * 1.3, setaCore) * setaRib * setaFlicker;`
      );
  };
  material.customProgramCacheKey = () => `seta-paper-${ribs}-${flameY}-${reach}`;
  return material;
}

const AMBER = new THREE.Color(0xffb45e);
const linear = (hex: number): THREE.Color => new THREE.Color(hex);

/** Tutti i fili della festa in tre disegni: corda, carta, tappi. */
export class LanternStrings {
  readonly group = new THREE.Group();
  private readonly time = { value: 0 };

  constructor() {
    const ropes = SPANS.map((span) => {
      const curve = new THREE.CatmullRomCurve3(
        [0, 0.25, 0.5, 0.75, 1].map((t) => new THREE.Vector3(span.x, sag(span, t), span.from + (span.to - span.from) * t))
      );
      return new THREE.TubeGeometry(curve, 20, 0.008, 5);
    });
    this.group.add(new THREE.Mesh(mergeGeometries(ropes), new THREE.MeshStandardMaterial({ color: 0x2c2622, roughness: 0.9 })));
    ropes.forEach((rope) => rope.dispose());
    const shape = new THREE.LatheGeometry(
      [[0.001, -0.15], [0.08, -0.145], [0.15, -0.1], [0.185, -0.02], [0.185, 0.03], [0.15, 0.1], [0.08, 0.145], [0.001, 0.15]].map(([r, y]) => new THREE.Vector2(r, y)), 22
    );
    const lamps = new THREE.InstancedMesh(shape, paper(this.time, 95, -0.03, 0.12, 1), STRING_LAMPS.length);
    const caps = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.03, 16), new THREE.MeshStandardMaterial({ color: 0xc79a4a, roughness: 0.5 }), STRING_LAMPS.length * 2
    );
    const matrix = new THREE.Matrix4();
    STRING_LAMPS.forEach(({ x, y, z, color }, i) => {
      lamps.setMatrixAt(i, matrix.makeTranslation(x, y, z));
      lamps.setColorAt(i, linear(color));
      caps.setMatrixAt(i * 2, matrix.makeTranslation(x, y + 0.15, z));
      caps.setMatrixAt(i * 2 + 1, matrix.makeTranslation(x, y - 0.15, z));
    });
    this.group.add(lamps, caps);
  }

  update(time: number): void {
    this.time.value = time;
  }
}

/** Lanterne di carta a fior di loto, portate dalla corrente. */
export class LanternRiver {
  readonly group = new THREE.Group();
  /** x, y, z di ogni lanterna: le leggono aloni e riflessi. */
  readonly at: Float32Array;
  readonly colors: number[];
  private readonly time = { value: 0 };
  private readonly petals: THREE.InstancedMesh;
  private readonly flames: THREE.InstancedMesh;
  private readonly drift: Array<{ x: number; z: number; speed: number; phase: number }>;
  private readonly dummy = new THREE.Object3D();

  constructor(readonly count = 28) {
    const petals = new THREE.LatheGeometry(
      [[0.02, -0.08], [0.12, -0.08], [0.19, -0.02], [0.2, 0.06], [0.17, 0.12]].map(([r, y]) => new THREE.Vector2(r, y)), 24
    );
    const at = petals.getAttribute("position");
    for (let i = 0; i < at.count; i += 1) {
      const k = 1 + 0.13 * Math.cos(Math.atan2(at.getZ(i), at.getX(i)) * 8) * Math.max(0, (at.getY(i) + 0.08) / 0.2);
      at.setX(i, at.getX(i) * k);
      at.setZ(i, at.getZ(i) * k);
    }
    petals.computeVertexNormals();
    this.colors = Array.from({ length: count }, (_, i) => [0xf2a65e, 0xe07a5a, 0xf2c98a][i % 3]);
    this.petals = new THREE.InstancedMesh(petals, paper(this.time, 0.0001, 0.02, 0.1, 1.1), count);
    // senza stecche: la carta dei petali è liscia
    this.colors.forEach((color, i) => this.petals.setColorAt(i, linear(color)));
    this.flames = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.075, 14, 10).scale(1, 1.4, 1).translate(0, 0.05, 0),
      new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffd07a, emissiveIntensity: 2.4 }), count
    );
    this.petals.frustumCulled = false;
    this.flames.frustumCulled = false;
    this.group.add(this.petals, this.flames);
    this.at = new Float32Array(count * 3);
    this.drift = Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * 38, z: -10 + (Math.random() - 0.5) * 4.2, speed: 0.2 + Math.random() * 0.3, phase: Math.random() * 6.28
    }));
    this.update(0);
  }

  update(time: number): void {
    this.time.value = time;
    this.drift.forEach((lantern, i) => {
      lantern.x += 0.0025 * lantern.speed;
      if (lantern.x > 20) lantern.x = -20;
      this.dummy.position.set(lantern.x, 0.18 + Math.sin(time * 0.8 + lantern.phase) * 0.04, lantern.z);
      this.dummy.rotation.y = Math.sin(time * 0.2 + lantern.phase) * 0.3;
      this.dummy.updateMatrix();
      this.petals.setMatrixAt(i, this.dummy.matrix);
      this.flames.setMatrixAt(i, this.dummy.matrix);
      this.dummy.position.toArray(this.at, i * 3);
    });
    this.petals.instanceMatrix.needsUpdate = true;
    this.flames.instanceMatrix.needsUpdate = true;
  }
}

interface Spark {
  x: number;
  y: number;
  z: number;
  color: number;
  /** Mezza larghezza in metri e forza. */
  size: number;
  power: number;
}

/** Piani di luce additivi, uno per lampada; le prime `river.count` istanze seguono le lanterne. */
function sparks(list: Spark[], material: THREE.ShaderMaterial): { mesh: THREE.Mesh; at: THREE.InstancedBufferAttribute } {
  const plane = new THREE.PlaneGeometry(2, 2);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = plane.index;
  // Gli angoli stanno in `corner`: così i passaggi che ridisegnano la scena con
  // un materiale loro (l'occlusione del profilo Alta) non vedono nulla.
  geometry.setAttribute("corner", plane.getAttribute("position"));
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
  const at = new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(({ x, y, z }) => [x, y, z])), 3);
  geometry.setAttribute("at", at);
  geometry.setAttribute("tint", new THREE.InstancedBufferAttribute(
    new Float32Array(list.flatMap(({ color, power }) => linear(color).lerp(AMBER, 0.4).multiplyScalar(power).toArray())), 3));
  geometry.setAttribute("size", new THREE.InstancedBufferAttribute(new Float32Array(list.map(({ size }) => size)), 1));
  geometry.instanceCount = list.length;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return { mesh, at };
}

const additive = (vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });

/** Alone morbido attorno a ogni lampada e, dove non c'è lo specchio vero, il suo riflesso increspato nel canale. */
export class LanternGlow {
  readonly group = new THREE.Group();
  private readonly time = { value: 0 };
  private readonly moving: THREE.InstancedBufferAttribute[] = [];

  constructor(private readonly river: LanternRiver, lamps: Lamp[], reflections: boolean, haloPower: number) {
    const floating = (size: number, power: number): Spark[] =>
      river.colors.map((color, i) => ({ x: river.at[i * 3], y: river.at[i * 3 + 1], z: river.at[i * 3 + 2], color, size, power }));
    const halo = sparks(
      [...floating(0.75, 0.11 * haloPower), ...lamps.map(({ x, y, z, power, color }) => ({ x, y, z, color, size: 0.55 + power * 0.35, power: 0.11 * haloPower }))],
      additive(
        `attribute vec3 corner; attribute vec3 at; attribute vec3 tint; attribute float size; varying vec2 vUv; varying vec3 vTint;
        void main() {
          vUv = corner.xy * 0.5 + 0.5; vTint = tint;
          vec4 view = viewMatrix * vec4(at, 1.0);
          view.xy += corner.xy * size;
          view.z += 0.25;
          vTint *= smoothstep(1.0, 6.0, -view.z); // da vicino l'alone coprirebbe tutto
          gl_Position = projectionMatrix * view;
        }`,
        `uniform sampler2D dot; varying vec2 vUv; varying vec3 vTint;
        void main() {
          gl_FragColor = vec4(vTint * texture2D(dot, vUv).r, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
        { dot: { value: glowDot() } }
      )
    );
    this.group.add(halo.mesh);
    this.moving.push(halo.at);
    if (!reflections) return;
    const windows: Spark[] = FAR_HOUSES.map(({ x, z, rot, depth, width, height }) => ({
      x: x + Math.sin(rot) * depth * 0.5, y: height * 0.56, z: z + Math.cos(rot) * depth * 0.5, color: 0xf2b45e, size: width * 0.24, power: 0.42
    }));
    const glints = sparks(
      [...floating(0.2, 0.95), ...windows],
      additive(
        `attribute vec3 corner; attribute vec3 at; attribute vec3 tint; attribute float size; varying vec2 vAt; varying vec3 vTint; varying vec3 vWorld;
        void main() {
          // dove la superficie rimanda la lampada verso chi guarda
          float h = at.y - ${WATER_Y.toFixed(2)};
          float t = h / max(0.01, h + cameraPosition.y - ${WATER_Y.toFixed(2)});
          vec2 toward = normalize(cameraPosition.xz - at.xz);
          vec2 p = mix(at.xz, cameraPosition.xz, t) + toward * (corner.y * (0.5 + h * 1.25) + 0.25)
            + vec2(-toward.y, toward.x) * corner.x * size * 1.6;
          vAt = corner.xy; vTint = tint; vWorld = vec3(p.x, 0.15, p.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
        `uniform float time; varying vec2 vAt; varying vec3 vTint; varying vec3 vWorld;
        void main() {
          if (vWorld.z < -12.1 || vWorld.z > -5.9) discard;
          float wave = sin(vWorld.z * 7.0 + time * 1.7 + sin(vWorld.x * 1.9 + time * 0.6) * 1.4);
          float x = vAt.x + wave * 0.22 + 0.12 * sin(vWorld.z * 17.0 - time * 2.6);
          float band = 0.45 + 0.55 * smoothstep(-0.55, 0.75, sin(vWorld.z * 15.0 + vWorld.x * 2.3 + time * 2.2));
          float along = 1.0 - vAt.y * vAt.y;
          float edge = smoothstep(-12.1, -11.6, vWorld.z) * smoothstep(-5.9, -6.4, vWorld.z);
          gl_FragColor = vec4(vTint * exp(-x * x * 5.0) * along * along * band * edge, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
        { time: this.time }
      )
    );
    this.group.add(glints.mesh);
    this.moving.push(glints.at);
  }

  update(time: number): void {
    this.time.value = time;
    for (const at of this.moving) {
      (at.array as Float32Array).set(this.river.at, 0);
      at.needsUpdate = true;
    }
  }
}

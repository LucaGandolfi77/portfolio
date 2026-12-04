import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SOLARIS_BIOMES, type BiomeId } from '../data/biomes-data';
import type { StageModule } from './stage-engine';

export class PlanetGlobeModule implements StageModule {
  private readonly group = new THREE.Group();
  private readonly globeGroup = new THREE.Group();
  private readonly pinMeshes: THREE.Mesh[] = [];
  private shaderMat: THREE.ShaderMaterial | null = null;
  private onSelectBiome: (id: BiomeId) => void;

  constructor(onSelectBiome: (id: BiomeId) => void) {
    this.onSelectBiome = onSelectBiome;
  }

  mount(scene: THREE.Scene, camera: THREE.PerspectiveCamera, controls: OrbitControls): void {
    camera.position.set(0, 1.4, 4.3);
    camera.fov = 42;
    camera.updateProjectionMatrix();
    controls.enabled = true;
    controls.target.set(0, 0, 0);
    controls.minDistance = 2.4;
    controls.maxDistance = 7.5;

    this.group.clear();
    this.globeGroup.clear();
    this.pinMeshes.length = 0;

    // Tidally-locked procedural planet shader: +X = Day-side, X~0 = Twilight Belt, -X = Night Sea
    this.shaderMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vNormalPos;
        varying vec3 vWorldNormal;
        void main() {
          vNormalPos = normalize(position);
          vWorldNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vNormalPos;
        varying vec3 vWorldNormal;

        float hash(vec3 p) {
          return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        }

        void main() {
          float sunFactor = vNormalPos.x; // +1 day, 0 terminator, -1 night
          vec3 dayColor = vec3(0.86, 0.48, 0.18);
          vec3 twilightColor = vec3(0.14, 0.85, 0.68);
          vec3 nightColor = vec3(0.03, 0.08, 0.22);

          float dayMask = smoothstep(-0.1, 0.45, sunFactor);
          float beltMask = exp(-pow(sunFactor * 4.2, 2.0));
          vec3 base = mix(nightColor, dayColor, dayMask);
          base = mix(base, twilightColor, beltMask * 0.78);

          // Bioluminescent night-sea veins
          float pulse = 0.5 + 0.5 * sin(uTime * 1.8 + vNormalPos.y * 12.0 + vNormalPos.z * 9.0);
          float nightMask = smoothstep(0.0, -0.45, sunFactor);
          float vein = smoothstep(0.75, 0.98, sin(vNormalPos.y * 18.0 + uTime * 0.4) * cos(vNormalPos.z * 16.0));
          base += vec3(0.08, 0.92, 0.72) * nightMask * vein * (0.4 + 0.6 * pulse);

          // Subtle Fresnel atmosphere rim
          float rim = pow(1.0 - max(0.0, vWorldNormal.z), 2.8);
          base += vec3(0.15, 0.85, 0.78) * rim * 0.55;

          gl_FragColor = vec4(base, 1.0);
        }
      `,
    });

    const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.45, 48, 36), this.shaderMat);
    this.globeGroup.add(sphere);

    // Subtle orbital ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.05, 0.012, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 })
    );
    ring.rotation.x = Math.PI / 2.25;
    this.globeGroup.add(ring);

    // 6 Chapter Pins on surface
    for (const biome of SOLARIS_BIOMES) {
      const phi = (90 - biome.lat) * (Math.PI / 180);
      const theta = (biome.lon + 180) * (Math.PI / 180);
      const r = 1.5;
      const x = -r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.cos(phi);
      const z = r * Math.sin(phi) * Math.sin(theta);

      const pin = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 16, 12),
        new THREE.MeshBasicMaterial({ color: biome.accentColor })
      );
      pin.position.set(x, y, z);
      pin.userData = { biomeId: biome.id };
      this.globeGroup.add(pin);
      this.pinMeshes.push(pin);
    }

    this.group.add(this.globeGroup);
    scene.add(this.group);
  }

  unmount(scene: THREE.Scene): void {
    scene.remove(this.group);
  }

  onPointerTap(raycaster: THREE.Raycaster): void {
    const hits = raycaster.intersectObjects(this.pinMeshes, false);
    if (hits.length > 0) {
      const biomeId = hits[0].object.userData?.biomeId as BiomeId | undefined;
      if (biomeId) {
        this.onSelectBiome(biomeId);
      }
    }
  }

  update(dt: number, elapsed: number): void {
    this.globeGroup.rotation.y += dt * 0.14;
    if (this.shaderMat) {
      this.shaderMat.uniforms.uTime.value = elapsed;
    }
    for (let i = 0; i < this.pinMeshes.length; i++) {
      const s = 1 + Math.sin(elapsed * 3.2 + i) * 0.16;
      this.pinMeshes[i].scale.setScalar(s);
    }
  }
}

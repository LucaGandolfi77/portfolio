import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { AUDITORIUM_COLS, AUDITORIUM_ROWS, computeSeatMetrics } from '../core/seat-sightline';
import type { StageModule } from './stage-engine';

export class TheaterStageModule implements StageModule {
  private readonly group = new THREE.Group();
  private screenMat!: THREE.ShaderMaterial;
  private cameraRef: THREE.PerspectiveCamera | null = null;
  private seatMarker!: THREE.Mesh;
  private currentRow = 4;
  private currentCol = 5;

  mount(scene: THREE.Scene, camera: THREE.PerspectiveCamera, controls: OrbitControls): void {
    this.cameraRef = camera;
    controls.enabled = false;

    this.group.clear();
    const amb = new THREE.AmbientLight(0x1e293b, 0.8);
    const screenGlow = new THREE.PointLight(0x14e8b4, 2.2, 20);
    screenGlow.position.set(0, 3.0, -5.0);
    this.group.add(amb, screenGlow);

    // Curved 2.39:1 Grand-Dome Cinema Screen
    this.screenMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv - 0.5;
          float d = length(p * vec2(2.39, 1.0));
          vec3 col = mix(vec3(0.03, 0.07, 0.16), vec3(0.08, 0.91, 0.71), exp(-d * 3.8));
          col += vec3(0.89, 0.66, 0.30) * exp(-length(p - vec2(-0.18, -0.05)) * 6.5);
          float scan = 0.92 + 0.08 * sin(vUv.y * 120.0 + uTime * 3.0);
          gl_FragColor = vec4(col * scan, 1.0);
        }
      `,
      side: THREE.DoubleSide,
    });

    const screenGeo = new THREE.CylinderGeometry(14, 14, 4.8, 36, 1, true, Math.PI * 0.86, Math.PI * 0.28);
    const screen = new THREE.Mesh(screenGeo, this.screenMat);
    screen.position.set(0, 2.8, 7.2);
    this.group.add(screen);

    // Auditorium floor & 8x12 seats
    const seatGeo = new THREE.BoxGeometry(0.45, 0.36, 0.42);
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    for (let r = 0; r < AUDITORIUM_ROWS; r++) {
      for (let c = 0; c < AUDITORIUM_COLS; c++) {
        const m = computeSeatMetrics(r, c);
        const seat = new THREE.Mesh(seatGeo, seatMat);
        seat.position.set(m.eyePos[0], m.eyePos[1] - 0.55, m.eyePos[2]);
        this.group.add(seat);
      }
    }

    this.seatMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.3, 16),
      new THREE.MeshBasicMaterial({ color: 0x14e8b4, side: THREE.DoubleSide })
    );
    this.seatMarker.rotation.x = -Math.PI / 2;
    this.group.add(this.seatMarker);

    scene.add(this.group);
    this.setSeat(this.currentRow, this.currentCol);
  }

  unmount(scene: THREE.Scene): void {
    scene.remove(this.group);
  }

  setSeat(row: number, col: number): void {
    this.currentRow = row;
    this.currentCol = col;
    const m = computeSeatMetrics(row, col);
    if (this.seatMarker) {
      this.seatMarker.position.set(m.eyePos[0], m.eyePos[1] - 0.35, m.eyePos[2]);
    }
    if (this.cameraRef) {
      this.cameraRef.position.set(...m.eyePos);
      this.cameraRef.lookAt(...m.lookTarget);
      this.cameraRef.fov = 62;
      this.cameraRef.updateProjectionMatrix();
    }
  }

  update(_dt: number, elapsed: number): void {
    if (this.screenMat) {
      this.screenMat.uniforms.uTime.value = elapsed;
    }
  }
}

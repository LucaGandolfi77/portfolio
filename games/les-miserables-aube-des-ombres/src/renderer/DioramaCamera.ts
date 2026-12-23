import * as THREE from 'three';

/**
 * Camera isometrica da diorama: segue il baricentro dei giocatori, si allarga
 * in co-op, sa andare in modalità cinematografica per le cutscene e tremare
 * quando le ombre colpiscono.
 */
export class DioramaCamera {
  readonly camera: THREE.PerspectiveCamera;
  private readonly target = new THREE.Vector3(0, 0.8, 0);
  private readonly desiredTarget = new THREE.Vector3(0, 0.8, 0);
  private readonly baseOffset = new THREE.Vector3(0, 16.2, 15.4);
  private currentZoom = 1;
  private shakeTime = 0;
  private shakeDuration = 0.25;
  private shakeIntensity = 0;
  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.15);
  private readonly ndc = new THREE.Vector2();

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.4, 140);
    this.camera.position.copy(this.baseOffset);
    this.camera.lookAt(this.target);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = Math.max(0.4, width / Math.max(1, height));
    this.camera.updateProjectionMatrix();
  }

  triggerShake(intensity = 0.3, duration = 0.24): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeDuration = Math.max(0.1, duration);
  }

  snapTo(position: THREE.Vector3): void {
    this.target.set(position.x, 0.8, position.z);
    this.desiredTarget.copy(this.target);
    this.camera.position.copy(this.target).add(this.baseOffset);
    this.camera.lookAt(this.target);
  }

  updateCinematic(
    dt: number,
    camPos: [number, number, number],
    lookAt: [number, number, number],
    time: number,
    drift = true,
  ): void {
    const alpha = 1 - Math.exp(-2.8 * dt);
    const dx = drift ? Math.sin(time * 0.4) * 1.7 : 0;
    const dz = drift ? Math.cos(time * 0.33) * 1.1 : 0;
    const desiredCam = new THREE.Vector3(camPos[0] + dx, camPos[1], camPos[2] + dz);
    const desiredLook = new THREE.Vector3(lookAt[0], lookAt[1], lookAt[2]);
    this.camera.position.lerp(desiredCam, alpha);
    this.target.lerp(desiredLook, alpha);
    this.camera.lookAt(this.target);
  }

  update(dt: number, focusPoints: THREE.Vector3[]): void {
    if (focusPoints.length === 0) return;
    this.desiredTarget.set(0, 0.8, 0);
    for (const point of focusPoints) this.desiredTarget.add(point);
    this.desiredTarget.divideScalar(focusPoints.length);

    let desiredZoom = 1;
    if (focusPoints.length >= 2) {
      const distance = focusPoints[0].distanceTo(focusPoints[1]);
      desiredZoom = THREE.MathUtils.clamp(1 + Math.max(0, distance - 6) * 0.05, 1, 1.42);
    }
    const alpha = 1 - Math.exp(-6.5 * dt);
    this.target.lerp(this.desiredTarget, alpha);
    this.currentZoom = THREE.MathUtils.lerp(this.currentZoom, desiredZoom, alpha);
    this.camera.position.set(
      this.target.x + this.baseOffset.x * this.currentZoom,
      this.target.y + this.baseOffset.y * this.currentZoom,
      this.target.z + this.baseOffset.z * this.currentZoom,
    );
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = this.shakeIntensity * (this.shakeTime / this.shakeDuration);
      this.camera.position.x += (Math.random() - 0.5) * decay * 2;
      this.camera.position.y += (Math.random() - 0.5) * decay * 1.2;
      this.camera.position.z += (Math.random() - 0.5) * decay * 2;
    }
    this.camera.lookAt(this.target);
  }

  /** Proietta un punto del client sul piano del terreno (y≈0) per la mira col mouse. */
  screenToGround(clientX: number, clientY: number, width: number, height: number, out: THREE.Vector3): boolean {
    this.ndc.set((clientX / Math.max(1, width)) * 2 - 1, -(clientY / Math.max(1, height)) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    return this.raycaster.ray.intersectPlane(this.groundPlane, out) !== null;
  }
}

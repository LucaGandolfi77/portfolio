import type { WebGLRenderer } from 'three';
import type { Life } from '../game/life';
export interface RenderSample {
  fps: number;
  calls: number;
  triangles: number;
  dpr: number;
}
export class QualityManager {
  private start = 0;
  private frames = 0;
  private zone = '';
  private scale = 1;
  readonly zones = new Map<string, RenderSample>();
  resetScale() {
    this.scale = 1;
  }
  reset() {
    this.frames = 0;
    this.start = 0;
  }
  apply(renderer: WebGLRenderer, q: Life['quality'], mobile: boolean) {
    const cap = q === 'eco' ? 1 : q === 'high' ? 2.25 : mobile ? 1.5 : 1.75;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap) * this.scale);
    renderer.shadowMap.enabled = q !== 'eco';
    renderer.shadowMap.needsUpdate = true;
  }
  sample(now: number, renderer: WebGLRenderer, zone: string, eco: boolean, label: HTMLElement) {
    if (zone !== this.zone) {
      this.zone = zone;
      this.reset();
    }
    if (!this.start) this.start = now;
    this.frames++;
    if (now - this.start < 2000) return false;
    const fps = (this.frames * 1000) / (now - this.start);
    this.frames = 0;
    this.start = now;
    const { render, memory } = renderer.info;
    const dpr = renderer.getPixelRatio();
    if (zone)
      this.zones.set(zone, {
        fps: Math.round(fps),
        calls: render.calls,
        triangles: render.triangles,
        dpr
      });
    if (!label.hidden)
      label.textContent = `${Math.round(fps)} FPS · ${render.calls} draw · ${render.triangles} △ · ${memory.geometries} geo · ${memory.textures} tex · DPR ${dpr.toFixed(2)}`;
    if (!zone) return false;
    const scale = Math.min(
      1,
      Math.max(0.65, this.scale + (fps < (eco ? 22 : 34) ? -0.1 : fps > (eco ? 28 : 55) ? 0.05 : 0))
    );
    if (this.scale === scale) return false;
    this.scale = scale;
    return true;
  }
}

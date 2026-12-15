import { recordFrameSample } from './LoadMetrics';
import type { WebGLRenderer } from 'three';
import type { Life } from '../game/life';
import { FrameTimingWindow } from './FrameTimingWindow';
import { renderProfile, type RenderQuality } from './RenderProfiles';
export interface RenderSample {
  fps: number;
  calls: number;
  triangles: number;
  dpr: number;
  p95Ms: number | null;
}
export class QualityManager {
  private start = 0;
  private frames = 0;
  private zone = '';
  private scale = 1;
  private downgrade=0;
  private slow=0;
  private fast=0;
  private readonly timing = new FrameTimingWindow();
  readonly zones = new Map<string, RenderSample>();
  resetScale() {
    this.scale = 1;this.downgrade=0;this.slow=0;this.fast=0;
  }
  effectiveQuality(q:RenderQuality):RenderQuality {
    const levels:RenderQuality[]=['eco','normal','high'];
    return levels[Math.max(0,levels.indexOf(q)-this.downgrade)];
  }
  reset() {
    this.frames = 0;
    this.start = 0;
    this.timing.reset();
  }
  apply(renderer: WebGLRenderer, q: Life['quality'], mobile: boolean) {
    const effective=this.effectiveQuality(q);
    const cap=renderProfile(effective,mobile).dpr;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap) * this.scale);
    renderer.shadowMap.enabled = effective !== 'eco';
    renderer.shadowMap.needsUpdate = true;
  }
  sample(now: number, renderer: WebGLRenderer, zone: string, eco: boolean, label: HTMLElement, people?:{batches:number;parts:number;savedDraws:number}) {
    if (zone !== this.zone) {
      this.zone = zone;
      this.reset();
    }
    this.timing.record(now);
    if (!this.start) this.start = now;
    this.frames++;
    if (now - this.start < 2000) return false;
    const fps = (this.frames * 1000) / (now - this.start);
    this.frames = 0;
    this.start = now;
    const { render, memory } = renderer.info;
    const dpr = renderer.getPixelRatio();
    const p95Ms=this.timing.percentile95(now);
    if (zone)
      this.zones.set(zone, {
        fps: Math.round(fps),
        calls: render.calls,
        triangles: render.triangles,
        dpr, p95Ms
      });
    if (zone) recordFrameSample(zone, { fps: Math.round(fps), calls: render.calls,
      triangles: render.triangles, dpr, p95Ms });
    if (!label.hidden)
      label.textContent = `${Math.round(fps)} FPS · p95 ${p95Ms===null?'—':p95Ms.toFixed(1)+' ms'} · ${render.calls} draw · ${render.triangles} △ · ${memory.geometries} geo · ${memory.textures} tex · DPR ${dpr.toFixed(2)}${people ? ` · NPC ${people.parts} parti / ${people.batches} batch · ${people.savedDraws} draw risparmiate` : ''}`;
    if (!zone) return false;
    // Two slow samples lower one tier. Recovery needs a longer stable interval.
    this.slow=fps<32 ? this.slow+1 : 0;
    this.fast=fps>55 ? this.fast+1 : 0;
    if(this.slow>=2 && this.downgrade<2){
      this.downgrade++;this.slow=0;this.fast=0;return true;
    }
    if(this.fast>=5 && this.downgrade>0){
      this.downgrade--;this.slow=0;this.fast=0;return true;
    }
    const scale = Math.min(
      1,
      Math.max(0.65, this.scale + (fps < (eco ? 22 : 34) ? -0.1 : fps > (eco ? 28 : 55) ? 0.05 : 0))
    );
    if (this.scale === scale) return false;
    this.scale = scale;
    return true;
  }
}

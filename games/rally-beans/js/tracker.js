/* MediaPipe Pose Landmarker (lite) running on its own loop, decoupled from rendering.
   The runtime and the model are SHARED with other apps of the portfolio (not duplicated):
   change VENDOR / MODEL below to vendor them into this folder. */
import { LandmarkSmoother } from './filters.js';
import { toFrame, TRACKED } from './body.js';

export const VENDOR = new URL('../../../projects/vision-lab/js/vendor/mediapipe/', import.meta.url).href;
export const MODEL = new URL('../../../projects/tracker/model/pose_landmarker_lite.task', import.meta.url).href;

export class PoseTracker {
  /** @param {{video:HTMLVideoElement, onFrame:(r:object)=>void}} o */
  constructor({ video, onFrame }) {
    this.video = video; this.onFrame = onFrame;
    this.landmarker = null; this.delegate = null; this.running = false;
    this.smoother = new LandmarkSmoother(TRACKED, { minCutoff: 1.2, beta: 6, dCutoff: 1 });
    this.minInterval = 1000 / 30;   // widened to 20 fps if inference is slow
    this.avgInfer = 0; this.fps = 0; this._last = 0; this._lastVideoTime = -1; this._lastTS = 0; this._frames = 0; this._fpsT = 0;
  }

  async load() {
    const vision = await import(/* @vite-ignore */ VENDOR + 'vision_bundle.js');
    const fileset = await vision.FilesetResolver.forVisionTasks(VENDOR + 'wasm/');
    const options = (delegate) => ({
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: 'VIDEO', numPoses: 1,
      minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5
    });
    try { this.landmarker = await vision.PoseLandmarker.createFromOptions(fileset, options('GPU')); this.delegate = 'GPU'; }
    catch (e) { this.landmarker = await vision.PoseLandmarker.createFromOptions(fileset, options('CPU')); this.delegate = 'CPU'; }
    return this.delegate;
  }

  start() { this.running = true; this.smoother.reset(); this._tick(); }
  stop() { this.running = false; }
  close() { this.stop(); try { this.landmarker && this.landmarker.close(); } catch (e) { /* already closed */ } this.landmarker = null; }

  _tick = () => {
    if (!this.running) return;
    const v = this.video;
    if (v.readyState >= 2 && v.currentTime !== this._lastVideoTime) this._detect(performance.now());
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(this._tick); else requestAnimationFrame(this._tick);
  };

  _detect(now) {
    if (now - this._last < this.minInterval) return;
    this._last = now; this._lastVideoTime = this.video.currentTime;
    const ts = Math.max(this._lastTS + 1, Math.round(now)); this._lastTS = ts;
    let result;
    const t0 = performance.now();
    try { result = this.landmarker.detectForVideo(this.video, ts); } catch (e) { return; }
    const infer = performance.now() - t0;
    this.avgInfer = this.avgInfer ? this.avgInfer * 0.9 + infer * 0.1 : infer;
    this.minInterval = this.avgInfer > 40 ? 50 : 1000 / 30;
    this._frames++;
    if (now - this._fpsT > 1000) { this.fps = this._frames * 1000 / (now - this._fpsT); this._frames = 0; this._fpsT = now; }
    const lm = result && result.landmarks && result.landmarks[0];
    if (!lm) { this.smoother.reset(); this.onFrame({ frame: null, img: null, infer, fps: this.fps, t: now }); return; }
    const img = this.smoother.apply(lm, now / 1000);
    const aspect = this.video.videoWidth / this.video.videoHeight || 4 / 3;
    this.onFrame({ frame: toFrame(img, aspect, now), img, infer, fps: this.fps, t: now });
  };
}

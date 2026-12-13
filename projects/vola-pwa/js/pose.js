/* Arms via the front camera: MediaPipe PoseLandmarker (loaded only when the player chooses the camera mode, never on a plain visit).
 * Detection is throttled and the video/model stay out of the way of the 3D loop. */
const VISION_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const POSE_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';

export class Pose {
  constructor(video) { this.video = video; this.landmarker = null; this.stream = null; this.lastT = -1; this.lastRun = 0; this.fps = 30; }

  async loadModel(onStatus) {
    if (this.landmarker) return;
    onStatus && onStatus('Scarico il riconoscimento delle braccia…');
    const vision = await import(/* @vite-ignore */ VISION_CDN);
    const fileset = await vision.FilesetResolver.forVisionTasks(VISION_CDN + '/wasm');
    const make = (delegate) => vision.PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate }, runningMode: 'VIDEO', numPoses: 1,
      minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    });
    try { this.landmarker = await make('GPU'); } catch (e) { this.landmarker = await make('CPU'); }
  }

  async startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nocamera');
    this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    this.video.srcObject = this.stream;
    await this.video.play();
  }

  stop() {
    if (this.stream) for (const t of this.stream.getTracks()) t.stop();
    this.stream = null; this.video.srcObject = null;
  }

  get active() { return !!(this.stream && this.landmarker); }

  /** Returns the landmarks of the first pose, `null` when nobody is seen, `undefined` when it was not time to run. */
  detect(now) {
    if (!this.active || this.video.readyState < 2) return undefined;
    if (now - this.lastRun < 1000 / this.fps || this.video.currentTime === this.lastT) return undefined;
    this.lastRun = now; this.lastT = this.video.currentTime;
    try {
      const r = this.landmarker.detectForVideo(this.video, now);
      return r.landmarks && r.landmarks.length ? r.landmarks[0] : null;
    } catch (e) { return undefined; }
  }
}

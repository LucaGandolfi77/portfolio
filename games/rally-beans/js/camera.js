/* Camera access. Requests the front camera at a modest resolution (the tracker does not need more).
   Always started from a user tap (iOS requirement). */

export function cameraErrorCode(e) {
  const n = (e && e.name) || String(e);
  if (/NotAllowed|Permission|SecurityError/i.test(n)) return window.isSecureContext ? 'denied' : 'insecure';
  if (/NotFound|Overconstrained|DevicesNotFound/i.test(n)) return 'none';
  if (/NotReadable|TrackStart|Abort/i.test(n)) return 'busy';
  return 'generic';
}

const isMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));

export async function startCamera(video, { deviceId } = {}) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw window.isSecureContext ? 'generic' : 'insecure';
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'user' }),
        width: { ideal: isMobile() ? 640 : 960 }, height: { ideal: isMobile() ? 480 : 540 },
        frameRate: { ideal: 30, max: 30 }
      }
    });
  } catch (e) { throw cameraErrorCode(e); }
  video.srcObject = stream;
  video.setAttribute('playsinline', '');
  video.muted = true;
  try { await video.play(); } catch (e) { stopCamera(video); throw 'busy'; }
  if (!video.videoWidth) await new Promise((res) => { const t = setTimeout(res, 1500); video.addEventListener('loadedmetadata', () => { clearTimeout(t); res(); }, { once: true }); });
  return stream;
}

export function stopCamera(video) {
  const s = video.srcObject;
  if (s) s.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
}

export async function listCameras() {
  try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'); } catch (e) { return []; }
}

/** Average luma (0..255) of a tiny copy of the frame, to warn about a dark room. */
export class BrightnessMeter {
  constructor(video) { this.video = video; this.c = document.createElement('canvas'); this.c.width = 32; this.c.height = 24; this.g = this.c.getContext('2d', { willReadFrequently: true }); }
  sample() {
    try {
      this.g.drawImage(this.video, 0, 0, 32, 24);
      const d = this.g.getImageData(0, 0, 32, 24).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      return sum / (d.length / 4);
    } catch (e) { return 255; }
  }
}

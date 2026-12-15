/** Local diagnostics. No information is transmitted to a server. */
type LoadEvent = { name: string; durationMs: number; atMs: number; ok: boolean };
type FrameSample = { fps: number; calls: number; triangles: number; dpr: number; p95Ms: number | null };
const loads: LoadEvent[] = [];
const frames: Array<{ zone: string; atMs: number; sample: FrameSample }> = [];
const clock = () => typeof performance !== 'undefined' ? performance.now() : Date.now();
export function beginLoad() { return clock(); }
export function endLoad(name: string, start: number, ok = true) {
  loads.push({ name, durationMs: Math.round((clock()-start)*10)/10, atMs: Math.round(clock()), ok });
  if (loads.length > 200) loads.shift();
}
export function recordFrameSample(zone: string, sample: FrameSample) {
  frames.push({ zone, atMs: Math.round(clock()), sample: { ...sample } });
  if (frames.length > 300) frames.shift();
}
export function performanceReport() {
  const p = typeof performance !== 'undefined' ? performance : undefined;
  const memory = (p as (Performance & { memory?: { usedJSHeapSize: number; totalJSHeapSize: number } }) | undefined)?.memory;
  const resources = (p?.getEntriesByType('resource') ?? []).filter(e =>
    /\.(?:glb|js|css)(?:\?|$)/.test(e.name)).map(e => {
      const r = e as PerformanceResourceTiming;
      return { file: new URL(r.name).pathname, durationMs: Math.round(r.duration),
        transferBytes: r.transferSize, decodedBytes: r.decodedBodySize };
    });
  const navigation = p?.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  return { version: 1, date: new Date().toISOString(),
    navigation: navigation ? { responseEndMs: Math.round(navigation.responseEnd),
      domContentLoadedMs: Math.round(navigation.domContentLoadedEventEnd),
      loadEventMs: Math.round(navigation.loadEventEnd) } : null,
    userAgent: typeof navigator === 'undefined' ? null : navigator.userAgent,
    viewport: typeof window === 'undefined' ? null : { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
    // Browser-specific, unavailable on Safari. This is JavaScript heap only.
    jsHeap: memory ? { usedBytes: memory.usedJSHeapSize, totalBytes: memory.totalJSHeapSize } : null,
    loads: [...loads], frames: [...frames], resources };
}

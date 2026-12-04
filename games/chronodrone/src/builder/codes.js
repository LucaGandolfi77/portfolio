/* Share codes for tracks and ghosts. A code is text from a stranger: everything in it is
 * checked and clamped, and nothing else survives. */
export const LIMITS = { gates: 12, minGates: 2, laps: 5, name: 30, points: 3000, code: 80000 };
export const WORLD_IDS = ['hangar', 'giza', 'colosseum', 'fjord', 'kyoto', 'workshop', 'steam', 'jade', 'neon', 'shard', 'abyss', 'selene', 'paper', 'dino', 'fracture'];
const GHOST_HZ = 10;

const number = (v, low, high) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error('bad number');
  return Math.round(Math.max(low, Math.min(high, v)) * 100) / 100;
};

export function cleanTrack(t) {
  if (!t || !WORLD_IDS.includes(t.world)) throw new Error('unknown world');
  if (!Array.isArray(t.gates) || t.gates.length < LIMITS.minGates || t.gates.length > LIMITS.gates) throw new Error('bad gates');
  return {
    name: String(t.name ?? '').replace(/[\u0000-\u001f]/g, '').slice(0, LIMITS.name),
    world: t.world,
    laps: Math.round(number(t.laps, 1, LIMITS.laps)),
    gates: t.gates.map(g => ({ x: number(g?.x, -55, 55), y: number(g?.y, 1.5, 30), z: number(g?.z, -55, 55), yaw: number(g?.yaw, -Math.PI, Math.PI) }))
  };
}

/* the same flying line gives the same id, whatever it is called */
export function trackId(track) {
  let hash = 2166136261;
  for (const c of JSON.stringify([track.world, track.laps, track.gates])) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return (hash >>> 0).toString(36);
}

const toBase64 = text => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromBase64 = code => new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));

function sum(text) {
  let n = 0;
  for (let i = 0; i < text.length; i++) n = (n * 31 + text.charCodeAt(i)) % 46656;
  return n.toString(36).padStart(3, '0');
}

/* `ghost` is { time, line (30 Hz), splits } or nothing */
export function encode(track, ghost) {
  const data = { t: cleanTrack(track) };
  if (ghost?.line?.length) {
    const step = 30 / GHOST_HZ;
    data.g = {
      time: ghost.time, splits: ghost.splits,
      line: ghost.line.filter((_, i) => i % step === 0).slice(0, LIMITS.points).flatMap(p => p.map(v => Math.round(v * 10)))
    };
  }
  const body = toBase64(JSON.stringify(data));
  return `CD1.${body}.${sum(body)}`;
}

export function decode(code) {
  const text = String(code ?? '').replace(/\s+/g, '');
  if (text.length > LIMITS.code) throw new Error('too long');
  const [head, body, check] = text.split('.');
  if (head !== 'CD1' || !body || sum(body) !== check) throw new Error('not a CHRONODRONE code');
  const data = JSON.parse(fromBase64(body));
  const track = cleanTrack(data.t);
  if (!data.g) return { track, ghost: null };
  const { line, splits, time } = data.g;
  if (!Array.isArray(line) || line.length % 3 || line.length > LIMITS.points * 3 || !Array.isArray(splits) || splits.length > 60) throw new Error('bad ghost');
  const points = [];
  for (let i = 0; i < line.length; i += 3) points.push([0, 1, 2].map(k => number(line[i + k] / 10, -80, 80)));
  // back to 30 Hz, filling in between the samples
  const full = points.flatMap((p, i) => {
    const q = points[i + 1] ?? p;
    return [0, 1, 2].map(s => p.map((v, k) => Math.round((v + (q[k] - v) * s / 3) * 100) / 100));
  });
  return { track, ghost: { time: number(time, 0.1, 3600), splits: splits.map(s => number(s, 0, 3600)), line: full } };
}

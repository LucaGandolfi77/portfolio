import type { World } from '../src/sim/world';
import type { Policy, Target } from './bot';
type Plan = (w: World, p: Policy) => Target;
/** the next unlit candle that is not behind us */
const candle = (w: World): Target => ['sh0', 'sh1', 'shed', 'sh2'].find((k) => w.uses.has(k) && Math.hypot(w.uses.get(k)!.pos[0] - w.emma.x, w.uses.get(k)!.pos[2] - w.emma.z) < 17) ?? null;
/** the switch of the nearest dark room, when too few are lit */
const dim = (w: World): Target => { const off = ['hall', 'living', 'kitchen', 'bedroom', 'bath'].filter((r) => !w.place.lamp(r).on); if (off.length < 2) return null; const d = (r: string) => { const s = w.spot(`sw_${r}`); return w.place.distance(w.emma.x, w.emma.z, s[0], s[2]); }; return `sw_${off.sort((a, b) => d(a) - d(b))[0]}`; };
export const PLANS: Record<string, Plan> = {
  curtains: (w) => ['cur_living_s', 'cur_living_w'].find((c) => !w.curtains.has(c)) ?? null,
  leave: () => 'exit', lamps: () => 'kiosk', back: () => 'home', wrong: () => 'fusebox', light: (w) => w.place.lamp('hall').def.switch ?? null, six: () => 'bed',
  n2_go: (w) => (w.place.id === 'street' ? 'orsi' : 'exit'), n2_cat: (w) => (w.flags.has('tin') ? 'bowl' : 'catfood'), n2_quiet: (w) => (w.shades.length ? 'masterkey' : null), n2_master: (w) => (w.uses.has('alarm_b') ? 'alarm_b' : w.beatTime < 6 ? null : 'master'), n2_out: (w) => (w.place.id === 'street' ? 'home' : 'exit'), n2_six: () => 'bed',
  n3_street: (w) => (w.place.id === 'street' ? 'woods' : 'exit'), n3_wood: (w) => candle(w) ?? 'breaker', n3_back: (w) => (w.place.id === 'street' ? 'home' : 'exit'), n3_six: () => 'bed',
  n4_go: (w) => (w.place.id === 'street' ? 'exchange' : 'exit'), n4_power: () => 'battery', n4_log: () => 'log', n4_board: (w) => (w.call ? null : 'board'), n4_arch: () => 'register', n4_out: (w) => (w.place.id === 'street' ? 'home' : 'exit'), n4_six: () => 'bed',
  n5_lamps: (w, p) => (p.final === 'unplugged' ? 'fusebox' : p.final === 'deadline' ? null : dim(w)), n5_quiet: () => null, n5_walk: () => 'beyond_end', n5_board: (w) => (w.call ? null : w.uses.has('beyond_mid') ? 'beyond_mid' : 'beyond_end'),
};

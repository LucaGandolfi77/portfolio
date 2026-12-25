import type { World } from '../src/sim/world';
import type { Policy, Target } from './bot';
type Plan = (w: World, p: Policy) => Target;
export const PLANS: Record<string, Plan> = {
  curtains: (w) => ['cur_living_s', 'cur_living_w'].find((c) => !w.curtains.has(c)) ?? null,
  leave: () => 'exit', lamps: () => 'kiosk', back: () => 'home', wrong: () => 'fusebox', light: (w) => w.place.lamp('hall').def.switch ?? null, six: () => 'bed',
};

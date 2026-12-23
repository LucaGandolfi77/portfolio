/** Development page: the real world and renderer without menus, for staged scenes and measurements. */
import { TICK_DT } from '../src/core/config';
import type { MapType } from '../src/core/types';
import { PathClient } from '../src/engine/PathClient';
import { SceneRenderer, type QualitySetting } from '../src/render/SceneRenderer';
import { loadLibrary } from '../src/render/gl/library';
import { World } from '../src/sim/World';

const q = new URLSearchParams(location.search);
const pathing = new PathClient();
const library = await loadLibrary('../', () => {});
const view = new SceneRenderer(document.getElementById('s')!, library, (q.get('q') ?? 'high') as QualitySetting);
const selection = { units: new Set<number>(), buildings: new Set<number>() };
const stage = {
  world: new World(Number(q.get('seed') ?? 7), pathing, { mapType: (q.get('map') ?? 'meadow') as MapType }),
  view, selection, speed: 1, manual: false, frames: [] as number[], cpu: [] as number[],
  load(seed: number, mapType: MapType) {
    stage.world = new World(seed, pathing, { mapType });
    view.setWorld(stage.world);
  },
  reveal() {
    stage.world.explored.fill(1);
    stage.world.fogState.fill(2);
    (stage.world as unknown as { updateFog: () => void }).updateFog = () => {};
  },
};
if (q.has('quiet')) stage.world.silenceAi();
view.setWorld(stage.world);
view.cameraRig.focusTile(stage.world.map.playerStart.x + 2, stage.world.map.playerStart.z + 1, true);
let last = performance.now();
let rest = 0;
const loop = (now: number) => {
  if (stage.manual) return;
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000);
  stage.frames.push(now - last);
  last = now;
  const t0 = performance.now();
  advance(dt);
  stage.cpu.push(performance.now() - t0);
};
const advance = (dt: number) => {
  rest += dt * stage.speed;
  while (rest >= TICK_DT) {
    stage.world.update(TICK_DT);
    for (const event of stage.world.events.splice(0)) if (event.type === 'fx') view.handleEvent(event);
    rest -= TICK_DT;
  }
  view.render(dt * stage.speed, rest / TICK_DT, selection);
};
requestAnimationFrame(loop);
(window as never as { stage: typeof stage }).stage = stage;
(window as never as { step: typeof advance }).step = advance;

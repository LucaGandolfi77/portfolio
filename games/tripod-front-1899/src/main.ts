import './styles/main.css';
import { nativeBridge } from './platform/native-bridge.ts';
import { WarTable3D } from './render/war-table-3d.ts';
import { FIXED_DT } from './sim/sim-world.ts';
import { AppShell } from './ui/shell.ts';

async function bootstrap(): Promise<void> {
  const sceneEl = document.getElementById('scene');
  const appEl = document.getElementById('app');
  if (!sceneEl || !appEl) return;

  const table3d = new WarTable3D(sceneEl);
  const shell = new AppShell(appEl, table3d);
  await shell.init();

  window.addEventListener('resize', () => {
    table3d.resize(window.innerWidth, window.innerHeight);
  });

  // Gyroscope parallax: automatic where readings arrive, otherwise offer a button to ask for access (iOS)
  let hasReadings = false;
  const listen = () =>
    nativeBridge.onOrientation((tilt) => {
      hasReadings = true;
      table3d.setGyroTilt(tilt.pitch, tilt.roll);
    });
  const stopListening = listen();
  window.setTimeout(() => {
    if (hasReadings || !nativeBridge.canAskForGyro) return;
    shell.offerTilt(() => {
      stopListening();
      listen();
    });
  }, 1000);

  let lastTime = performance.now();
  let accumulator = 0;
  let lastWorld = shell.activeWorld;

  const frame = (now: number) => {
    const rawDt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;

    const world = shell.activeWorld;
    const hud = shell.activeHud;

    if (world !== lastWorld) {
      lastWorld = world;
      accumulator = 0;
    }

    if (world && hud && !hud.paused && !world.finished) {
      accumulator += rawDt * hud.speedMult;
      let steps = 0;
      while (accumulator >= FIXED_DT && steps < 6) {
        world.step({ runEnemyAi: !hud.holdsEnemyAi });
        accumulator -= FIXED_DT;
        steps++;
      }
      hud.update();
    } else if (world && hud && world.finished) {
      hud.update();
    }

    const alpha = world?.finished ? 1 : accumulator / FIXED_DT;
    // Freeze animations and effects too while the battle is paused
    table3d.renderWorld(world, hud?.paused ? 0 : rawDt, alpha);
    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

void bootstrap();

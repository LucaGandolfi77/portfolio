import './styles/main.css';
import { cinemaScore } from './audio/cinema-score';
import { ProgressStore } from './core/progress-store';
import { detectInitialLocale, setLocale } from './i18n';
import { nativeBridge } from './platform/native-bridge';
import { StageEngine } from './render/stage-engine';
import { SolarisShell } from './ui/shell';

async function bootstrap(): Promise<void> {
  setLocale(detectInitialLocale());

  const sceneEl = document.getElementById('scene');
  const appEl = document.getElementById('app');
  if (!sceneEl || !appEl) {
    throw new Error('Missing #scene or #app mount points');
  }

  const progress = new ProgressStore(nativeBridge);
  const loaded = await progress.load();
  cinemaScore.setMuted(loaded.audioMuted);

  const engine = new StageEngine(sceneEl);
  new SolarisShell(appEl, engine, progress, nativeBridge);
}

void bootstrap();

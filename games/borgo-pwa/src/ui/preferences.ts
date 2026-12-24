import { withKey, touchScreen } from './keyHints';
import { qualities } from '../game/life';
import { STREAMED_MODELS } from '../data/streamedModels';
import { OPTIONAL_MODELS } from '../data/optionalModels';
import { performanceReport } from '../rendering/LoadMetrics';
import { sanitizeState, type GameState } from '../core/GameState';

export function renderPreferences(
  state: GameState,
  changed: () => void,
  restore: (s: GameState) => boolean
) {
  const root = document.getElementById('life-panel')!,
    l = state.life;
  root.replaceChildren();
  const t = (it: string, en: string) => (state.settings.lang === 'it' ? it : en);
  function select(name: string, options: string[], index: number, update: (value: number) => void) {
    const select = document.createElement('select');
    select.ariaLabel = name;
    options.forEach(text => select.add(new Option(name + ' · ' + text)));
    select.selectedIndex = index;
    select.onchange = () => {
      update(select.selectedIndex);
      changed();
    };
    root.append(select);
  }
  select(
    t('Modalità', 'Mode'),
    [t('Passeggiata', 'Walk'), t('Libera', 'Free')],
    Number(l.free),
    n => (l.free = !!n)
  );
  select(
    t('Qualità', 'Quality'),
    ['Eco', t('Normale', 'Normal'), t('Alta', 'High')],
    qualities.indexOf(l.quality),
    n => (l.quality = qualities[n])
  );
  function action(name: string, fn: () => void) {
    const b = document.createElement('button');
    b.textContent = name;
    b.className = 'borgo-chip';
    b.onclick = fn;
    root.append(b);
  }
  action(withKey(t('Mostra o nascondi prestazioni', 'Show or hide performance'), 'F3', touchScreen()), () => {
    const debug=document.getElementById('life-debug');
    if(debug) debug.hidden=!debug.hidden;
  });
  action(t('Prepara monumenti offline', 'Prepare landmarks offline'), async () => {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) {
      info.textContent = t('Apri la PWA installata e riprova dopo il primo caricamento.', 'Open the installed PWA and retry after the first load.');
      return;
    }
    const button = root.querySelector<HTMLButtonElement>('[data-landmark-download]');
    if (button) button.disabled = true;
    try {
      for (let i=0;i<STREAMED_MODELS.length;i++) {
        info.textContent = t('Preparazione monumenti', 'Preparing landmarks') + ` · ${i+1}/${STREAMED_MODELS.length}`;
        const response = await fetch('./models/' + STREAMED_MODELS[i]);
        if (!response.ok) throw Error();
        await response.arrayBuffer();
      }
      info.textContent = t('Monumenti pronti per l’uso offline.', 'Landmarks are ready for offline use.');
    } catch {
      info.textContent = t('Preparazione interrotta. Controlla la connessione e riprova.', 'Preparation interrupted. Check your connection and retry.');
    } finally { if (button) button.disabled = false; }
  });
  root.lastElementChild?.setAttribute('data-landmark-download', '');
  action(t('Prepara epoche e Duomo offline', 'Prepare periods and cathedral offline'), async () => {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) {
      info.textContent = t('Riprova dopo il primo caricamento della PWA.', 'Retry after the first PWA load.');
      return;
    }
    const button = root.querySelector<HTMLButtonElement>('[data-history-download]');
    if (button) button.disabled = true;
    try {
      for (let i=0;i<OPTIONAL_MODELS.length;i++) {
        info.textContent = t('Preparazione epoche', 'Preparing periods') + ` · ${i+1}/${OPTIONAL_MODELS.length}`;
        const response = await fetch('./models/' + OPTIONAL_MODELS[i]);
        if (!response.ok) throw Error();
        await response.arrayBuffer();
      }
      info.textContent = t('Epoche e Duomo pronti offline.', 'Periods and cathedral ready offline.');
    } catch {
      info.textContent = t('Preparazione interrotta. Riprova con una connessione attiva.', 'Preparation interrupted. Retry online.');
    } finally { if (button) button.disabled = false; }
  });
  root.lastElementChild?.setAttribute('data-history-download', '');
  action(t('Prepara tutti i contenuti offline', 'Prepare all content offline'), async () => {
    const worker = navigator.serviceWorker?.controller;
    if (!worker) {
      info.textContent = t('Riprova dopo il primo caricamento della PWA.', 'Retry after the first PWA load.');
      return;
    }
    const button = root.querySelector<HTMLButtonElement>('[data-all-download]');
    if (button) button.disabled = true;
    const channel = new MessageChannel();
    channel.port1.onmessage = event => {
      const data = event.data as { done?: number; total?: number; complete?: boolean; error?: boolean };
      if (data.complete || data.error) {
        info.textContent = data.complete
          ? t('Contenuti disponibili offline.', 'Content is ready offline.')
          : t('Preparazione interrotta. Riprova online.', 'Preparation interrupted. Retry online.');
        channel.port1.close();
        if (button) button.disabled = false;
      } else info.textContent = t('Preparazione offline', 'Preparing offline') + ` · ${data.done}/${data.total}`;
    };
    worker.postMessage({ type: 'PREPARE_OPTIONAL' }, [channel.port2]);
  });
  root.lastElementChild?.setAttribute('data-all-download', '');


  action(t('Esporta misure prestazioni', 'Export performance measurements'), () => {
    const blob = new Blob([JSON.stringify(performanceReport(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = 'borgo-prestazioni-' + Date.now() + '.json';
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  action(t('Esporta partita', 'Export save'), () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' }));
    a.download = 'borgo-' + Date.now() + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  const file = document.createElement('input');
  file.type = 'file';
  file.accept = '.json,application/json';
  const info = document.createElement('p');
  info.className = 'fine';
  info.role = 'status';
  info.textContent = t(
    'Le foto restano sul dispositivo. In Passeggiata allinea una cartolina per volare.',
    'Photos stay on this device. In Walk mode align one postcard to fly.'
  );
  file.onchange = async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    try {
      if (f.size > 2_000_000) throw Error();
      const raw = JSON.parse(await f.text());
      if (!raw?.player || !raw.quests || !raw.started) throw Error();
      const next = sanitizeState(raw);
      if (!next) throw Error();
      if (!root.isConnected || !info.isConnected || document.getElementById('settings')?.hidden) return;
      if (
        confirm(
          t(
            'Sostituire la partita corrente con quella importata?',
            'Replace your current game with the imported save?'
          )
        ) &&
        !restore(next)
      ) {
        info.textContent = t('Spazio insufficiente per importare.', 'Not enough space to import.');
      }
    } catch {
      info.textContent = t('Partita non valida.', 'Invalid save file.');
    }
  };
  action(t('Importa partita', 'Import save'), () => file.click());
  root.append(info);
}

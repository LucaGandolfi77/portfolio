import { qualities } from '../game/life';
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

import type { Language } from '../data/types';
import type { Melody } from '../game/life';

export function piano(lang: Language, saved: Melody, sound: (key: number) => void,
  save: (notes: Melody) => void, clue?: { hint: string; strike(key: number): string }): Promise<void> {
  const it = lang === 'it';
  const dialog = document.createElement('dialog');
  dialog.className = 'magnani';
  const title = document.createElement('h2');
  title.id = 'magnani-title';
  title.textContent = it ? 'Pianoforte del Magnani' : 'Magnani piano';
  dialog.setAttribute('aria-labelledby', title.id);
  const keys = document.createElement('div');
  keys.className = 'magnani-keys';
  const controls = document.createElement('div');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  dialog.append(title, keys, status, controls);
  const prompt = document.createElement('p');
  if (clue) {
    prompt.setAttribute('role', 'status');
    prompt.textContent = clue.hint;
    title.after(prompt);
  }
  const letters = 'awsedftgyhujk';
  const names = it ? 'Do Do♯ Re Re♯ Mi Fa Fa♯ Sol Sol♯ La La♯ Si Do′' : 'C C♯ D D♯ E F F♯ G G♯ A A♯ B C′';
  let recording = false;
  let playing = false;
  let startTime = 0;
  let notes = saved;
  let draft: Melody = [];
  let timer = 0;
  const flashes = new Map<number, number>();
  const button = (parent: HTMLElement, label: string, click: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = click;
    parent.append(b);
    return b;
  };
  function strike(key: number) {
    sound(key);
    if (clue && !playing) prompt.textContent = clue.strike(key);
    const element = buttons[key];
    element.classList.add('pressed');
    clearTimeout(flashes.get(key));
    flashes.set(key, window.setTimeout(() => element.classList.remove('pressed'), 180));
    if (!recording) return;
    if (!draft.length) {
      startTime = performance.now();
      timer = window.setTimeout(finish, 30000);
    }
    const elapsed = Math.round(performance.now() - startTime);
    if (elapsed <= 30000) draft.push([key, elapsed]);
    if (draft.length >= 64 || elapsed >= 30000) finish();
    else refresh();
  }
  let white = 0;
  const buttons = names.split(' ').map((name, key) => {
    const b = button(keys, name, () => { if (!playing) strike(key); });
    const shortcut = document.createElement('small');
    shortcut.textContent = letters[key].toUpperCase();
    b.append(shortcut);
    if (name.includes('♯')) {
      b.className = 'sharp';
      b.style.left = white * 12.5 + '%';
    } else white++;
    return b;
  });
  function refresh() {
    record.disabled = playing;
    record.textContent = recording ? (it ? 'Ferma e salva' : 'Stop and save') : (it ? 'Registra' : 'Record');
    replay.disabled = recording || !notes.length;
    replay.textContent = playing ? (it ? 'Ferma' : 'Stop') : (it ? 'Riascolta' : 'Play back');
    status.textContent = recording ? '● ' + draft.length + '/64 · 30 s'
      : playing ? (it ? 'In ascolto' : 'Playing')
      : notes.length ? (it ? 'Melodia salvata · ' : 'Saved melody · ') + notes.length
      : (it ? 'Tocca i tasti o usa le lettere indicate.' : 'Tap the keys or use the letters shown.');
  }
  function finish() {
    clearTimeout(timer);
    if (recording && draft.length) {
      notes = draft;
      save(notes);
    }
    recording = playing = false;
    refresh();
  }
  const record = button(controls, '', () => {
    if (recording) return finish();
    recording = true;
    draft = [];
    refresh();
  });
  const replay = button(controls, '', () => {
    if (playing) return finish();
    playing = true;
    refresh();
    const origin = performance.now();
    function play(index: number) {
      if (!playing) return;
      strike(notes[index][0]);
      const next = notes[index + 1];
      timer = next ? window.setTimeout(() => play(index + 1), Math.max(0, origin + next[1] - performance.now()))
        : window.setTimeout(finish, 450);
    }
    play(0);
  });
  button(controls, it ? 'Esci' : 'Exit', () => dialog.close());
  dialog.onkeydown = event => {
    event.stopPropagation();
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || playing) return;
    const index = letters.indexOf(event.key.toLowerCase());
    if (index >= 0) strike(index);
  };
  refresh();
  return new Promise(resolve => {
    dialog.onclose = () => {
      finish();
      flashes.forEach(id => clearTimeout(id));
      dialog.remove();
      resolve();
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}

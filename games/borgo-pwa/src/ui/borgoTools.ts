import type { Language } from '../data/types';
import { modes, type Sample } from '../game/life';
import type { TravelMode } from '../entities/Vehicle';

export interface SharedGhost {
  version: 1;
  mode: TravelMode;
  path: Sample[];
}

export function readGhost(text: string): SharedGhost {
  if (text.length > 200_000) throw Error('size');
  const data = JSON.parse(text) as SharedGhost;
  if (!data || data.version !== 1 || !modes.includes(data.mode) ||
      !Array.isArray(data.path) || data.path.length < 2 || data.path.length > 2400) {
    throw Error('format');
  }
  let previous = -1;
  for (const sample of data.path) {
    if (!Array.isArray(sample) || sample.length !== 4 ||
        !sample.every(value => Number.isFinite(value) && Math.abs(value) < 100_000) ||
        sample[0] < 0 || sample[0] <= previous) throw Error('sample');
    previous = sample[0];
  }
  return data;
}

export function downloadJson(value: unknown, name: string): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function createBorgoTools(lang: Language, title: string) {
  const modal = document.createElement('dialog');
  modal.className = 'borgo-tools';
  const heading = document.createElement('h2');
  heading.id = 'borgo-tools-title';
  heading.textContent = title;
  modal.setAttribute('aria-labelledby', heading.id);
  modal.append(heading);
  const close = document.createElement('button');
  close.className = 'btn';
  close.textContent = lang === 'it' ? 'Chiudi' : 'Close';
  close.onclick = () => modal.close();
  modal.addEventListener('close', () => modal.remove(), { once: true });
  function button(label: string, action: () => void) {
    const element = document.createElement('button');
    element.className = 'btn';
    element.textContent = label;
    element.onclick = action;
    modal.append(element);
    return element;
  }
  return {
    modal, button,
    show() {
      modal.append(close);
      document.body.append(modal);
      modal.showModal();
    }
  };
}

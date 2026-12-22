/* Settings panel: time, weather, graphics, sound, voices, threads, language. */
import { WEATHER_MODES } from '../world/weather.js';
import { i18n, t } from './i18n.js';

export const TIME_MODES = ['dusk', 'night', 'dawn', 'cycle'];
export const TIME_ICONS = { dusk: '🌆', night: '🌙', dawn: '🌅', cycle: '🕰' };
const QUALITY_MODES = ['auto', 'high', 'medium', 'low'];

export function createSettings(state, { onQuality, onClose }) {
  const modal = document.getElementById('settings');
  const rows = document.getElementById('settings-rows');
  const closeBtn = document.getElementById('settings-close');
  const toggle = value => ({ options: ['on', 'off'], value: value ? 'on' : 'off', label: o => t(`settings.${o}`) });

  const groups = () => [
    { id: 'time', options: TIME_MODES, value: state.atmosphere, label: o => `${TIME_ICONS[o]} ${t(`time.${o}`)}`, set: o => state.setAtmosphere(o) },
    { id: 'weather', options: WEATHER_MODES, value: state.weather, label: o => t(`weather.${o}`), set: o => state.setWeather(o) },
    { id: 'quality', options: QUALITY_MODES, value: state.quality, label: o => t(`quality.${o}`), set: o => { state.setQuality(o); onQuality?.(o); } },
    { id: 'sound', ...toggle(state.sound), set: o => state.setSound(o === 'on') },
    { id: 'whispers', ...toggle(state.whispers), set: o => state.setWhispers(o === 'on') },
    { id: 'threads', ...toggle(state.threadsShown), set: o => state.setThreadsShown(o === 'on') },
    ...('speechSynthesis' in window ? [{ id: 'voice', ...toggle(state.voice), set: o => state.setVoice(o === 'on') }] : []),
    { id: 'language', options: ['en', 'it'], value: i18n.getLang(), label: o => ({ en: 'English', it: 'Italiano' })[o], set: o => i18n.setLang(o) },
  ];

  function render() {
    const focused = document.activeElement?.dataset?.opt;
    rows.innerHTML = '';
    for (const g of groups()) {
      const field = document.createElement('fieldset');
      field.className = 'setting';
      const legend = document.createElement('legend');
      legend.textContent = t(`settings.${g.id}`);
      field.appendChild(legend);
      for (const o of g.options) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip';
        b.dataset.opt = `${g.id}:${o}`;
        b.setAttribute('aria-pressed', String(o === g.value));
        b.textContent = g.label(o);
        b.addEventListener('click', () => g.set(o));
        field.appendChild(b);
      }
      rows.appendChild(field);
    }
    if (focused) rows.querySelector(`[data-opt="${focused}"]`)?.focus();
  }

  function close() {
    if (modal.hidden) return;
    modal.hidden = true;
    onClose?.();
  }
  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
  state.subscribe(() => { if (!modal.hidden) render(); });
  i18n.onChange(() => { if (!modal.hidden) render(); });

  return {
    open() { modal.hidden = false; render(); closeBtn.focus(); },
    close,
    get isOpen() { return !modal.hidden; },
  };
}

/* Photo mode: hide the interface, frame the hill freely, choose a period film, keep the picture. */
import { applyFilm, FILM_KEYS, FILMS } from './photo-filters.js';
import { i18n, t } from './i18n.js';

export function createPhotoMode(canvas, { getScene, onToggle, onToast }) {
  const bar = document.getElementById('photo-bar');
  const filmsEl = document.getElementById('photo-films');
  const figureBtn = document.getElementById('photo-figure');
  const shootBtn = document.getElementById('photo-shoot');
  const flash = document.getElementById('photo-flash');
  let active = false;
  let film = 'none';

  const svg = document.getElementById('film-defs');
  svg.innerHTML = FILM_KEYS.filter(k => FILMS[k]).map(k => `<filter id="film-${k}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${FILMS[k].join(' ')}"/></filter>`).join('');

  function render() {
    canvas.style.filter = active && film !== 'none' ? `url(#film-${film})` : '';
    filmsEl.innerHTML = '';
    for (const key of FILM_KEYS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mini-btn film-btn';
      b.dataset.film = key;
      b.textContent = t(`photo.${key}`);
      b.setAttribute('aria-pressed', String(key === film));
      b.addEventListener('click', () => { film = key; render(); filmsEl.querySelector(`[data-film="${key}"]`)?.focus(); });
      filmsEl.appendChild(b);
    }
    figureBtn.setAttribute('aria-pressed', String(getScene()?.photoFigure ?? true));
  }
  i18n.onChange(render);

  function toggle(on = !active) {
    if (on === active || !getScene()) return;
    active = on;
    getScene().setPhotoMode(on);
    bar.hidden = !on;
    document.body.classList.toggle('photo-mode', on);
    render();
    onToggle(on);
    if (on) shootBtn.focus();
  }

  /** The finished print: film, paper border, and a caption in the margin. */
  function develop() {
    const raw = getScene().capture();
    if (film !== 'none') {
      const ctx = raw.getContext('2d');
      const img = ctx.getImageData(0, 0, raw.width, raw.height);
      applyFilm(img.data, film);
      ctx.putImageData(img, 0, 0);
    }
    const edge = Math.round(Math.min(raw.width, raw.height) * 0.035);
    const foot = Math.round(edge * 2.6);
    const out = document.createElement('canvas');
    out.width = raw.width + edge * 2;
    out.height = raw.height + edge + foot;
    const c = out.getContext('2d');
    c.fillStyle = '#efe6d2';
    c.fillRect(0, 0, out.width, out.height);
    c.drawImage(raw, edge, edge);
    c.fillStyle = '#4a3d2e';
    c.font = `italic ${Math.round(foot * 0.42)}px Georgia, serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(t('photo.caption'), out.width / 2, raw.height + edge + foot / 2, out.width * 0.9);
    return out;
  }

  async function shoot() {
    try {
      const print = develop();
      flash.classList.remove('go');
      void flash.offsetWidth; // restart the animation
      flash.classList.add('go');
      const blob = await new Promise(res => print.toBlob(res, 'image/png'));
      if (!blob) throw new Error('empty picture');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `oak-hill-${film}-${Date.now()}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      onToast(t('photo.saved'));
    } catch (err) {
      console.warn('Photo mode:', err);
      onToast(t('photo.failed'));
    }
  }

  shootBtn.addEventListener('click', shoot);
  figureBtn.addEventListener('click', () => { getScene().setPhotoFigure(!getScene().photoFigure); render(); });
  document.getElementById('photo-in').addEventListener('click', () => getScene().zoom(-220));
  document.getElementById('photo-out').addEventListener('click', () => getScene().zoom(220));
  document.getElementById('photo-exit').addEventListener('click', () => toggle(false));

  return { toggle, develop, get active() { return active; } };
}

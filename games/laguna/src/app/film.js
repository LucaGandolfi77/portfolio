// The introduction: a short film before the first game, always skippable, never in the way. If it cannot be had, the game simply begins.
import { t, code } from './i18n.js';

/** [from, to, Italian, English], in seconds. The words are here and not in the picture, so they follow the language and the text size. */
export const WORDS = [
  [0.9, 5.0, "C'era una laguna che respirava, quattro volte al giorno.", 'There was a lagoon that breathed, four times a day.'],
  [5.9, 9.0, "Poi la ruota si è fermata. E l'acqua con lei.", 'Then the wheel stopped. And the water with it.'],
  [9.8, 13.9, 'In paese nessuno si lamenta. Aspettano.', 'Nobody in the village complains. They wait.'],
  [14.6, 17.5, "Ma l'acqua ferma tiene da parte le cose.", 'But still water keeps things safe.'],
  [18.3, 23.2, 'E una mattina la barca della posta porta qualcuno. Te.', 'And one morning the mail boat brings somebody. You.'],
  [26.6, 31, "Da oggi l'acqua la decidi tu.", 'From today, you decide the water.']
];
const TITLE = [33.6, 60], src = () => `media/intro-${innerWidth > innerHeight ? 'wide' : 'portrait'}.mp4`;

export class Film {
  constructor() { this.blobs = {}; }
  /** Whole file into memory: Safari wants byte ranges, and nothing may stop half way for a slow line. */
  load() { const u = src(); return this.blobs[u] ||= fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((b) => (this.ready = this.ready || {}, this.ready[u] = URL.createObjectURL(new Blob([b], { type: 'video/mp4' })))).catch(() => { delete this.blobs[u]; return null; }); }
  /**
   * Plays it. patience: how long to wait for the file, in ms. Resolves when the film is over, skipped or impossible.
   * The video element starts inside the tap, otherwise phones refuse the sound.
   */
  async play({ sound = true, patience = 12000, shown: covered } = {}) {
    if (this.on) return false; this.on = true; const v = document.createElement('video'), e = document.createElement('div'); e.id = 'film'; e.setAttribute('role', 'region'); e.setAttribute('aria-label', t('film.label')); v.playsInline = true; v.setAttribute('playsinline', ''); v.muted = !sound; v.disablePictureInPicture = true; v.setAttribute('aria-hidden', 'true');
    e.innerHTML = `<div class="bars"></div><p class="wait">${t('film.wait')}</p><p class="words" aria-live="polite"></p><div class="name" hidden><b>Mezz<span>acqua</span></b><i></i></div><button class="btn soft skip">${t('film.skip')}</button><button class="btn soft unmute" hidden>${t('film.sound')}</button>`; e.prepend(v); document.body.append(e); v.load(); /* inside the tap, so that the sound is allowed later */ requestAnimationFrame(() => e.classList.add('on')); setTimeout(() => covered?.(), 450); const $ = (s) => e.querySelector(s), words = $('.words'), name = $('.name'); $('.name i').textContent = t('sub'); $('.skip').focus({ preventScroll: true });
    let end; const over = new Promise((r) => { end = r; }), key = (k) => { if (k.key === 'Escape') { k.stopPropagation(); end(true); } }; addEventListener('keydown', key, true); $('.skip').onclick = () => end(true);
    let shown = ''; const tick = () => { if (!this.on) return; const c = v.currentTime, w = WORDS.find((q) => c >= q[0] && c < q[1]), x = w ? w[code() === 'en' ? 3 : 2] : ''; if (x !== shown) { shown = x; if (x) words.textContent = x; words.classList.toggle('on', !!x); } name.hidden = !(c >= TITLE[0] && c < TITLE[1]); this.raf = requestAnimationFrame(tick); };
    const go = async (u) => { if (!u || !this.on) return end(false); v.src = u; v.onended = () => end(true); v.onerror = () => end(false); try { await v.play(); } catch { v.muted = true; try { await v.play(); $('.unmute').hidden = !sound; $('.unmute').onclick = () => { v.muted = false; $('.unmute').hidden = true; }; } catch { return end(false); } } e.classList.add('go'); tick(); clearTimeout(late); };
    let late = setTimeout(() => end(false), patience); const hide = () => { if (document.hidden) v.pause(); else if (this.on) v.play().catch(() => end(false)); }; document.addEventListener('visibilitychange', hide);
    const now = this.ready?.[src()]; if (now) go(now); else this.load().then(go); const seen = await over;
    clearTimeout(late); this.on = false; cancelAnimationFrame(this.raf); removeEventListener('keydown', key, true); document.removeEventListener('visibilitychange', hide); e.classList.add('out'); const fade = v.volume; for (let i = 0; i < 8; i++) { try { v.volume = fade * (1 - i / 8); } catch { /* phones keep it fixed */ } await new Promise((r) => setTimeout(r, 55)); } v.pause(); v.removeAttribute('src'); v.load(); e.remove(); const old = Object.values(this.ready || {}); setTimeout(() => old.forEach((u) => URL.revokeObjectURL(u)), 3000); /* Safari may still be reading */ this.ready = null; this.blobs = {}; /* a few megabytes back to the phone */ return seen;
  }
}

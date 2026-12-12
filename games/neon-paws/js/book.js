/* The picture-book screen: plays a dream (see dreams.js) over the game. Soft fade in, one picture that pans and zooms with the beats,
   the words typed out under it, the quote on a card at the end. Tap, Space, Enter or E move on; Esc or Skip leaves.
   While it is open the keys never reach the game (so a press cannot start an action behind it). */
import { beatsOf, createSequence, byId } from './dreams.js';
import { art } from './dreamart.js';
import { theatreKey } from './theatre.js';

export function createBook({ $, t, sound, reduce, colours }) {
  const root = $('book'); let open = false;
  /** Plays dream `id`; resolves when it ends or is skipped. */
  function play(id, opts = {}) {
    const beats = beatsOf(id); if (!beats.length || open) return Promise.resolve(false);
    if (opts.choice) beats.splice(Math.max(0, beats.findIndex((b) => b.kind === 'quote')) || beats.length, 0, { n: 3, kind: 'choice', key: theatreKey(id, 'q') });
    open = true; const instant = !!reduce(), a = art(id, colours()), q = createSequence(beats, { instant });
    const artBox = $('bk-art'), line = $('bk-line'), quote = $('bk-quote'), dots = $('bk-dots');
    artBox.innerHTML = a.svg; const svg = artBox.firstElementChild, cam = svg.querySelector('.cam');
    $('bk-title').textContent = t(`dream.${id}.title`); $('bk-kicker').textContent = t(id === 'prologue' ? 'book.prologue' : id === 'epilogue' ? 'book.goodnight' : 'book.dream');
    $('bk-skip').textContent = t('book.skip'); dots.textContent = ''; beats.forEach(() => dots.append(document.createElement('i')));
    line.textContent = ''; quote.classList.add('hidden'); line.classList.remove('hidden'); root.classList.toggle('instant', instant);
    root.classList.remove('hidden'); void root.offsetWidth; root.classList.add('on'); root.setAttribute('aria-hidden', 'false'); sound.lullaby();
    return new Promise((resolve) => {
      let raf = 0, text = '', last = performance.now(), cardShown = false;
      const setBeat = (first = false) => {
        const b = q.beat(); if (!b) return; text = t(b.key);
        svg.setAttribute('class', `b${b.n}`); const c = a.cams[Math.min(b.n - 1, a.cams.length - 1)] || { x: 0, y: 0, s: 1 };
        if (first) cam.style.transition = 'none'; else cam.style.transition = '';
        cam.style.transform = `translate(${c.x}px,${c.y}px) scale(${c.s})`; if (first) { void cam.getBoundingClientRect(); cam.style.transition = ''; }
        [...dots.children].forEach((d, i) => d.classList.toggle('on', i <= q.i));
        $('bk-choice').classList.toggle('hidden', b.kind !== 'choice'); if (b.kind === 'choice') { $('bk-ca').textContent = t(theatreKey(id, 'a.btn')); $('bk-cb').textContent = t(theatreKey(id, 'b.btn')); }
        cardShown = b.kind === 'quote'; quote.classList.toggle('hidden', !cardShown); line.classList.toggle('hidden', cardShown);
        if (cardShown) { $('bk-q').textContent = ''; const o = t(b.orig), same = o === text; $('bk-o').textContent = same ? '' : o; $('bk-o').classList.toggle('hidden', same); $('bk-c').textContent = `— ${b.credit}`; sound.ui(); }
        q.start(text);
      };
      const paint = () => { const n = Math.floor(q.typed), s = text.slice(0, n); if (cardShown) $('bk-q').textContent = s; else line.textContent = s; };
      const finish = () => {
        cancelAnimationFrame(raf); removeEventListener('keydown', onKey, true); root.removeEventListener('pointerdown', onTap);
        root.classList.remove('on'); root.setAttribute('aria-hidden', 'true'); setTimeout(() => { root.classList.add('hidden'); artBox.textContent = ''; open = false; resolve(true); }, instant ? 0 : 650);
      };
      const choose = (side) => { const b = q.beat(); if (!b || b.kind !== 'choice') return; beats[q.i] = { n: 3, kind: 'told', key: theatreKey(id, side) }; opts.onChoice?.(id, side); sound.ui(); setBeat(); paint(); };
      $('bk-ca').onclick = () => choose('a'); $('bk-cb').onclick = () => choose('b');
      const move = () => { if (q.beat()?.kind === 'choice' && !q.typing()) return; const r = q.press(); if (r === 'next') setBeat(); else if (r === 'done') finish(); paint(); };
      const onKey = (e) => {
        if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); q.skip(); finish(); return; }
        if (q.beat()?.kind === 'choice' && ['Digit1', 'Digit2', 'KeyA', 'KeyB'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); choose(e.code === 'Digit1' || e.code === 'KeyA' ? 'a' : 'b'); return; }
        if (['Space', 'Enter', 'KeyE', 'ArrowRight', 'KeyF'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) move(); }
        else if (!e.metaKey && !e.ctrlKey) e.stopImmediatePropagation();
      };
      const onTap = (e) => { if (e.target.closest('#bk-choice')) return; if (e.target.closest('#bk-skip')) { q.skip(); finish(); return; } e.preventDefault(); move(); };
      addEventListener('keydown', onKey, true); root.addEventListener('pointerdown', onTap);
      const loop = (now) => { const dt = Math.min(0.1, (now - last) / 1000); last = now; q.tick(dt); paint(); if (q.ready() && !q.done && q.beat()?.kind !== 'choice') { if (q.next()) setBeat(); else finish(); } if (!q.done) raf = requestAnimationFrame(loop); };
      setBeat(true); paint(); raf = requestAnimationFrame(loop);
      $('bk-skip').focus?.({ preventScroll: true });
    });
  }
  return { play, get open() { return open; }, byId };
}

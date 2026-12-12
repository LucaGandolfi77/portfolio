/* The telescope screen: a night sky on a canvas, a row of constellations to try, and the story of each one you finish. */
import { W, H, CONSTELLATIONS, SKY_IDS, backdrop, createSky, tapSky, visibleEdges, cleanFound } from './sky.js';
import { t } from './strings.js';

export function initSky({ $, settings, persist, show, sound, reduce, onBack, onFound }) {
  const cv = $('sk-canvas'), cx = cv.getContext('2d'); let s = null, bg = [], raf = 0, time = 0;
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  function chips() {
    const found = cleanFound(settings.sky), box = $('sk-list'); box.textContent = '';
    for (const id of SKY_IDS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (s && s.id === id ? ' on' : ''); b.dataset.sky = id; b.textContent = (found.includes(id) ? '★ ' : '') + t('sky.' + id + '.name'); b.addEventListener('click', () => { sound.ui(); begin(id); }); box.append(b); }
    $('sk-count').textContent = t('sky.count').replace('{n}', found.length).replace('{total}', SKY_IDS.length);
  }
  function begin(id) { s = createSky(id); bg = backdrop(id); $('sk-card').classList.add('hidden'); $('sk-help').textContent = t('sky.help'); chips(); if (!raf) raf = requestAnimationFrame(loop); }
  function finish() {
    const found = cleanFound(settings.sky), fresh = !found.includes(s.id); if (fresh) { settings.sky = [...found, s.id]; persist(); onFound?.(s.id); }
    $('sk-name').textContent = t('sky.' + s.id + '.name'); $('sk-myth').textContent = t('sky.' + s.id + '.myth'); $('sk-new').textContent = fresh ? t('sky.new') : ''; $('sk-card').classList.remove('hidden'); sound.success(); chips();
  }
  cv.addEventListener('pointerdown', (e) => { if (!s) return; e.preventDefault(); const [x, y] = pos(e), r = tapSky(s, x, y); if (r === 'hit' || r === 'done') { sound.note(72 + [0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(8, s.next - 1)], 'bell'); if (r === 'done') finish(); } else if (r === 'miss') sound.ui(); });
  function draw() {
    const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#151033'); g.addColorStop(1, '#3b2a5e'); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    for (const b of bg) { cx.globalAlpha = 0.55 + 0.35 * Math.sin(time * 1.6 + b.tw); cx.fillStyle = '#e9e2ff'; cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, 6.2832); cx.fill(); } cx.globalAlpha = 1;
    if (!s) return; const C = CONSTELLATIONS[s.id];
    cx.lineWidth = s.done ? 3 : 2; cx.strokeStyle = s.done ? '#ffe9a8' : 'rgba(255,233,168,.75)'; cx.lineCap = 'round'; if (s.done) { cx.shadowColor = '#ffd45e'; cx.shadowBlur = 12; }
    for (const [a, b] of visibleEdges(s)) { cx.beginPath(); cx.moveTo(...C.stars[a]); cx.lineTo(...C.stars[b]); cx.stroke(); } cx.shadowBlur = 0;
    C.stars.forEach(([x, y], i) => { const on = s.tapped.includes(i), nxt = !s.done && i === s.next, pulse = nxt && !reduce() ? 1 + 0.25 * Math.sin(time * 5) : 1; cx.fillStyle = on ? '#ffe9a8' : nxt ? '#fff6d8' : '#cfc3ff'; cx.beginPath(); cx.arc(x, y, (on ? 6 : 4.5) * pulse, 0, 6.2832); cx.fill(); if (nxt) { cx.strokeStyle = 'rgba(255,233,168,.55)'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(x, y, 14 * pulse, 0, 6.2832); cx.stroke(); } });
  }
  function loop(now) { if ($('sky').classList.contains('hidden')) { raf = 0; return; } time = now / 1000; draw(); raf = requestAnimationFrame(loop); }
  $('sk-back').addEventListener('click', () => { sound.ui(); cancelAnimationFrame(raf); raf = 0; onBack(); });
  return { open() { show('sky'); begin(cleanFound(settings.sky).length < SKY_IDS.length ? SKY_IDS.find((id) => !cleanFound(settings.sky).includes(id)) : SKY_IDS[0]); sound.ui(); }, get state() { return s; } };
}

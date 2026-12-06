import { rollDie, describeRoll } from './rules.mjs';

const $ = (id) => document.getElementById(id);
const d1 = $('d1'), d2 = $('d2'), btn = $('roll'), out = $('result');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function roll() {
  btn.disabled = true;
  out.textContent = 'Lancio…';
  out.className = 'result';
  [d1, d2].forEach((d) => d.classList.add('spinning'));
  const tick = setInterval(() => { d1.textContent = rollDie(); d2.textContent = rollDie(); }, 90);
  setTimeout(() => {
    clearInterval(tick);
    [d1, d2].forEach((d) => d.classList.remove('spinning'));
    const a = rollDie(), b = rollDie();
    d1.textContent = a; d2.textContent = b;
    const r = describeRoll(a, b);
    out.textContent = r.text;
    out.className = 'result' + (r.word ? ' word' : '');
    out.dataset.kind = r.kind;
    btn.disabled = false;
  }, reduceMotion ? 150 : 900);
}

btn.addEventListener('click', roll);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

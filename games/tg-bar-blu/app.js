import { tg } from './config.js';
import { final, move, start, stories, total, verdict, votes } from './game.js';
import { key, load, save } from './storage.js';
import { download, makePoster } from './poster.js';

const screen = document.querySelector('#screen');
const error = document.querySelector('#error');
const reset = document.querySelector('#reset');
const strip = document.querySelector('.strip span');
const clock = document.querySelector('time');
const format = new Intl.DateTimeFormat('it-IT', { timeStyle: 'medium' });
let state;
let lock;
document.title = tg.nome + ' — ' + tg.edizione.toUpperCase();
document.querySelector('#logo').textContent = tg.nome;
document.querySelector('.strip b').textContent = tg.fascia;
const tick = () => { clock.textContent = format.format(new Date()); };
tick();
setInterval(tick, 1000);

function restore() {
  error.textContent = '';
  try {
    state = load();
  } catch {
    state = null;
    screen.replaceChildren();
    error.textContent = 'Serata non leggibile. Verifica la memoria locale, riprova o azzera la serata.';
    button('Riprova', 'primary', restore);
    return;
  }
  render();
}

function change(next) {
  if (next === state) return;
  try {
    if (!save(next)) {
      restore();
      error.textContent = 'Serata aggiornata in un’altra scheda. Riprova qui.';
      return;
    }
  } catch {
    error.textContent = 'Modifica non salvata. Verifica lo spazio libero e riprova.';
    return;
  }
  state = next;
  error.textContent = '';
  render();
  // Il secondo tocco non deve attivare i comandi della nuova schermata.
  clearTimeout(lock);
  screen.inert = reset.disabled = true;
  lock = setTimeout(() => {
    screen.inert = reset.disabled = false;
    screen.focus({ preventScroll: true });
  }, 350);
  window.scrollTo(0, 0);
}

function act(action, index) {
  change(move(state, action, index));
}

function add(parent, tag, text, className = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  parent.append(node);
  return node;
}

function button(text, className, action) {
  const node = add(screen, 'button', text, className);
  node.onclick = () => {
    if (!screen.inert && node.isConnected) action();
  };
  return node;
}

function ballot(hero) {
  const last = final(state);
  add(hero, 'h1', last ? tg.votoFinale : tg.apertura);
  add(hero, 'p', last ? tg.finalisti : tg.testimoni);
  add(screen, 'h2', last ? 'Vota un finalista' : tg.domanda);
  stories(state).forEach(({ title, category }, i) => {
    const row = button('', 'choice', () => act('vote', i));
    add(row, 'strong', String(i + 1).padStart(2, '0'));
    const copy = add(row, 'span', '');
    add(copy, 'small', category);
    copy.append(title);
  });
}

function exportsFor(result) {
  let file;
  let task;
  const prepare = () => task ??= makePoster(result).catch(e => { task = null; throw e; });
  const saveButton = button('Salva il verdetto', 'primary', async () => {
    saveButton.disabled = true;
    try {
      const png = await prepare();
      if (saveButton.isConnected) download(png);
    } catch {
      error.textContent = 'PNG non disponibile. Riprova.';
    } finally {
      saveButton.disabled = false;
    }
  });
  if (!navigator.share || !navigator.canShare) return;
  // Prepara lo stesso file prima del gesto che apre il menu nativo di iOS.
  const share = button('Condividi il PNG', 'share', async () => {
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if (e.name !== 'AbortError') error.textContent = 'Condivisione non riuscita. Usa “Salva il verdetto”.';
    }
  });
  share.hidden = true;
  setTimeout(async () => {
    if (!share.isConnected) return;
    try {
      file = await prepare();
      share.hidden = !navigator.canShare({ files: [file] });
    } catch { share.hidden = true; }
  }, 400);
}

function results(hero) {
  const result = verdict(state);
  const { rows, label, comment, isFinal } = result;
  add(hero, 'h2', tg.ufficiali + ' · ' + votes(result.total));
  add(hero, 'h1', isFinal && result.winners.length > 1 ? tg.anno + ' · ' + label : label);
  add(hero, 'p', comment);
  rows.forEach(({ title, count, percent, won }, i) => {
    const row = add(screen, 'div', '', won ? 'result winner' : 'result');
    add(row, 'span', title);
    const stat = add(row, 'strong', percent + '%');
    add(stat, 'small', votes(count));
    const bar = add(row, 'div', '', 'bar');
    bar.style.width = percent + '%';
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
        { duration: 540, delay: Math.min(i * 70, 350), fill: 'backwards', easing: 'ease-out' });
      const began = performance.now();
      function countUp(now) {
        if (!stat.isConnected) return;
        const progress = Math.min(1, Math.max(0, (now - began) / 540));
        stat.lastChild.textContent = votes(Math.round(progress * count));
        if (progress < 1) requestAnimationFrame(countUp);
      }
      requestAnimationFrame(countUp);
    }
  });
  if (state.round && !isFinal) add(screen, 'p', tg.turno, 'hint');
  exportsFor(result);
  if (!isFinal) {
    button(state.round === 5 ? 'Vai alla finalissima →' : 'Prossima edizione →', 'close', () => act('next'));
  }
}

function render() {
  const { phase, round } = state;
  screen.replaceChildren();
  screen.className = phase;
  strip.textContent = final(state) ? tg.finale : round ? 'Serata · ' + round + ' di 5' : tg.edizione;
  const hero = add(screen, 'div', '', 'hero');
  if (phase === 'closed') return results(hero);
  if (phase === 'vote') ballot(hero);
  else {
    add(hero, 'h1', tg.passaggio);
    add(hero, 'p', tg.segreto);
    button('Tocca a me', 'primary', () => act('pass'));
  }
  if (!total(state) && round <= 1) {
    button(round ? 'Torna all’edizione singola' : 'Modalità serata · 5 edizioni + finale', 'mode', () => act('mode'));
    if (round) add(screen, 'p', tg.turno, 'hint');
  }
  const close = button('Chiudi votazioni', 'close', () => {
    if (confirm('Chiudere le votazioni e mostrare i risultati a tutti?')) act('close');
  });
  close.disabled = !total(state);
}

reset.onclick = () => {
  if (confirm('Azzerare la serata? Tutti i voti e i finalisti andranno persi.')) change(start());
};
restore();
window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
window.addEventListener('storage', event => { if (!event.key || event.key === key) restore(); });
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then(reg => {
    if (reg.scope === new URL('./', location.href).href) document.querySelector('#offline').textContent = 'Disponibile offline';
  }).catch(() => {});
}

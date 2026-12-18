import { tg } from './config.js';

const key = 'tg-bar-blu:serata:v1';
const screen = document.querySelector('#screen');
const error = document.querySelector('#error');
const empty = () => ({ phase: 'vote', counts: tg.titoli.map(() => 0) });
let state = empty();
let unlockedAt = 0;

document.title = tg.nome + ' — ' + tg.edizione.toUpperCase();
document.querySelector('#logo').textContent = tg.nome;
document.querySelector('.strip b').textContent = tg.fascia;
document.querySelector('.strip span').textContent = tg.edizione;
function tick() {
  document.querySelector('time').textContent = new Date().toLocaleTimeString('it-IT');
}
tick();
setInterval(tick, 1000);

function restore() {
  try {
    state = JSON.parse(localStorage.getItem(key)) || empty();
    render();
  } catch {
    error.textContent = 'Serata non leggibile. Verifica lo spazio locale o azzera la serata.';
  }
}
restore();
window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
window.addEventListener('storage', event => { if (event.key === key) restore(); });

function change(next) {
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    error.textContent = 'Salvataggio non riuscito. Abilita la memoria locale e riprova.';
    return;
  }
  state = next;
  error.textContent = '';
  // Un secondo tocco nello stesso punto non deve attivare la nuova schermata.
  unlockedAt = performance.now() + 550;
  render();
  screen.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

document.querySelector('#reset').onclick = () => {
  if (performance.now() >= unlockedAt && confirm('Azzerare la serata? Tutti i voti andranno persi.')) {
    change(empty());
  }
};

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
    if (performance.now() >= unlockedAt && node.isConnected) action();
  };
  return node;
}

function render() {
  const { phase, counts } = state;
  screen.replaceChildren();
  screen.className = phase;
  const hero = add(screen, 'div', '', 'hero');
  if (phase === 'vote') {
    add(hero, 'h1', tg.apertura);
    add(hero, 'p', tg.testimoni);
    add(screen, 'h2', tg.domanda);
    tg.titoli.forEach((title, i) => {
      const row = button('', 'choice', () => {
        const updated = counts.slice();
        updated[i]++;
        change({ phase: 'pass', counts: updated });
      });
      add(row, 'strong', String(i + 1).padStart(2, '0'));
      add(row, 'span', title);
    });
  } else if (phase === 'pass') {
    add(hero, 'h1', tg.passaggio);
    add(hero, 'p', tg.segreto);
    button('Tocca a me', 'primary', () => change({ phase: 'vote', counts }));
  } else {
    const winners = tg.titoli.filter((_, i) => counts[i] === Math.max(...counts));
    const label = [null, tg.vincitore, tg.pareggio, tg.triplo][winners.length];
    add(hero, 'h2', label);
    winners.forEach(title => add(hero, 'h1', title));
    const comment = winners.length === 1 ? tg.commenti[counts.indexOf(Math.max(...counts))] : tg.firma;
    add(hero, 'p', comment);
    add(screen, 'h3', votes(counts.reduce((sum, n) => sum + n, 0)) + ' in totale');
    tg.titoli.forEach((title, i) => {
      const row = add(screen, 'div', '', counts[i] === Math.max(...counts) ? 'result winner' : 'result');
      add(row, 'span', title);
      add(row, 'strong', votes(counts[i]));
    });
    const canvas = poster(label, counts, comment);
    button('Salva il verdetto', 'primary', () => save(canvas));
    if (navigator.share && navigator.canShare) {
      // Prepara il file prima del tocco per mantenere l’attivazione utente su iOS.
      canvas.toBlob(blob => {
        if (!blob || !hero.isConnected) return;
        const files = [new File([blob], 'tg-bar-blu.png', { type: 'image/png' })];
        if (!navigator.canShare({ files })) return;
        button('Condividi il PNG', 'share', async () => {
          error.textContent = '';
          try {
            await navigator.share({ files });
          } catch (e) {
            if (e.name !== 'AbortError') error.textContent = 'Condivisione non riuscita. Usa “Salva il verdetto”.';
          }
        });
      }, 'image/png');
    }
    return;
  }
  const close = button('Chiudi votazioni', 'close', () => {
    if (counts.some(Boolean) && confirm('Chiudere le votazioni e mostrare i risultati a tutti?')) change({ phase: 'closed', counts });
  });
  close.disabled = !counts.some(Boolean);
}

function votes(n) {
  return n + (n === 1 ? ' voto' : ' voti');
}

function poster(label, counts, comment) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  const ctx = canvas.getContext('2d');
  // Misura prima le righe per adattare l'altezza anche alle battute più lunghe.
  ctx.font = 'bold 52px Arial';
  const lines = tg.titoli.map(title => {
    const rows = [''];
    for (const word of title.split(' ')) {
      const line = (rows.at(-1) + ' ' + word).trim();
      if (ctx.measureText(line).width > 920) rows.push(word);
      else rows[rows.length - 1] = line;
    }
    return rows;
  });
  canvas.height = 460 + lines.reduce((h, rows) => h + 130 + rows.length * 62, 0);
  ctx.fillStyle = '#041344';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  function print(text, y, size, color = 'white') {
    ctx.fillStyle = color;
    ctx.font = 'bold ' + size + 'px Arial';
    ctx.fillText(text, 76, y, 928);
  }
  print(tg.nome, 125, 86);
  ctx.fillStyle = '#df0026';
  ctx.fillRect(0, 172, 1080, 118);
  print(label.toUpperCase(), 252, 60);
  let y = 332;
  for (const i of counts.map((_, i) => i).sort((a, b) => counts[b] - counts[a])) {
    ctx.fillStyle = counts[i] === Math.max(...counts) ? '#064de3' : '#102660';
    ctx.fillRect(44, y, 992, lines[i].length * 62 + 110);
    print(votes(counts[i]), y + 60, 42, '#ffe134');
    y += 130;
    for (const line of lines[i]) {
      print(line, y, 52);
      y += 62;
    }
  }
  print(comment, y + 68, 34);
  return canvas;
}

function save(canvas) {
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = 'tg-bar-blu.png';
  document.body.append(link);
  link.click();
  link.remove();
}

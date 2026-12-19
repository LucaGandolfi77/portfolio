import { commentsFor, likesFor, weeklyChallenge, weekOf, type BoardLife, type Post } from '../game/borgoApp';
import type { Language } from '../data/types';

/** A small JPEG of the current view for the board (about 20 KB). */
export function boardThumbnail(source: HTMLCanvasElement, filter = ''): string | null {
  const w = 320, h = 200, canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx || !source.width || !source.height) return null;
  const scale = Math.max(w / source.width, h / source.height);
  const sw = w / scale, sh = h / scale;
  ctx.filter = filter || 'none';
  ctx.drawImage(source, (source.width - sw) / 2, (source.height - sh) / 2, sw, sh, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.72);
}

/** The «Borgo» app: this week's challenge on top, then the board of photos with neighbours' comments. */
export function openBorgoApp(lang: Language, posts: Post[], life: BoardLife, day: number): Promise<void> {
  const it = lang === 'it';
  const dialog = document.createElement('dialog');
  dialog.className = 'apartment borgo-app';
  const title = document.createElement('h2'); title.textContent = 'Borgo';
  const sub = document.createElement('p'); sub.className = 'borgo-app-sub';
  sub.textContent = it ? 'La bacheca del quartiere · le tue cartoline' : 'The neighbourhood board · your postcards';
  const ch = weeklyChallenge(day), won = life.won.includes(weekOf(day));
  const challenge = document.createElement('p'); challenge.className = 'borgo-app-challenge';
  challenge.textContent = (it ? 'Sfida della settimana · ' : 'This week’s challenge · ') + ch.title[lang] +
    (won ? (it ? ' · vinta!' : ' · won!') : (it ? ' · scatta in modalità Cartolina' : ' · shoot in Postcard mode'));
  dialog.append(title, sub, challenge);
  const list = document.createElement('div'); list.className = 'borgo-app-board';
  if (!posts.length) {
    const empty = document.createElement('p');
    empty.textContent = it ? 'Ancora nessuna foto. Apri la modalità Cartolina e scatta: il quartiere commenterà.' : 'No photos yet. Open Postcard mode and take one: the neighbourhood will comment.';
    list.append(empty);
  }
  for (const post of posts) {
    const card = document.createElement('article'); card.className = 'borgo-post';
    const img = document.createElement('img'); img.src = post.image; img.alt = post.title; img.loading = 'lazy';
    const head = document.createElement('strong');
    head.textContent = post.title + (post.challenge ? (it ? ' · 🏆 sfida' : ' · 🏆 challenge') : '');
    const likes = document.createElement('small');
    likes.textContent = '♥ ' + likesFor(post.id, post.tags) + (it ? ' · giorno ' : ' · day ') + (post.day + 1);
    card.append(img, head, likes);
    for (const c of commentsFor(post.id, post.tags, lang)) {
      const line = document.createElement('p');
      const who = document.createElement('b'); who.textContent = c.who + ': ';
      line.append(who, c.text);
      card.append(line);
    }
    list.append(card);
  }
  dialog.append(list);
  return new Promise(resolve => {
    const close = document.createElement('button'); close.type = 'button'; close.textContent = it ? 'Chiudi' : 'Close';
    close.onclick = () => dialog.close(); dialog.append(close);
    dialog.onkeydown = e => e.stopPropagation();
    dialog.addEventListener('close', () => { dialog.remove(); resolve(); }, { once: true });
    document.body.append(dialog); dialog.showModal();
  });
}

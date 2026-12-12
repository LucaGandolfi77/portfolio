/* "My nook": a cosy room that fills up with things you have found. Pieces are picked from a tray, friends with three hearts
   drop by, and the little games live on a shelf. The rules are in extras.js (pure); the pictures are in nookart.js. */
import { FURNITURE, SLOTS, furnitureOwned, cleanNook, placeFurniture, removeFurniture, visitors } from './extras.js';
import { roomArt, PIECES, PIECE_IDS } from './nookart.js';
import { icon } from './icons.js';
import { poemText, cleanPoem } from './poetry.js';
import { getLang, t } from './strings.js';
import { totalPicked } from './sill.js';
import { THEME_IDS, cleanTheme, windowView } from './roomlook.js';
import { resolveSeason } from './season.js';

export const GAMES = ['fireflies', 'fishing', 'piano', 'yarn'];

export function initNook({ $, settings, persist, show, sound, snapshot, colours, note, onGame, onFridge, onMail, mailCount, onScope, onTheatre, onConcert, onCase, onJar, onRiddle, onSill, onRadio, onTea, onCats, onMemory, onDiary }) {
  const extra = () => ({ games: settings.games || {}, picks: totalPicked(settings.sill) });
  function paint() {
    const snap = snapshot() || {}, own = furnitureOwned(snap, extra()), placed = cleanNook(settings.nook, snap, extra()), vis = visitors(snap);
    settings.nook = placed;
    $('nk-title').textContent = settings.name ? t('nook.title.named').replace('{name}', settings.name) : t('nook.title');
    $('nk-room').innerHTML = roomArt(placed, vis, colours(), { theme: settings.theme, view: windowView(new Date(), { tod: settings.tod, wx: settings.wx, season: resolveSeason(settings.season) }) });
    const th = $('nk-themes'); th.textContent = ''; for (const id of THEME_IDS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (id === cleanTheme(settings.theme) ? ' on' : ''); b.textContent = t('theme.' + id); b.setAttribute('aria-pressed', String(id === cleanTheme(settings.theme))); b.addEventListener('click', () => { settings.theme = id; persist(); sound.ui(); paint(); }); th.append(b); }
    $('nk-room').querySelectorAll('.visitor').forEach((v) => {
      const go = () => { sound.hello?.(); const nm = t('npc.' + v.dataset.id + '.name'); say(t('nook.visit').replace('{name}', nm)); };
      v.addEventListener('click', go); v.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
    const tray = $('nk-tray'); tray.textContent = '';
    for (const id of PIECE_IDS) {
      if (!own.includes(id)) continue;
      const on = placed.includes(id), b = document.createElement('button'); b.type = 'button'; b.className = 'piece' + (on ? ' on' : ''); b.setAttribute('aria-pressed', String(on));
      b.innerHTML = `<svg viewBox="0 0 44 44" aria-hidden="true">${PIECES[id](22, id === 'lights' ? 50 : id === 'painting' ? 40 : 40)}</svg><small>${t('furn.' + id)}</small>`;
      b.addEventListener('click', () => {
        const cur = cleanNook(settings.nook, snap, extra());
        if (cur.includes(id)) settings.nook = removeFurniture(cur, id, snap, extra());
        else { const next = placeFurniture(cur, id, snap, extra()); if (!next.includes(id)) { say(t('nook.full')); return; } settings.nook = next; }
        sound.ui(); persist(); paint();
      });
      tray.append(b);
    }
    $('nk-hint').classList.toggle('hidden', own.length > 3); { const n = mailCount(); $('nk-mail-n').textContent = n ? t('mail.new').replace('{n}', n) : t('mail.none'); }
    const poem = poemText(cleanPoem(settings.poem, snap), getLang() === 'it' ? 'it' : 'en'); $('nk-poem').textContent = poem || t('fridge.empty'); $('nk-poem').style.whiteSpace = 'pre-line';
    $('nk-vis').textContent = vis.length ? vis.map((id) => t('npc.' + id + '.name')).join(', ') : t('nook.none');
    const g = $('nk-games'); if (!g.childElementCount) for (const id of GAMES) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip game'; b.dataset.game = id; b.innerHTML = `${icon('game')}<span></span>`; b.addEventListener('click', () => { sound.ui(); onGame(id); }); g.append(b); }
    g.querySelectorAll('.game').forEach((b) => { b.querySelector('span').textContent = t('game.' + b.dataset.game); });
  }
  function say(msg) { $('nk-msg').textContent = msg; clearTimeout(say.h); say.h = setTimeout(() => { $('nk-msg').textContent = ''; }, 3200); }
  $('nk-jar').addEventListener('click', () => { sound.ui(); onJar(); });
  $('nk-riddle').addEventListener('click', () => { sound.ui(); onRiddle(); });
  $('nk-sill').addEventListener('click', () => { sound.ui(); onSill(); });
  $('nk-radio').addEventListener('click', () => { sound.ui(); onRadio(); });
  $('nk-tea').addEventListener('click', () => { sound.ui(); onTea(); });
  $('nk-cats').addEventListener('click', () => { sound.ui(); onCats(); });
  $('nk-memory').addEventListener('click', () => { sound.ui(); onMemory(); });
  $('nk-diary').addEventListener('click', () => { sound.ui(); onDiary(); });
  $('nk-case').addEventListener('click', () => { sound.ui(); onCase(); });
  $('nk-concert').addEventListener('click', () => { sound.ui(); onConcert(); });
  $('nk-theatre').addEventListener('click', () => { sound.ui(); onTheatre(); });
  $('nk-scope').addEventListener('click', () => { sound.ui(); onScope(); });
  $('nk-mail').addEventListener('click', () => { sound.ui(); onMail(); });
  $('nk-fridge').addEventListener('click', () => { sound.ui(); onFridge(); });
  $('nk-back').addEventListener('click', () => { sound.ui(); show('title'); });
  return { open() { show('nook'); paint(); }, repaint: paint, say, SLOTS };
}

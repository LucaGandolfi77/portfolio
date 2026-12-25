/* DUAT // THE TWELVE GATES: boot. */
import { createGame } from './game/game.js';
import { createAudio } from './audio/audio.js';
import { pickLang } from './sim/text.js';

const it = pickLang((() => { try { return JSON.parse(localStorage.getItem('duat.settings.v2') || '{}').lang; } catch { return null; } })(), navigator.language) === 'it';
const storage = (() => { try { localStorage.setItem('duat.probe', '1'); localStorage.removeItem('duat.probe'); return localStorage; } catch { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; } })();
const base = new URL('../', import.meta.url).href, boot = document.getElementById('boot'), bar = document.getElementById('boot-bar'), msg = document.getElementById('boot-text');

function fail(err) {
  console.error(err);
  const gl = /WebGL|context/i.test(String(err?.message));
  msg.textContent = gl ? (it ? 'Questo gioco ha bisogno di WebGL 2 e questo browser non lo offre.' : 'This game needs WebGL 2, and this browser cannot provide it.') : (it ? 'Non riesco a caricare il gioco. Controlla la connessione e riprova.' : 'The game could not be loaded. Check the connection and try again.');
  const b = document.createElement('button'); b.type = 'button'; b.textContent = it ? 'Riprova' : 'Try again'; b.onclick = () => location.reload(); boot.append(b); bar.parentElement.hidden = true;
}
msg.textContent = it ? 'Il sole sta tramontando…' : 'The sun is going down…';
createGame({ base, canvas: document.getElementById('view'), storage, audio: createAudio(), progress: k => { bar.style.transform = `scaleX(${k})`; } }).then(G => {
  boot.remove(); G.run();
  if (/[?&]dev\b/.test(location.search)) window.duat = G;
  if (!('serviceWorker' in navigator) || location.protocol === 'file:' || /[?&]nosw\b/.test(location.search)) return;
  /* a new version waits until the player says so: nothing changes under a running night */
  const had = !!navigator.serviceWorker.controller;
  /* the other regions are stored while you play, unless the phone asks to save data */
  navigator.serviceWorker.addEventListener('message', e => { if (e.data?.offline !== undefined) G.offline = e.data.offline; });
  if (!navigator.connection?.saveData) navigator.serviceWorker.ready.then(r => setTimeout(() => r.active?.postMessage('fill'), 12000));
  navigator.serviceWorker.register('./sw.js').then(reg => {
    const offer = () => { if (!reg.waiting || !had) return; const u = document.getElementById('update'); u.querySelector('span').textContent = G.t('title.update'); const b = u.querySelector('button'); b.textContent = G.t('title.reload'); b.onclick = () => { G.J?.persist(); reg.waiting?.postMessage('update'); }; u.hidden = false; };
    offer(); reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', offer));
    let once = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !once) { once = true; location.reload(); } });
  }).catch(() => {});
}).catch(fail);

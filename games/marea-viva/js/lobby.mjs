import { panorama, preview } from './art.mjs';
import { CATALOG, bonusFrequency } from './catalog.mjs';

const grid = document.querySelector('#slot-grid');
const fmt = new Intl.NumberFormat('it-IT');
const ACTIVE_KEY = 'marea-viva:active';
const readSave = (slot) => {
  const key = slot.id === 'marea-viva' ? 'marea-viva:v1' : `marea-viva:slot:${slot.id}`;
  try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
};

let activeId = null;
try { activeId = localStorage.getItem('marea-viva:active'); } catch { /* The lobby remains usable if storage is unavailable. */ }

function renderCard(slot) {
  const save = readSave(slot);
  const credits = Number.isFinite(save.credits) ? Math.max(0, save.credits) : 10000;
  const bonus = bonusFrequency(slot, save.gear);
  const href = slot.game === 'original' ? 'marea.html' : `slot.html?game=${encodeURIComponent(slot.id)}`;
  const displayChance = bonus ? `~1 ogni ${fmt.format(bonus)}` : 'Bonus speciale';
  const card = document.createElement('article');
  const linkLabel = slot.id === activeId ? 'Riprendi la slot' : `Apri ${slot.name}`;
  const linkAria = linkLabel;
  card.style.setProperty('--card-index', String(CATALOG.indexOf(slot)));
  card.style.setProperty('--slot-scene', `scene-${slot.id}`);
  card.className = `slot-card${slot.id === activeId ? ' session-active' : ''}`;
  card.style.setProperty('--accent', slot.accent);
  card.innerHTML = `
    <div class="slot-art art-${slot.art}" aria-hidden="true">
      <span class="slot-label">${slot.eyebrow}</span>
      <span class="slot-volatility">${slot.volatility}</span>
      ${panorama(slot)}
      ${slot.game === 'original' ? '<span class="models">' + preview(slot) + '</span>' : ''}
    </div>
    <h3>${slot.name}</h3>
    <p>${slot.tagline}</p>
    <div class="slot-meta"><span>Bonus indicativo</span><strong>${displayChance}</strong></div>
    <div class="slot-meta"><span>Saldo slot</span><strong>${fmt.format(credits)} crediti</strong></div>
    <a class="slot-open" href="${href}" aria-label="${linkAria}">${linkLabel}</a>`;
  card.querySelector('.slot-open').addEventListener('click', (event) => {
    try { localStorage.setItem(ACTIVE_KEY, slot.id); } catch { /* Direct navigation still works without storage. */ }
  });
  return card;
}

document.querySelector('#switch-rule').innerHTML = '<span aria-hidden="true">↗</span> Cambia macchina in qualsiasi momento: i crediti e i giri gratis di ogni slot restano salvati separatamente.';
grid.replaceChildren(...CATALOG.map(renderCard));
const total = CATALOG.reduce((sum, slot) => {
  const value = Number(readSave(slot).credits);
  return sum + (Number.isFinite(value) && value >= 0 ? value : 10000);
}, 0);
document.querySelector('#wallet-total').textContent = fmt.format(total);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

/* The harbour tabs: shipyard, bestiary and trophies. */
import { UPGRADES, ACHIEVEMENTS } from '../data/meta.js';
import { ENEMIES, ENEMY_TYPES } from '../data/islands.js';
import { buyUpgrade, upgradeCost, checkAchievements } from '../meta/save.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};
let shipKey = '';
const portraits = () => import('../render/portraits.js');

export function renderShipyard(root, save, t, changed) {
  const owned = UPGRADES.filter(u => save.upgrades[u.id]).map(u => u.id);
  const img = root.querySelector('img');
  if (shipKey !== owned.join()) {
    shipKey = owned.join();
    portraits().then(m => m.shipPortrait(owned)).then(url => { img.src = url; }).catch(err => { shipKey = ''; console.warn('ship', err.message); });
  }
  root.querySelector('ul').replaceChildren(...UPGRADES.map(u => {
    const level = save.upgrades[u.id] || 0, cost = upgradeCost(save, u);
    const li = el('li');
    const info = el('div');
    info.append(el('b', '', t(`upgrades.${u.id}.name`)), el('small', '', t(`upgrades.${u.id}.desc`)),
      el('span', 'pips', '●'.repeat(level) + '○'.repeat(u.max - level)));
    const b = el('button', 'buy', cost ? `${cost} 🪙` : t('maxed'));
    b.type = 'button';
    b.dataset.id = u.id;
    b.disabled = !cost || save.doubloons < cost;
    b.setAttribute('aria-label', `${t('buy')}: ${t(`upgrades.${u.id}.name`)} ${cost || ''}`);
    b.onclick = () => {
      if (!buyUpgrade(save, u.id)) return;
      checkAchievements(save);
      changed();
    };
    li.append(el('span', 'ico', u.icon), info, b);
    return li;
  }));
}

export function renderBestiary(root, save, t) {
  root.replaceChildren(...ENEMY_TYPES.map(type => {
    const n = save.bestiary[type] || 0, boss = !!ENEMIES[type].boss;
    const card = el('figure', `${n ? '' : 'unseen'}${boss ? ' boss' : ''}`);
    const img = el('img');
    img.alt = '';
    portraits().then(m => m.creaturePortrait(type, boss)).then(url => { if (url) img.src = url; }).catch(err => console.warn('portrait', err.message));
    const name = n ? t(boss ? `bosses.${type}` : `enemies.${type}`) : t('unknown');
    card.append(img, el('figcaption', '', name), el('small', '', n ? t('defeated', { n }) : t('unseen')));
    return card;
  }));
}

export function renderTrophies(root, save, t) {
  root.replaceChildren(...ACHIEVEMENTS.map(a => {
    const got = !!save.achievements[a.id];
    const li = el('li', got ? 'got' : '');
    const info = el('div');
    info.append(el('b', '', t(`achievements.${a.id}.name`)), el('small', '', t(`achievements.${a.id}.desc`)));
    li.append(el('span', 'ico', a.icon), info, el('span', 'prize', got ? `✔ ${t('earned')}` : `+${a.reward} 🪙`));
    return li;
  }));
}

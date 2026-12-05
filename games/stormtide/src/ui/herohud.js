/* The skill buttons and the item shop of a hero, shared by the war and the story. */
import { abilityState } from '../sim/abilities.js';
import { buyItem } from '../moba/sim.js';
import { ITEMS, SLOTS } from '../moba/data.js';

export function createHeroHud({ $, t, input, abilityIcon, sound }) {
  let shopKey = '';

  function build(hero, crew) {
    $('abilities').replaceChildren(...hero.ctx.abilities.slice(0, 3).map((a, i) => {
      const b = document.createElement('button'), img = document.createElement('img');
      b.type = 'button';
      b.className = 'ability';
      img.alt = '';
      abilityIcon(a.def.id, img);
      b.append(img, document.createElement('i'), document.createElement('b'), document.createElement('small'));
      b.setAttribute('aria-label', t(`abilities.${a.def.id}.name`));
      b.addEventListener('pointerdown', ev => { ev.preventDefault(); input.queueCast(i); });
      b.addEventListener('click', ev => { if (ev.detail === 0) input.queueCast(i); });
      return b;
    }));
    $('ult').querySelector('span').textContent = crew.icon;
    $('ult').setAttribute('aria-label', t(`ults.${crew.ult}.name`));
  }

  function update(hero) {
    const ctx = hero.ctx;
    $('lvl').textContent = t('lv', { n: hero.level });
    $('xpbar').firstElementChild.style.width = `${Math.min(100, (hero.xp / hero.xpNext) * 100)}%`;
    $('hpbar').firstElementChild.style.width = `${Math.max(0, (hero.hp / hero.maxHp) * 100)}%`;
    $('manabar').firstElementChild.style.width = `${(ctx.mana / ctx.maxMana) * 100}%`;
    [...$('abilities').children, $('ult')].forEach((b, i) => {
      const a = ctx.abilities[i], state = hero.dead ? 'cooldown' : abilityState(ctx, i);
      b.dataset.state = state;
      const left = state === 'cooldown' && a.cd > 0 ? a.cd / (a.def.cd * ctx.stats.cooldown) : 0;
      const mid = state === 'locked' ? `🔒${a.unlock}` : left > 0 ? String(Math.ceil(a.cd)) : '';
      if (i === 3) {
        b.querySelector('circle').style.strokeDashoffset = String(283 * (state === 'locked' ? 1 : left));
        b.classList.toggle('ready', state === 'ready');
        b.dataset.label = mid;
        return;
      }
      b.children[1].style.setProperty('--cd', left.toFixed(3));
      if (b.children[2].textContent !== mid) b.children[2].textContent = mid;
      const cost = String(a.def.mana);
      if (b.children[3].textContent !== cost) b.children[3].textContent = cost;
    });
    /* a nudge when something can be bought */
    $('shopbtn').classList.toggle('ready', hero.items.length < SLOTS && ITEMS.some(i => i.cost <= hero.gold));
  }

  function renderShop(m, hero, onBuy) {
    const key = `${Math.floor(hero.gold)}|${hero.items.join()}|${t('war.shop')}`;
    if (key === shopKey) return;
    shopKey = key;
    $('shop-gold').textContent = `🪙 ${Math.floor(hero.gold)} · ${hero.items.length}/${SLOTS}`;
    $('shop-items').replaceChildren(...ITEMS.map(item => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.item = item.id;
      b.disabled = hero.gold < item.cost || hero.items.length >= SLOTS;
      const owned = hero.items.filter(i => i === item.id).length;
      b.innerHTML = `<span class="ico">${item.icon}</span><b>${t(`war.items.${item.id}.name`)}<small>${owned ? `×${owned}` : ''}</small></b><p>${t(`war.items.${item.id}.desc`)} · 🪙 ${item.cost}</p>`;
      b.onclick = () => {
        if (!buyItem(m, hero, item.id)) return;
        sound('gem');
        onBuy?.();
        update(hero);
        renderShop(m, hero, onBuy);
        $('shop-items').querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
      };
      return b;
    }));
  }

  const resetShop = () => { shopKey = ''; };
  return { build, update, renderShop, resetShop };
}

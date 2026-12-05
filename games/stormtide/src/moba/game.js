/* Runs a Tide War on screen: HUD, shop, announcements, and the frame loop. The menu
   and the pause/end dialogs stay with main.js. */
import { FX } from '../sim/run.js';
import { abilityState } from '../sim/abilities.js';
import { createMatch, step, buyItem, towersLeft, warReward, STEP } from './sim.js';
import { ITEMS, SLOTS } from './data.js';
import { createWarView } from './view.js';

const fmt = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

export function createWar({ $, t, input, quality, settings, sound, music, abilityIcon, onOver }) {
  const view = createWarView($('moba-view'), $('fxc'), quality);
  let m = null, island = 'shoals', acc = 0, bannerT = 0, ended = 0, shopKey = '';
  const war = { shopping: false };

  function banner(text, seconds) {
    $('banner').textContent = text;
    $('banner').hidden = false;
    bannerT = seconds;
  }

  function buildBar() {
    $('abilities').replaceChildren(...m.player.ctx.abilities.slice(0, 3).map((a, i) => {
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
  }

  war.start = ({ crew, difficulty, island: where, auto }) => {
    m = createMatch({ seed: (Math.random() * 2 ** 31) | 0, crew: crew.id, difficulty, auto });
    island = where;
    view.setShake(settings().shake);
    view.setMatch(m, island);
    acc = ended = 0;
    war.shopping = false;
    $('shop').hidden = true;
    buildBar();
    const ult = $('ult');
    ult.querySelector('span').textContent = crew.icon;
    ult.setAttribute('aria-label', t(`ults.${crew.ult}.name`));
    war.resize();
    update();
    banner(t('war.goal'), 4);
  };

  war.resize = () => view.resize(innerWidth, innerHeight);
  war.setPixelRatio = r => { view.setPixelRatio(r); war.resize(); };

  function update() {
    const p = m.player, ctx = p.ctx;
    $('timer').textContent = fmt(m.t);
    $('timer').classList.remove('boss');
    $('kills').textContent = `⚔ ${p.kills}/${p.deaths}/${p.assists}`;
    $('gold').textContent = `🪙 ${Math.floor(p.gold)}`;
    $('lvl').textContent = t('lv', { n: p.level });
    $('xpbar').firstElementChild.style.width = `${Math.min(100, (p.xp / p.xpNext) * 100)}%`;
    $('hpbar').firstElementChild.style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
    $('manabar').firstElementChild.style.width = `${(ctx.mana / ctx.maxMana) * 100}%`;
    $('score-blue').textContent = `🏰 ${towersLeft(m, 0)} · ⚔ ${m.kills[0]}`;
    $('score-red').textContent = `${m.kills[1]} ⚔ · ${towersLeft(m, 1)} 🏰`;
    [...$('abilities').children, $('ult')].forEach((b, i) => {
      const a = ctx.abilities[i], state = p.dead ? 'cooldown' : abilityState(ctx, i);
      b.dataset.state = state;
      const left = state === 'cooldown' && a.cd > 0 ? a.cd / (a.def.cd * ctx.stats.cooldown) : 0;
      if (i === 3) {
        b.querySelector('circle').style.strokeDashoffset = String(283 * (state === 'locked' ? 1 : left));
        b.classList.toggle('ready', state === 'ready');
        const label = state === 'locked' ? `🔒${a.unlock}` : left > 0 ? String(Math.ceil(a.cd)) : '';
        b.dataset.label = label;
        return;
      }
      b.children[1].style.setProperty('--cd', left.toFixed(3));
      const mid = state === 'locked' ? `🔒${a.unlock}` : left > 0 ? String(Math.ceil(a.cd)) : '';
      if (b.children[2].textContent !== mid) b.children[2].textContent = mid;
      const cost = String(a.def.mana);
      if (b.children[3].textContent !== cost) b.children[3].textContent = cost;
    });
    /* a nudge when something can be bought */
    $('shopbtn').classList.toggle('ready', p.items.length < SLOTS && ITEMS.some(i => i.cost <= p.gold));
  }

  function renderShop() {
    const p = m.player;
    const key = `${Math.floor(p.gold)}|${p.items.join()}|${t('war.shop')}`;
    if (key === shopKey) return;
    shopKey = key;
    $('shop-gold').textContent = `🪙 ${Math.floor(p.gold)} · ${p.items.length}/${SLOTS}`;
    $('shop-items').replaceChildren(...ITEMS.map(item => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.item = item.id;
      b.disabled = p.gold < item.cost || p.items.length >= SLOTS;
      const owned = p.items.filter(i => i === item.id).length;
      b.innerHTML = `<span class="ico">${item.icon}</span><b>${t(`war.items.${item.id}.name`)}<small>${owned ? `×${owned}` : ''}</small></b><p>${t(`war.items.${item.id}.desc`)} · 🪙 ${item.cost}</p>`;
      b.onclick = () => {
        if (!buyItem(m, p, item.id)) return;
        sound('gem');
        update();
        renderShop();
        $('shop-items').querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
      };
      return b;
    }));
  }

  war.openShop = on => {
    if (!m || m.over) return;
    war.shopping = on;
    $('shop').hidden = !on;
    input.reset();
    if (on) { shopKey = ''; renderShop(); $('shop-close').focus(); }
  };

  war.items = () => m.player.items.map(id => [ITEMS.find(i => i.id === id).icon, t(`war.items.${id}.name`)]);

  war.summary = () => {
    const p = m.player;
    return { won: m.winner === 0, t: m.t, kills: p.kills, deaths: p.deaths, assists: p.assists, level: p.level, reward: warReward(m) };
  };

  /* `playing` is false while paused or on the end screen: the picture stays, time stops */
  war.frame = (dt, time, playing) => {
    if (!m) return;
    const live = playing && !war.shopping && !m.over;
    if (live) {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 6 && !m.over) {
        const inp = m.auto ? null : input.read();
        step(m, inp && { x: inp.x, y: inp.y, cast: inp.cast | (inp.ult ? 8 : 0) });
        acc -= STEP; n++;
      }
      if (acc > STEP) acc = 0;
      for (const f of m.fx) {
        if (f.type !== FX.warn) continue;
        banner(t(f.a === 0 ? 'war.lostTower' : 'war.gotTower'), 2.4);
      }
      music(island, false);
    }
    const moving = playing && !war.shopping ? dt : 0;
    view.read(m, sound, settings().numbers);
    view.render(m, moving, time);
    if (playing) {
      const size = Math.round(Math.min(150, Math.max(92, Math.min(innerWidth, innerHeight) * 0.28)));
      view.draw(m, moving, { x: 8, y: 84, size });
      update();
      if (m.player.dead) banner(t('war.respawn', { n: Math.ceil(m.player.respawn) }), 0.1);
      else if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').hidden = true; }
    }
    if (m.over && playing) {
      ended += dt;
      if (ended > 1.6) onOver();
    }
  };

  war.stop = () => {
    m = null;
    war.shopping = false;
    $('shop').hidden = true;
    view.clear();
  };

  Object.defineProperty(war, 'match', { get: () => m });
  return war;
}

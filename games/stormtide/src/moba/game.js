/* Runs a Tide War on screen: HUD, shop, announcements, and the frame loop. The menu
   and the pause/end dialogs stay with main.js. */
import { FX } from '../sim/run.js';
import { createHeroHud } from '../ui/herohud.js';
import { createMatch, step, towersLeft, warReward, STEP } from './sim.js';
import { ITEMS } from './data.js';
import { createWarView } from './view.js';

const fmt = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

export function createWar({ $, t, input, quality, settings, sound, music, abilityIcon, onOver }) {
  const view = createWarView($('moba-view'), $('fxc'), quality);
  let m = null, island = 'shoals', acc = 0, bannerT = 0, ended = 0;
  const hud = createHeroHud({ $, t, input, abilityIcon, sound });
  const war = { shopping: false };

  function banner(text, seconds) {
    $('banner').textContent = text;
    $('banner').hidden = false;
    bannerT = seconds;
  }

  war.start = ({ crew, difficulty, island: where, auto }) => {
    m = createMatch({ seed: (Math.random() * 2 ** 31) | 0, crew: crew.id, difficulty, auto });
    island = where;
    view.setShake(settings().shake);
    view.setMatch(m, island);
    acc = ended = 0;
    war.shopping = false;
    $('shop').hidden = true;
    hud.build(m.player, crew);
    war.resize();
    update();
    banner(t('war.goal'), 4);
  };

  war.resize = () => view.resize(innerWidth, innerHeight);
  war.setPixelRatio = r => { view.setPixelRatio(r); war.resize(); };

  function update() {
    const p = m.player;
    $('timer').textContent = fmt(m.t);
    $('timer').classList.remove('boss');
    $('kills').textContent = `⚔ ${p.kills}/${p.deaths}/${p.assists}`;
    $('gold').textContent = `🪙 ${Math.floor(p.gold)}`;
    $('score-blue').textContent = `🏰 ${towersLeft(m, 0)} · ⚔ ${m.kills[0]}`;
    $('score-red').textContent = `${m.kills[1]} ⚔ · ${towersLeft(m, 1)} 🏰`;
    hud.update(p);
  }

  war.openShop = on => {
    if (!m || m.over) return;
    war.shopping = on;
    $('shop').hidden = !on;
    input.reset();
    if (on) { hud.resetShop(); hud.renderShop(m, m.player, update); $('shop-close').focus(); }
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

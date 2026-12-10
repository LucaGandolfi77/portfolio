// Harbour menu (ship choice, upgrades, settings) and the post-battle summary.
import { SHIP_CLASSES } from '../sim/data.ts';
import type { ShipClassId } from '../sim/data.ts';
import { buyUpgrade, MAX_LEVEL, storeSave, upgradeCost, UPGRADES, upgradedClass } from '../sim/progress.ts';
import type { KeyValueStore, Save } from '../sim/progress.ts';
import { i18n, t, STRINGS } from '../i18n.ts';
import { $, setText } from './dom.ts';

export type ScreenName = 'loading' | 'menu' | 'battle' | 'pause' | 'results';

export function showScreen(name: ScreenName): void {
  document.body.dataset.screen = name;
}

export interface Summary {
  outcome: 'victory' | 'defeat' | 'draw';
  damage: number;
  sunk: number;
  blue: number;
  red: number;
  coins: number;
}

export function showResults(r: Summary, save: Save): void {
  const title = $('result-title');
  title.textContent = t(r.outcome);
  title.className = r.outcome;
  setText($('result-damage'), String(Math.round(r.damage)));
  setText($('result-sunk'), String(r.sunk));
  setText($('result-fleet'), `${r.blue} – ${r.red}`);
  setText($('result-coins'), `+${r.coins}`);
  setText($('result-total'), String(save.coins));
  showScreen('results');
}

export interface MenuHooks {
  save: Save;
  store: KeyValueStore | null;
  changed(): void;
  click(): void;
}

export function bindMenu(hooks: MenuHooks): () => void {
  const { save, store } = hooks;
  const persist = () => {
    storeSave(store, save);
    render();
    hooks.changed();
  };

  function ships(): void {
    const list = $('ship-list');
    list.replaceChildren(...(Object.keys(SHIP_CLASSES) as ShipClassId[]).map((id) => {
      const c = upgradedClass(id, save.upgrades);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ship-card';
      button.dataset.ship = id;
      button.setAttribute('aria-pressed', String(save.ship === id));
      const bar = (label: string, value: number) => `<span class="stat"><em>${label}</em><i><b style="width:${Math.round(Math.min(1, value) * 100)}%"></b></i></span>`;
      button.innerHTML = `<strong>${t(id)} <small>${c.name}</small></strong><span class="desc">${t(`${id}Desc`)}</span>`
        + bar(t('hp'), c.hp / 2700) + bar(t('speed'), c.maxSpeed / 26) + bar(t('turn'), c.turnRate / 0.48)
        + bar(t('gun'), c.gunDamage / 96);
      button.addEventListener('click', () => {
        hooks.click();
        save.ship = id;
        persist();
      });
      return button;
    }));
  }

  function upgrades(): void {
    const list = $('upgrade-list');
    list.replaceChildren(...UPGRADES.map((id) => {
      const level = save.upgrades[id];
      const maxed = level >= MAX_LEVEL;
      const row = document.createElement('div');
      row.className = 'upgrade';
      const info = document.createElement('span');
      info.innerHTML = `<strong>${t(`upgrade.${id}`)}</strong><small>${t(`upgradeDesc.${id}`)} · ${t('level')} ${level}/${MAX_LEVEL}</small>`;
      const buy = document.createElement('button');
      buy.type = 'button';
      buy.dataset.upgrade = id;
      buy.textContent = maxed ? t('max') : `⬤ ${upgradeCost(level)}`;
      buy.disabled = maxed || save.coins < upgradeCost(level);
      buy.addEventListener('click', () => {
        hooks.click();
        if (buyUpgrade(save, id)) persist();
      });
      row.append(info, buy);
      return row;
    }));
  }

  function render(): void {
    document.documentElement.lang = i18n.getLang();
    i18n.apply(document);
    document.querySelectorAll<HTMLElement>('[data-i18n-label]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nLabel!)));
    $('help-list').replaceChildren(...STRINGS[i18n.getLang()].help.map((line) => {
      const li = document.createElement('li');
      li.textContent = line;
      return li;
    }));
    ships();
    upgrades();
    document.querySelectorAll<HTMLElement>('.coin-total').forEach((el) => { el.textContent = String(save.coins); });
    setText($('sound-toggle'), t(save.sound ? 'soundOn' : 'soundOff'));
    setText($('haptics-toggle'), t(save.haptics ? 'hapticsOn' : 'hapticsOff'));
  }

  $('sound-toggle').addEventListener('click', () => { save.sound = !save.sound; persist(); hooks.click(); });
  $('haptics-toggle').addEventListener('click', () => { save.haptics = !save.haptics; persist(); hooks.click(); });
  $('lang-toggle').addEventListener('click', () => {
    i18n.setLang(i18n.getLang() === 'it' ? 'en' : 'it');
    render();
  });
  document.querySelectorAll<HTMLElement>('[data-panel]').forEach((b) => b.addEventListener('click', () => {
    hooks.click();
    $('menu').dataset.panel = b.dataset.panel;
  }));
  i18n.onChange(render);
  render();
  return render;
}

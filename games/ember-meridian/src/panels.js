/**
 * The command deck: what each panel shows, and what its buttons do. No DOM here: panels are
 * strings and every button carries `data-do="command:argument"`, so both can be tested in Node.
 */
import {
  AMMO, AUCTION_ITEMS, BOOSTERS, DRONE_DEF, DRONE_DESIGNS, DRONE_FORMATIONS, ENGINES, GALAXY_GATES,
  LASERS, LAUNCHER_ROCKETS, MAPS, PET_GEARS, PILOT_SKILLS, QUESTS, ROCKETS, SHIELDS, SHIPS, SHIP_SKINS,
  SKYLAB, STARMAP_LAYOUT, UPGRADE_COSTS, factionName, FACTIONS, gateShort, itemName, mapCode,
} from './data.js';
import { getLang, t } from './i18n.js';
import { icon } from './icons.js';
import { MODS, modSlots } from './mods.js';

export const JUMP_COST = 50;

/** Six tabs; the ones that hold more than one subject split it into sections. */
export const SECTIONS = {
  hangar: ['ship', 'fleet', 'gear', 'drones'],
  shop: ['ammo', 'boosters', 'auction'],
  starmap: [],
  growth: ['tech', 'pilot', 'kite', 'orbital', 'clan'],
  missions: ['quests', 'crucibles', 'events'],
  system: [],
};

export const deckView = () => ({
  tab: 'hangar',
  section: Object.fromEntries(Object.entries(SECTIONS).map(([tab, list]) => [tab, list[0]])),
  sector: null, // picked on the map
  sure: false, // first press on "erase pilot"
});

const esc = (x) => String(x).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => n.toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-US');
const own = (o, key = 'name') => (getLang() === 'it' ? o[`${key}It`] : o[`${key}En`]) ?? o[key];
const pct = (x) => Math.round(x * 100);
const CUR = { credits: 'CR', uridium: 'LUM' };
const grid = (cards) => `<div class="grid-cards">${cards.join('')}</div>`;

function button(label, command, { off = false, on = false, plain = false } = {}) {
  return `<button class="mini-btn ${on ? 'active' : plain ? '' : 'accent'}" data-do="${command}"${off ? ' disabled' : ''}>${label}</button>`;
}

/** A button with its price. When it cannot be pressed, the line below says why. */
export function buyButton(engine, { command, costs, level = 0, label = t('buy'), why = '' }) {
  const s = engine.state;
  const price = costs.map(([n, cur]) => (n ? `${num(n)} ${CUR[cur]}` : t('free'))).join(' + ');
  const short = costs.find(([n, cur]) => !engine.canAfford(n, cur));
  const reason = why || (s.level < level ? t('atLevel', { n: level })
    : short ? t('missing', { n: num(Math.ceil(short[0] - s[short[1]])), cur: CUR[short[1]] }) : '');
  return `${button(price ? `${label} · ${price}` : label, command, { off: !!reason })}${reason ? `<small class="why">${reason}</small>` : ''}`;
}

/** Things you own one of and wear one of: formations, drone designs, paint, ships. */
function wearButton(engine, command, item, owned, worn, extra = {}) {
  if (worn) return button(t('equipped'), command, { on: true });
  if (owned) return button(t('equip'), command);
  return buyButton(engine, { command, costs: [[item.cost, item.cur || 'uridium']], ...extra });
}

const card = (title, lines, actions = '', cls = '') => `<div class="item-card ${cls}"><strong>${title}</strong>${lines.filter(Boolean).map((x) => `<p>${x}</p>`).join('')}${actions}</div>`;
const meter = (value, max) => `<div class="progress-bar"><div class="progress-fill" style="width:${Math.min(100, Math.round((value / max) * 100))}%"></div></div>`;

// --- Hangar ---

const freeSlots = (engine) => {
  const cfg = engine.state.configs[engine.state.activeConfig];
  const ship = engine.getShipDef();
  return { lasers: ship.laserSlots - cfg.lasers.length, gens: ship.genSlots - cfg.shields.length - cfg.engines.length };
};

function fittedPieces(engine) {
  const cfg = engine.state.configs[engine.state.activeConfig];
  const pills = (kind) => cfg[kind].map((id, i) => `<button class="slot-pill" data-do="unequip:${kind}:${i}" aria-label="${t('remove')}: ${itemName(id)}">${itemName(id)} ✕</button>`).join('');
  const free = freeSlots(engine);
  return `<div class="slot-pills">${pills('lasers')}${pills('shields')}${pills('engines')}</div>
    <p class="muted">${t('freeSlots', { l: free.lasers, g: free.gens })} · ${t('tapToRemove')}</p>`;
}

function modulePanel(engine) {
  const s = engine.state;
  const slots = modSlots(s.level);
  const owned = Object.values(MODS).filter((x) => s.mods.owned[x.id]);
  return `<section class="module-panel"><strong>${t('modules')}</strong>
    <p class="muted">${t('modulesHint', { used: s.mods.fit.length, n: slots })}${slots < 2 ? ` ${t('modSlot2')}` : ''}</p>
    ${owned.length ? grid(owned.map((x) => {
      const rank = s.mods.owned[x.id];
      const on = s.mods.fit.includes(x.id);
      return `<div class="item-card module-card${on ? ' on' : ''}" style="--mod:${x.color}">
        <strong>${icon(x.id)} ${x.name}</strong><small>${t('rank', { n: rank })}</small>
        <p>${(getLang() === 'it' ? x.it : x.en).replace('{v}', x.val[rank - 1])}</p>
        <button class="mini-btn ${on ? 'active' : 'accent'}" data-do="module:${x.id}" aria-pressed="${on}">${on ? t('remove') : t('equip')}</button>
      </div>`;
    })) : `<p class="muted">${t('modNone')}</p>`}</section>`;
}

function shipPanel(engine) {
  const s = engine.state;
  const st = engine.getComputedStats();
  const ship = engine.getShipDef();
  const other = s.activeConfig === 1 ? 2 : 1;
  const mine = SHIPS.filter((sh) => s.ownedShips.includes(sh.id));
  const strip = mine.length < 2 ? '' : `<div class="ship-strip">${mine.map((sh) => `<button class="ship-pick${sh.id === s.shipId ? ' active' : ''}" data-do="ship:${sh.id}" aria-pressed="${sh.id === s.shipId}"><img src="./assets/ui/ships/${sh.id}.png" alt="">${sh.name}</button>`).join('')}</div>`;
  const showcase = `${strip}<div class="item-card hangar-showcase">
      <div id="turntableHost" class="turntable-host"></div>
      <div class="ship-sheet">
        <div class="row-between"><strong>${ship.name} · ${t('setup', { n: s.activeConfig })}</strong>${button(t('useConfig', { n: other }), `config:${other}`)}</div>
        <p>${icon('ability')} ${t('act_ability')}: ${ship.activeName}</p>
        <div class="stat-tiles">${[['heart', 'hull', st.maxHp], ['shield', 'maxShield', st.maxShield], ['boost', 'speed', st.speed], ['attack', 'dps', st.baseLaserDmg]]
    .map(([ico, name, n]) => `<div class="stat">${icon(ico)}<small>${t(name)}</small><b>${num(n)}</b></div>`).join('')}</div>
        ${fittedPieces(engine)}
        ${button(t('toGear'), 'section:gear')}
      </div>
    </div>`;
  // A module waiting for a free slot is the thing to do now, so it comes first
  const waiting = s.mods.fit.length < modSlots(s.level) && Object.keys(s.mods.owned).some((id) => !s.mods.fit.includes(id));
  return waiting ? modulePanel(engine) + showcase : showcase + modulePanel(engine);
}

function fleetPanel(engine) {
  const s = engine.state;
  return grid(SHIPS.map((sh) => `<div class="item-card">
      <img class="ship-portrait-3d" src="./assets/ui/ships/${sh.id}.png" alt="" loading="lazy">
      <strong>${sh.name}</strong><p>${own(sh, 'desc')}</p>
      <p>${t('shipLine', { hp: num(sh.hp), speed: sh.speed, l: sh.laserSlots, g: sh.genSlots })}</p>
      ${wearButton(engine, `ship:${sh.id}`, sh, s.ownedShips.includes(sh.id), s.shipId === sh.id, { level: sh.level })}
    </div>`));
}

function gearPanel(engine) {
  const s = engine.state;
  const cfg = s.configs[s.activeConfig];
  const room = freeSlots(engine);
  const shelf = (kind, list) => `<strong>${t(kind)}</strong>${grid(list.map((item) => {
    const have = s.inventory[kind][item.id] || 0;
    const free = have - cfg[kind].filter((id) => id === item.id).length;
    const full = (kind === 'lasers' ? room.lasers : room.gens) <= 0;
    const fit = free > 0 ? button(t('equip'), `equip:${kind}:${item.id}`, { off: full }) + (full ? `<small class="why">${t('slotsFull')}</small>` : '') : '';
    return card(item.name, [t(`gear_${kind}`, { ...item, rate: item.rate && num(item.rate) }), t('ownedFree', { n: have, free })],
      fit + buyButton(engine, { command: `gear:${kind}:${item.id}`, costs: [[item.cost, item.cur]] }));
  }))}`;
  return `<div class="item-card"><strong>${engine.getShipDef().name} · ${t('setup', { n: s.activeConfig })}</strong>${fittedPieces(engine)}</div>
    ${shelf('lasers', LASERS)}${shelf('shields', SHIELDS)}${shelf('engines', ENGINES)}`;
}

function dronesPanel(engine) {
  const s = engine.state;
  const full = s.drones >= DRONE_DEF.max;
  const drone = card(t('dronesCount', { n: s.drones }), [t('droneLine', { n: Math.round(DRONE_DEF.dmg * 0.6) })],
    buyButton(engine, { command: 'drone', costs: full ? [] : [[DRONE_DEF.baseCost * (s.drones + 1), DRONE_DEF.cur]], why: full ? t('max') : '' }));
  return `${drone}
    <strong>${t('formations')}</strong>${grid(Object.values(DRONE_FORMATIONS).map((f) => card(own(f), [t('multLine3', { d: pct(f.dmgMult), s: pct(f.shdMult), v: pct(f.spdMult) })],
    wearButton(engine, `formation:${f.id}`, f, s.ownedFormations.includes(f.id), s.droneFormation === f.id))))}
    <strong>${t('droneDesign')}</strong>${grid(Object.values(DRONE_DESIGNS).map((d) => card(d.name, [t('multLine', { d: pct(d.dmgMult), s: pct(d.shdMult) })],
    wearButton(engine, `design:${d.id}`, d, s.ownedDroneDesigns.includes(d.id), s.droneDesign === d.id))))}
    <strong>${t('skins')}</strong>${grid(Object.values(SHIP_SKINS).map((k) => card(
    `<i class="swatch" style="background:linear-gradient(135deg, ${k.primary || '#cbd5e1'} 50%, ${k.accent || '#38bdf8'} 50%)"></i>${k.name}`, [],
    wearButton(engine, `skin:${k.id}`, k, s.ownedSkins.includes(k.id), s.skinId === k.id))))}`;
}

// --- Shop ---

export const ammoNote = (a) => (a.leech ? t('ammoLeech') : `${t('ammoLine', { n: a.mult })}${a.cd ? `, ${t('ammoCd', { n: a.cd })}` : ''}`);

function ammoPanel(engine) {
  const s = engine.state;
  const pack = (command, item, title, line, have, extra = '') => card(`<span style="color:${item.color}">${title}</span>`, [line, t('owned', { n: num(have || 0) })],
    buyButton(engine, { command, costs: [[item.cost, item.cur]], label: `+${item.pack}` }) + extra);
  return `${grid(AMMO.map((a) => pack(`ammo:${a.id}`, a, a.name, ammoNote(a), s.ammo[a.id])))}
    <strong>${t('rockets')}</strong>${grid(Object.values(ROCKETS).map((r) => pack(`rocket:${r.id}`, r, r.name, t('rocketLine', { n: num(r.dmg) }), s.rockets[r.id])))}
    <strong>${t('volleyRockets')}</strong>${grid(Object.values(LAUNCHER_ROCKETS).map((r) => pack(`volley:${r.id}`, r, r.name.split(' (')[0],
    [t('launcherLine', { n: num(r.dmg) }), r.shieldDrain && t('launcherDrain', { n: num(r.shieldDrain) })].filter(Boolean).join(', '), s.launcherAmmo[r.id],
    button(s.launcherId === r.id ? t('equipped') : t('equip'), `useVolley:${r.id}`, { on: s.launcherId === r.id }))))}`;
}

const boostersPanel = (engine) => grid(BOOSTERS.map((b) => card(`<span style="color:${b.color}">${own(b)}</span>`, [engine.hasBooster(b.id) ? t('active') : t('hour')],
  buyButton(engine, { command: `booster:${b.id}`, costs: [[b.uridium, 'uridium']] }))));

function auctionPanel(engine) {
  const a = engine.state.auction;
  return `<p class="muted">${t('closesIn', { n: Math.ceil(a.timeLeft) })}</p>${grid(AUCTION_ITEMS.map((it) => {
    const rec = a.bids[it.id];
    const next = rec.amount + 25000;
    return card(it.name, [t('topBid', { n: num(rec.amount), who: esc(rec.bidder) })], rec.isPlayer
      ? button(t('leading'), `bid:${it.id}`, { on: true, off: true })
      : buyButton(engine, { command: `bid:${it.id}`, costs: [[next, 'credits']], label: t('bid') }));
  }))}`;
}

// --- Star map ---

function sectorColor(m) {
  if (m.tier === 'blacklight') return '#22d3ee';
  if (m.tier === 'pirate') return '#f43f5e';
  if (m.tier === 'battle') return m.id === '4-5' ? '#facc15' : '#fb923c';
  if (m.leviathan) return '#e879f9';
  if (m.dreadnought) return '#facc15';
  return FACTIONS[m.faction]?.color || { 'B-1': '#bae6fd', 'CG-1': '#f472b6' }[m.id] || '#c084fc';
}

/** The portal route a pilot of this level can fly, or null. */
export function routeTo(engine, id) {
  const s = engine.state;
  if (s.mapId === id || s.level < MAPS[id].reqLevel) return null;
  const route = engine.findMapRoute(s.mapId, id, s.level);
  const linked = route.every((x, i) => !i || MAPS[route[i - 1]].portals?.some((pt) => pt.to === x));
  return linked && route.length > 1 ? route : null;
}

function mapPanel(engine, view) {
  const s = engine.state;
  const ids = Object.keys(STARMAP_LAYOUT).filter((id) => MAPS[id]);
  const at = (id) => STARMAP_LAYOUT[id];
  const picked = MAPS[view.sector] ? view.sector : s.mapId;
  const route = routeTo(engine, picked);
  const seen = new Set();
  const lines = [];
  const line = (a, b, cls) => `<line class="${cls}" x1="${at(a).x}" y1="${at(a).y}" x2="${at(b).x}" y2="${at(b).y}"/>`;
  for (const id of ids) for (const pt of MAPS[id].portals || []) {
    const key = [id, pt.to].sort().join('--');
    if (!at(pt.to) || seen.has(key)) continue;
    seen.add(key);
    lines.push(line(id, pt.to, 'lane'));
  }
  (route || []).forEach((id, i) => { if (i && at(route[i - 1]) && at(id)) lines.push(line(route[i - 1], id, 'lane on')); });
  const nodes = ids.map((id) => {
    const m = MAPS[id];
    const { x, y } = at(id);
    const here = s.mapId === id;
    const locked = s.level < m.reqLevel;
    return `<g class="starmap-node${id === picked ? ' picked' : ''}${locked ? ' locked' : ''}" data-do="sector:${id}" data-sector="${id}" role="button" tabindex="0" aria-label="${esc(m.name)}" style="--c:${sectorColor(m)}">
      <circle class="node-hit" cx="${x}" cy="${y}" r="19"/>
      ${here ? `<circle class="node-here" cx="${x}" cy="${y}" r="20"/>` : ''}
      <circle class="node-core" cx="${x}" cy="${y}" r="14"/>
      <text class="node-code" x="${x}" y="${y + 3.5}">${mapCode(id)}</text>
      <text class="node-sub" x="${x}" y="${y + 24}">${here ? t('youAreHere') : locked ? `${t('level')} ${m.reqLevel}` : ''}</text>
    </g>`;
  }).join('');
  const heads = [[102, 'mapHome'], [380, 'mapBattle'], [688, 'mapUpper']].map(([x, k]) => `<text class="map-head" x="${x}" y="12">${t(k)}</text>`).join('');
  return `<div class="starmap-svg-wrap"><svg class="starmap-svg" viewBox="0 0 840 420" xmlns="http://www.w3.org/2000/svg">${heads}${lines.join('')}${nodes}</svg></div>${sectorCard(engine, picked, route)}`;
}

function sectorCard(engine, id, route) {
  const s = engine.state;
  const m = MAPS[id];
  const here = s.mapId === id;
  const locked = s.level < m.reqLevel;
  const zone = m.hasSafeZone ? 'zoneSafe' : m.palladiumField ? 'zoneHalcite' : 'zonePvp';
  const owner = FACTIONS[m.faction]?.full;
  let actions = '';
  if (here) actions = `<p class="muted">${t('youAreHere')} · ${t('mapHint')}</p>`;
  else if (locked) actions = `<small class="why">${t('atLevel', { n: m.reqLevel })}</small>`;
  else {
    actions = `<div class="sector-go">${button(route ? t('flyFree', { n: route.length - 1 }) : t('noRoute'), `fly:${id}`, { off: !route })}
      ${buyButton(engine, { command: `jump:${id}`, costs: [[JUMP_COST, 'uridium']], label: t('jumpNow') })}</div>`;
  }
  return `<div class="item-card sector-card" style="--c:${sectorColor(m)}"><strong>${esc(m.name)}</strong>
    <p>${[owner, t('sectorLevel', { n: m.reqLevel }), t(zone)].filter(Boolean).join(' · ')}</p>${actions}</div>`;
}

// --- Growth ---

const techPanel = (engine) => `<p class="muted">${t('techHint')}</p>${grid(Object.entries(UPGRADE_COSTS).map(([k, u]) => {
  const lvl = engine.state.upgrades[k] || 0;
  const top = lvl >= u.max;
  return card(t(`tech_${k}`), [t('techLine', { n: lvl, max: u.max, now: pct(u.bonusPerLvl * lvl), step: pct(u.bonusPerLvl) })], meter(lvl, u.max)
    + buyButton(engine, { command: `tech:${k}`, label: t('upgrade'), costs: top ? [] : [[u.credits * (lvl + 1), 'credits'], [u.uridium * (lvl + 1), 'uridium']], why: top ? t('max') : '' }));
}))}`;

function pilotPanel(engine) {
  const s = engine.state;
  return `<p class="muted">${t('cores')}: ${s.logDisks}</p>${grid(PILOT_SKILLS.map((k) => {
    const lvl = s.skills[k.id] || 0;
    const why = lvl >= k.max ? t('max') : s.logDisks < k.costDisks ? t('missing', { n: k.costDisks - s.logDisks, cur: t('cores') }) : '';
    return card(own(k), [t('skillLevel', { n: lvl, max: k.max })], meter(lvl, k.max)
      + buyButton(engine, { command: `skill:${k.id}`, costs: [], why, label: `${t('upgrade')} · ${k.costDisks} ${t('cores')}` }));
  }))}`;
}

function kitePanel(engine) {
  const { pet } = engine.state;
  if (!pet.owned) return card('Kite', [t('kiteIntro')], buyButton(engine, { command: 'kite', costs: [[5000, 'uridium']] }));
  return card('Kite', [t('kiteLine', { n: pet.level, hp: num(Math.round(pet.hp)), max: num(pet.maxHp) }), pet.respawnTimer > 0 && t('kiteBack', { n: Math.ceil(pet.respawnTimer) })])
    + grid(PET_GEARS.map((g) => card(own(g), [own(g, 'desc')], button(pet.gear === g.id ? t('active') : t('activate'), `kiteGear:${g.id}`, { on: pet.gear === g.id }))));
}

const orbitalPanel = (engine) => `<p class="muted">${t('orbitalHint')}</p>${grid(SKYLAB.map((k) => {
  const lvl = engine.state.skylabLevel;
  const done = lvl >= k.level;
  return card(k.name, [t('orbitalLine', { n: k.rate })], done ? `<p class="good">✓ ${t('built')}</p>`
    : buyButton(engine, { command: 'orbital', costs: [[k.cost, 'credits']], level: k.reqLevel, label: t('build'), why: lvl + 1 < k.level ? t('afterPrevious') : '' }));
}))}`;

function clanPanel(engine) {
  const { cbs } = engine.state;
  if (!cbs.built) return card(t('sec_clan'), [t('clanIntro')], buyButton(engine, { command: 'clan', costs: [[100000, 'credits']], label: t('build') }));
  return card(`${t('sec_clan')} · ${factionName(cbs.faction)}`, [t('clanIntro')])
    + grid(Object.entries(cbs.modules).map(([mod, lvl]) => card(t(`clan_${mod}`), [t('clanLevel', { n: lvl })], meter(lvl, 5)
      + buyButton(engine, { command: `clanModule:${mod}`, costs: lvl >= 5 ? [] : [[35000 * lvl, 'credits']], label: t('upgrade'), why: lvl >= 5 ? t('max') : '' }))));
}

// --- Missions ---

function questsPanel(engine) {
  const s = engine.state;
  const open = (q) => !s.questsDone[q.id];
  return `<p class="muted">${t('questsLeft')}</p>${grid([...QUESTS.filter(open), ...QUESTS.filter((q) => !open(q))].map((q) => {
    const n = Math.min(q.goal, q.type === 'kill' ? (s.questProgress.kill[q.target] || 0) : (s.questProgress[q.type] || 0));
    return card(own(q, 'title'), [`+${num(q.reward.credits)} CR · +${num(q.reward.uridium)} LUM · +${num(q.reward.xp)} XP`],
      open(q) ? `${meter(n, q.goal)}<small class="muted">${n} / ${q.goal}</small>` : `<p class="good">✓ ${t('questDoneTag')}</p>`);
  }))}`;
}

function cruciblesPanel(engine) {
  const s = engine.state;
  const gm = s.gateMaterializer;
  const g = GALAXY_GATES[gm.selectedGate] || GALAXY_GATES.alpha;
  const parts = gm.parts[g.id] || 0;
  const ready = gm.built[g.id] || 0;
  const broke = s.extraEnergy <= 0 && !engine.canAfford(100, 'uridium');
  const trade = Math.floor((s.palladium || 0) / 15);
  const perks = [t('crucibleReward', { scale: g.scale, lum: num(g.rewardUri), cores: g.disks }), g.unlockDesign && t('crucibleUnlocks', { name: itemName(g.unlockDesign) })].filter(Boolean).join(' ');
  return `<div class="gate-machine">
      <p class="muted">${t('crucibleIntro')}</p>
      <div class="gate-selector">${Object.values(GALAXY_GATES).map((x) => button(`${gateShort(x)}${gm.built[x.id] ? ' ✓' : ''}`, `crucible:${x.id}`, { on: x.id === g.id, plain: true })).join('')}</div>
      <div class="row-between"><strong style="color:${g.color}">${g.name}</strong>${ready ? `<span class="badge">${t('ready', { n: ready })}</span>` : ''}</div>
      ${meter(parts, g.parts)}
      <p class="muted">${t('partsOf', { n: parts, max: g.parts })}${gm.multiplier > 1 ? ` · ${t('partsBonus', { n: gm.multiplier })}` : ''}</p>
      <p class="muted">${perks}${g.waveSet === 'kronos' ? ` · ${t('crucibleBoss')}` : ''}</p>
      <div class="spin-actions">${[1, 10, 100].map((n) => button(t('spin', { n }), `spin:${n}`, { off: broke })).join('')}
        ${button(t('enter'), `enter:${g.id}`, { off: !ready, on: !!ready })}</div>
      <small class="why">${broke ? t('spinNeed') : ready ? '' : t('needParts')}</small>
      <p class="muted">${icon('charge')} ${t('charge')}: ${num(s.extraEnergy)}</p>
      ${gm.lastSpins.length ? `<div class="spin-log">${gm.lastSpins.map((x) => `<span class="spin-pill ${x.kind}">${x.label}</span>`).join('')}</div>` : ''}
    </div>
    <div class="item-card"><p>${t('halciteTrade', { n: s.palladium || 0 })}</p>${button(t('trade', { n: trade }), 'halcite', { off: trade < 1 })}</div>`;
}

const eventsPanel = () => grid([
  card(t('spaceball'), [t('spaceballDesc')], button(t('startEvent'), 'event:comet')),
  card(t('jackpotBattle'), [t('jackpotDesc')], button(t('startEvent'), 'event:arena')),
]);

// --- System ---

const systemPanel = (engine, view) => grid([
  card(t('saves'), [t('savesHint')], `${button(t('exportSave'), 'sys:export')}${button(t('importSave'), 'sys:import', { plain: true })}
    <button class="mini-btn danger" data-do="sys:reset">${t(view.sure ? 'resetSure' : 'resetSave')}</button>`),
  card(t('redeemCode'), [], `<input id="redeemInput" class="code-input" type="text" aria-label="${t('redeemCode')}" placeholder="${t('codePlaceholder')}">${button(t('redeemBtn'), 'sys:redeem')}`),
  card(t('diagnostics'), [], button(t('runTests'), 'sys:test', { plain: true })),
]);

const PANELS = {
  ship: shipPanel, fleet: fleetPanel, gear: gearPanel, drones: dronesPanel,
  ammo: ammoPanel, boosters: boostersPanel, auction: auctionPanel,
  starmap: mapPanel,
  tech: techPanel, pilot: pilotPanel, kite: kitePanel, orbital: orbitalPanel, clan: clanPanel,
  quests: questsPanel, crucibles: cruciblesPanel, events: eventsPanel,
  system: systemPanel,
};

/** The chips of the current tab, then the chosen section. */
export function renderPanel(engine, view) {
  const list = SECTIONS[view.tab];
  const section = view.section[view.tab];
  const chips = list.length ? `<nav class="sections">${list.map((id) => `<button class="chip${id === section ? ' active' : ''}" data-do="section:${id}"${id === section ? ' aria-current="true"' : ''}>${t(`sec_${id}`)}</button>`).join('')}</nav>` : '';
  return chips + PANELS[section || view.tab](engine, view);
}

/** What each button does. Commands that leave the deck return 'close'. */
const leave = (ok) => (ok ? 'close' : false);
const COMMANDS = {
  section: (e, [id], view) => { view.section[view.tab] = id; },
  sector: (e, [id], view) => { view.sector = id; },
  config: (e, [n]) => e.switchConfig(Number(n)),
  module: (e, [id]) => e.toggleModule(id),
  ship: (e, [id]) => e.buyShip(id),
  formation: (e, [id]) => e.buyFormation(id),
  design: (e, [id]) => e.buyDroneDesign(id),
  skin: (e, [id]) => e.buySkin(id),
  drone: (e) => e.buyDrone(),
  gear: (e, [kind, id]) => e.buyEquipment(kind, id),
  equip: (e, [kind, id]) => e.equipSlot(kind, id),
  unequip: (e, [kind, i]) => e.unequipSlot(kind, Number(i)),
  ammo: (e, [id]) => e.buyAmmo(id),
  rocket: (e, [id]) => e.buyRocketPack(id),
  volley: (e, [id]) => e.buyLauncherAmmo(id),
  useVolley: (e, [id]) => e.selectLauncherAmmo(id),
  booster: (e, [id]) => e.buyBooster(id),
  bid: (e, [id]) => e.placeAuctionBid(id),
  fly: (e, [id]) => leave(e.setGpsDestination(id)),
  jump: (e, [id]) => leave(e.jumpToMap(id)),
  tech: (e, [id]) => e.upgradeStat(id),
  skill: (e, [id]) => e.upgradeSkill(id),
  kite: (e) => e.buyPet(),
  kiteGear: (e, [id]) => e.setPetGear(id),
  orbital: (e) => e.upgradeSkylab(),
  clan: (e) => e.buildCbs(),
  clanModule: (e, [id]) => e.upgradeCbsModule(id),
  crucible: (e, [id]) => { e.state.gateMaterializer.selectedGate = id; },
  spin: (e, [n]) => e.spinGateMachine(e.state.gateMaterializer.selectedGate, Number(n), true),
  enter: (e, [id]) => leave(e.enterBuiltGate(id)),
  halcite: (e) => e.exchangeHalcite(),
  event: (e, [id]) => leave(id === 'arena' ? e.startJackpot() : e.startCometBall()),
};
export const isCommand = (name) => name in COMMANDS;

/** Runs `command:argument`; `note` is the engine's own message, which the deck would otherwise cover. */
export function runCommand(engine, view, text) {
  const [name, ...args] = text.split(':');
  const before = new Set(engine.toasts);
  view.sure = false;
  const result = COMMANDS[name]?.(engine, args, view);
  const note = engine.toasts.filter((x) => !before.has(x)).at(-1)?.msg || '';
  return { result, close: result === 'close', note };
}

/* App shell: screens, modals, save, and glue between the meta layer and the live match. */

import { t, setLang, getLang, TITLE } from './i18n.js';
import { load, save, wipe } from './meta/save.js';
import { CARDS, CARD_BY_ID, ROLES, MAX_LEVEL } from './data/cards.js';
import { ARENAS, ROAD } from './data/arenas.js';
import { COACH_BY_ID, LEAGUE_TEAMS } from './data/bots.js';
import { resolvePending, arenaIndex, applyMatch, ensureSeason, nextOpponent, draftOffer, chooseDraft, seasonGoalsStatus, claimSeasonGoals, grant } from './meta/progression.js';
import { maxStake, clampStake, oddsFor, ownMatchProbability, canUpgrade, doUpgrade, upgradeCost, xpNeeded, levelCap, deckLevel, STAKE_MIN } from './meta/economy.js';
import { ensureLeague, pick, unpick, advance, standings, roundStakeTotal, teamSide, ROUND_EVERY } from './meta/league.js';
import { startMatch } from './ui/match-view.js';
import { portrait } from './render/portrait.js';
import { Audio } from './audio.js';
import { hashSeed } from './core/rng.js';
import { FEATURES } from './config.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nf = n => Math.round(n).toLocaleString(getLang() === 'it' ? 'it-IT' : 'en-US');
const pct = p => `${Math.round(p * 100)}%`;
const odd = o => o.toFixed(2).replace('.', getLang() === 'it' ? ',' : '.');

const navLang = /^it\b/i.test(navigator.language || '') ? 'it' : 'en';
let S = load(localStorage, navLang);
setLang(S.settings.lang);
const audio = new Audio();
audio.setVolumes(S.settings.sfx, S.settings.music);
let tab = (location.hash || '#play').slice(1);
if (!['play', 'deck', 'league', 'road'].includes(tab)) tab = 'play';
let stake = 0;
const persist = () => save(S, localStorage);

if (!FEATURES.STAKING) S.settings.staking = false;
const seasonReport = ensureSeason(S); ensureLeague(S);
const pendingReport = resolvePending(S); persist();

document.addEventListener('pointerdown', () => audio.init(), { once: false, passive: true });

/* ---------- shell ---------- */
function shell() {
  document.title = TITLE;
  $('[data-title]').textContent = TITLE;
  $('[data-tagline]').textContent = t('tagline');
  document.querySelectorAll('[data-k]').forEach(el => { el.textContent = t(el.dataset.k); });
  $('#hudCoins').textContent = nf(S.coins); $('#hudTrophies').textContent = nf(S.trophies);
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  document.body.classList.toggle('reduce-motion', !!S.settings.reduceMotion);
}

function render() {
  shell();
  const el = $('#screen');
  el.innerHTML = tab === 'deck' ? deckScreen() : tab === 'league' ? leagueScreen() : tab === 'road' ? roadScreen() : playScreen();
  bind(el);
}

document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; history.replaceState(null, '', '#' + tab); audio.click(); render(); $('#screen').scrollTop = 0; }));
$('#btnSettings').addEventListener('click', settingsModal);
$('#btnHelp').addEventListener('click', helpModal);

/* ---------- play ---------- */
function playScreen() {
  const arena = arenaIndex(S.trophies); const A = ARENAS[arena];
  const opp = nextOpponent(S);
  const nextR = ROAD.find(r => !S.roadClaimed.includes(r.at));
  const prevAt = [...ROAD].reverse().find(r => r.at <= S.bestTrophies)?.at ?? 0;
  const prog = nextR ? Math.min(1, (S.bestTrophies - prevAt) / Math.max(1, nextR.at - prevAt)) : 1;
  const p = ownMatchProbability(S, opp.level, opp.difficulty);
  const o = oddsFor(p); const max = maxStake(S.coins);
  stake = clampStake(stake, S.coins);
  return `
  <section class="arena-card" style="--ac:${A.color}">
    <div class="arena-name"><small>${t('trophies')} ${nf(S.trophies)}</small><h1>${esc(A.name[getLang()])}</h1></div>
    <div class="road-mini"><div class="bar"><i style="width:${prog * 100}%"></i></div><small>${nextR ? t('roadNext', { at: nf(nextR.at) }) + ' · ' + rewardText(nextR) : ''}</small></div>
  </section>
  ${S.drafts > 0 ? `<button class="banner draft" data-act="draft">🎟️ ${t('draftReady')} <b>×${S.drafts}</b></button>` : ''}
  <section class="opp-card" style="--cc:${opp.coach.color}">
    <div class="opp-face">${opp.coach.emoji}</div>
    <div class="opp-info"><small>${t('nextOpp')}</small><h2>${esc(opp.coach.name)}</h2><q>${esc(opp.coach.quote[getLang()])}</q>
      <div class="chips"><span class="chip">${t('level')} ${opp.level}</span>${opp.coach.deck.slice(0, 4).map(id => `<img class="mini" src="${portrait(CARD_BY_ID[id], 48)}" alt="${esc(CARD_BY_ID[id].name)}" title="${esc(CARD_BY_ID[id].name)}">`).join('')}</div>
    </div>
  </section>
  <div class="seg" role="radiogroup" aria-label="${t('difficulty')}">
    ${['facile', 'normale', 'difficile'].map(d => `<button type="button" data-diff="${d}" class="${S.settings.difficulty === d ? 'on' : ''}">${t(d)}</button>`).join('')}
  </div>
  ${!FEATURES.STAKING ? '' : S.settings.staking ? `
  <section class="stake-card">
    <h3>${t('stakeTitle')}</h3>
    <div class="stake-odds"><div><small>${t('stakeProb')}</small><b>${pct(p)}</b></div><div><small>${t('stakeOdds')}</small><b>${odd(o)}</b></div><div><small>${t('stakeWin')}</small><b data-payout>${stake ? nf(Math.round(stake * o)) + ' 🪙' : '—'}</b></div></div>
    ${max >= STAKE_MIN ? `<div class="stake-row"><input type="range" min="0" max="${max}" step="${max >= 50 ? 10 : 1}" value="${stake}" data-stake aria-label="stake"><output data-stakeout>${stake ? nf(stake) + ' 🪙' : t('stakeNone')}</output></div>` : ''}
    <small class="fine">${t('stakeCap', { max: nf(max) })}</small>
  </section>` : `<p class="fine center">${t('stakeOff')}</p>`}
  <button class="btn big primary" data-act="play">${t('play')}</button>
  <button class="btn" data-act="training">${t('training')} <small>· ${t('trainingHint')}</small></button>
  <p class="fine center">${t('noStakingFooter')}</p>`;
}

function rewardText(r) {
  if (!r) return '';
  if (r.type === 'coins') return t('reward.coins', { n: nf(r.amount) });
  if (r.type === 'draft') return t('reward.draft');
  return t('reward.card', { name: CARD_BY_ID[r.card]?.name || r.card });
}

/* ---------- deck ---------- */
function cardTile(c, extra = '') {
  const o = S.owned[c.id];
  return `<button type="button" class="ctile ${o ? '' : 'locked'} ${S.deck.includes(c.id) ? 'indeck' : ''} ${c.kind}" data-card="${c.id}" ${extra}>
    <img src="${portrait(c, 96)}" alt=""><span class="cost">${c.cost}</span>
    ${c.kind === 'player' ? `<span class="role">${ROLES[c.role].icon}</span>` : ''}
    <span class="nm">${esc(c.name)}</span>${o ? `<span class="lv">${t('level')} ${o.level}</span>` : `<span class="lv">🔒</span>`}
    ${o && canUpgrade(S, c.id, arenaIndex(S.trophies)).ok ? '<span class="up">▲</span>' : ''}
  </button>`;
}

function deckScreen() {
  const deck = S.deck.map(id => CARD_BY_ID[id]);
  const avg = deck.reduce((a, c) => a + c.cost, 0) / deck.length;
  const rest = CARDS.filter(c => !S.deck.includes(c.id));
  return `<h2 class="h">${t('deckTitle')}</h2><p class="fine">${t('deckHint')} · ⌀ ${avg.toFixed(1).replace('.', getLang() === 'it' ? ',' : '.')} ⚡ · ${t('levelCapNote', { cap: levelCap(arenaIndex(S.trophies)) })}</p>
  <div class="grid deck">${deck.map(c => cardTile(c)).join('')}</div>
  <h3 class="h">${t('collection')} · ${Object.keys(S.owned).length}/${CARDS.length}</h3>
  <div class="grid">${rest.map(c => cardTile(c)).join('')}</div>`;
}

function cardModal(id, swapFrom = null) {
  const c = CARD_BY_ID[id]; const o = S.owned[id]; const arena = arenaIndex(S.trophies);
  const up = o ? canUpgrade(S, id, arena) : null;
  const bars = c.kind === 'player' ? ['spd', 'sho', 'thr', 'ins', 'pas', 'def', 'stl', 'reb'].map(k => {
    const v = k === 'spd' ? (c.spd - 3.5) / 4 : c[k];
    return `<div class="stat"><span>${t('stats.' + k)}</span><i><b style="width:${Math.round(Math.min(1, v) * 100)}%"></b></i></div>`;
  }).join('') : `<p>${t('tacticHelp.' + c.effect)}</p>`;
  const lockedWhere = !o ? (ROAD.find(r => r.card === id) ? `🏆 ${nf(ROAD.find(r => r.card === id).at)} · ` : '') + t('reward.draft') : '';
  modal(`<div class="cardview"><img src="${portrait(c, 160)}" alt=""><div>
    <small>${t('tiers.' + c.tier)} · ${c.kind === 'player' ? t('roles.' + c.role) : '⚡'}</small><h2>${esc(c.name)}</h2>
    <div class="chips"><span class="chip">⚡ ${t('cost')} ${c.cost}</span>${c.kind === 'player' ? `<span class="chip">⏱ ${t('shift')} ${c.shift}s</span>` : ''}${o ? `<span class="chip">${t('level')} ${o.level}/${MAX_LEVEL}</span>` : ''}</div>
    ${c.kind === 'player' ? `<p class="fine">${t('roleHelp.' + c.role)}</p>` : ''}</div></div>
    <div class="stats">${bars}</div>
    ${o ? `<div class="xpline"><small>${t('cardXp')}: ${o.xp}/${xpNeeded(o.level)}</small><div class="bar"><i style="width:${Math.min(100, o.xp / xpNeeded(o.level) * 100)}%"></i></div></div>
      <button class="btn primary" data-up ${up.ok ? '' : 'disabled'}>${t('upgradeCost', { cost: nf(upgradeCost(o.level)) })}</button>${up.ok ? '' : `<p class="fine">${t('whyNo.' + up.why)}</p>`}
      ${S.deck.includes(id) ? `<p class="fine">✔ ${t('inDeck')}</p>` : `<button class="btn" data-add>${t('addToDeck')}</button>`}` : `<p class="fine">🔒 ${t('locked')}: ${lockedWhere}</p>`}
    <button class="btn ghost" data-close>${t('close')}</button>`);
  const p = $('#modalPanel');
  p.querySelector('[data-up]')?.addEventListener('click', () => { const r = doUpgrade(S, id, arena); if (r.ok) { audio.coin(); persist(); render(); cardModal(id); } });
  p.querySelector('[data-add]')?.addEventListener('click', () => swapModal(id));
}

function swapModal(id) {
  modal(`<h2>${t('swapWith')}</h2><div class="grid deck">${S.deck.map(d => cardTile(CARD_BY_ID[d])).join('')}</div><button class="btn ghost" data-close>${t('close')}</button>`);
  $('#modalPanel').querySelectorAll('[data-card]').forEach(b => b.addEventListener('click', () => {
    S.deck[S.deck.indexOf(b.dataset.card)] = id; persist(); closeModal(); render();
  }));
}

/* ---------- league ---------- */
function leagueScreen() {
  const L = ensureLeague(S);
  const teamName = id => LEAGUE_TEAMS.find(x => x.id === id);
  const budgetMax = maxStake(S.coins + roundStakeTotal(L));
  const rows = L.fixtures.map((f, i) => {
    const A = teamName(f.a), B = teamName(f.b); const pk = L.picks[i];
    return `<div class="fix">
      <div class="fix-teams"><span class="tm" style="--tc:${A.color}">${A.short}</span><span class="fix-names">${esc(A.name)} <small>${t('vs')}</small> ${esc(B.name)}</span><span class="tm" style="--tc:${B.color}">${B.short}</span></div>
      <div class="fix-probs"><i style="width:${f.p * 100}%;background:${A.color}"></i><i style="width:${(1 - f.p) * 100}%;background:${B.color}"></i></div>
      <div class="fix-odds"><small>${pct(f.p)}</small>${S.settings.staking ? `<button class="odds ${pk?.side === 'a' ? 'on' : ''}" data-pick="${i}" data-side="a">${odd(f.oa)}</button><button class="odds ${pk?.side === 'b' ? 'on' : ''}" data-pick="${i}" data-side="b">${odd(f.ob)}</button>` : ''}<small>${pct(1 - f.p)}</small></div>
      ${pk ? `<div class="fine">${t('yourPick', { team: esc(teamName(pk.side === 'a' ? f.a : f.b).name), stake: nf(pk.stake), odds: odd(pk.odds) })} <button class="link" data-unpick="${i}">${t('remove')}</button></div>` : ''}
    </div>`;
  }).join('');
  const last = L.last;
  return `<h2 class="h">${t('leagueTitle')}</h2>
  <p class="fine">${t('leagueHint', { n: ROUND_EVERY, p: L.progress })}</p>
  ${L.champion ? `<p class="fine">🏆 ${t('champion', { team: esc(teamName(L.champion).name) })}</p>` : ''}
  <h3 class="h">${t('round', { r: L.round + 1, s: L.season })}</h3>
  ${!FEATURES.STAKING ? '' : S.settings.staking ? `<p class="fine">${t('roundBudget', { left: nf(Math.max(0, budgetMax - roundStakeTotal(L))), max: nf(budgetMax) })} · ${t('stakeCap', { max: nf(budgetMax) })}</p>` : `<p class="fine">${t('stakeOff')}</p>`}
  <div class="fixtures">${rows}</div>
  ${last ? `<h3 class="h">${t('lastRound')}</h3><div class="results">${last.games.map((g, i) => `<div class="res"><span>${teamName(g.a).short} <b>${g.score[0]}–${g.score[1]}</b> ${teamName(g.b).short}</span>${g.pick ? `<span class="${g.net > 0 ? 'good' : g.net < 0 ? 'bad' : ''}">${g.net > 0 ? '+' : ''}${nf(g.net)} 🪙</span>` : '<span></span>'}<button class="link" data-replay="${i}">▶ ${t('replay')}</button></div>`).join('')}</div>` : ''}
  <h3 class="h">${t('standings')}</h3>
  <table class="table"><tbody>${standings(L).map((r, i) => `<tr><td>${i + 1}</td><td><span class="dot" style="background:${teamName(r.id).color}"></span>${esc(teamName(r.id).name)}</td><td>${r.w}-${r.l}${r.d ? '-' + r.d : ''}</td><td>${r.pts}</td></tr>`).join('')}</tbody></table>`;
}

function pickModal(i, side) {
  const L = ensureLeague(S); const f = L.fixtures[i];
  const team = LEAGUE_TEAMS.find(x => x.id === (side === 'a' ? f.a : f.b));
  const o = side === 'a' ? f.oa : f.ob; const p = side === 'a' ? f.p : 1 - f.p;
  const budget = Math.max(0, maxStake(S.coins + roundStakeTotal(L)) - roundStakeTotal(L) + (L.picks[i]?.stake || 0));
  if (budget < STAKE_MIN) { toastMsg(t('stakeCap', { max: nf(budget) })); return; }
  let v = Math.min(budget, Math.max(STAKE_MIN, 20));
  modal(`<h2>${t('pickSide')}: ${esc(team.name)}</h2>
   <div class="stake-odds"><div><small>${t('stakeProb')}</small><b>${pct(p)}</b></div><div><small>${t('stakeOdds')}</small><b>${odd(o)}</b></div><div><small>${t('stakeWin')}</small><b data-pp>${nf(Math.round(v * o))} 🪙</b></div></div>
   <div class="stake-row"><input type="range" min="${STAKE_MIN}" max="${budget}" value="${v}" data-v><output data-vo>${nf(v)} 🪙</output></div>
   <p class="fine">${t('stakeCap', { max: nf(budget) })}</p>
   <button class="btn primary" data-ok>${t('pickSide')}</button><button class="btn ghost" data-close>${t('close')}</button>`);
  const P = $('#modalPanel');
  P.querySelector('[data-v]').addEventListener('input', e => { v = +e.target.value; P.querySelector('[data-vo]').textContent = `${nf(v)} 🪙`; P.querySelector('[data-pp]').textContent = `${nf(Math.round(v * o))} 🪙`; });
  P.querySelector('[data-ok]').addEventListener('click', () => { const r = pick(S, i, side, v); if (r.ok) { audio.coin(); persist(); closeModal(); render(); } });
}

/* ---------- road ---------- */
function roadScreen() {
  const goals = seasonGoalsStatus(S);
  const canClaim = goals.some(g => g.done && !g.claimed);
  return `<h2 class="h">${t('seasonTitle', { s: S.seasonKey })}</h2><p class="fine">${t('seasonHint')}</p>
  <div class="goals">${goals.map(g => `<div class="goal ${g.claimed ? 'claimed' : g.done ? 'done' : ''}"><span>${t('goal.' + g.id)}</span><div class="bar"><i style="width:${g.value / g.target * 100}%"></i></div><small>${g.value}/${g.target} · ${rewardText(g.reward)}</small></div>`).join('')}</div>
  ${canClaim ? `<button class="btn primary" data-act="claimgoals">${t('claim')}</button>` : ''}
  <h2 class="h">${t('roadTitle')}</h2>
  <ol class="road">${ROAD.map(r => {
    const got = S.roadClaimed.includes(r.at); const arenaAt = ARENAS.find(a => a.trophies === r.at || (a.trophies > 0 && a.trophies <= r.at && a.trophies > r.at - 100));
    return `<li class="${got ? 'got' : S.bestTrophies >= r.at ? 'ready' : ''}"><b>🏆 ${nf(r.at)}</b><span>${r.type === 'card' ? `<img class="mini" src="${portrait(CARD_BY_ID[r.card], 40)}" alt="">` : ''}${rewardText(r)}</span>${got ? '✔' : ''}</li>`;
  }).join('')}</ol>
  <h2 class="h">${t('statsTitle')}</h2>
  <div class="statgrid">${['matches', 'wins', 'bestStreak', 'fires'].map(k => `<div><small>${t('st.' + k)}</small><b>${nf(S.stats[k] || 0)}</b></div>`).join('')}
  ${S.stats.stakeCount || S.stats.leagueNet ? ['stakeNet', 'leagueNet'].map(k => `<div><small>${t('st.' + k)}</small><b>${S.stats[k] > 0 ? '+' : ''}${nf(S.stats[k] || 0)}</b></div>`).join('') : ''}</div>
  ${S.seasonHistory.length ? `<p class="fine">${S.seasonHistory.map(h => `${h.season}: ${ARENAS[h.arena].name[getLang()]} +${h.reward}🪙`).join(' · ')}</p>` : ''}
  <div class="arenas">${ARENAS.map((a, i) => `<span class="ab ${arenaIndex(S.trophies) >= i ? 'on' : ''}" style="--ac:${a.color}">${esc(a.name[getLang()])}<small>${nf(a.trophies)}</small></span>`).join('')}</div>`;
}

/* ---------- binding ---------- */
function bind(el) {
  el.querySelectorAll('[data-diff]').forEach(b => b.addEventListener('click', () => { S.settings.difficulty = b.dataset.diff; persist(); render(); }));
  const rng = el.querySelector('[data-stake]');
  if (rng) rng.addEventListener('input', () => {
    stake = clampStake(+rng.value, S.coins);
    const opp = nextOpponent(S); const o = oddsFor(ownMatchProbability(S, opp.level, opp.difficulty));
    el.querySelector('[data-stakeout]').textContent = stake ? `${nf(stake)} 🪙` : t('stakeNone');
    el.querySelector('[data-payout]').textContent = stake ? `${nf(Math.round(stake * o))} 🪙` : '—';
  });
  el.querySelector('[data-act="play"]')?.addEventListener('click', () => launch(false));
  el.querySelector('[data-act="training"]')?.addEventListener('click', () => launch(true));
  el.querySelector('[data-act="draft"]')?.addEventListener('click', draftModal);
  el.querySelector('[data-act="claimgoals"]')?.addEventListener('click', () => { claimSeasonGoals(S); audio.coin(); persist(); render(); });
  el.querySelectorAll('[data-card]').forEach(b => b.addEventListener('click', () => cardModal(b.dataset.card)));
  el.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
    if (!S.settings.stakeIntroSeen) return stakeIntro(() => pickModal(+b.dataset.pick, b.dataset.side));
    pickModal(+b.dataset.pick, b.dataset.side);
  }));
  el.querySelectorAll('[data-unpick]').forEach(b => b.addEventListener('click', () => { unpick(S, +b.dataset.unpick); persist(); render(); }));
  el.querySelectorAll('[data-replay]').forEach(b => b.addEventListener('click', () => replay(+b.dataset.replay)));
}

/* ---------- match flow ---------- */
function launch(training, tutorial = false) {
  if (!training && !tutorial && stake > 0 && !S.settings.stakeIntroSeen) return stakeIntro(() => launch(training));
  const opp = tutorial ? { coach: COACH_BY_ID.cartone, level: 1, difficulty: 'facile' } : nextOpponent(S);
  const usedStake = !training && !tutorial && S.settings.staking ? clampStake(stake, S.coins) : 0;
  const odds = usedStake ? oddsFor(ownMatchProbability(S, opp.level, opp.difficulty)) : 0;
  if (usedStake) S.coins -= usedStake; // reserved during the match
  // Record the match before it starts: if the app is closed mid-match it is resolved as a forfeit on next launch.
  if (!training && !tutorial) S.pendingMatch = { coachId: opp.coach.id, difficulty: opp.difficulty, stake: usedStake, odds, at: Date.now() };
  persist();
  const layer = $('#matchLayer'); layer.classList.remove('hidden'); document.body.classList.add('in-match');
  const levels = Object.fromEntries(S.deck.map(id => [id, S.owned[id]?.level || 1]));
  const seed = hashSeed(`m-${S.stats.matches}-${Date.now()}`);
  window.__match = startMatch(layer, {
    seed, playerDeck: S.deck, playerLevels: levels, captainLevel: Math.max(1, Math.round(deckLevel(S))), opp, audio,
    reduceMotion: S.settings.reduceMotion, tutorial,
    onEnd: res => {
      layer.classList.add('hidden'); layer.innerHTML = ''; document.body.classList.remove('in-match'); window.__match = null;
      if (usedStake) S.coins += usedStake;
      S.pendingMatch = null;
      const out = applyMatch(S, { ...res, difficulty: opp.difficulty, coachId: opp.coach.id, training: training || tutorial, stake: usedStake, odds });
      let league = null; if (!training && !tutorial) league = advance(S);
      let tut = false;
      if (tutorial && !S.tutorial.done) { S.tutorial.done = true; tut = true; grant(S, { type: 'coins', amount: 100 }); grant(S, { type: 'draft' }); }
      stake = 0; persist(); render();
      resultModal(res, out, league, tut, opp);
    }
  });
}

function replay(i) {
  const L = ensureLeague(S); const g = L.last?.games[i]; if (!g) return;
  const A = LEAGUE_TEAMS.find(x => x.id === g.a), B = LEAGUE_TEAMS.find(x => x.id === g.b);
  const layer = $('#matchLayer'); layer.classList.remove('hidden'); document.body.classList.add('in-match');
  window.__match = startMatch(layer, { seed: g.seed, spectate: { a: teamSide(g.a), b: teamSide(g.b), names: [A.name, B.name] }, audio, reduceMotion: S.settings.reduceMotion,
    onEnd: () => { layer.classList.add('hidden'); layer.innerHTML = ''; document.body.classList.remove('in-match'); window.__match = null; } });
}

function resultModal(res, out, league, tut, opp) {
  const lines = [];
  lines.push(`<li><span>${t('res.match')}</span><b>+${nf(out.coins)} 🪙</b></li>`);
  if (out.stake) lines.push(`<li><span>${t('res.stake')}</span><b class="${out.stake > 0 ? 'good' : 'bad'}">${out.stake > 0 ? '+' : ''}${nf(out.stake)} 🪙</b></li>`);
  if (out.rebound) lines.push(`<li><span>${t('res.rebound')}</span><b>+${nf(out.rebound)} 🪙</b></li>`);
  if (out.trophies) lines.push(`<li><span>${t('res.trophies')}</span><b>${out.trophies > 0 ? '+' : ''}${out.trophies} 🏆</b></li>`);
  if (out.road.length) lines.push(`<li><span>${t('res.road')}</span><b>${out.road.map(rewardText).join(', ')}</b></li>`);
  if (league) lines.push(`<li><span>${t('res.league', { net: (league.net > 0 ? '+' : '') + nf(league.net) })}</span><b></b></li>`);
  const xp = Object.entries(out.cardXp).map(([id, x]) => `<span class="chip"><img class="mini" src="${portrait(CARD_BY_ID[id], 32)}" alt="">+${x}</span>`).join('');
  const kind = res.result;
  if (kind === 'win') audio.win(); else if (kind === 'loss') audio.lose();
  modal(`<div class="result ${kind}"><h1>${t('result.' + kind)}</h1><div class="final"><span>${t('hud.you')}</span><b>${res.score[0]} – ${res.score[1]}</b><span>${esc(opp.coach.name)}</span></div>
    ${out.arenaUp ? `<p class="banner">🎉 ${t('res.newArena', { name: ARENAS[arenaIndex(S.trophies)].name[getLang()] })}</p>` : ''}
    ${tut ? `<p class="banner">🎓 ${t('tut.done')}</p>` : ''}
    <ul class="rows">${lines.join('')}</ul>${xp ? `<small>${t('res.cardXp')}</small><div class="chips">${xp}</div>` : ''}
    <button class="btn primary" data-close>${t('res.cont')}</button></div>`);
}

/* ---------- modals ---------- */
function modal(html) { const m = $('#modal'); $('#modalPanel').innerHTML = html; m.classList.remove('hidden'); m.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeModal)); $('#modalPanel').querySelector('button')?.focus({ preventScroll: true }); }
function closeModal() { $('#modal').classList.add('hidden'); $('#modalPanel').innerHTML = ''; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').classList.contains('hidden')) closeModal(); });

function toastMsg(text) { modal(`<p>${esc(text)}</p><button class="btn" data-close>${t('close')}</button>`); }

function stakeIntro(next) {
  modal(`<h2>${t('stakeIntroTitle')}</h2><p>${t('stakeIntro')}</p><button class="btn primary" data-ok>${t('understood')}</button><button class="btn ghost" data-close>${t('close')}</button>`);
  $('#modalPanel [data-ok]').addEventListener('click', () => { S.settings.stakeIntroSeen = true; persist(); closeModal(); next?.(); });
}

function draftModal() {
  const offer = draftOffer(S); persist();
  if (!offer) return;
  modal(`<h2>${t('draftTitle')}</h2><p class="fine">${t('draftHint')}</p><div class="grid three">${offer.map(id => cardTile(CARD_BY_ID[id])).join('')}</div><button class="btn ghost" data-close>${t('close')}</button>`);
  $('#modalPanel').querySelectorAll('[data-card]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.card; const c = CARD_BY_ID[id];
    modal(`<div class="cardview"><img src="${portrait(c, 160)}" alt=""><div><h2>${esc(c.name)}</h2><p>${c.kind === 'player' ? t('roles.' + c.role) + ' · ' + t('roleHelp.' + c.role) : t('tacticHelp.' + c.effect)}</p><p>⚡ ${c.cost}</p></div></div>
      <button class="btn primary" data-ok>${t('choose')}</button><button class="btn ghost" data-back>←</button>`);
    $('#modalPanel [data-ok]').addEventListener('click', () => { chooseDraft(S, id); audio.coin(); persist(); closeModal(); render(); });
    $('#modalPanel [data-back]').addEventListener('click', draftModal);
  }));
}

function settingsModal() {
  const s = S.settings;
  modal(`<h2>${t('settings')}</h2>
   <label class="row"><span>${t('language')}</span><select data-set="lang"><option value="it" ${s.lang === 'it' ? 'selected' : ''}>Italiano</option><option value="en" ${s.lang === 'en' ? 'selected' : ''}>English</option></select></label>
   <label class="row"><span>${t('sfx')}</span><input type="range" min="0" max="1" step="0.1" value="${s.sfx}" data-set="sfx"></label>
   <label class="row"><span>${t('music')}</span><input type="range" min="0" max="1" step="0.1" value="${s.music}" data-set="music"></label>
   ${FEATURES.STAKING ? `<label class="row"><span>${t('staking')}</span><input type="checkbox" ${s.staking ? 'checked' : ''} data-set="staking"></label><p class="fine">${t('stakingHint')}</p>` : ''}
   <label class="row"><span>${t('reduceMotion')}</span><input type="checkbox" ${s.reduceMotion ? 'checked' : ''} data-set="reduceMotion"></label>
   <button class="btn" data-tut>${t('replayTutorial')}</button>
   <p class="fine">${t('privacy')}</p>
   <button class="btn danger" data-reset>${t('resetSave')}</button>
   <button class="btn ghost" data-close>${t('close')}</button>`);
  const P = $('#modalPanel');
  P.querySelectorAll('[data-set]').forEach(inp => inp.addEventListener(inp.type === 'range' ? 'input' : 'change', () => {
    const k = inp.dataset.set;
    if (k === 'staking' && !inp.checked) { // refund open league picks when switching off
      const L = ensureLeague(S); Object.keys(L.picks).forEach(i => unpick(S, +i)); stake = 0;
    }
    s[k] = inp.type === 'checkbox' ? inp.checked : inp.type === 'range' ? +inp.value : inp.value;
    if (k === 'lang') { setLang(s.lang); persist(); render(); settingsModal(); return; }
    audio.setVolumes(s.sfx, s.music); persist(); render();
  }));
  P.querySelector('[data-tut]').addEventListener('click', () => { closeModal(); launch(true, true); });
  P.querySelector('[data-reset]').addEventListener('click', () => { if (confirm(t('resetConfirm'))) { wipe(localStorage); S = load(localStorage, navLang); ensureSeason(S); ensureLeague(S); persist(); closeModal(); render(); launch(true, true); } });
}

function helpModal() {
  modal(`<h2>${t('help')}</h2><ol class="help">${t('helpText').map(x => `<li>${esc(x)}</li>`).join('')}</ol>
  <div class="roles">${Object.keys(ROLES).map(r => `<p><b>${ROLES[r].icon} ${t('roles.' + r)}</b> — ${t('roleHelp.' + r)}</p>`).join('')}</div>
  <button class="btn" data-tut>${t('replayTutorial')}</button><button class="btn ghost" data-close>${t('close')}</button>`);
  $('#modalPanel [data-tut]').addEventListener('click', () => { closeModal(); launch(true, true); });
}

/* ---------- boot ---------- */
render();
if (S.migratedFrom && !S.migratedNoticeSeen) {
  S.migratedNoticeSeen = true; persist();
  modal(`<h2>${TITLE}</h2><p>${esc(t('migrated', { d: S.drafts }))}</p><button class="btn primary" data-ok>${t('tut.ok')}</button>`);
  $('#modalPanel [data-ok]').addEventListener('click', () => { closeModal(); if (!S.tutorial.done) launch(true, true); });
}
else if (pendingReport) toastMsg(t('pending'));
else if (seasonReport && seasonReport.plays) toastMsg(t('seasonEnd', { s: seasonReport.season, n: seasonReport.reward, p: seasonReport.plays }));
if (!S.tutorial.done && !S.migratedFrom) setTimeout(() => launch(true, true), 200);

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});

// test hook (read-only views + helpers for automated playtests)
window.__dd = { get state() { return S; }, render, launch };

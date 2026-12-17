import { sprite, burst, panorama } from './art.mjs';
import { CATALOG, bonusFrequency } from './catalog.mjs';
import { resolveRoute, resolveSpin, secureRandom } from './slot-engine.mjs';

const $ = (selector) => document.querySelector(selector);
const params = new URLSearchParams(location.search);
const selectedSlot = CATALOG.find((item) => item.id === params.get('game'));
if (!selectedSlot || selectedSlot.game === 'original') location.replace(selectedSlot ? 'marea.html' : 'index.html');
const slot = selectedSlot?.game === 'original' || !selectedSlot ? CATALOG[1] : selectedSlot;
const KEY = `marea-viva:slot:${slot.id}`;
const bets = [100, 200, 500, 1000];
const fmt = new Intl.NumberFormat('it-IT');
const board = $('#board');
const ACTIVE_KEY = 'marea-viva:active';
const state = { credits: 10000, bet: 100, freeSpins: 0, sound: true, pendingRouteBet: null, stickyWilds: [], gear: 2 };
try {
  const saved = JSON.parse(localStorage.getItem(KEY)) || {};
  if (Number.isFinite(saved.credits) && saved.credits >= 0) state.credits = saved.credits;
  if (bets.includes(saved.bet)) state.bet = saved.bet;
  if (Number.isInteger(saved.freeSpins) && saved.freeSpins >= 0) state.freeSpins = Math.min(40, saved.freeSpins);
  if (saved.sound === false) state.sound = false;
  if ([1, 2, 3].includes(saved.gear)) state.gear = saved.gear;
  if (Number.isFinite(saved.pendingRouteBet) && saved.pendingRouteBet > 0) state.pendingRouteBet = saved.pendingRouteBet;
  if (Array.isArray(saved.stickyWilds)) state.stickyWilds = saved.stickyWilds.filter((index) => Number.isInteger(index) && index >= 0 && index < slot.cols * slot.rows);
} catch { /* Start with a new play-credit session if the saved value is damaged. */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* Play remains available when storage is disabled. */ } };
let busy = false;
let fast = false;
let currentBoard = [];
let audio;
let effectTimer;

function tone(from, to, seconds = .12, volume = .045) {
  if (!state.sound) return;
  try {
    audio ||= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const osc = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime;
    osc.frequency.setValueAtTime(from, now); osc.frequency.exponentialRampToValueAtTime(to, now + seconds);
    gain.gain.setValueAtTime(volume, now); gain.gain.exponentialRampToValueAtTime(.001, now + seconds);
    osc.connect(gain).connect(audio.destination); osc.start(now); osc.stop(now + seconds);
  } catch { /* Audio may not be available in this browser. */ }
}

function paintBoard(symbols, animate = false) {
  const previous = currentBoard;
  currentBoard = symbols;
  board.replaceChildren(...symbols.map((symbol, index) => {
    const cell = document.createElement('div');
    cell.className = `reel-cell${symbol.feature ? ' feature-tile' : ''}${symbol.wild ? ' wild-tile' : ''}${symbol.frozen ? ' frozen-tile' : ''}${symbol.transformed ? ' transformed-tile' : ''}${symbol.hatched ? ' hatched-tile' : ''}${animate && !(symbol.frozen && previous[index] === symbol) ? ' fall' : ''}`;
    cell.setAttribute('role', 'gridcell');
    cell.style.setProperty('--delay', ((index % slot.cols) * (fast ? 8 : 32)) + 'ms');
    cell.innerHTML = sprite(slot, slot.symbols.findIndex(item => item.id === symbol.id));
    cell.title = symbol.name;
    const name = document.createElement('span'); name.className = 'tile-name'; name.textContent = symbol.name;
    cell.append(name);
    if (symbol.value) {
      const value = document.createElement('span'); value.className = 'tile-value'; value.textContent = `×${symbol.value}`;
      cell.append(value);
    }
    return cell;
  }));
  board.setAttribute('aria-label', `${slot.name}, ${slot.rows} righe e ${slot.cols} colonne`);
}

function setEffect(label, timeout = 1350) {
  window.clearTimeout(effectTimer);
  const layer = $('#effect-layer');
  layer.replaceChildren();
  $('#machine').classList.add('effect-active');
  const banner = document.createElement('div'); banner.className = 'effect-banner'; banner.textContent = label;
  layer.append(banner);
  if (!fast) burst(board, slot.accent, 24);
  effectTimer = window.setTimeout(() => { banner.remove(); $('#machine').classList.remove('effect-active'); }, timeout);
}

function isPlayable() {
  return state.credits >= state.bet || state.freeSpins > 0;
}

function update() {
  $('#machine').classList.toggle('bonus-scene', state.freeSpins > 0);
  $('#credits').textContent = fmt.format(state.credits);
  $('#bet').textContent = fmt.format(state.bet);
  $('#win').textContent = fmt.format(Number($('#win').dataset.value || 0));
  $('#free-label').hidden = state.freeSpins <= 0;
  $('#free-label').textContent = state.freeSpins > 0 ? `GIRI GRATIS · ${state.freeSpins}` : '';
  $('#gear-control').hidden = slot.id !== 'turbo-jackpot';
  $('#gear-odds').textContent = `Bonus ~1 ogni ${fmt.format(bonusFrequency(slot, state.gear))} · moltiplicatore ×${slot.gearPayouts?.[state.gear - 1] || 1}`;
  document.querySelectorAll('[data-gear]').forEach((button) => {
    const selected = Number(button.dataset.gear) === state.gear;
    button.setAttribute('aria-pressed', String(selected));
    button.disabled = busy;
  });
  $('#bet-down').disabled = busy || bets.indexOf(state.bet) === 0;
  $('#bet-up').disabled = busy || bets.indexOf(state.bet) === bets.length - 1;
  $('#spin').disabled = busy || !isPlayable() || state.pendingRouteBet !== null;
  $('#fast-forward').hidden = !busy;
  $('#spin').innerHTML = state.freeSpins > 0 ? '<span aria-hidden="true">✦</span> GIRO GRATIS' : '<span aria-hidden="true">✦</span> GIRA';
  const depleted = state.credits < bets[0] && state.freeSpins === 0 && !busy && state.pendingRouteBet === null;
  $('#switch-slot').disabled = !depleted;
  $('#switch-label').textContent = depleted ? 'Scegli un’altra macchina' : state.freeSpins > 0 ? 'Concludi i giri gratis per cambiare macchina' : 'Termina i crediti per cambiare macchina';
  $('#lobby-back').setAttribute('aria-disabled', String(!depleted));
  $('#lobby-back').title = depleted ? 'Torna alla sala slot' : 'Puoi cambiare macchina quando il saldo è esaurito';
  try {
    if (depleted) {
      if (localStorage.getItem(ACTIVE_KEY) === slot.id) localStorage.removeItem(ACTIVE_KEY);
    } else localStorage.setItem(ACTIVE_KEY, slot.id);
  } catch { /* The game remains playable without persistent session locking. */ }
}

function say(message) { $('#status').textContent = message; }
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : fast ? ms * .25 : ms));

async function introduceBonus(result) {
  if (fast || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const panel = document.createElement('div');
  panel.className = 'bonus-intro';
  panel.setAttribute('aria-hidden', 'true');
  const index = slot.symbols.findIndex(s => s.feature);
  const title = slot.bonusName || ({hold:'HOLD & WIN', route:'MAPPA DEL TESORO'})[result.feature.type] || slot.name;
  panel.innerHTML = sprite(slot,index) + `<strong>${title}</strong><small>${result.freeAward ? state.freeSpins + ' GIRI GRATIS' : 'BONUS'}</small>`;
  document.querySelector('.reel-wrap').append(panel);
  tone(260, 920, .38);
  for (let frame=0; frame<23 && !fast; frame++) await wait(50);
  panel.remove();
}

async function spin() {
  if (busy || !isPlayable() || state.pendingRouteBet !== null) return;
  busy = true; fast = false;
  const isFree = state.freeSpins > 0;
  if (isFree) state.freeSpins--;
  else state.credits -= state.bet;
  const currentBet = state.bet;
  const result = resolveSpin(slot, currentBet, { free: isFree, stickyWilds: state.stickyWilds, gear: state.gear, rng: secureRandom });
  const hasRoute = result.feature?.type === 'route';
  state.credits += result.total;
  if (result.freeAward) state.freeSpins = Math.min(40, state.freeSpins + result.freeAward);
  if (slot.id === 'oro-di-ra') {
    state.stickyWilds = isFree && state.freeSpins === 0 && !result.freeAward ? [] : result.stickyWilds;
  }
  if (hasRoute) state.pendingRouteBet = currentBet;
  $('#win').dataset.value = String(result.total);
  save(); update();
  board.dataset.gravity = 'down';
  const manga = slot.id === 'manga-rush';
  if (manga) {
    board.insertAdjacentHTML('afterend', `<div class="turn-page" aria-hidden="true">${sprite(slot,1)}${sprite(slot,3)}${sprite(slot,2)}</div>`);
  }
  board.classList.add('busy');
  tone(300, 180, .2);
  await wait(manga ? 285 : 560);
  board.classList.remove('busy');
  paintBoard(result.initialBoard, !manga);
  if (manga) {
    await wait(300);
    document.querySelector('.turn-page')?.remove();
  }
  await wait(340 + slot.cols * 32);
  if (result.hatched || result.transformed) {
    const changed = result.firstBoard.flatMap((s,i) => s.hatched || s.transformed ? [i] : []);
    for (const i of changed) board.children[i].classList.add('awakening');
    await wait(320);
    paintBoard(result.firstBoard);
    if (!fast) for (const i of changed.slice(0,5)) burst(board.children[i], slot.accent);
    tone(340, 1120, .28);
    await wait(300);
  }
  for (const i of result.winners) board.children[i].classList.add('win-tile');
  if (result.cascadeBoards.length) {
    busy = true; update();
    for (const [index, snapshot] of result.cascadeBoards.entries()) {
      const removed = result.removals[index];
      for (const i of removed) board.children[i].classList.add('dissolve');
      if (!fast) for (const i of removed.slice(0,4)) burst(board.children[i],slot.accent,7);
      await wait(300);
      paintBoard(snapshot, true);
      const direction = result.gravityNames[index];
      board.dataset.gravity = direction;
      await wait(340 + slot.cols * 32);
      say(slot.id === 'cosmic-collapse' ? `Supernova · gravità verso ${direction === 'down' ? 'il basso' : direction === 'up' ? 'l’alto' : direction === 'left' ? 'sinistra' : 'destra'}.` : `Cascata ${index + 1} · i simboli vincenti liberano la griglia.`);
      tone(420 + index * 100, 860 + index * 120, .15);
    }
  }
  await wait(180);
  if (result.feature) await introduceBonus(result);
  busy = false;
  update();

  if (hasRoute) {
    say('Le mappe sono allineate. Scegli quale rotta seguire.');
    $('#bonus-dialog').showModal();
    update();
    return;
  }
  if (result.feature?.type === 'hold') {
    setEffect('HOLD & WIN', 10000);
    busy = true; update();
    for (const [index, snapshot] of result.feature.snapshots.entries()) {
      paintBoard(snapshot, true);
      say(`Hold & Win · respin ${index + 1} di ${result.feature.respins} · ${result.feature.coins} monete bloccate.`);
      tone(420 + index * 24, 720 + index * 32, .1, .025);
      await wait(340);
    }
    busy = false; update();
    const amount = Math.floor(result.feature.total);
    say(`Hold & Win concluso · ${result.feature.coins} monete raccolte · +${fmt.format(amount)} crediti.`);
    tone(520, 1040, .35);
  } else if (result.freeAward > 0) {
    setEffect(slot.bonusName || 'BONUS · GIRI GRATIS');
    const additions = [];
    if (result.completedRecipes.length) additions.push(result.completedRecipes.join(', '));
    if (result.transformed) additions.push(`${result.transformed} simboli trasformati`);
    if (result.hatched) additions.push(`${result.hatched} uova schiuse`);
    if (result.iceBroken) additions.push(`${result.iceBroken} simboli liberati dal ghiaccio`);
    say(`${slot.bonusName || 'Bonus attivato'}. Hai ${state.freeSpins} giri gratis${additions.length ? ` · ${additions.join(' · ')}` : ''}.`);
    tone(430, 1250, .34);
  } else if (result.completedRecipes.length) {
    setEffect(slot.id === 'pizza-mania' ? 'RICETTA COMPLETATA' : 'FORMULA RIUSCITA');
    say(`${result.completedRecipes.join(' · ')} · +${fmt.format(result.total)} crediti${slot.id === 'turbo-jackpot' ? ` · marcia ${state.gear}` : ''}.`);
    tone(520, 1080, .3);
  } else if (result.cascades > 0) {
    const suffix = slot.id === 'cosmic-collapse' ? ' · gravità instabile' : slot.id === 'candy-blast' ? ' · le bombe hanno acceso la cascata' : slot.id === 'frozen-kingdom' ? ` · ${result.iceBroken} simboli scongelati` : '';
    setEffect(slot.id === 'cosmic-collapse' ? 'SUPERNOVA' : slot.id === 'candy-blast' ? 'SUGAR STORM' : slot.id === 'frozen-kingdom' ? 'VALANGA!' : slot.id === 'valle-vento' ? (isFree ? 'CORRENTE ASCENDENTE' : 'VENTO IN POPPA') : 'CASCATA!');
    say(`${result.cascades} ${result.cascades === 1 ? 'cascata' : 'cascate'} · ${fmt.format(result.total)} crediti${suffix}.`);
    tone(440, 860, .18);
  } else if (result.total > 0) {
    const ratio = result.total / currentBet;
    setEffect(ratio >= 100 ? 'LEGENDARY WIN' : ratio >= 50 ? 'EPIC WIN' : ratio >= 20 ? 'MEGA WIN' : ratio >= 5 ? 'BIG WIN' : result.transformed ? 'TRASFORMAZIONE' : result.hatched ? 'SCHIUSA!' : 'VINCITA');
    const themeAction = result.transformed ? ` · ${result.transformed} trasformazioni` : result.hatched ? ` · ${result.hatched} uova schiuse` : '';
    const gearAction = slot.id === 'turbo-jackpot' ? ` · marcia ${state.gear} ×${slot.gearPayouts[state.gear - 1]}` : '';
    say(`${result.hits} simboli vincenti · +${fmt.format(result.total)} crediti${themeAction}${gearAction}.`);
    tone(480, 900, .18);
  } else if (result.transformed || result.hatched) {
    setEffect(result.transformed ? 'TRASFORMAZIONE' : 'SCHIUSA!');
    say(`${result.transformed ? `${result.transformed} simboli trasformati` : `${result.hatched} uova schiuse`}. Nessuna combinazione vincente in questo giro.`);
  } else {
    say(isFree ? `Giro gratis concluso · ne restano ${state.freeSpins}.` : 'Giro terminato. La prossima combinazione è tutta da scoprire.');
  }
  update();
}

function openRules() {
  const denominator = bonusFrequency(slot, state.gear);
  const symbol = slot.symbols?.find((item) => item.id === slot.featureSymbol);
  const featureChance = slot.id === 'turbo-jackpot'
    ? 100 * symbol.weight * slot.gearFactors[state.gear - 1] / slot.symbols.reduce((sum, item) => sum + item.weight * (item.feature ? slot.gearFactors[state.gear - 1] : 1), 0)
    : symbol?.weight;
  const symbolTotal = slot.symbols?.reduce((sum, item) => sum + item.weight * (slot.id === 'turbo-jackpot' && item.feature ? slot.gearFactors[state.gear - 1] : 1), 0) || 0;
  const symbolWeight = (item) => item.weight * (slot.id === 'turbo-jackpot' && item.feature ? slot.gearFactors[state.gear - 1] : 1);
  const body = $('#rules-content');
  const recipes = slot.recipes || slot.alchemyRecipes || [];
  const combinations = recipes.map(recipe => {
    const names = recipe.needs.map(id => slot.symbols.find(s => s.id === id).name);
    return `<p><b>${recipe.name} ×${recipe.pay}</b><br>${names.join(' + ')}</p>`;
  }).join('');
  const symbols = slot.symbols?.map((item,i) => `<div class="rule-symbol">${sprite(slot,i)}${item.name}</div><strong>${recipes.length && !item.feature ? (100 * symbolWeight(item) / symbolTotal).toFixed(2) + '%' : item.feature ? `Bonus · ${(100 * symbolWeight(item) / symbolTotal).toFixed(2)}%` : `${(100 * symbolWeight(item) / symbolTotal).toFixed(2)}% · ×${item.pay}`}</strong>`).join('') || '';
  body.innerHTML = `
    <p class="eyebrow">ISTRUZIONI · ${slot.cols || 6}×${slot.rows || 6}</p>
    <h2>${slot.name}</h2>
    <p>${slot.tagline}</p>
    <h3>Come si gioca</h3><p>${describeMechanic(slot)}</p>
    ${combinations}<h3>Bonus</h3><p>${slot.feature}</p>
    ${symbol ? `<div class="rules-table"><div>Probabilità del simbolo bonus per casella</div><strong>${featureChance.toFixed(2)}%${slot.id === 'turbo-jackpot' ? ` · marcia ${state.gear}` : ''}</strong><div>Attivazione sulla griglia iniziale</div><strong>${slot.trigger} o più</strong><div>Frequenza teorica indicativa</div><strong>circa 1 ogni ${fmt.format(denominator)} giri</strong></div>` : ''}
    ${symbols ? `<h3>Probabilità dei simboli e coefficienti</h3><div class="rules-table">${symbols}</div>` : ''}
    <p>La frequenza indicata deriva dai pesi del singolo simbolo bonus e dalla dimensione della griglia iniziale. Le vincite sono casuali e indipendenti. La macchina usa soltanto crediti finti.</p>`;
  $('#rules-dialog').showModal();
}

function describeMechanic(slotInfo) {
  if (slotInfo.id === 'manga-rush') return 'Leggi le 12 linee da destra verso sinistra. Servono almeno tre simboli uguali consecutivi dal bordo destro. Nei giri gratis ogni linea può pagare anche da sinistra, compresa una linea completa.';
  if (slotInfo.id === 'valle-vento') return 'Unisci almeno quattro simboli uguali in orizzontale o verticale. Nubi è il Wild. Durante il bonus i simboli entrano dal basso e la prima cascata parte da ×1,5.';
  if (slotInfo.id === 'blood-moon') return 'Le linee ways pagano da sinistra a destra. Le lune rosse trasformano pipistrelli e lupi vicini in Wild vampiro.';
  if (slotInfo.id === 'jurassic-gold') return 'Le colonne consecutive formano modi vincenti. Le uova si schiudono a ogni giro in un Wild, un dinosauro o ambra.';
  if (slotInfo.id === 'frozen-kingdom') return 'I grappoli adiacenti vincono. Alcuni simboli sono congelati e bloccano la caduta finché una cascata vicina non li rompe.';
  if (slotInfo.id === 'turbo-jackpot') return 'Le linee vincono da sinistra a destra. La marcia cambia il moltiplicatore e la probabilità di trovare il simbolo Nitro.';
  if (slotInfo.id === 'arcane-academy') return 'Combina le rune richieste da una formula. Le pozioni Wild possono sostituire un ingrediente mancante.';
  if (slotInfo.id === 'pizza-mania') return 'Completa le ricette con gli ingredienti estratti. Lo Chef Wild può sostituire un ingrediente mancante.';
  if (slotInfo.game === 'lines') return 'Si vince con simboli uguali contigui da sinistra a destra sulle linee attive.';
  if (slotInfo.game === 'ways') return 'Simboli uguali su colonne consecutive creano combinazioni in qualsiasi posizione della colonna.';
  if (slotInfo.game === 'hold') return 'Le combinazioni vincono sulle linee. Sei monete attivano una sequenza di respin con le monete già raccolte bloccate.';
  if (slotInfo.id === 'cosmic-collapse') return 'I grappoli adiacenti si dissolvono. La gravità cambia e il moltiplicatore sale con le cascate.';
  if (slotInfo.id === 'candy-blast') return 'Cinque simboli adiacenti formano un grappolo. Le bombe vicine esplodono e liberano spazio per nuove cascate.';
  if (slotInfo.id === 'krakens-treasure') return 'Quattro simboli adiacenti formano un grappolo. I tentacoli Wild sostituiscono gli altri simboli.';
  return 'I simboli adiacenti formano grappoli e possono attivare cascate consecutive.';
}

function boot() {
  document.title = `${slot.name} — Marea Viva`;
  $('#machine').dataset.game = slot.id;
  $('#machine').classList.add(`theme-${slot.id}`);
  $('#machine').style.setProperty('--accent', slot.accent);
  $('#machine-mark').textContent = slot.mark;
  document.querySelector('.machine-header').insertAdjacentHTML('beforeend',
    `<div class="scenery art-${slot.art}" aria-hidden="true">${panorama(slot)}</div>`);
  $('#machine-title').textContent = slot.name;
  $('#machine-eyebrow').textContent = slot.eyebrow;
  $('#volatility').textContent = slot.volatility;
  $('#mechanic-label').textContent = slot.eyebrow;
  $('#gear-control').hidden = slot.id !== 'turbo-jackpot';
  board.style.setProperty('--cols', slot.cols);
  board.style.setProperty('--rows', slot.rows);
  board.style.setProperty('--ratio', `${slot.cols}/${slot.rows}`);
  const symbols = slot.symbols;
  paintBoard(Array.from({ length: slot.cols * slot.rows }, (_, index) => symbols[index % symbols.length]));
  update();
  history.pushState({ slotSession: true }, '', location.href);
  window.addEventListener('popstate', () => {
    if (state.credits < bets[0] && state.freeSpins === 0 && state.pendingRouteBet === null) location.href = 'index.html';
    else {
      history.pushState({ slotSession: true }, '', location.href);
      say('Termina crediti e giri gratis per cambiare macchina.');
    }
  });
  if (state.pendingRouteBet !== null) $('#bonus-dialog').showModal();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

$('#spin').addEventListener('click', spin);
$('#fast-forward').addEventListener('click', () => { fast = true; });
$('#bet-down').addEventListener('click', () => { const i = bets.indexOf(state.bet); if (!busy && i > 0) { state.bet = bets[i - 1]; save(); update(); } });
$('#bet-up').addEventListener('click', () => { const i = bets.indexOf(state.bet); if (!busy && i < bets.length - 1) { state.bet = bets[i + 1]; save(); update(); } });
document.querySelectorAll('[data-gear]').forEach((button) => button.addEventListener('click', () => {
  const gear = Number(button.dataset.gear);
  if (slot.id !== 'turbo-jackpot' || busy || ![1, 2, 3].includes(gear)) return;
  state.gear = gear; save(); update();
  const descriptions = { 1: 'Marcia Pista · moltiplicatore ridotto, bonus meno frequente.', 2: 'Marcia Sport · assetto bilanciato.', 3: 'Marcia Turbo · moltiplicatore alto, bonus più frequente.' };
  say(descriptions[gear]);
}));
$('#rules-open').addEventListener('click', openRules);
$('#sound-toggle').addEventListener('click', () => { state.sound = !state.sound; $('#sound-toggle').setAttribute('aria-pressed', String(state.sound)); save(); tone(500, 800); });
$('#switch-slot').addEventListener('click', () => { if (!$('#switch-slot').disabled) location.href = 'index.html'; });
$('#lobby-back').addEventListener('click', (event) => { if ($('#lobby-back').getAttribute('aria-disabled') === 'true') event.preventDefault(); });
document.querySelectorAll('[data-route]').forEach((button) => button.addEventListener('click', () => {
  const route = resolveRoute(slot, state.pendingRouteBet || state.bet, button.dataset.route, secureRandom);
  state.credits += route.award;
  state.pendingRouteBet = null;
  $('#bonus-dialog').close();
  $('#win').dataset.value = String(route.award);
  save(); update(); setEffect(route.success ? 'FORZIERE TROVATO' : 'MARE IN TEMPESTA'); say(route.label); tone(460, route.success ? 1060 : 240, .3);
}));
$('#bonus-dialog').addEventListener('cancel', (event) => { if (state.pendingRouteBet !== null) event.preventDefault(); });
document.documentElement.style.setProperty('--accent', slot.accent);
$('#sound-toggle').setAttribute('aria-pressed', String(state.sound));
boot();

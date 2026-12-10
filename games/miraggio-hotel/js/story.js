/* ============================================================
   MIRAGGIO HOTEL — motore narrativo & visual novel (story.js)
   Carica DOPO data.js e story-data.js, PRIMA di core.js.
   Espone window.MIRAGGIO_STORY (e module.exports in node).
   ============================================================ */
(function (root) {
  "use strict";

  let API = null;
  let ACTIVE = null; // { sceneId, nodeId, text, fullText, typingTimer, revealed, choices, onDone }
  let UI = null;     // { style, root, card, avatar, name, role, text, choices, close, nextHint }
  const RECENT_AMBIENT = {}; // botId -> [last lines]
  const RECENT_BANTER = [];  // [last banter indices]

  function data() {
    return root.MIRAGGIO_STORY_DATA || (typeof require === 'function' ? require('./story-data.js') : null);
  }

  /* ---------- accesso sicuro alle API ---------- */
  function call(fn, ...args) {
    if (API && typeof API[fn] === 'function') {
      try { return API[fn](...args); } catch (_) { return undefined; }
    }
    return undefined;
  }

  function getState() {
    let s = call('state');
    if (!s || typeof s !== 'object') {
      if (!API) return defaultStoryState();
      s = {};
    }
    if (!s.story || typeof s.story !== 'object') {
      s.story = defaultStoryState();
    }
    const st = s.story;
    if (typeof st.chapter !== 'number' || st.chapter < 1) st.chapter = 1;
    if (!st.flags || typeof st.flags !== 'object') st.flags = {};
    if (!st.counters || typeof st.counters !== 'object') st.counters = {};
    if (!st.choices || typeof st.choices !== 'object') st.choices = {};
    if (!st.seen || typeof st.seen !== 'object') st.seen = {};
    if (!st.daily || typeof st.daily !== 'object') st.daily = {};
    if (!st.mem || typeof st.mem !== 'object') st.mem = {};
    if (st.ending === undefined) st.ending = null;
    return st;
  }

  function defaultStoryState() {
    return { chapter: 1, flags: {}, counters: {}, choices: {}, seen: {}, ending: null, daily: {}, mem: {} };
  }

  function saveState() { call('save'); }

  function getNick() { return call('nick') || 'Ospite'; }

  function formatText(str, botId) {
    if (!str) return '';
    const bName = botId ? (call('botName', botId) || botId) : '';
    return String(str)
      .replace(/\{nick\}/g, getNick())
      .replace(/\{bot\}/g, bName);
  }

  /* ---------- valutazione condizioni (if) ---------- */
  function checkConds(conds) {
    if (!conds || !conds.length) return true;
    const st = getState();
    for (let i = 0; i < conds.length; i++) {
      const c = String(conds[i]);
      if (c.startsWith('!flag.')) {
        if (st.flags[c.slice(6)]) return false;
      } else if (c.startsWith('flag.')) {
        if (!st.flags[c.slice(5)]) return false;
      } else if (c.startsWith('lvl.')) {
        const m = c.match(/^lvl\.([^>=]+)>=(\d+)$/);
        if (m && (call('level', m[1]) || 0) < Number(m[2])) return false;
      } else if (c.startsWith('chapter>=')) {
        if (st.chapter < Number(c.slice(9))) return false;
      } else if (c.startsWith('tod=')) {
        const tod = call('timeOfDay') || 'giorno';
        if (!c.slice(4).split('|').includes(tod)) return false;
      } else if (c.startsWith('room=')) {
        const rm = call('room') || 'atrio';
        if (!c.slice(5).split('|').includes(rm)) return false;
      } else if (c.startsWith('weather=')) {
        const w = call('weather') || 'sun';
        if (!c.slice(8).split('|').includes(w)) return false;
      } else if (c.startsWith('season=')) {
        const se = call('season') || 'estate';
        if (!c.slice(7).split('|').includes(se)) return false;
      } else if (c === '!ending') {
        if (st.ending) return false;
      } else if (c.startsWith('ending=')) {
        if (st.ending !== c.slice(7)) return false;
      } else if (c.startsWith('choice.')) {
        const parts = c.slice(7).split('=');
        if (st.choices[parts[0]] !== parts[1]) return false;
      } else if (c.startsWith('seen.')) {
        if (!st.seen[c.slice(5)]) return false;
      } else if (c.startsWith('n.')) {
        const m = c.match(/^n\.([^>=]+)>=(\d+)$/);
        if (m && (st.counters[m[1]] || 0) < Number(m[2])) return false;
      } else if (c.startsWith('bot.')) {
        const bots = call('roomBots') || [];
        if (!bots.includes(c.slice(4))) return false;
      } else if (c.startsWith('pl>=')) {
        if ((call('playerLevel') || 1) < Number(c.slice(4))) return false;
      }
    }
    return true;
  }

  /* ---------- applicazione effetti (fx) ---------- */
  function applyFx(fx, botId) {
    if (!fx || typeof fx !== 'object') return null;
    const st = getState();
    if (fx.aff && botId) call('addAffinity', botId, fx.aff);
    if (fx.coins) call('addCoins', fx.coins);
    if (fx.xp) call('xp', fx.xp);
    if (fx.acc) call('grantAcc', fx.acc);
    if (fx.set) st.flags[fx.set] = true;
    if (fx.unset) delete st.flags[fx.unset];
    if (fx.inc) st.counters[fx.inc] = (st.counters[fx.inc] || 0) + 1;
    if (fx.choice && typeof fx.choice === 'object') {
      Object.keys(fx.choice).forEach(k => { st.choices[k] = fx.choice[k]; });
    }
    if (fx.diary) call('diary', formatText(fx.diary, botId));
    if (fx.toast) call('toast', formatText(fx.toast, botId));
    if (fx.emoji) call('fx', fx.emoji);
    if (fx.ending) st.ending = fx.ending;
    if (fx.mem && botId) {
      if (!st.mem[botId]) st.mem[botId] = [];
      st.mem[botId].push(fx.mem);
    }
    saveState();
    checkChapterProgress();
    return fx.chain || null;
  }

  /* ---------- obiettivi e avanzamento capitolo ---------- */
  function isGoalDone(goal) {
    const st = getState();
    if (!goal) return false;
    switch (goal.kind) {
      case 'flag': return !!st.flags[goal.flag];
      case 'flags': {
        const prefix = goal.prefix || '';
        const count = Object.keys(st.flags).filter(k => k.startsWith(prefix) && st.flags[k]).length;
        return count >= (goal.n || 1);
      }
      case 'rooms': {
        const visited = new Set(call('visitedRooms') || []);
        Object.keys(st.flags).forEach(k => { if (k.startsWith('_rm_') && st.flags[k]) visited.add(k.slice(4)); });
        const list = goal.list || [];
        const matched = list.filter(r => visited.has(r)).length;
        return matched >= (goal.n || 1);
      }
      case 'room': {
        const cur = call('room');
        const tod = call('timeOfDay');
        const todOk = !goal.tod || goal.tod.includes(tod);
        if (cur === goal.room && todOk) {
          st.flags['_goal_' + goal.id] = true;
          return true;
        }
        return !!st.flags['_goal_' + goal.id];
      }
      case 'emote': {
        if (goal.near) {
          return (st.counters['emote_' + goal.id2 + '_' + goal.near] || 0) >= (goal.n || 1);
        }
        const used = call('emotesUsed');
        const fromCounter = st.counters['emote_' + goal.id2] || 0;
        const fromApi = (used && typeof used === 'object') ? (used[goal.id2] || 0) : 0;
        return Math.max(fromCounter, fromApi) >= (goal.n || 1);
      }
      case 'minigame': {
        if (goal.id2) {
          return (st.counters['mg_' + goal.id2] || 0) >= (goal.n || 1);
        }
        return (st.counters['mg_any'] || 0) >= (goal.n || 1);
      }
      case 'clues': {
        const apiClues = call('mysteryClues');
        const cApi = Array.isArray(apiClues) ? apiClues.length : (typeof apiClues === 'number' ? apiClues : 0);
        return Math.max(cApi, st.counters['clues'] || 0) >= (goal.n || 1);
      }
      case 'mystery': {
        let solved = st.counters['mysteries'] || 0;
        if (API && typeof API.isMysterySolved === 'function') {
          const ms = ['mystery_1', 'mystery_2', 'mystery_3', 'mystery_4', 'mystery_5',
                      'mystery_dark_1', 'mystery_neon_1', 'mystery_steam_1', 'mystery_dark_2', 'mystery_neon_2', 'mystery_steam_2'];
          const apiSolved = ms.filter(id => call('isMysterySolved', id)).length;
          solved = Math.max(solved, apiSolved);
        }
        return solved >= (goal.n || 1);
      }
      case 'level': return (call('level', goal.bot) || 0) >= (goal.n || 1);
      case 'ending': return !!st.ending;
      default: return false;
    }
  }

  function currentChapterObj() {
    const D = data();
    if (!D || !D.chapters) return null;
    const st = getState();
    return D.chapters[st.chapter - 1] || null;
  }

  function checkChapterProgress() {
    const D = data();
    if (!D || !D.chapters) return false;
    const st = getState();
    const ch = D.chapters[st.chapter - 1];
    if (!ch) return false;
    const allDone = ch.goals.every(g => isGoalDone(g));
    if (!allDone) return false;

    if (ch.reward) {
      if (ch.reward.coins) call('addCoins', ch.reward.coins);
      if (ch.reward.xp) call('xp', ch.reward.xp);
      if (ch.reward.flag) st.flags[ch.reward.flag] = true;
      if (ch.reward.toast) call('toast', ch.reward.toast);
    }
    if (ch.recap) call('diary', ch.recap);
    st.chapter += 1;
    saveState();
    return true;
  }

  /* ---------- motore scene (visual novel) ---------- */
  function startScene(sceneId, onDone) {
    const D = data();
    const sc = D && D.scenes && D.scenes[sceneId];
    if (!sc) return null;
    const st = getState();
    st.seen[sceneId] = true;
    saveState();
    ACTIVE = {
      sceneId: sceneId,
      nodeId: sc.start,
      revealed: false,
      fullText: '',
      text: '',
      typingTimer: null,
      choices: null,
      onDone: onDone || null,
      lastBot: null
    };
    return stepNode();
  }

  function stepNode() {
    if (!ACTIVE) return null;
    const D = data();
    const sc = D.scenes[ACTIVE.sceneId];
    let guard = 0;
    while (ACTIVE && ACTIVE.nodeId && guard++ < 64) {
      const nd = sc.nodes[ACTIVE.nodeId];
      if (!nd) { closeScene(); return null; }
      if (nd.if && !checkConds(nd.if)) {
        if (nd.next) { ACTIVE.nodeId = nd.next; continue; }
        closeScene(); return null;
      }
      if (nd.ch) {
        const visible = [];
        nd.ch.forEach((c, idx) => {
          if (!c.if || checkConds(c.if)) visible.push({ idx: idx, t: formatText(c.t, ACTIVE.lastBot), raw: c });
        });
        if (!visible.length) { closeScene(); return null; }
        ACTIVE.choices = visible;
        renderOverlay();
        return snapshot();
      }
      if (nd.fx && !nd.s) {
        const chain = applyFx(nd.fx, ACTIVE.lastBot);
        if (chain) { startScene(chain, ACTIVE.onDone); return snapshot(); }
        if (nd.next) { ACTIVE.nodeId = nd.next; continue; }
        closeScene(); return null;
      }
      // nodo testo o card
      ACTIVE.choices = null;
      if (nd.s && nd.s !== '_' && nd.s !== 'card' && nd.s !== 'p') ACTIVE.lastBot = nd.s;
      ACTIVE.speaker = nd.s;
      ACTIVE.emoji = nd.e || null;
      ACTIVE.fullText = formatText(nd.t, ACTIVE.lastBot);
      ACTIVE.revealed = false;
      if (nd.fx) {
        const chain = applyFx(nd.fx, ACTIVE.lastBot);
        if (chain) ACTIVE.pendingChain = chain;
      }
      renderOverlay();
      return snapshot();
    }
    closeScene();
    return null;
  }

  function advance() {
    if (!ACTIVE) return null;
    if (!ACTIVE.revealed) {
      finishTyping();
      return snapshot();
    }
    if (ACTIVE.choices) return snapshot();
    if (ACTIVE.pendingChain) {
      const nextScene = ACTIVE.pendingChain;
      ACTIVE.pendingChain = null;
      return startScene(nextScene, ACTIVE.onDone);
    }
    const D = data();
    const sc = D.scenes[ACTIVE.sceneId];
    const nd = sc.nodes[ACTIVE.nodeId];
    if (nd && nd.next && !nd.end) {
      ACTIVE.nodeId = nd.next;
      return stepNode();
    }
    closeScene();
    return null;
  }

  function choose(visibleIndex) {
    if (!ACTIVE || !ACTIVE.choices) return null;
    const item = ACTIVE.choices[visibleIndex];
    if (!item) return snapshot();
    const c = item.raw;
    ACTIVE.choices = null;
    let chain = null;
    if (c.fx) chain = applyFx(c.fx, ACTIVE.lastBot);
    if (chain) return startScene(chain, ACTIVE.onDone);
    if (c.go) {
      ACTIVE.nodeId = c.go;
      return stepNode();
    }
    closeScene();
    return null;
  }

  function finishTyping() {
    if (!ACTIVE) return;
    if (ACTIVE.typingTimer) { clearInterval(ACTIVE.typingTimer); ACTIVE.typingTimer = null; }
    ACTIVE.text = ACTIVE.fullText;
    ACTIVE.revealed = true;
    if (UI && UI.text) UI.text.textContent = ACTIVE.fullText;
  }

  function closeScene() {
    if (ACTIVE && ACTIVE.typingTimer) clearInterval(ACTIVE.typingTimer);
    const cb = ACTIVE && ACTIVE.onDone;
    ACTIVE = null;
    if (UI && UI.root) UI.root.style.display = 'none';
    if (typeof cb === 'function') cb();
  }

  function snapshot() {
    if (!ACTIVE) return null;
    return {
      sceneId: ACTIVE.sceneId,
      nodeId: ACTIVE.nodeId,
      speaker: ACTIVE.speaker,
      text: ACTIVE.fullText,
      choices: ACTIVE.choices ? ACTIVE.choices.map(c => c.t) : null
    };
  }

  /* ---------- UI Visual Novel (bottom sheet, z-index 80) ---------- */
  function ensureUI() {
    if (typeof document === 'undefined' || !document.body) return null;
    if (UI) return UI;

    const style = document.createElement('style');
    style.id = 'miraggio-story-style';
    style.textContent = `
      #ms-overlay {
        position: fixed; left: 0; right: 0; bottom: 0; z-index: 80;
        display: none; justify-content: center;
        padding: 10px 12px calc(12px + env(safe-area-inset-bottom, 0px));
        pointer-events: none; font-family: system-ui, -apple-system, sans-serif;
      }
      #ms-sheet {
        pointer-events: auto; width: 100%; max-width: 680px;
        background: rgba(18, 20, 32, 0.96); color: #f6f3ea;
        border: 1px solid rgba(255, 215, 130, 0.35); border-radius: 18px;
        box-shadow: 0 12px 36px rgba(0,0,0,0.55); padding: 14px 16px;
        backdrop-filter: blur(8px);
      }
      #ms-header { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
      #ms-avatar {
        width: 52px; height: 52px; border-radius: 50%; flex-shrink: 0;
        background: rgba(255,255,255,0.08); border: 2px solid rgba(255, 215, 130, 0.5);
        display: flex; align-items: center; justify-content: center; overflow: hidden;
        font-size: 24px;
      }
      #ms-avatar canvas { width: 52px; height: 52px; display: block; }
      #ms-meta { flex: 1; min-width: 0; }
      #ms-name { font-weight: 700; font-size: 16px; color: #ffd98e; }
      #ms-role { font-size: 12px; opacity: 0.78; }
      #ms-close {
        width: 36px; height: 36px; border-radius: 50%; border: none;
        background: rgba(255,255,255,0.1); color: #fff; font-size: 16px; cursor: pointer;
      }
      #ms-body { font-size: 15px; line-height: 1.48; min-height: 48px; cursor: pointer; }
      #ms-card {
        text-align: center; padding: 14px 8px; font-size: 19px; font-weight: 700;
        color: #ffe29f; letter-spacing: 0.3px;
      }
      #ms-choices { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
      .ms-choice {
        min-height: 44px; padding: 10px 14px; border-radius: 12px;
        border: 1px solid rgba(255, 215, 130, 0.4); background: rgba(255, 215, 130, 0.12);
        color: #fff8e7; font-size: 14px; text-align: left; cursor: pointer;
      }
      .ms-choice:hover { background: rgba(255, 215, 130, 0.24); }
      #ms-hint { font-size: 11px; opacity: 0.6; text-align: right; margin-top: 6px; }
    `;
    document.head.appendChild(style);

    const rootEl = document.createElement('div');
    rootEl.id = 'ms-overlay';
    rootEl.innerHTML = `
      <div id="ms-sheet" role="dialog" aria-live="polite">
        <div id="ms-header">
          <div id="ms-avatar"></div>
          <div id="ms-meta"><div id="ms-name"></div><div id="ms-role"></div></div>
          <button id="ms-close" type="button" aria-label="Chiudi">✕</button>
        </div>
        <div id="ms-card" style="display:none"></div>
        <div id="ms-body"></div>
        <div id="ms-choices"></div>
        <div id="ms-hint">Tocca per continuare</div>
      </div>
    `;
    document.body.appendChild(rootEl);

    UI = {
      style: style,
      root: rootEl,
      header: rootEl.querySelector('#ms-header'),
      avatar: rootEl.querySelector('#ms-avatar'),
      name: rootEl.querySelector('#ms-name'),
      role: rootEl.querySelector('#ms-role'),
      close: rootEl.querySelector('#ms-close'),
      card: rootEl.querySelector('#ms-card'),
      text: rootEl.querySelector('#ms-body'),
      choices: rootEl.querySelector('#ms-choices'),
      hint: rootEl.querySelector('#ms-hint')
    };

    UI.close.addEventListener('click', (e) => { e.stopPropagation(); closeScene(); });
    UI.text.addEventListener('click', () => advance());
    UI.card.addEventListener('click', () => advance());
    return UI;
  }

  function renderOverlay() {
    if (!ACTIVE) return;
    if (typeof document === 'undefined' || !document.body) {
      ACTIVE.text = ACTIVE.fullText;
      ACTIVE.revealed = true;
      return;
    }
    const ui = ensureUI();
    if (!ui) return;
    ui.root.style.display = 'flex';
    ui.choices.innerHTML = '';

    if (ACTIVE.speaker === 'card') {
      ui.header.style.display = 'none';
      ui.text.style.display = 'none';
      ui.card.style.display = 'block';
      ui.card.textContent = (ACTIVE.emoji ? ACTIVE.emoji + ' ' : '') + ACTIVE.fullText;
      ACTIVE.revealed = true;
      ui.hint.style.display = 'block';
      return;
    }

    ui.card.style.display = 'none';
    ui.header.style.display = 'flex';
    ui.text.style.display = 'block';

    if (ACTIVE.speaker === '_' || !ACTIVE.speaker) {
      ui.name.textContent = 'Narratore';
      ui.role.textContent = 'Miraggio Hotel';
      ui.avatar.textContent = '📖';
    } else if (ACTIVE.speaker === 'p') {
      ui.name.textContent = getNick();
      ui.role.textContent = 'Ospite';
      ui.avatar.textContent = '🧑';
    } else {
      const info = call('botInfo', ACTIVE.speaker) || {};
      ui.name.textContent = call('botName', ACTIVE.speaker) || info.name || ACTIVE.speaker;
      ui.role.textContent = info.role || 'Ospite del Miraggio';
      ui.avatar.innerHTML = '';
      if (API && typeof API.drawPortrait === 'function') {
        const cv = document.createElement('canvas');
        cv.width = 52; cv.height = 52;
        ui.avatar.appendChild(cv);
        call('drawPortrait', ACTIVE.speaker, cv);
      } else {
        ui.avatar.textContent = info.emoji || '💬';
      }
    }

    if (ACTIVE.choices) {
      ACTIVE.revealed = true;
      ui.text.textContent = ACTIVE.fullText || '';
      ui.hint.style.display = 'none';
      ACTIVE.choices.forEach((c, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ms-choice';
        btn.textContent = c.t;
        btn.addEventListener('click', (e) => { e.stopPropagation(); choose(i); });
        ui.choices.appendChild(btn);
      });
      return;
    }

    ui.hint.style.display = 'block';
    if (ACTIVE.typingTimer) clearInterval(ACTIVE.typingTimer);
    let pos = 0;
    const full = ACTIVE.fullText;
    ui.text.textContent = '';
    ACTIVE.typingTimer = setInterval(() => {
      pos += 2;
      if (pos >= full.length) {
        finishTyping();
      } else {
        ACTIVE.text = full.slice(0, pos);
        ui.text.textContent = ACTIVE.text;
      }
    }, 18);
  }

  /* ---------- API pubblica ---------- */
  function attach(api) { API = api || null; return true; }
  function isReady() { return !!(API && data()); }

  function talk(botId) {
    if (!botId) return null;
    const D = data();
    if (!D) return null;
    const st = getState();
    const ch = currentChapterObj();

    // 1. Se l'intro del capitolo corrente non è stata vista, mostrala prima (o su lola)
    if (ch && ch.intro && !st.seen[ch.intro]) {
      return startScene(ch.intro);
    }

    // 2. Cerca beat del capitolo corrente per questo bot
    if (ch && ch.beats) {
      for (let i = 0; i < ch.beats.length; i++) {
        const b = ch.beats[i];
        if (b.bot !== botId) continue;
        if (st.seen[b.scene] && (!b.needs || !b.needs.length)) continue;
        // Se la scena ha già completato il flag o è già stata vista, salta
        if (st.flags[b.scene] || st.seen[b.scene]) continue;
        if (b.cond && !checkConds(b.cond)) {
          if (b.wait) {
            const msg = formatText(b.wait, botId);
            call('say', botId, msg, 4500);
            return { wait: msg, bot: botId };
          }
          continue;
        }
        const needsOk = !b.needs || b.needs.every(gid => {
          const g = ch.goals.find(x => x.id === gid);
          return g ? isGoalDone(g) : true;
        });
        if (!needsOk) {
          const msg = formatText(b.wait || "Non ancora, {nick}.", botId);
          call('say', botId, msg, 4500);
          return { wait: msg, bot: botId };
        }
        return startScene(b.scene);
      }
    }

    // 3. Scena amicizia per livello
    const lvlList = D.levels && D.levels[botId];
    if (lvlList) {
      const botLvl = call('level', botId) || 0;
      for (let i = 0; i < lvlList.length; i++) {
        const entry = lvlList[i];
        if (botLvl >= entry.lvl && !st.seen[entry.id]) {
          return startScene(entry.id);
        }
      }
    }

    // 4. Chiacchiera giornaliera a rotazione
    const dailyList = (D.daily && D.daily[botId]) || [];
    const eligible = dailyList.filter(d => !d.cond || checkConds(d.cond));
    const pool = eligible.length ? eligible : dailyList;
    if (pool.length) {
      const rec = st.daily[botId] || { idx: 0 };
      const pick = pool[rec.idx % pool.length];
      st.daily[botId] = { idx: (rec.idx + 1) % pool.length };
      saveState();
      const line = pick.lines && pick.lines[0] ? formatText(pick.lines[0][1], botId) : '';
      if (line) {
        call('say', botId, line, 4000);
        return { daily: pick.id, text: line, bot: botId };
      }
    }

    // 5. Fallback post-finale o voice
    if (st.ending && D.post && D.post[st.ending]) {
      const msg = formatText(D.post[st.ending], botId);
      call('say', botId, msg, 4000);
      return { post: msg, bot: botId };
    }
    const v = D.voice && D.voice[botId];
    const fallback = (v ? v.tic : '') + "Ciao " + getNick() + "!";
    call('say', botId, fallback, 3500);
    return { text: fallback, bot: botId };
  }

  function pickNonRepeating(pool, recentList) {
    if (!pool || !pool.length) return null;
    if (pool.length === 1) return pool[0];
    const filtered = pool.filter(x => !recentList.includes(x));
    const source = filtered.length ? filtered : pool;
    const choice = source[Math.floor(Math.random() * source.length)];
    recentList.push(choice);
    if (recentList.length > Math.min(3, pool.length - 1)) recentList.shift();
    return choice;
  }

  function ambientLine(botId) {
    const D = data();
    if (!D || !D.ambient) return null;
    const pool = [];
    if (botId && D.ambient.byBot && D.ambient.byBot[botId]) {
      pool.push(...D.ambient.byBot[botId]);
    }
    const tod = call('timeOfDay');
    if (tod && D.ambient.byTod && D.ambient.byTod[tod]) pool.push(...D.ambient.byTod[tod]);
    const w = call('weather');
    if (w && D.ambient.byWeather && D.ambient.byWeather[w]) pool.push(...D.ambient.byWeather[w]);
    const se = call('season');
    if (se && D.ambient.bySeason && D.ambient.bySeason[se]) pool.push(...D.ambient.bySeason[se]);
    if (!pool.length) return null;

    const key = botId || '_global';
    if (!RECENT_AMBIENT[key]) RECENT_AMBIENT[key] = [];
    const picked = pickNonRepeating(pool, RECENT_AMBIENT[key]);
    return picked ? formatText(picked, botId) : null;
  }

  function banter(roomId, botIds) {
    const D = data();
    if (!D || !D.banter || !Array.isArray(botIds) || botIds.length < 2) return null;
    const set = new Set(botIds);
    const candidates = [];
    D.banter.forEach((b, idx) => {
      if (b.bots.every(id => set.has(id))) {
        if (!b.rooms || !roomId || b.rooms.includes(roomId)) {
          if (!b.cond || checkConds(b.cond)) candidates.push({ idx: idx, b: b });
        }
      }
    });
    if (!candidates.length) return null;
    const fresh = candidates.filter(c => !RECENT_BANTER.includes(c.idx));
    const source = fresh.length ? fresh : candidates;
    const pick = source[Math.floor(Math.random() * source.length)];
    RECENT_BANTER.push(pick.idx);
    if (RECENT_BANTER.length > Math.min(6, D.banter.length - 1)) RECENT_BANTER.shift();
    return pick.b.lines.map(([sp, txt]) => [sp, formatText(txt, sp)]);
  }

  function normalizeText(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s']/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function chatReply(text, nearestBotId) {
    const clean = normalizeText(text);
    if (!clean || !nearestBotId) return null;
    const D = data();
    if (!D || !D.chat || !D.chat.intents) return null;

    for (let i = 0; i < D.chat.intents.length; i++) {
      const intent = D.chat.intents[i];
      const matched = intent.keys.some(k => {
        const nk = normalizeText(k);
        if (!nk) return false;
        const esc = nk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp('(?:^|\\s)' + esc + '(?:$|\\s)');
        return re.test(clean);
      });
      if (matched) {
        const rep = intent.replies[nearestBotId] || intent.replies._def;
        if (rep) return formatText(rep, nearestBotId);
      }
    }

    const fbs = D.chat.fallbacks || ["Interessante, {nick}!"];
    const v = D.voice && D.voice[nearestBotId];
    const fb = fbs[Math.abs(clean.length + (nearestBotId.charCodeAt(0) || 0)) % fbs.length];
    return (v ? v.tic : '') + formatText(fb, nearestBotId);
  }

  function onEvent(type, payload) {
    const st = getState();
    const p = payload || {};
    if (type === 'enterRoom' || type === 'room') {
      const rm = typeof p === 'string' ? p : p.room;
      if (rm) st.flags['_rm_' + rm] = true;
    } else if (type === 'emote') {
      const eid = typeof p === 'string' ? p : p.id;
      if (eid) {
        st.counters['emote_' + eid] = (st.counters['emote_' + eid] || 0) + 1;
        if (p.near) st.counters['emote_' + eid + '_' + p.near] = (st.counters['emote_' + eid + '_' + p.near] || 0) + 1;
        if (Array.isArray(p.bots)) {
          p.bots.forEach(b => {
            st.counters['emote_' + eid + '_' + b] = (st.counters['emote_' + eid + '_' + b] || 0) + 1;
          });
        }
      }
    } else if (type === 'minigame') {
      const mid = typeof p === 'string' ? p : p.id;
      st.counters['mg_any'] = (st.counters['mg_any'] || 0) + 1;
      if (mid) st.counters['mg_' + mid] = (st.counters['mg_' + mid] || 0) + 1;
    } else if (type === 'clue') {
      st.counters['clues'] = (st.counters['clues'] || 0) + 1;
    } else if (type === 'mystery') {
      st.counters['mysteries'] = (st.counters['mysteries'] || 0) + 1;
    }
    saveState();
    checkChapterProgress();
  }

  function chapterInfo() {
    const D = data();
    const st = getState();
    const ch = currentChapterObj();
    if (!ch) {
      return {
        chapter: st.chapter,
        done: true,
        ending: st.ending,
        title: st.ending && D && D.endings && D.endings[st.ending] ? D.endings[st.ending].title : 'Epilogo',
        goals: []
      };
    }
    return {
      chapter: st.chapter,
      id: ch.id,
      title: ch.title,
      emoji: ch.emoji,
      hint: ch.hint,
      done: false,
      ending: st.ending,
      goals: ch.goals.map(g => ({ id: g.id, text: g.text, obj: g.obj, done: isGoalDone(g) }))
    };
  }

  function chip() {
    const info = chapterInfo();
    if (info.done) {
      return `✨ ${info.title}`;
    }
    const doneCount = info.goals.filter(g => g.done).length;
    return `${info.emoji} Cap.${info.chapter} · ${info.title} (${doneCount}/${info.goals.length})`;
  }

  function renderQuestLog(containerEl) {
    if (!containerEl) return;
    const info = chapterInfo();
    const goalsHtml = info.goals.map(g =>
      `<li class="ms-quest-goal ${g.done ? 'done' : ''}">${g.done ? '✅' : '⬜'} ${g.obj || g.text}</li>`
    ).join('');
    containerEl.innerHTML = `
      <div class="ms-quest-log">
        <div class="ms-quest-title">${info.emoji || '📖'} Capitolo ${info.chapter}: ${info.title}</div>
        ${info.hint ? `<p class="ms-quest-hint">${info.hint}</p>` : ''}
        <ul class="ms-quest-list">${goalsHtml}</ul>
      </div>
    `;
  }

  function reset() {
    const s = call('state');
    if (s && typeof s === 'object') {
      s.story = defaultStoryState();
      saveState();
    }
    closeScene();
  }

  function validate() {
    const D = data();
    const errors = [];
    if (!D) return { ok: false, errors: ['MIRAGGIO_STORY_DATA mancante'] };
    if (!Array.isArray(D.chapters) || D.chapters.length < 7) errors.push('Servono almeno 7 capitoli');
    (D.chapters || []).forEach(ch => {
      if (ch.intro && !D.scenes[ch.intro]) errors.push(`Intro mancante: ${ch.intro}`);
      (ch.beats || []).forEach(b => {
        if (!D.scenes[b.scene]) errors.push(`Scena beat mancante: ${b.scene}`);
      });
    });
    Object.keys(D.endings || {}).forEach(k => {
      const e = D.endings[k];
      if (!D.scenes[e.scene]) errors.push(`Scena epilogo mancante: ${e.scene}`);
    });
    if (!D.chat || !Array.isArray(D.chat.intents) || D.chat.intents.length < 30) errors.push('Servono >= 30 intenti chat');
    if (!Array.isArray(D.banter) || D.banter.length < 14) errors.push('Servono >= 14 coppie banter');
    Object.keys(D.scenes || {}).forEach(sid => {
      const sc = D.scenes[sid];
      if (!sc || !sc.start || !sc.nodes || !sc.nodes[sc.start]) errors.push(`Scena non valida: ${sid}`);
    });
    return { ok: errors.length === 0, errors: errors };
  }

  const API_EXPORT = {
    attach: attach,
    isReady: isReady,
    talk: talk,
    ambientLine: ambientLine,
    banter: banter,
    chatReply: chatReply,
    onEvent: onEvent,
    chapterInfo: chapterInfo,
    chip: chip,
    renderQuestLog: renderQuestLog,
    reset: reset,
    validate: validate,
    advance: advance,
    choose: choose,
    _data: data
  };

  root.MIRAGGIO_STORY = API_EXPORT;
  if (typeof module !== 'undefined' && module.exports) module.exports = API_EXPORT;
})(typeof window !== 'undefined' ? window : globalThis);

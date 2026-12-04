import './style.css';
import { MysticAudio } from './audio/MysticAudio';
import {
  CRYSTAL_BALL_ANSWERS,
  FORTUNE_COOKIES,
  getCompatibility,
  getDailyHoroscope,
  getLifePathNumber,
  getMoonPhase,
  synthesizeReading,
  ZODIAC_SIGNS,
  type DrawnCardEntry,
  type ReadingSynthesis,
} from './data/oracleTools';
import { ACHIEVEMENTS, DECKS, SPREADS, TAROT_CARDS, type DeckTheme, type SpreadDef } from './data/tarotDeck';
import { SanctuaryScene } from './render/SanctuaryScene';
import {
  evaluateAchievements,
  getDailyCardForDate,
  loadProfile,
  recordOracleToolUse,
  recordReading,
  saveProfile,
  todayIso,
} from './state/profileStore';
import { shareReadingPoster } from './ui/shareCard';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  void navigator.serviceWorker.register('./sw.js', { scope: './' });
}

type TabId = 'read' | 'daily' | 'oracle' | 'journal' | 'shop';
type ReadStep = 'setup' | 'draw' | 'reveal';
type OracleToolId = 'crystal' | 'cookie' | 'horoscope' | 'numerology' | 'compatibility';

const profile = loadProfile();
const audio = new MysticAudio();
audio.muted = profile.muted;

const getActiveDeck = (): DeckTheme => DECKS.find((d) => d.id === profile.activeDeckId) ?? DECKS[0];

const sceneEl = document.getElementById('scene')!;
const appEl = document.getElementById('app')!;
const sanctuary = new SanctuaryScene(sceneEl, getActiveDeck());

let activeTab: TabId = 'read';
let sheetCollapsed = false;
let toastMsg = '';
let toastTimer: number | null = null;

// Reading state
let readStep: ReadStep = 'setup';
let selectedSpreadId = 'three-card';
let question = '';
let drawnCards: DrawnCardEntry[] = [];
let revealedIndices = new Set<number>();
let currentSynthesis: ReadingSynthesis | null = null;
let readingSaved = false;
let reflectionNote = '';

// Oracle Tools state
let oracleTool: OracleToolId = 'crystal';
let crystalQuestion = '';
let crystalReply = 'Tap the Crystal Ball to peer through the astral mist.';
let cookieText = '';
let horoSign = 'aries';
let horoCat: 'love' | 'career' | 'health' = 'love';
let birthDate = '1995-06-15';
let compatA = 'aries';
let compatB = 'leo';

function showToast(msg: string): void {
  toastMsg = msg;
  if (toastTimer) window.clearTimeout(toastTimer);
  render();
  toastTimer = window.setTimeout(() => {
    toastMsg = '';
    render();
  }, 2800);
}

function getSelectedSpread(): SpreadDef {
  return SPREADS.find((s) => s.id === selectedSpreadId) ?? SPREADS[0];
}

function startReadingDraw(): void {
  const spread = getSelectedSpread();
  drawnCards = [];
  revealedIndices.clear();
  currentSynthesis = null;
  readingSaved = false;
  reflectionNote = '';
  readStep = 'draw';
  sheetCollapsed = true;

  const pool = [...TAROT_CARDS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  sanctuary.startFanDraw((fanIdx) => {
    if (drawnCards.length >= spread.cardCount) return;
    audio.playCardDraw();
    sanctuary.markFanCardPicked(fanIdx);
    const pos = spread.positions[drawnCards.length];
    const card = pool.pop()!;
    drawnCards.push({
      card,
      positionKey: pos.key,
      positionLabel: pos.label,
      reversed: Math.random() < 0.28,
    });

    if (drawnCards.length >= spread.cardCount) {
      enterRevealPhase(spread);
    } else {
      render();
    }
  });
  render();
}

function quickDrawRemaining(): void {
  const spread = getSelectedSpread();
  const usedIds = new Set(drawnCards.map((d) => d.card.id));
  const pool = TAROT_CARDS.filter((c) => !usedIds.has(c.id));
  while (drawnCards.length < spread.cardCount && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    const card = pool.splice(idx, 1)[0];
    const pos = spread.positions[drawnCards.length];
    drawnCards.push({
      card,
      positionKey: pos.key,
      positionLabel: pos.label,
      reversed: Math.random() < 0.28,
    });
  }
  audio.playCardDraw();
  enterRevealPhase(spread);
}

function enterRevealPhase(spread: SpreadDef): void {
  readStep = 'reveal';
  currentSynthesis = synthesizeReading(drawnCards, spread.id, question);
  sheetCollapsed = false;

  sanctuary.showSpread(spread, drawnCards, revealedIndices, (idx) => {
    if (!revealedIndices.has(idx)) {
      revealedIndices.add(idx);
      sanctuary.flipSpreadCard(idx);
      audio.playCardFlip(drawnCards[idx]?.card.arcana === 'major');
      render();
    }
  });
  render();
}

function revealAllCards(): void {
  drawnCards.forEach((d, i) => {
    if (!revealedIndices.has(i)) {
      revealedIndices.add(i);
      sanctuary.flipSpreadCard(i);
      if (i === 0) audio.playCardFlip(d.card.arcana === 'major');
    }
  });
  render();
}

function switchTab(tab: TabId): void {
  activeTab = tab;
  sheetCollapsed = false;
  if (tab === 'daily') {
    const daily = getDailyCardForDate();
    const single = SPREADS[0];
    sanctuary.showSpread(single, [daily], new Set([0]), () => {
      audio.playCardFlip(daily.card.arcana === 'major');
    });
  } else if (tab === 'oracle') {
    sanctuary.showOracleFocus();
  } else if (tab === 'read') {
    if (readStep === 'setup') sanctuary.showIdleStack();
  } else {
    sanctuary.showIdleStack();
  }
  render();
}

function render(): void {
  const moon = getMoonPhase();
  const spread = getSelectedSpread();

  let floatBanner = '';
  if (activeTab === 'read' && readStep === 'draw') {
    const rem = spread.cardCount - drawnCards.length;
    floatBanner = `
      <div class="float-banner interactive">
        <span>Swipe 3D fan · Tap ${rem} card${rem === 1 ? '' : 's'}</span>
        <button id="btn-quick-draw" class="icon-btn" style="font-size:11px">⚡ Quick Draw</button>
      </div>
    `;
  } else if (activeTab === 'read' && readStep === 'reveal' && revealedIndices.size < drawnCards.length) {
    floatBanner = `
      <div class="float-banner interactive">
        <span>Tap 3D cards on altar to flip (${revealedIndices.size}/${drawnCards.length})</span>
        <button id="btn-rev-all" class="icon-btn" style="font-size:11px">✨ Reveal All</button>
      </div>
    `;
  }

  appEl.innerHTML = `
    <header class="top-bar interactive">
      <div class="brand">✦ ARCANA 3D</div>
      <div class="top-pills">
        <span class="pill">${moon.emoji} ${moon.illumination}%</span>
        <span class="pill">🪙 ${profile.coins}</span>
        <span class="pill">🔥 ${profile.streak}d</span>
        <button id="btn-eye" class="icon-btn" title="Toggle 3D Sanctuary View">${sheetCollapsed ? '⬆️' : '👁'}</button>
        <button id="btn-mute" class="icon-btn" title="Mute Audio">${audio.muted ? '🔇' : '🔊'}</button>
      </div>
    </header>

    ${toastMsg ? `<div class="toast">${escapeHtml(toastMsg)}</div>` : ''}
    ${floatBanner}

    <div class="sheet-wrap">
      <section class="sheet interactive ${sheetCollapsed ? 'collapsed' : ''}" id="sheet">
        ${renderTabBody()}
      </section>

      <nav class="tabbar interactive">
        <button class="${activeTab === 'read' ? 'active' : ''}" data-tab="read"><span class="ico">🃏</span>Read</button>
        <button class="${activeTab === 'daily' ? 'active' : ''}" data-tab="daily"><span class="ico">☀</span>Daily</button>
        <button class="${activeTab === 'oracle' ? 'active' : ''}" data-tab="oracle"><span class="ico">🔮</span>Oracle</button>
        <button class="${activeTab === 'journal' ? 'active' : ''}" data-tab="journal"><span class="ico">📖</span>Journal</button>
        <button class="${activeTab === 'shop' ? 'active' : ''}" data-tab="shop"><span class="ico">✦</span>Shop</button>
      </nav>
    </div>
  `;

  bindGlobalEvents();
  bindTabEvents();
}

function renderTabBody(): string {
  if (activeTab === 'read') return renderReadTab();
  if (activeTab === 'daily') return renderDailyTab();
  if (activeTab === 'oracle') return renderOracleTab();
  if (activeTab === 'journal') return renderJournalTab();
  return renderShopTab();
}

function renderReadTab(): string {
  const spread = getSelectedSpread();

  if (readStep === 'setup') {
    const unlockedDecks = DECKS.filter((d) => profile.unlockedDecks.includes(d.id));
    const unlockedSpreads = SPREADS.filter((s) => profile.unlockedSpreads.includes(s.id));
    return `
      <h2>New 3D Tarot Reading</h2>
      <div class="chips">
        ${unlockedDecks
          .map(
            (d) =>
              `<button class="chip ${d.id === profile.activeDeckId ? 'active' : ''}" data-deck="${d.id}">✦ ${d.name}</button>`,
          )
          .join('')}
      </div>
      <div class="chips">
        ${unlockedSpreads
          .map(
            (s) =>
              `<button class="chip ${s.id === selectedSpreadId ? 'active' : ''}" data-spread="${s.id}">${s.name} (${s.cardCount})</button>`,
          )
          .join('')}
      </div>
      <p class="muted">${spread.description}</p>
      <input type="text" id="q-input" placeholder="Whisper your intention or question (optional)..." value="${escapeHtml(question)}" />
      <button id="btn-begin" class="btn primary">✨ Shuffle & Draw in 3D</button>
    `;
  }

  if (readStep === 'draw') {
    return `
      <h2>Drawing ${spread.name} (${drawnCards.length}/${spread.cardCount})</h2>
      <p class="muted">Swipe the 3D fan on the altar and tap cards that call to your intuition, or tap Quick Draw.</p>
      <div class="row">
        <button id="btn-quick-draw-2" class="btn gold">⚡ Quick Draw</button>
        <button id="btn-reset-read" class="btn">Cancel</button>
      </div>
    `;
  }

  const allRevealed = revealedIndices.size >= drawnCards.length;
  return `
    <div class="card-title-row">
      <h2>${spread.name}</h2>
      <button id="btn-reset-read" class="icon-btn" style="font-size:12px">↻ New</button>
    </div>

    ${
      allRevealed && currentSynthesis
        ? `
      <div class="card-box highlight">
        <div class="card-title-row">
          <strong style="color:var(--gold-soft)">✦ ${escapeHtml(currentSynthesis.headline)}</strong>
          <span class="tag">${currentSynthesis.dominantElement.toUpperCase()}</span>
        </div>
        <p>${escapeHtml(currentSynthesis.narrative)}</p>
      </div>`
        : `<button id="btn-rev-all-2" class="btn gold">✨ Flip All 3D Cards (${revealedIndices.size}/${drawnCards.length})</button>`
    }

    ${drawnCards
      .map((d, i) => {
        const rev = revealedIndices.has(i);
        if (!rev) {
          return `<div class="card-box" data-flip-idx="${i}" style="cursor:pointer">
            <div class="card-title-row">
              <strong>${i + 1}. ${d.positionLabel}</strong>
              <span class="tag">Tap to Flip</span>
            </div>
          </div>`;
        }
        return `<div class="card-box">
          <div class="card-title-row">
            <strong>${d.card.glyph} ${d.card.roman} · ${d.card.name}</strong>
            <span class="tag ${d.reversed ? 'rev' : ''}">${d.positionLabel}${d.reversed ? ' · REV' : ''}</span>
          </div>
          <p>${d.reversed ? d.card.reversedMeaning : d.card.uprightMeaning}</p>
          <span class="muted">${d.card.keywords.join(' · ')}</span>
        </div>`;
      })
      .join('')}

    ${
      allRevealed
        ? `
      <input type="text" id="note-input" placeholder="Add a personal journal reflection..." value="${escapeHtml(reflectionNote)}" />
      <div class="row">
        <button id="btn-save-read" class="btn primary" ${readingSaved ? 'disabled' : ''}>
          ${readingSaved ? '✓ Saved (+Coins)' : '💾 Save to Journal'}
        </button>
        <button id="btn-share-png" class="btn gold">📤 Share Story PNG</button>
      </div>`
        : ''
    }
  `;
}

function renderDailyTab(): string {
  const daily = getDailyCardForDate();
  const moon = getMoonPhase();
  return `
    <h2>Card of the Day · ${todayIso()}</h2>
    <div class="card-box highlight">
      <div class="card-title-row">
        <strong style="color:var(--gold-soft)">${daily.card.glyph} ${daily.card.roman} · ${daily.card.name}</strong>
        <span class="tag ${daily.reversed ? 'rev' : ''}">${daily.reversed ? 'REVERSED' : 'UPRIGHT'}</span>
      </div>
      <p>${daily.reversed ? daily.card.reversedMeaning : daily.card.uprightMeaning}</p>
      <span class="muted">${daily.card.keywords.join(' · ')}</span>
    </div>
    <div class="card-box">
      <div class="card-title-row">
        <strong>${moon.emoji} ${moon.phase}</strong>
        <span class="tag">${moon.illumination}% Illuminated</span>
      </div>
      <p>${moon.guidance}</p>
      <span class="muted">Lunar cycle day ${moon.ageDays} · Synced live to the 3D Moon Astrolabe</span>
    </div>
    <button id="btn-share-daily" class="btn gold">📤 Share Daily Card PNG</button>
  `;
}

function renderOracleTab(): string {
  const tools: { id: OracleToolId; label: string }[] = [
    { id: 'crystal', label: '🔮 Crystal Ball' },
    { id: 'cookie', label: '🥠 Fortune' },
    { id: 'horoscope', label: '♈ Horoscope' },
    { id: 'numerology', label: '🔢 Life Path' },
    { id: 'compatibility', label: '💞 Match' },
  ];

  let body = '';
  if (oracleTool === 'crystal') {
    body = `
      <input type="text" id="orb-q" placeholder="Ask a Yes/No question to the Crystal Ball..." value="${escapeHtml(crystalQuestion)}" />
      <button id="btn-orb-ask" class="btn primary">🔮 Consult the 3D Crystal Ball</button>
      <div class="card-box highlight"><p style="font-size:16px;text-align:center;color:var(--gold-soft)">"${escapeHtml(crystalReply)}"</p></div>
    `;
  } else if (oracleTool === 'cookie') {
    body = `
      <button id="btn-cookie" class="btn gold">🥠 Crack Mystic Fortune Cookie</button>
      ${cookieText ? `<div class="card-box highlight"><p style="text-align:center;font-style:italic">"${escapeHtml(cookieText)}"</p></div>` : ''}
    `;
  } else if (oracleTool === 'horoscope') {
    const text = getDailyHoroscope(horoSign, horoCat, todayIso());
    body = `
      <div class="row">
        <select id="horo-sign">
          ${ZODIAC_SIGNS.map((z) => `<option value="${z.id}" ${z.id === horoSign ? 'selected' : ''}>${z.symbol} ${z.name}</option>`).join('')}
        </select>
        <select id="horo-cat">
          <option value="love" ${horoCat === 'love' ? 'selected' : ''}>♥ Love</option>
          <option value="career" ${horoCat === 'career' ? 'selected' : ''}>✦ Career</option>
          <option value="health" ${horoCat === 'health' ? 'selected' : ''}>☾ Wellness</option>
        </select>
      </div>
      <div class="card-box highlight"><p>${escapeHtml(text)}</p></div>
    `;
  } else if (oracleTool === 'numerology') {
    const lp = getLifePathNumber(birthDate);
    body = `
      <input type="date" id="num-date" value="${birthDate}" />
      <div class="card-box highlight">
        <div class="card-title-row"><strong>Life Path Number</strong><span class="tag">${lp.number}</span></div>
        <p>${escapeHtml(lp.meaning)}</p>
      </div>
    `;
  } else {
    const res = getCompatibility(compatA, compatB);
    body = `
      <div class="row">
        <select id="cmp-a">${ZODIAC_SIGNS.map((z) => `<option value="${z.id}" ${z.id === compatA ? 'selected' : ''}>${z.symbol} ${z.name}</option>`).join('')}</select>
        <select id="cmp-b">${ZODIAC_SIGNS.map((z) => `<option value="${z.id}" ${z.id === compatB ? 'selected' : ''}>${z.symbol} ${z.name}</option>`).join('')}</select>
      </div>
      <div class="card-box highlight">
        <div class="card-title-row"><strong>Cosmic Harmony</strong><span class="tag">${res.score}%</span></div>
        <p>${escapeHtml(res.text)}</p>
      </div>
    `;
  }

  return `
    <h2>Astral Oracle Tools</h2>
    <div class="chips">
      ${tools.map((t) => `<button class="chip ${t.id === oracleTool ? 'active' : ''}" data-otool="${t.id}">${t.label}</button>`).join('')}
    </div>
    ${body}
  `;
}

function renderJournalTab(): string {
  return `
    <h2>Reading Journal & Arcana Mastery</h2>
    <div class="row">
      <div class="card-box"><span class="muted">Readings</span><strong>${profile.history.length}</strong></div>
      <div class="card-box"><span class="muted">Major Arcana</span><strong>${profile.drawnMajorIds.length} / 22</strong></div>
      <div class="card-box"><span class="muted">XP / Rank</span><strong>${profile.xp} XP</strong></div>
    </div>

    ${
      profile.history.length === 0
        ? `<p class="muted">No readings saved yet. Complete a spread in the Read tab to record your journey.</p>`
        : profile.history
            .slice(0, 12)
            .map(
              (h) => `
          <div class="card-box">
            <div class="card-title-row">
              <strong>${escapeHtml(h.spreadName)}</strong>
              <span class="muted">${new Date(h.createdAt).toLocaleDateString()}</span>
            </div>
            ${h.question ? `<span class="muted">"${escapeHtml(h.question)}"</span>` : ''}
            <p>${h.cards.map((c) => TAROT_CARDS.find((t) => t.id === c.cardId)?.name ?? c.cardId).join(' · ')}</p>
            ${h.note ? `<span class="muted">Note: ${escapeHtml(h.note)}</span>` : ''}
          </div>`,
            )
            .join('')
    }

    <h2 style="font-size:15px;margin-top:4px">Achievements (${profile.unlockedAchievements.length}/${ACHIEVEMENTS.length})</h2>
    ${ACHIEVEMENTS.map((a) => {
      const done = profile.unlockedAchievements.includes(a.id);
      return `<div class="card-box" style="opacity:${done ? 1 : 0.55}">
        <div class="card-title-row">
          <strong>${done ? '🏆 ' : '🔒 '}${a.name}</strong>
          <span class="tag">+${a.coinsReward} 🪙</span>
        </div>
        <span class="muted">${a.description}</span>
      </div>`;
    }).join('')}
  `;
}

function renderShopTab(): string {
  return `
    <div class="card-title-row">
      <h2>Astral Sanctuary Shop</h2>
      <span class="pill">🪙 ${profile.coins} Coins</span>
    </div>
    <p class="muted">Earn Astral Coins from daily visits, readings, achievements, and Oracle consultations.</p>

    <strong style="color:var(--gold-soft);font-size:13px">3D Tarot Decks</strong>
    ${DECKS.map((d) => {
      const owned = profile.unlockedDecks.includes(d.id);
      const active = profile.activeDeckId === d.id;
      return `<div class="card-box ${active ? 'highlight' : ''}">
        <div class="card-title-row">
          <strong>${d.name}</strong>
          ${
            active
              ? `<span class="tag">Active</span>`
              : owned
                ? `<button class="chip" data-equip-deck="${d.id}">Equip</button>`
                : `<button class="chip active" data-buy-deck="${d.id}" ${profile.coins < d.cost ? 'disabled' : ''}>Unlock · ${d.cost} 🪙</button>`
          }
        </div>
        <span class="muted">${d.description}</span>
      </div>`;
    }).join('')}

    <strong style="color:var(--gold-soft);font-size:13px">Sacred Spreads</strong>
    ${SPREADS.map((s) => {
      const owned = profile.unlockedSpreads.includes(s.id);
      return `<div class="card-box">
        <div class="card-title-row">
          <strong>${s.name} (${s.cardCount} cards)</strong>
          ${
            owned
              ? `<span class="tag">Unlocked</span>`
              : `<button class="chip active" data-buy-spread="${s.id}" ${profile.coins < s.cost ? 'disabled' : ''}>Unlock · ${s.cost} 🪙</button>`
          }
        </div>
        <span class="muted">${s.description}</span>
      </div>`;
    }).join('')}
  `;
}

function bindGlobalEvents(): void {
  appEl.querySelector('#btn-eye')?.addEventListener('click', () => {
    sheetCollapsed = !sheetCollapsed;
    render();
  });
  appEl.querySelector('#btn-mute')?.addEventListener('click', () => {
    audio.muted = !audio.muted;
    profile.muted = audio.muted;
    saveProfile(profile);
    render();
  });
  appEl.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab') as TabId));
  });
  appEl.querySelector('#btn-quick-draw')?.addEventListener('click', () => quickDrawRemaining());
  appEl.querySelector('#btn-rev-all')?.addEventListener('click', () => revealAllCards());
}

function bindTabEvents(): void {
  if (activeTab === 'read') {
    appEl.querySelectorAll('[data-deck]').forEach((b) => {
      b.addEventListener('click', () => {
        profile.activeDeckId = b.getAttribute('data-deck')!;
        saveProfile(profile);
        sanctuary.setDeckTheme(getActiveDeck());
        render();
      });
    });
    appEl.querySelectorAll('[data-spread]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedSpreadId = b.getAttribute('data-spread')!;
        render();
      });
    });
    (appEl.querySelector('#q-input') as HTMLInputElement | null)?.addEventListener('input', (e) => {
      question = (e.target as HTMLInputElement).value;
    });
    appEl.querySelector('#btn-begin')?.addEventListener('click', () => startReadingDraw());
    appEl.querySelector('#btn-quick-draw-2')?.addEventListener('click', () => quickDrawRemaining());
    appEl.querySelector('#btn-rev-all-2')?.addEventListener('click', () => revealAllCards());
    appEl.querySelector('#btn-reset-read')?.addEventListener('click', () => {
      readStep = 'setup';
      sanctuary.showIdleStack();
      render();
    });
    appEl.querySelectorAll('[data-flip-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.getAttribute('data-flip-idx'));
        if (!revealedIndices.has(idx)) {
          revealedIndices.add(idx);
          sanctuary.flipSpreadCard(idx);
          audio.playCardFlip(drawnCards[idx]?.card.arcana === 'major');
          render();
        }
      });
    });
    (appEl.querySelector('#note-input') as HTMLInputElement | null)?.addEventListener('input', (e) => {
      reflectionNote = (e.target as HTMLInputElement).value;
    });
    appEl.querySelector('#btn-save-read')?.addEventListener('click', () => {
      if (readingSaved || !currentSynthesis) return;
      const spread = getSelectedSpread();
      const { newAchievements } = recordReading(profile, {
        deckId: profile.activeDeckId,
        spreadId: spread.id,
        spreadName: spread.name,
        question,
        note: reflectionNote,
        cards: drawnCards.map((d) => ({
          cardId: d.card.id,
          positionKey: d.positionKey,
          positionLabel: d.positionLabel,
          reversed: d.reversed,
        })),
        synthesis: currentSynthesis,
      });
      readingSaved = true;
      showToast(newAchievements.length ? `🏆 Unlocked: ${newAchievements.join(', ')}` : '✦ Reading saved (+Coins)');
    });
    appEl.querySelector('#btn-share-png')?.addEventListener('click', () => {
      if (!currentSynthesis) return;
      void shareReadingPoster(getSelectedSpread().name, question, drawnCards, currentSynthesis, getActiveDeck());
    });
  } else if (activeTab === 'daily') {
    appEl.querySelector('#btn-share-daily')?.addEventListener('click', () => {
      const daily = getDailyCardForDate();
      const syn = synthesizeReading([daily], 'single', `Daily Card · ${todayIso()}`);
      void shareReadingPoster('Card of the Day', '', [daily], syn, getActiveDeck());
    });
  } else if (activeTab === 'oracle') {
    appEl.querySelectorAll('[data-otool]').forEach((b) => {
      b.addEventListener('click', () => {
        oracleTool = b.getAttribute('data-otool') as OracleToolId;
        const unlocked = recordOracleToolUse(profile, oracleTool);
        if (unlocked.length) showToast(`🏆 Unlocked: ${unlocked.join(', ')}`);
        else render();
      });
    });
    (appEl.querySelector('#orb-q') as HTMLInputElement | null)?.addEventListener('input', (e) => {
      crystalQuestion = (e.target as HTMLInputElement).value;
    });
    appEl.querySelector('#btn-orb-ask')?.addEventListener('click', () => {
      sanctuary.pulseCrystalBall();
      audio.playCrystalPulse();
      crystalReply = CRYSTAL_BALL_ANSWERS[Math.floor(Math.random() * CRYSTAL_BALL_ANSWERS.length)];
      recordOracleToolUse(profile, 'crystal');
      render();
    });
    appEl.querySelector('#btn-cookie')?.addEventListener('click', () => {
      audio.playCardFlip(false);
      cookieText = FORTUNE_COOKIES[Math.floor(Math.random() * FORTUNE_COOKIES.length)];
      recordOracleToolUse(profile, 'cookie');
      render();
    });
    (appEl.querySelector('#horo-sign') as HTMLSelectElement | null)?.addEventListener('change', (e) => {
      horoSign = (e.target as HTMLSelectElement).value;
      recordOracleToolUse(profile, 'horoscope');
      render();
    });
    (appEl.querySelector('#horo-cat') as HTMLSelectElement | null)?.addEventListener('change', (e) => {
      horoCat = (e.target as HTMLSelectElement).value as 'love' | 'career' | 'health';
      render();
    });
    (appEl.querySelector('#num-date') as HTMLInputElement | null)?.addEventListener('change', (e) => {
      birthDate = (e.target as HTMLInputElement).value;
      recordOracleToolUse(profile, 'numerology');
      render();
    });
    (appEl.querySelector('#cmp-a') as HTMLSelectElement | null)?.addEventListener('change', (e) => {
      compatA = (e.target as HTMLSelectElement).value;
      recordOracleToolUse(profile, 'compatibility');
      render();
    });
    (appEl.querySelector('#cmp-b') as HTMLSelectElement | null)?.addEventListener('change', (e) => {
      compatB = (e.target as HTMLSelectElement).value;
      render();
    });
  } else if (activeTab === 'shop') {
    appEl.querySelectorAll('[data-equip-deck]').forEach((b) => {
      b.addEventListener('click', () => {
        profile.activeDeckId = b.getAttribute('data-equip-deck')!;
        saveProfile(profile);
        sanctuary.setDeckTheme(getActiveDeck());
        showToast(`✦ Equipped ${getActiveDeck().name}`);
      });
    });
    appEl.querySelectorAll('[data-buy-deck]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.getAttribute('data-buy-deck')!;
        const deck = DECKS.find((d) => d.id === id);
        if (!deck || profile.coins < deck.cost) return;
        profile.coins -= deck.cost;
        profile.unlockedDecks.push(id);
        profile.activeDeckId = id;
        const ach = evaluateAchievements(profile);
        saveProfile(profile);
        sanctuary.setDeckTheme(deck);
        showToast(ach.length ? `🏆 ${ach[0]} · Unlocked ${deck.name}` : `✦ Unlocked ${deck.name}`);
      });
    });
    appEl.querySelectorAll('[data-buy-spread]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.getAttribute('data-buy-spread')!;
        const spread = SPREADS.find((s) => s.id === id);
        if (!spread || profile.coins < spread.cost) return;
        profile.coins -= spread.cost;
        profile.unlockedSpreads.push(id);
        const ach = evaluateAchievements(profile);
        saveProfile(profile);
        showToast(ach.length ? `🏆 ${ach[0]} · Unlocked ${spread.name}` : `✦ Unlocked ${spread.name}`);
      });
    });
  }
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

render();

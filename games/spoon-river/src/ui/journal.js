/* Complete Book Edition Journal (All 246 Poems, Sealed Until Visited),
 * Sequential Pilgrimage Mission (Clues Only), and Interactive Landmark Map.
 */
import {
  BENCHES,
  DISTRICT_BY_ID,
  DISTRICTS,
  LANDMARKS,
  MONUMENTS,
  MONUMENT_BY_ID,
  MONUMENT_BY_INDEX,
  PATHS,
  PILGRIMAGE_ACTS,
  THREADS,
} from '../data/anthology.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

export function createJournal(state, { getPlayerPose, onGuide, onTeleport, onSpeak, onStopSpeak, onClose }) {
  const modal = document.getElementById('journal');
  const closeBtn = document.getElementById('journal-close');
  const tabBtns = [...modal.querySelectorAll('[data-jtab]')];
  const bookPane = document.getElementById('jtab-book');
  const missionPane = document.getElementById('jtab-mission');
  const mapPane = document.getElementById('jtab-map');
  const progressEl = document.getElementById('journal-progress');

  // Book tab elements
  const bookSearch = document.getElementById('book-search');
  const bookFilterBtns = [...modal.querySelectorAll('[data-bfilter]')];
  const bookListEl = document.getElementById('book-list');
  const bookPageEl = document.getElementById('book-page');

  // Mission tab elements
  const missionHost = document.getElementById('mission-panel');

  // Map tab elements
  const svg = document.getElementById('hill-map');
  const mapDetail = document.getElementById('map-detail');

  let activeTab = 'book';
  let bookFilter = 'all'; // 'all' | 'unlocked' | 'locked'
  let bookQuery = '';
  let activePageIndex = 1; // 1..246
  let selectedMapId = null;
  let speaking = false;

  // Map world coordinates (x: -64..64, z: -56..52) -> SVG viewBox (0..480, 0..440)
  const toSvg = (x, z) => [((x + 64) / 128) * 440 + 20, ((z + 56) / 108) * 390 + 34];

  function switchTab(tab) {
    activeTab = tab;
    for (const b of tabBtns) {
      const on = b.dataset.jtab === tab;
      b.setAttribute('aria-selected', String(on));
      b.classList.toggle('active', on);
    }
    bookPane.hidden = tab !== 'book';
    missionPane.hidden = tab !== 'mission';
    mapPane.hidden = tab !== 'map';
    if (tab === 'book') renderBook();
    else if (tab === 'mission') renderMission();
    else if (tab === 'map') {
      renderMap();
      renderMapDetail(selectedMapId);
    }
  }

  for (const b of tabBtns) {
    b.addEventListener('click', () => switchTab(b.dataset.jtab));
  }

  for (const b of bookFilterBtns) {
    b.addEventListener('click', () => {
      bookFilter = b.dataset.bfilter;
      for (const x of bookFilterBtns) x.classList.toggle('active', x.dataset.bfilter === bookFilter);
      renderBookList();
    });
  }

  bookSearch?.addEventListener('input', () => {
    bookQuery = (bookSearch.value || '').trim().toLowerCase();
    renderBookList();
  });

  function updateHeader() {
    const doneSteps = state.missionComplete ? state.totalCount : Math.max(0, state.missionIndex - 1);
    progressEl.textContent = `${state.readCount} / ${state.totalCount} Unlocked in Book · Pilgrimage #${Math.min(state.missionIndex, state.totalCount)} · ${state.candleCount} Candles Lit`;
  }

  // ---- TAB 1: THE COMPLETE SPOON RIVER ANTHOLOGY BOOK (ALL 246 POEMS) ----
  function renderBookList() {
    bookListEl.innerHTML = '';
    const frag = document.createDocumentFragment();
    let shown = 0;

    for (const m of MONUMENTS) {
      const unlocked = state.isRead(m.id);
      if (bookFilter === 'unlocked' && !unlocked) continue;
      if (bookFilter === 'locked' && unlocked) continue;
      if (bookQuery) {
        const hay = `${m.index} #${m.index} ${m.name} ${m.district}`.toLowerCase();
        if (!hay.includes(bookQuery)) continue;
      }
      shown++;
      const btn = document.createElement('button');
      btn.type = 'button';
      const isTarget = state.missionTarget?.id === m.id;
      btn.className = `book-row${unlocked ? ' unlocked' : ' locked'}${m.index === activePageIndex ? ' active' : ''}${isTarget ? ' mission-next' : ''}`;
      btn.innerHTML = `
        <span class="book-num">#${m.index}</span>
        <span class="book-title">${m.name}</span>
        <span class="book-badge">${unlocked ? (state.hasCandle(m.id) ? '🕯' : '✓') : (isTarget ? '🧭' : '🔒')}</span>
      `;
      btn.addEventListener('click', () => {
        activePageIndex = m.index;
        renderBookList();
        renderBookPage();
      });
      frag.appendChild(btn);
    }

    if (shown === 0) {
      const p = document.createElement('p');
      p.className = 'muted empty-msg';
      p.textContent = 'No poems match this filter yet.';
      frag.appendChild(p);
    }
    bookListEl.appendChild(frag);
  }

  function renderBookPage() {
    const m = MONUMENT_BY_INDEX[activePageIndex] || MONUMENTS[0];
    const unlocked = state.isRead(m.id);
    const dist = DISTRICT_BY_ID[m.district];
    const isTarget = state.missionTarget?.id === m.id;
    const prevIdx = m.index > 1 ? m.index - 1 : null;
    const nextIdx = m.index < MONUMENTS.length ? m.index + 1 : null;

    if (unlocked) {
      const stanzas = m.poem
        .split('\n\n')
        .map(st => `<p>${st.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`)
        .join('');
      bookPageEl.innerHTML = `
        <div class="page-nav">
          <button type="button" class="btn small" data-page="${prevIdx || ''}" ${prevIdx ? '' : 'disabled'}>← Prev</button>
          <span class="page-folio">Page ${m.index} of ${MONUMENTS.length}</span>
          <button type="button" class="btn small" data-page="${nextIdx || ''}" ${nextIdx ? '' : 'disabled'}>Next →</button>
        </div>
        <div class="page-meta">
          <span class="pill" style="--dist-color:${dist?.color || '#e6b86a'}">${dist?.name || 'Oak Hill'}</span>
          ${isTarget ? '<span class="pill mission-pill">Active Pilgrimage Step</span>' : ''}
        </div>
        <h3 class="page-title">${m.name}</h3>
        <div class="carved-plaque compact">
          <span class="carved-label">Chiseled on the Stone</span>
          <p>${m.stoneInscription}</p>
        </div>
        <div class="poem-body book-poem">${stanzas}</div>
        <div class="page-actions">
          ${'speechSynthesis' in window ? `<button type="button" class="btn small" id="book-speak">${speaking ? '◼ Stop Voice' : '♪ Hear Voice'}</button>` : ''}
          <button type="button" class="btn small" id="book-walk">Walk to Grave</button>
        </div>
      `;
      bookPageEl.querySelector('#book-speak')?.addEventListener('click', () => {
        if (speaking) {
          speaking = false;
          onStopSpeak?.();
          renderBookPage();
        } else {
          speaking = true;
          renderBookPage();
          onSpeak?.(m, () => {
            speaking = false;
            renderBookPage();
          });
        }
      });
      bookPageEl.querySelector('#book-walk')?.addEventListener('click', () => {
        onTeleport?.(m.id);
        close();
      });
    } else {
      bookPageEl.innerHTML = `
        <div class="page-nav">
          <button type="button" class="btn small" data-page="${prevIdx || ''}" ${prevIdx ? '' : 'disabled'}>← Prev</button>
          <span class="page-folio">Page ${m.index} of ${MONUMENTS.length}</span>
          <button type="button" class="btn small" data-page="${nextIdx || ''}" ${nextIdx ? '' : 'disabled'}>Next →</button>
        </div>
        <div class="sealed-page">
          <div class="seal-icon" aria-hidden="true">🔒</div>
          <span class="pill" style="--dist-color:${dist?.color || '#e6b86a'}">${dist?.name || 'Oak Hill'}</span>
          <h3 class="page-title">${m.name}</h3>
          <p class="sealed-note">This page of the Anthology is sealed. Find and read this grave on Oak Hill to unlock the poem.</p>
          <div class="clue-box">
            <h4>Where to Seek This Tomb</h4>
            <p>${m.clues[0]}</p>
            <p class="muted">${m.clues[1]}</p>
          </div>
          ${!state.pureClueMode ? `<button type="button" class="btn small primary" id="book-guide">Guide Lantern with Spirit Motes →</button>` : '<p class="muted clue-tip">Pure Clue Mode is active — follow the cemetery landmarks by sight, or disable Pure Clue Mode in the Pilgrimage tab for spirit motes.</p>'}
        </div>
      `;
      bookPageEl.querySelector('#book-guide')?.addEventListener('click', () => {
        onGuide?.(m.id);
        close();
      });
    }

    for (const navBtn of bookPageEl.querySelectorAll('[data-page]')) {
      const target = Number(navBtn.dataset.page);
      if (target) {
        navBtn.addEventListener('click', () => {
          activePageIndex = target;
          if (speaking) { speaking = false; onStopSpeak?.(); }
          renderBookList();
          renderBookPage();
        });
      }
    }
  }

  function renderBook() {
    renderBookList();
    renderBookPage();
  }

  // ---- TAB 2: SEQUENTIAL PILGRIMAGE MISSION (CLUES ONLY!) ----
  function renderMission() {
    const target = state.missionTarget;
    const completedSteps = state.missionComplete ? MONUMENTS.length : state.missionIndex - 1;
    const pct = Math.round((completedSteps / MONUMENTS.length) * 100);

    const actsHtml = PILGRIMAGE_ACTS.map(act => {
      const total = act.end - act.start + 1;
      const done = Math.max(0, Math.min(total, completedSteps - act.start + 1));
      return `
        <div class="act-row${done === total ? ' done' : ''}">
          <div>
            <strong>${act.title}</strong>
            <small>Poems #${act.start}–#${act.end}</small>
          </div>
          <span>${done} / ${total}</span>
        </div>
      `;
    }).join('');

    const threadsHtml = THREADS.map(th => {
      const found = th.members.filter(id => state.isRead(id)).length;
      const complete = found === th.members.length;
      return `
        <div class="thread-card${complete ? ' complete' : ''}">
          <div class="thread-top">
            <strong>${th.title}</strong>
            <span>${found}/${th.members.length}</span>
          </div>
          <p>${complete ? th.summary : 'Walk among the stones to connect every voice in this story.'}</p>
        </div>
      `;
    }).join('');

    if (state.missionComplete || !target) {
      missionHost.innerHTML = `
        <div class="mission-hero complete">
          <span class="pill">Pilgrimage Complete</span>
          <h3>All ${MONUMENTS.length} Poems Read in Order</h3>
          <p>You have walked Oak Hill from <em>The Hill</em> through every epitaph to the <em>Epilogue</em>. Rest on any stone bench and open the Book tab to revisit every verse.</p>
        </div>
        <h4 class="section-label">Pilgrimage Acts</h4>
        <div class="acts-list">${actsHtml}</div>
        <h4 class="section-label">Interwoven Stories</h4>
        <div class="threads-list">${threadsHtml}</div>
      `;
      return;
    }

    const hintLvl = state.missionHintLevel;
    const cluesHtml = target.clues
      .slice(0, hintLvl + 1)
      .map((c, idx) => `<li class="clue-item"><span class="clue-step">Clue ${idx + 1}</span><span>${c}</span></li>`)
      .join('');

    missionHost.innerHTML = `
      <div class="mission-hero">
        <div class="mission-hero-top">
          <span class="pill">Pilgrimage · Step #${target.index} of ${MONUMENTS.length}</span>
          <span class="mission-pct">${pct}% complete</span>
        </div>
        <h3>Seek the Grave of ${target.name}</h3>
        <p class="muted">Read every poem of <em>Spoon River Anthology</em> in exact book order using only landmark and tombstone suggestions.</p>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        <ul class="clue-list">${cluesHtml}</ul>
        <div class="mission-actions">
          ${hintLvl < 2 ? `<button type="button" class="btn primary small" id="m-more-hint">+ Reveal Another Suggestion (${hintLvl + 1}/3)</button>` : ''}
          <button type="button" class="btn small" id="m-pure-toggle">${state.pureClueMode ? '🧭 Pure Clue Mode: ON' : '✨ Spirit Assist: ON'}</button>
          ${!state.pureClueMode ? `<button type="button" class="btn small" id="m-guide">Summon Spirit Motes →</button>` : ''}
        </div>
      </div>
      <h4 class="section-label">Pilgrimage Acts (In Book Order)</h4>
      <div class="acts-list">${actsHtml}</div>
      <h4 class="section-label">Interwoven Stories of Spoon River</h4>
      <div class="threads-list">${threadsHtml}</div>
    `;

    missionHost.querySelector('#m-more-hint')?.addEventListener('click', () => {
      state.revealNextHint();
      renderMission();
    });
    missionHost.querySelector('#m-pure-toggle')?.addEventListener('click', () => {
      state.setPureClueMode(!state.pureClueMode);
      renderMission();
    });
    missionHost.querySelector('#m-guide')?.addEventListener('click', () => {
      onGuide?.(target.id);
      close();
    });
  }

  // ---- TAB 3: INTERACTIVE LANDMARK & BENCH MAP ----
  function renderMapDetail(id) {
    if (!id) {
      mapDetail.innerHTML = `<p class="muted">Landmarks (◆) and Stone Benches (🪑) help you orient your clue hunt. ${state.pureClueMode ? 'Only unlocked graves are pinned in Pure Clue Mode.' : 'Tap any grave pin to inspect or guide your lantern.'}</p>`;
      return;
    }
    const m = MONUMENT_BY_ID[id];
    if (!m) return;
    const read = state.isRead(id);
    const lit = state.hasCandle(id);
    const dist = DISTRICT_BY_ID[m.district];
    mapDetail.innerHTML = `
      <div class="detail-head">
        <div>
          <span class="pill" style="--dist-color:${dist?.color || '#e6b86a'}">#${m.index} · ${dist?.name || 'Oak Hill'}</span>
          <h3>${m.name}</h3>
          <p class="muted">${read ? m.epithet : m.clues[0]}${lit ? ' · 🕯 Candle lit' : ''}</p>
        </div>
        <div class="detail-actions">
          ${read ? `<button type="button" class="btn small primary" data-act="book">Open in Book</button>` : ''}
          ${read ? `<button type="button" class="btn small" data-act="go">Walk Here</button>` : ''}
          ${!state.pureClueMode ? `<button type="button" class="btn small" data-act="guide">Guide Lantern →</button>` : ''}
        </div>
      </div>
    `;
    mapDetail.querySelector('[data-act="book"]')?.addEventListener('click', () => {
      activePageIndex = m.index;
      switchTab('book');
    });
    mapDetail.querySelector('[data-act="go"]')?.addEventListener('click', () => {
      onTeleport?.(id);
      close();
    });
    mapDetail.querySelector('[data-act="guide"]')?.addEventListener('click', () => {
      onGuide?.(id);
      close();
    });
  }

  function renderMap() {
    svg.innerHTML = '';

    // Spoon River ribbon along northern edge
    svg.appendChild(svgEl('path', {
      d: 'M 0 22 Q 120 10 240 22 T 480 18 L 480 0 L 0 0 Z',
      fill: '#1e324d',
      opacity: '0.88',
    }));
    const riverLbl = svgEl('text', { x: 240, y: 16, 'text-anchor': 'middle', fill: '#94b3d8', 'font-size': 10, 'letter-spacing': '3' });
    riverLbl.textContent = 'SPOON RIVER';
    svg.appendChild(riverLbl);

    // Compass rose (N / E / S / W)
    const compass = svgEl('text', { x: 454, y: 42, 'text-anchor': 'middle', fill: '#e6b86a', 'font-size': 10, 'font-weight': '700' });
    compass.textContent = 'N ↑';
    svg.appendChild(compass);

    // Gravel avenues
    for (const poly of PATHS) {
      const pts = poly.map(([x, z]) => toSvg(x, z).join(',')).join(' ');
      svg.appendChild(svgEl('polyline', {
        points: pts,
        fill: 'none',
        stroke: '#645c4d',
        'stroke-width': 5,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        opacity: '0.45',
      }));
    }

    // Monuments (in Pure Clue Mode: show unlocked graves cleanly + faint mystery dots; otherwise show all clickable)
    for (const m of MONUMENTS) {
      const read = state.isRead(m.id);
      const guided = state.guidedId === m.id;
      if (!read && !guided && state.pureClueMode) {
        // Subtle tiny unvisited stone dot (non-spoiling)
        const [sx, sy] = toSvg(m.x, m.z);
        svg.appendChild(svgEl('circle', { cx: sx, cy: sy, r: 1.7, fill: '#4c5970', opacity: '0.45' }));
        continue;
      }
      const [sx, sy] = toSvg(m.x, m.z);
      const dist = DISTRICT_BY_ID[m.district];
      const g = svgEl('g', { class: 'map-node', tabindex: '0', role: 'button', 'aria-label': m.name });
      g.appendChild(svgEl('circle', { cx: sx, cy: sy, r: 9, fill: 'transparent' }));
      if (guided || selectedMapId === m.id) {
        g.appendChild(svgEl('circle', { cx: sx, cy: sy, r: 7.5, fill: 'none', stroke: guided ? '#9cd0ff' : '#e9c46a', 'stroke-width': 1.6 }));
      }
      g.appendChild(svgEl('circle', {
        cx: sx, cy: sy, r: read ? 4.2 : 3.2,
        fill: read ? (dist?.color || '#e9c46a') : '#2a3345',
        stroke: state.hasCandle(m.id) ? '#ffe08c' : '#f5efe0',
        'stroke-width': 1.0,
      }));
      g.addEventListener('click', () => {
        selectedMapId = m.id;
        renderMap();
        renderMapDetail(m.id);
      });
      svg.appendChild(g);
    }

    // Sittable Stone Benches (subtle emerald squares)
    for (const b of BENCHES) {
      const [bx, by] = toSvg(b.x, b.z);
      svg.appendChild(svgEl('rect', {
        x: bx - 3, y: by - 2, width: 6, height: 4, rx: 1,
        fill: '#8cc59e', stroke: '#101622', 'stroke-width': 0.8,
      }));
    }

    // Named Landmarks (diamond markers + crisp labels so players can read suggestions & orient!)
    const drawnLabels = new Set();
    for (const lm of LANDMARKS) {
      const [lx, ly] = toSvg(lm.x, lm.z);
      svg.appendChild(svgEl('polygon', {
        points: `${lx},${ly - 5} ${lx + 4.5},${ly} ${lx},${ly + 5} ${lx - 4.5},${ly}`,
        fill: '#f2c879',
        stroke: '#101522',
        'stroke-width': 1.2,
      }));
      if (drawnLabels.has(lm.short)) continue;
      drawnLabels.add(lm.short);
      const t = svgEl('text', {
        x: lx, y: ly - 8,
        'text-anchor': 'middle',
        fill: '#f7e5bc',
        'font-size': 8.5,
        'font-weight': '600',
      });
      t.textContent = lm.short;
      svg.appendChild(t);
    }

    // Live Chronicler player marker
    const pose = getPlayerPose?.();
    if (pose) {
      const [px, py] = toSvg(pose.x, pose.z);
      svg.appendChild(svgEl('circle', { cx: px, cy: py, r: 9, fill: '#ffcf6e', opacity: '0.28' }));
      svg.appendChild(svgEl('circle', { cx: px, cy: py, r: 4.5, fill: '#fff5d6', stroke: '#d89b44', 'stroke-width': 1.8 }));
    }
  }

  function open(tab = 'book', pageIndex = null) {
    if (pageIndex) activePageIndex = pageIndex;
    else if (state.missionTarget) activePageIndex = state.missionTarget.index;
    updateHeader();
    switchTab(tab);
    modal.hidden = false;
    closeBtn.focus();
  }

  function close() {
    if (modal.hidden) return;
    modal.hidden = true;
    if (speaking) {
      speaking = false;
      onStopSpeak?.();
    }
    onClose?.();
  }

  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', e => {
    if (e.target === modal) close();
  });

  state.subscribe(() => {
    if (!modal.hidden) {
      updateHeader();
      if (activeTab === 'book') renderBook();
      else if (activeTab === 'mission') renderMission();
      else if (activeTab === 'map') renderMap();
    }
  });

  return {
    open,
    close,
    get isOpen() { return !modal.hidden; },
  };
}

/* Interactive Map of Oak Hill Cemetery & Chronicler's Journal of Voices */
import { DISTRICTS, DISTRICT_BY_ID, MONUMENTS, MONUMENT_BY_ID, THREADS } from '../data/anthology.js';
import { PATHS } from '../world/layout.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

export function createJournal(state, { getPlayerPose, onGuide, onTeleport, onReadPoem, onClose }) {
  const modal = document.getElementById('journal');
  const closeBtn = document.getElementById('journal-close');
  const tabBtns = [...modal.querySelectorAll('[data-jtab]')];
  const mapPane = document.getElementById('jtab-map');
  const voicesPane = document.getElementById('jtab-voices');
  const svg = document.getElementById('hill-map');
  const mapDetail = document.getElementById('map-detail');
  const progressEl = document.getElementById('journal-progress');
  const threadsEl = document.getElementById('threads-list');
  const voicesListEl = document.getElementById('voices-list');

  let selectedId = null;
  let activeTab = 'map';

  // Map world coordinates (x: -28..28, z: -28..30) -> SVG viewBox (0..420, 0..420)
  const toSvg = (x, z) => [((x + 28) / 56) * 380 + 20, ((z + 28) / 58) * 370 + 30];

  function switchTab(tab) {
    activeTab = tab;
    for (const b of tabBtns) {
      const on = b.dataset.jtab === tab;
      b.setAttribute('aria-selected', String(on));
      b.classList.toggle('active', on);
    }
    mapPane.hidden = tab !== 'map';
    voicesPane.hidden = tab !== 'voices';
  }

  for (const b of tabBtns) {
    b.addEventListener('click', () => switchTab(b.dataset.jtab));
  }

  function renderMapDetail(id) {
    const m = MONUMENT_BY_ID[id];
    if (!m) {
      mapDetail.innerHTML = `<p class="muted">Tap any monument on Oak Hill to inspect its district, guide your lantern, or walk to a discovered grave.</p>`;
      return;
    }
    const read = state.isRead(id);
    const lit = state.hasCandle(id);
    const dist = DISTRICT_BY_ID[m.district];
    mapDetail.innerHTML = `
      <div class="detail-head">
        <div>
          <span class="pill" style="--dist-color:${dist?.color || '#e6b86a'}">${dist?.name || 'Oak Hill'}</span>
          <h3>${m.name}</h3>
          <p class="muted">${read ? m.epithet : 'An unread stone awaits your lantern.'}${lit ? ' · 🕯 Candle lit' : ''}</p>
        </div>
        <div class="detail-actions">
          <button type="button" class="btn primary" data-act="guide">${state.guidedId === id ? 'Guiding Lantern' : 'Guide Lantern →'}</button>
          ${read ? `<button type="button" class="btn" data-act="read">Read Poem</button>` : ''}
          ${read ? `<button type="button" class="btn" data-act="go">Walk Here</button>` : ''}
        </div>
      </div>
    `;
    mapDetail.querySelector('[data-act="guide"]')?.addEventListener('click', () => {
      onGuide?.(id);
      close();
    });
    mapDetail.querySelector('[data-act="read"]')?.addEventListener('click', () => {
      close();
      onReadPoem?.(id);
    });
    mapDetail.querySelector('[data-act="go"]')?.addEventListener('click', () => {
      onTeleport?.(id);
      close();
    });
  }

  function renderMap() {
    svg.innerHTML = '';

    // Spoon River ribbon across northern horizon
    svg.appendChild(svgEl('path', {
      d: 'M 0 18 Q 105 8 210 18 T 420 14 L 420 0 L 0 0 Z',
      fill: '#1e324d',
      opacity: '0.85',
    }));
    const riverLbl = svgEl('text', { x: 210, y: 15, 'text-anchor': 'middle', fill: '#94b3d8', 'font-size': 10, 'letter-spacing': '2.4' });
    riverLbl.textContent = 'SPOON RIVER';
    svg.appendChild(riverLbl);

    // Winding gravel pathways
    for (const poly of PATHS) {
      const pts = poly.map(([x, z]) => toSvg(x, z).join(',')).join(' ');
      svg.appendChild(svgEl('polyline', {
        points: pts,
        fill: 'none',
        stroke: '#5e584a',
        'stroke-width': 6,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        opacity: '0.5',
      }));
    }

    // Connection threads between read voices
    const drawnPairs = new Set();
    for (const m of MONUMENTS) {
      if (!state.isRead(m.id)) continue;
      for (const cid of m.connections) {
        const key = [m.id, cid].sort().join('|');
        if (drawnPairs.has(key)) continue;
        drawnPairs.add(key);
        const other = MONUMENT_BY_ID[cid];
        if (!other) continue;
        const [x1, y1] = toSvg(m.x, m.z);
        const [x2, y2] = toSvg(other.x, other.z);
        const bothRead = state.isRead(cid);
        svg.appendChild(svgEl('line', {
          x1, y1, x2, y2,
          stroke: bothRead ? '#e9c46a' : '#8fb7e0',
          'stroke-width': bothRead ? 1.5 : 1.1,
          'stroke-dasharray': bothRead ? 'none' : '4 4',
          opacity: bothRead ? '0.55' : '0.35',
        }));
      }
    }

    // Monument markers (with generous invisible hit targets and staggered labels for close pairs)
    const BELOW_LABELS = new Set(['ollie-mcgee', 'judge-somers', 'doctor-meyers', 'mrs-benjamin-pantier', 'knowlt-hoheimer']);
    for (const m of MONUMENTS) {
      const [sx, sy] = toSvg(m.x, m.z);
      const read = state.isRead(m.id);
      const lit = state.hasCandle(m.id);
      const guided = state.guidedId === m.id;
      const dist = DISTRICT_BY_ID[m.district];
      const g = svgEl('g', { class: 'map-node', tabindex: '0', role: 'button', 'aria-label': m.name });

      // Generous invisible touch/click target
      g.appendChild(svgEl('circle', { cx: sx, cy: sy, r: 15, fill: 'transparent' }));

      if (guided || selectedId === m.id) {
        g.appendChild(svgEl('circle', {
          cx: sx, cy: sy, r: 11,
          fill: 'none',
          stroke: guided ? '#9cd0ff' : '#e9c46a',
          'stroke-width': 1.8,
          opacity: '0.85',
        }));
      }
      g.appendChild(svgEl('circle', {
        cx: sx, cy: sy, r: read ? 6.5 : 5.2,
        fill: read ? (dist?.color || '#e9c46a') : '#2a3345',
        stroke: lit ? '#ffdf8c' : (read ? '#fff6de' : '#8ea0b8'),
        'stroke-width': lit ? 2.4 : 1.3,
      }));
      const labelBelow = BELOW_LABELS.has(m.id);
      const lbl = svgEl('text', {
        x: sx, y: labelBelow ? sy + 16 : sy - 10,
        'text-anchor': 'middle',
        fill: read ? '#f5eedc' : '#8d9cb0',
        'font-size': read ? 9.5 : 8.5,
      });
      lbl.textContent = m.name
        .replace(', the Druggist', '')
        .replace(', the Poet', '')
        .replace('Mrs. Benjamin Pantier', 'Mrs. Pantier')
        .replace('Benjamin Pantier', 'Benj. Pantier');
      g.appendChild(lbl);

      g.addEventListener('click', () => {
        selectedId = m.id;
        renderMap();
        renderMapDetail(m.id);
      });
      svg.appendChild(g);
    }

    // Live Chronicler player marker
    const pose = getPlayerPose?.();
    if (pose) {
      const [px, py] = toSvg(pose.x, pose.z);
      svg.appendChild(svgEl('circle', { cx: px, cy: py, r: 9, fill: '#ffcf6e', opacity: '0.25' }));
      svg.appendChild(svgEl('circle', { cx: px, cy: py, r: 4.5, fill: '#fff5d6', stroke: '#d89b44', 'stroke-width': 1.8 }));
    }
  }

  function renderVoicesAndThreads() {
    const doneThreads = state.completedThreads();
    progressEl.textContent = `${state.readCount} of ${state.totalCount} Voices Heard · ${state.candleCount} Candles Lit · ${doneThreads.length}/${THREADS.length} Threads Uncovered`;

    threadsEl.innerHTML = '';
    for (const th of THREADS) {
      const found = th.members.filter(id => state.isRead(id)).length;
      const complete = found === th.members.length;
      const card = document.createElement('div');
      card.className = `thread-card${complete ? ' complete' : ''}`;
      card.innerHTML = `
        <div class="thread-top">
          <strong>${th.title}</strong>
          <span>${found}/${th.members.length}</span>
        </div>
        <p>${complete ? th.summary : 'Walk among the stones to connect every voice in this story.'}</p>
        <div class="thread-chips"></div>
      `;
      const chips = card.querySelector('.thread-chips');
      for (const id of th.members) {
        const m = MONUMENT_BY_ID[id];
        const read = state.isRead(id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `chip${read ? ' read' : ''}`;
        btn.textContent = read ? `${m.name}` : `${m.name} · Guide`;
        btn.addEventListener('click', () => {
          if (read) {
            close();
            onReadPoem?.(id);
          } else {
            onGuide?.(id);
            close();
          }
        });
        chips.appendChild(btn);
      }
      threadsEl.appendChild(card);
    }

    voicesListEl.innerHTML = '';
    for (const d of DISTRICTS) {
      const h = document.createElement('h4');
      h.className = 'dist-heading';
      h.style.setProperty('--dist-color', d.color);
      h.textContent = d.name;
      voicesListEl.appendChild(h);

      const grid = document.createElement('div');
      grid.className = 'voice-grid';
      for (const m of MONUMENTS.filter(x => x.district === d.id)) {
        const read = state.isRead(m.id);
        const lit = state.hasCandle(m.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `voice-card${read ? ' read' : ''}`;
        btn.innerHTML = `
          <strong>${m.name}${lit ? ' 🕯' : ''}</strong>
          <small>${read ? m.epithet : 'Follow lantern →'}</small>
        `;
        btn.addEventListener('click', () => {
          if (read) {
            close();
            onReadPoem?.(m.id);
          } else {
            onGuide?.(m.id);
            close();
          }
        });
        grid.appendChild(btn);
      }
      voicesListEl.appendChild(grid);
    }
  }

  function open(tab = 'map') {
    switchTab(tab);
    renderMap();
    renderMapDetail(selectedId || state.guidedId);
    renderVoicesAndThreads();
    modal.hidden = false;
    closeBtn.focus();
  }

  function close() {
    if (modal.hidden) return;
    modal.hidden = true;
    onClose?.();
  }

  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', e => {
    if (e.target === modal) close();
  });

  return {
    open,
    close,
    get isOpen() { return !modal.hidden; },
  };
}

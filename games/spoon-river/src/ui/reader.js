/* Atmospheric Carved-Stone & Parchment Epitaph Reader */
import { DISTRICT_BY_ID, MONUMENT_BY_ID } from '../data/anthology.js';

export function createReader(state, { onClose, onCandle, onGuide, onSpeak, onStopSpeak }) {
  const modal = document.getElementById('reader');
  const districtEl = document.getElementById('reader-district');
  const titleEl = document.getElementById('reader-title');
  const epithetEl = document.getElementById('reader-epithet');
  const carvedEl = document.getElementById('reader-carved');
  const poemEl = document.getElementById('reader-poem');
  const linksEl = document.getElementById('reader-links');
  const candleBtn = document.getElementById('reader-candle');
  const speakBtn = document.getElementById('reader-speak');
  const closeBtn = document.getElementById('reader-close');

  let activeId = null;
  let speaking = false;

  function renderLinks(monument) {
    linksEl.innerHTML = '';
    if (!monument.connections?.length) return;
    for (const cid of monument.connections) {
      const other = MONUMENT_BY_ID[cid];
      if (!other) continue;
      const visited = state.isRead(cid);
      const isGuided = state.guidedId === cid;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `voice-link${visited ? ' visited' : ''}${isGuided ? ' guided' : ''}`;
      btn.innerHTML = `
        <span class="voice-dot" aria-hidden="true"></span>
        <span class="voice-meta">
          <strong>${other.name}</strong>
          <small>${visited ? other.epithet : 'Unread echo on the hill · Guide lantern'}</small>
        </span>
        <span class="voice-act">${isGuided ? 'Guiding' : 'Follow →'}</span>
      `;
      btn.addEventListener('click', () => {
        onGuide?.(cid);
        close();
      });
      linksEl.appendChild(btn);
    }
  }

  function updateCandleButton() {
    if (!activeId) return;
    const lit = state.hasCandle(activeId);
    candleBtn.classList.toggle('lit', lit);
    candleBtn.textContent = lit ? '🕯 Candle & Wildflowers Lit' : '🕯 Leave Candle & Wildflowers';
    candleBtn.disabled = lit;
  }

  function updateSpeakButton() {
    if (!speakBtn) return;
    const supported = 'speechSynthesis' in window;
    speakBtn.hidden = !supported;
    speakBtn.classList.toggle('active', speaking);
    speakBtn.textContent = speaking ? '◼ Stop Voice' : '♪ Hear Voice';
  }

  function open(monumentId) {
    const m = MONUMENT_BY_ID[monumentId];
    if (!m) return;
    activeId = monumentId;
    const district = DISTRICT_BY_ID[m.district];

    districtEl.textContent = district ? district.name : 'Oak Hill';
    districtEl.style.setProperty('--dist-color', district?.color || '#e6b86a');
    titleEl.textContent = m.name;
    epithetEl.textContent = m.epithet;
    carvedEl.textContent = m.stoneInscription;

    // Render poem with clean stanza spacing
    poemEl.innerHTML = '';
    for (const stanza of m.poem.split('\n\n')) {
      const p = document.createElement('p');
      p.textContent = stanza;
      poemEl.appendChild(p);
    }

    renderLinks(m);
    updateCandleButton();
    speaking = false;
    updateSpeakButton();

    modal.hidden = false;
    modal.querySelector('.reader-scroll')?.scrollTo({ top: 0 });
    closeBtn.focus();

    if (state.voice && 'speechSynthesis' in window) {
      speaking = true;
      updateSpeakButton();
      onSpeak?.(m, () => {
        speaking = false;
        updateSpeakButton();
      });
    }
  }

  function close() {
    if (modal.hidden) return;
    modal.hidden = true;
    activeId = null;
    if (speaking) {
      speaking = false;
      onStopSpeak?.();
      updateSpeakButton();
    }
    onClose?.();
  }

  candleBtn.addEventListener('click', () => {
    if (!activeId) return;
    const placed = onCandle?.(activeId);
    if (placed) updateCandleButton();
  });

  speakBtn.addEventListener('click', () => {
    if (!activeId) return;
    const m = MONUMENT_BY_ID[activeId];
    if (!m) return;
    if (speaking) {
      speaking = false;
      onStopSpeak?.();
      updateSpeakButton();
    } else {
      speaking = true;
      updateSpeakButton();
      onSpeak?.(m, () => {
        speaking = false;
        updateSpeakButton();
      });
    }
  });

  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', e => {
    if (e.target === modal) close();
  });

  return {
    open,
    close,
    get isOpen() { return !modal.hidden; },
    get activeId() { return activeId; },
  };
}

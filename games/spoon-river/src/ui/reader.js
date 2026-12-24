/* Atmospheric Carved-Stone & Parchment Epitaph Reader */
import { DISTRICT_BY_ID, MONUMENTS, MONUMENT_BY_ID } from '../data/anthology.js';
import { clueText, districtName, i18n, t } from './i18n.js';

export function createReader(state, { onClose, onCandle, onGuide, onSpeak, onStopSpeak, onOpenBook }) {
  const modal = document.getElementById('reader');
  const districtEl = document.getElementById('reader-district');
  const bookNumEl = document.getElementById('reader-book-num');
  const titleEl = document.getElementById('reader-title');
  const epithetEl = document.getElementById('reader-epithet');
  const missionNoteEl = document.getElementById('reader-mission-note');
  const carvedEl = document.getElementById('reader-carved');
  const poemEl = document.getElementById('reader-poem');
  const linksBox = document.getElementById('reader-links-box');
  const linksEl = document.getElementById('reader-links');
  const candleBtn = document.getElementById('reader-candle');
  const speakBtn = document.getElementById('reader-speak');
  const bookBtn = document.getElementById('reader-open-book');
  const closeBtn = document.getElementById('reader-close');

  let activeId = null;
  let speaking = false;

  function renderLinks(monument) {
    linksEl.innerHTML = '';
    const valid = (monument.connections || []).map(cid => MONUMENT_BY_ID[cid]).filter(Boolean);
    if (linksBox) linksBox.hidden = valid.length === 0;
    for (const other of valid) {
      const visited = state.isRead(other.id);
      const isGuided = state.guidedId === other.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `voice-link${visited ? ' visited' : ''}${isGuided ? ' guided' : ''}`;
      btn.innerHTML = `
        <span class="voice-dot" aria-hidden="true"></span>
        <span class="voice-meta">
          <strong>#${other.index} ${other.name}</strong>
          <small>${visited ? other.epithet : clueText(other, 0)}</small>
        </span>
        <span class="voice-act">${t(`reader.${visited ? 'openBook' : (state.pureClueMode ? 'clue' : (isGuided ? 'guiding' : 'follow'))}`)}</span>
      `;
      btn.addEventListener('click', () => {
        if (visited) {
          close();
          onOpenBook?.(other.index);
        } else if (!state.pureClueMode) {
          onGuide?.(other.id);
          close();
        } else {
          close();
          onOpenBook?.(other.index);
        }
      });
      linksEl.appendChild(btn);
    }
  }

  function updateCandleButton() {
    if (!activeId) return;
    const lit = state.hasCandle(activeId);
    candleBtn.classList.toggle('lit', lit);
    candleBtn.textContent = t(lit ? 'reader.lit' : 'reader.candle');
    candleBtn.disabled = lit;
  }

  function updateSpeakButton() {
    if (!speakBtn) return;
    const supported = 'speechSynthesis' in window;
    speakBtn.hidden = !supported;
    speakBtn.classList.toggle('active', speaking);
    speakBtn.textContent = t(speaking ? 'reader.stop' : 'reader.hear');
  }

  function open(monumentId, { missionAdvanced = false } = {}) {
    const m = MONUMENT_BY_ID[monumentId];
    if (!m) return;
    activeId = monumentId;
    const district = DISTRICT_BY_ID[m.district];

    districtEl.textContent = districtName(district);
    districtEl.style.setProperty('--dist-color', district?.color || '#e6b86a');
    if (bookNumEl) bookNumEl.textContent = t('reader.book', { n: m.index, total: MONUMENTS.length });
    titleEl.textContent = m.name;
    epithetEl.textContent = m.epithet;
    carvedEl.textContent = m.stoneInscription;

    if (missionNoteEl) {
      if (missionAdvanced) {
        const next = state.missionTarget;
        missionNoteEl.hidden = false;
        missionNoteEl.innerHTML = next
          ? `<strong>🧭 ${t('reader.advanced')}</strong> ${t('reader.advancedText', { n: m.index })} <em>#${next.index} ${next.name}</em>. ${clueText(next, 0)}`
          : `<strong>🧭 ${t('reader.done')}</strong> ${t('reader.doneText', { total: MONUMENTS.length })}`;
      } else {
        missionNoteEl.hidden = true;
      }
    }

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

  bookBtn?.addEventListener('click', () => {
    const m = activeId ? MONUMENT_BY_ID[activeId] : null;
    close();
    onOpenBook?.(m ? m.index : 1);
  });

  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', e => {
    if (e.target === modal) close();
  });

  i18n.onChange(() => {
    updateSpeakButton();
    updateCandleButton();
  });

  return {
    open,
    close,
    get isOpen() { return !modal.hidden; },
    get activeId() { return activeId; },
  };
}

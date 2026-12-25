/* Short conversations with the living. */
import { pickTalk, VILLAGER_BY_ID } from '../data/villagers.js';
import { clueText, pick, t } from './i18n.js';

export function createDialogue(state, { getAmbience, onClose }) {
  const box = document.getElementById('dialogue');
  const nameEl = document.getElementById('dialogue-name');
  const roleEl = document.getElementById('dialogue-role');
  const textEl = document.getElementById('dialogue-text');
  const nextBtn = document.getElementById('dialogue-next');
  let lines = [];
  let at = 0;
  let talk = null;

  /** The last line is about you: your clue, your candles, or the sky right now. */
  function tipFor(villager) {
    if (villager.tip === 'clue') {
      const m = state.missionTarget;
      return m ? t('talk.clue', { name: m.name, clue: clueText(m, 1) }) : t('talk.clueDone');
    }
    if (villager.tip === 'candles') {
      const v = state.vigil();
      return v.total ? t('talk.candles', { own: v.own.length, others: v.others.length }) : t('talk.candles0');
    }
    return t(`talk.sky.${getAmbience()?.kind || 'clear'}`);
  }

  function render() {
    textEl.textContent = lines[at];
    nextBtn.textContent = at < lines.length - 1 ? t('talk.next') : t('talk.bye');
  }

  function close() {
    if (box.hidden) return;
    box.hidden = true;
    const id = talk?.villager.id;
    talk = null;
    onClose(id);
  }

  function next() {
    if (!talk) return;
    if (at < lines.length - 1) { at += 1; render(); return; }
    if (talk.isNew) state.markMet(talk.villager.id);
    close();
  }

  nextBtn.addEventListener('click', next);
  document.getElementById('dialogue-close').addEventListener('click', close);

  return {
    open(id) {
      const villager = VILLAGER_BY_ID[id];
      if (!villager) return;
      const p = pickTalk(villager, state.metCount(id), state.readCount);
      talk = { villager, isNew: p.isNew };
      // someone you have already heard out does not repeat the whole story
      lines = [...(p.isNew ? pick(p.talk) : pick(p.talk).slice(-1)), tipFor(villager)];
      at = 0;
      nameEl.textContent = pick(villager.name);
      roleEl.textContent = pick(villager.role);
      box.hidden = false;
      render();
      nextBtn.focus();
    },
    next,
    close,
    get isOpen() { return !box.hidden; },
  };
}

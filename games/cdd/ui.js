/* Cena della Ditta 2026 — DOM UI, copy IT/EN, hub, HUD and panels */

import { GAMES, OUTFITS, Save, gameById } from './state.js';
import { Settings } from './settings.js';

const DICT = {
  it: {
    'loading': 'ALZIAMO IL SIPARIO…',
    'hub.kicker': "FIDENZA · 19 DICEMBRE 2026 · ANNO '26",
    'hub.title': 'CENA DELLA DITTA',
    'hub.sub': 'Posto nuovo, stessa ricetta. Cinque portate e quattro giochi del dopocena.',
    'hub.tagline': '«Non voglio mica la luna…»',
    'hub.ruleLabel': 'REGOLA #1',
    'hub.rule': 'NON SALTARE SUI TAVOLI',
    'hub.outfit': 'OUTFIT',
    'hub.changeOutfit': 'CAMBIA OUTFIT',
    'hub.footer': 'Un gioco per la Cena della Ditta · Fidenza',
    'hub.best': 'RECORD',
    'hub.locked': 'BLOCCATO',
    'hub.lockedHint': 'Gioca gli altri 4 minigiochi',
    'hub.pagella': 'PAGELLA DELLA CENA',
    'hub.info': 'INFO',
    'hub.close': 'CHIUDI',
    'btn.share': 'CONDIVIDI',
    'share.done': 'Immagine pronta!',
    'share.fail': 'Impossibile creare l\'immagine.',
    'info.venue': 'Via Michele Leoni 12 · Fidenza',
    'results.dailyDone': 'SFIDA DELLA SERATA COMPLETATA',
    'pagella.streak': 'SERIE DI SERATE',
    'pagella.bestStreak': 'RECORD SERIE',
    'aria.loading': 'Caricamento',
    'aria.gameArea': 'Area di gioco',
    'aria.settings': 'Impostazioni',
    'aria.minigames': 'Minigiochi',
    'aria.outfit': 'Cambia outfit',
    'aria.info': 'Informazioni',
    'aria.pause': 'Pausa',
    'aria.leftLane': 'Corsia sinistra',
    'aria.rightLane': 'Corsia destra',
    'aria.throwPlate': 'Lancia piatto',
    'aria.mute': 'Muta audio',
    'aria.unmute': 'Attiva audio',
    'live.playing': 'In gioco:',
    'live.resumed': 'Gioco ripreso.',
    'live.results': 'Risultati',
    'hud.score': 'PUNTI',
    'hud.pause': 'PAUSA',
    'ctrl.jump': 'SALTA',
    'btn.resume': 'RIPRENDI',
    'btn.restart': 'RIGIOCA',
    'btn.hub': 'TORNA ALLA CENA',
    'btn.close': 'CHIUDI',
    'btn.reset': 'AZZERA PROGRESSI',
    'btn.resetConfirm': 'CONFERMA AZZERAMENTO',
    'pause.title': 'PAUSA',
    'pause.sub': 'Il panettone può aspettare.',
    'results.title': 'PORTATA COMPLETATA',
    'results.newRecord': 'NUOVO RECORD!',
    'results.score': 'PUNTI',
    'results.medal': 'MEDAGLIA',
    'results.best': 'RECORD',
    'results.nextMedal': 'Prossima medaglia',
    'results.goldEarned': 'Medaglia d\'oro raggiunta!',
    'results.tables': 'TAVOLI SALTATI',
    'results.panettone': 'PANETTONI',
    'results.tickets': 'BIGLIETTI RIFFA',
    'results.hits': 'COLPI A SEGNO',
    'results.accuracy': 'PRECISIONE',
    'results.tris': 'TRIS OTTENUTI',
    'results.perfects': 'LOOK PERFETTI',
    'results.maxCombo': 'COMBO MASSIMA',
    'results.unlock': 'Hai sbloccato il DJ SET!',
    'info.title': 'CENA DELLA DITTA 2026',
    'info.date': '19 DICEMBRE 2026',
    'info.place': 'Fidenza',
    'info.about': 'Nove minigiochi per sopravvivere alla cena aziendale: dal palco di Fidenza alla pista da ballo, dal tavolo alla riffa. Posto nuovo, stessa ricetta.',
    'info.rules': 'REGOLAMENTO',
    'info.rule1': 'Non saltare sui tavoli.',
    'info.after': 'Dopo cena: DJ set & bar.',
    'info.controls': 'COMANDI',
    'info.controlsText': 'Touch / Mouse o tastiera: ← → / A D, SPAZIO, 1–4 / D F J K, P o ESC per la pausa.',
    'info.credits': 'Un gioco per la Cena della Ditta · Fidenza',
    'pagella.title': 'PAGELLA DELLA CENA',
    'pagella.total': 'PUNTEGGIO TOTALE',
    'pagella.medals': 'MEDAGLIERE',
    'pagella.tables': 'TAVOLI SALTATI',
    'pagella.panettone': 'PANETTONI RACCOLTI',
    'pagella.tickets': 'BIGLIETTI RIFFA',
    'pagella.seeYou': 'Ci vediamo il 19.12.2026 a Fidenza.',
    'outfit.title': 'MIGLIOR OUTFIT',
    'outfit.sub': 'Scegli il look per la cena. Ogni outfit dà un bonus nel runner.',
    'outfit.choose': 'INDOSSA',
    'outfit.worn': 'INDOSSATO',
    'toast.locked': 'Prima gioca le prime 4 portate.',
    'toast.record': 'Nuovo record!',
    'toast.djUnlocked': 'DJ SET sbloccato!',
    'toast.reset': 'Progressi azzerati.',
    'game.runner.title': 'NON SALTARE SUI TAVOLI',
    'game.runner.sub': 'Schiva i tavoli. Salta solo gli ostacoli bassi.',
    'game.runner.rule': 'REGOLA #1: NON SALTARE SUI TAVOLI',
    'game.throw.title': 'USA & GETTA',
    'game.throw.sub': 'Trascina o tocca il bersaglio per lanciare.',
    'game.raffle.title': 'RIFFA',
    'game.raffle.sub': 'Ferma i tre rulli al momento giusto. Fai tris.',
    'game.outfit.title': 'MIGLIOR OUTFIT',
    'game.outfit.sub': 'Scegli il look giusto per la situazione.',
    'game.dj.title': 'DJ SET',
    'game.dj.sub': 'Segui il beat. Riempi la pista.',
    'hub.new': 'NUOVO',
    'hub.final': 'FINALE',
    'hub.more': 'DOPOCENA',
    'hub.coreLabel': 'LA CENA',
    'btn.play': 'GIOCA',
    'btn.howto': 'COME SI GIOCA',
    'btn.settings': 'IMPOSTAZIONI',
    'howto.kicker': 'COME SI GIOCA',
    'howto.goal': 'MEDAGLIE',
    'howto.keys': 'TASTIERA',
    'howto.again': 'Lo rivedi da Pausa → Come si gioca.',
    'settings.title': 'IMPOSTAZIONI',
    'settings.music': 'Musica',
    'settings.sfx': 'Effetti',
    'settings.vibrate': 'Vibrazione',
    'settings.motion': 'Movimento',
    'settings.motion.auto': 'Come il sistema',
    'settings.motion.reduce': 'Ridotto',
    'settings.motion.full': 'Completo',
    'settings.howtoReset': 'MOSTRA DI NUOVO I TUTORIAL',
    'settings.howtoDone': 'I tutorial riappariranno.',
    'settings.on': 'Sì',
    'settings.off': 'No',
    'aria.settingsBtn': 'Impostazioni',
    'results.glasses': 'FLÛTE PERFETTE',
    'results.spills': 'TRABOCCATE',
    'results.pairs': 'COPPIE',
    'results.moves': 'MOSSE',
    'results.photos': 'FOTO PERFETTE',
    'results.smiles': 'SORRISI',
    'results.caught': 'PRESI AL VOLO',
    'results.served': 'VASSOI SERVITI',
    'game.toast.title': 'BRINDISI',
    'game.toast.sub': 'Tieni premuto per versare. Fermati sulla riga d\'oro.',
    'game.gifts.title': 'SCAMBIO DI REGALI',
    'game.gifts.sub': 'Gira due pacchetti: trova le coppie.',
    'game.photo.title': 'FOTO DI GRUPPO',
    'game.photo.sub': 'Scatta quando tutti hanno la ★.',
    'game.tortelli.title': 'TORTELLI AL VOLO',
    'game.tortelli.sub': 'Prendi i piatti, schiva le bottiglie.',
    'game.time': 'TEMPO',
    'game.plates': 'PIATTI',
    'game.draws': 'ESTRAZIONI',
    'game.round': 'GIRO',
    'game.combo': 'COMBO',
    'game.panettone': 'PANETTONI',
    'game.tables': 'TAVOLI',
    'game.tickets': 'BIGLIETTI'
  },
  en: {
    'loading': 'RAISING THE CURTAIN…',
    'hub.kicker': "FIDENZA · 19 DECEMBER 2026 · YEAR '26",
    'hub.title': 'COMPANY DINNER',
    'hub.sub': 'New venue, same recipe. Five courses and four after-dinner games.',
    'hub.tagline': '“We don’t want the moon…”',
    'hub.ruleLabel': 'RULE #1',
    'hub.rule': 'DO NOT JUMP ON THE TABLES',
    'hub.outfit': 'OUTFIT',
    'hub.changeOutfit': 'CHANGE OUTFIT',
    'hub.footer': 'A game for the Company Dinner · Fidenza',
    'hub.best': 'BEST',
    'hub.locked': 'LOCKED',
    'hub.lockedHint': 'Play the other 4 minigames',
    'hub.pagella': 'DINNER REPORT CARD',
    'hub.info': 'INFO',
    'hub.close': 'CLOSE',
    'btn.share': 'SHARE',
    'share.done': 'Image ready!',
    'share.fail': 'Could not create the image.',
    'info.venue': 'Via Michele Leoni 12 · Fidenza',
    'results.dailyDone': 'DAILY CHALLENGE COMPLETE',
    'pagella.streak': 'NIGHT STREAK',
    'pagella.bestStreak': 'BEST STREAK',
    'aria.loading': 'Loading',
    'aria.gameArea': 'Game area',
    'aria.settings': 'Settings',
    'aria.minigames': 'Minigames',
    'aria.outfit': 'Change outfit',
    'aria.info': 'Info',
    'aria.pause': 'Pause',
    'aria.leftLane': 'Left lane',
    'aria.rightLane': 'Right lane',
    'aria.throwPlate': 'Throw plate',
    'aria.mute': 'Mute audio',
    'aria.unmute': 'Unmute audio',
    'live.playing': 'Now playing:',
    'live.resumed': 'Game resumed.',
    'live.results': 'Results',
    'hud.score': 'SCORE',
    'hud.pause': 'PAUSE',
    'ctrl.jump': 'JUMP',
    'btn.resume': 'RESUME',
    'btn.restart': 'PLAY AGAIN',
    'btn.hub': 'BACK TO DINNER',
    'btn.close': 'CLOSE',
    'btn.reset': 'RESET PROGRESS',
    'btn.resetConfirm': 'CONFIRM RESET',
    'pause.title': 'PAUSED',
    'pause.sub': 'The panettone can wait.',
    'results.title': 'COURSE COMPLETE',
    'results.newRecord': 'NEW RECORD!',
    'results.score': 'SCORE',
    'results.medal': 'MEDAL',
    'results.best': 'BEST',
    'results.nextMedal': 'Next medal',
    'results.goldEarned': 'Gold medal earned!',
    'results.tables': 'TABLES JUMPED',
    'results.panettone': 'PANETTONI',
    'results.tickets': 'RAFFLE TICKETS',
    'results.hits': 'TARGETS HIT',
    'results.accuracy': 'ACCURACY',
    'results.tris': 'THREE OF A KIND',
    'results.perfects': 'PERFECT LOOKS',
    'results.maxCombo': 'MAX COMBO',
    'results.unlock': 'You unlocked the DJ SET!',
    'info.title': 'COMPANY DINNER 2026',
    'info.date': '19 DECEMBER 2026',
    'info.place': 'Fidenza',
    'info.about': 'Nine minigames to survive the company dinner: from the Fidenza stage to the dance floor, from the table to the raffle. New venue, same recipe.',
    'info.rules': 'HOUSE RULES',
    'info.rule1': 'Do not jump on the tables.',
    'info.after': 'After dinner: DJ set & bar.',
    'info.controls': 'CONTROLS',
    'info.controlsText': 'Touch / Mouse or keyboard: ← → / A D, SPACE, 1–4 / D F J K, P or ESC to pause.',
    'info.credits': 'A game for the Company Dinner · Fidenza',
    'pagella.title': 'DINNER REPORT CARD',
    'pagella.total': 'TOTAL SCORE',
    'pagella.medals': 'MEDAL TABLE',
    'pagella.tables': 'TABLES JUMPED',
    'pagella.panettone': 'PANETTONI COLLECTED',
    'pagella.tickets': 'RAFFLE TICKETS',
    'pagella.seeYou': 'See you on 19.12.2026 in Fidenza.',
    'outfit.title': 'BEST OUTFIT',
    'outfit.sub': 'Choose your dinner look. Each outfit grants a runner perk.',
    'outfit.choose': 'WEAR IT',
    'outfit.worn': 'WORN',
    'toast.locked': 'Play the first 4 courses first.',
    'toast.record': 'New record!',
    'toast.djUnlocked': 'DJ SET unlocked!',
    'toast.reset': 'Progress reset.',
    'game.runner.title': 'DO NOT JUMP ON THE TABLES',
    'game.runner.sub': 'Dodge the tables. Jump only over low obstacles.',
    'game.runner.rule': 'RULE #1: DO NOT JUMP ON THE TABLES',
    'game.throw.title': 'USE & THROW',
    'game.throw.sub': 'Drag or tap a target to throw.',
    'game.raffle.title': 'RAFFLE',
    'game.raffle.sub': 'Stop the three reels on time. Get three of a kind.',
    'game.outfit.title': 'BEST OUTFIT',
    'game.outfit.sub': 'Pick the right look for the situation.',
    'game.dj.title': 'DJ SET',
    'game.dj.sub': 'Follow the beat. Fill the floor.',
    'hub.new': 'NEW',
    'hub.final': 'FINALE',
    'hub.more': 'AFTER DINNER',
    'hub.coreLabel': 'THE DINNER',
    'btn.play': 'PLAY',
    'btn.howto': 'HOW TO PLAY',
    'btn.settings': 'SETTINGS',
    'howto.kicker': 'HOW TO PLAY',
    'howto.goal': 'MEDALS',
    'howto.keys': 'KEYBOARD',
    'howto.again': 'See it again from Pause → How to play.',
    'settings.title': 'SETTINGS',
    'settings.music': 'Music',
    'settings.sfx': 'Effects',
    'settings.vibrate': 'Vibration',
    'settings.motion': 'Motion',
    'settings.motion.auto': 'Follow system',
    'settings.motion.reduce': 'Reduced',
    'settings.motion.full': 'Full',
    'settings.howtoReset': 'SHOW TUTORIALS AGAIN',
    'settings.howtoDone': 'Tutorials will show again.',
    'settings.on': 'On',
    'settings.off': 'Off',
    'aria.settingsBtn': 'Settings',
    'results.glasses': 'PERFECT FLUTES',
    'results.spills': 'SPILLS',
    'results.pairs': 'PAIRS',
    'results.moves': 'MOVES',
    'results.photos': 'PERFECT PHOTOS',
    'results.smiles': 'SMILES',
    'results.caught': 'CAUGHT',
    'results.served': 'TRAYS SERVED',
    'game.toast.title': 'THE TOAST',
    'game.toast.sub': 'Hold to pour. Stop on the gold line.',
    'game.gifts.title': 'GIFT SWAP',
    'game.gifts.sub': 'Turn two parcels: find the pairs.',
    'game.photo.title': 'GROUP PHOTO',
    'game.photo.sub': 'Snap when everyone shows a ★.',
    'game.tortelli.title': 'FLYING TORTELLI',
    'game.tortelli.sub': 'Catch the dishes, dodge the bottles.',
    'game.time': 'TIME',
    'game.plates': 'PLATES',
    'game.draws': 'DRAWS',
    'game.round': 'ROUND',
    'game.combo': 'COMBO',
    'game.panettone': 'PANETTONI',
    'game.tables': 'TABLES',
    'game.tickets': 'TICKETS'
  }
};

function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

/* Two-line poster title ("CENA DELLA" / "DITTA", "COMPANY" / "DINNER") rendered as
   three stacked sticker-text layers: white outer outline, ink outline, yellow fill. */
function marqueeTitleHtml(title) {
  const words = String(title || '').trim().split(/\s+/).filter(Boolean);
  let first = title || '';
  let second = '';
  if (words.length >= 3) {
    first = words.slice(0, words.length - 1).join(' ');
    second = words[words.length - 1];
  } else if (words.length === 2) {
    first = words[0];
    second = words[1];
  }
  const layer = (cls, hidden) => `<span class="mt-layer ${cls}"${hidden ? ' aria-hidden="true"' : ''}>` +
    [first, second].filter(Boolean).map((line) => `<span class="mt-word">${esc(line)}</span>`).join(' ') +
    '</span>';
  return `${layer('mt-outer', true)} ${layer('mt-ink', true)} ${layer('mt-fill', false)}`;
}

export const UI = {
  lang: 'it',
  el: {},
  _lastFocus: null,
  _muted: false,
  _liveTimer: 0,
  init() {
    const ids = ['loading', 'loadingFill', 'loadingText', 'hub', 'gameHud', 'ghLabel', 'ghScore',
      'ghTitle', 'ghSub', 'ghExtra', 'ghPause', 'runnerControls', 'ctrlJump', 'ctrlThrow', 'djControls',
      'actionBar', 'actionBtn', 'overlay', 'overlayPanel', 'toast', 'srLive', 'langBtn', 'muteBtn', 'infoBtn',
      'outfitBtn', 'outfitLabel', 'outfitAvatar', 'pagellaBtn', 'ruleText', 'ruleLabel', 'hubTitle',
      'hubSub', 'hubKicker', 'hubTagline', 'hubFooter', 'langLabel', 'hubMedals', 'hubTotal', 'hubDjStatus', 'hubDaily'];
    for (const id of ids) this.el[id] = document.getElementById(id);
    this.el.actionBtn = document.getElementById('actionBtn');
    this.renderCards();
    this.lang = Save.data.lang;
    this.applyLang(this.lang);
    this.el.loadingFill.style.width = '0%';
    this.el.loadingText.textContent = this.t('loading');
  },
  /* Hub cards are generated from the GAMES registry: the five dinner
   * "courses" first, then the after-dinner games. */
  renderCards() {
    const grid = document.getElementById('menuGrid');
    if (!grid) return;
    const card = (game) => `
        <button class="game-card${game.final ? ' card-final' : ''}${game.core ? '' : ' card-extra'}" data-game="${game.id}" type="button">
          <span class="card-no" aria-hidden="true">${game.no}</span>
          <span class="card-art"><img src="./${game.art}" alt="" draggable="false"></span>
          <span class="card-body">
            <strong data-game-title="${game.id}">${esc(game.title.it)}</strong>
            <small data-game-desc="${game.id}">${esc(game.desc.it)}</small>
            <span class="card-meta">
              <span class="card-medal" data-medal="${game.id}">—</span>
              <span class="card-best"><b data-best="${game.id}">0</b> <small data-i18n="hub.best">RECORD</small></span>
            </span>
          </span>
          ${game.isNew ? '<span class="card-new" data-new data-i18n="hub.new">NUOVO</span>' : ''}
          ${game.requiresCore ? '<span class="card-lock hidden" data-lock data-i18n="hub.locked">BLOCCATO</span>' : ''}
          <span class="card-arrow" aria-hidden="true">→</span>
        </button>`;
    const core = GAMES.filter((g) => g.core);
    const extra = GAMES.filter((g) => !g.core);
    grid.innerHTML = `
      <h2 class="menu-section" data-i18n="hub.coreLabel">LA CENA</h2>
      ${core.map(card).join('')}
      <h2 class="menu-section" data-i18n="hub.more">DOPOCENA</h2>
      ${extra.map(card).join('')}`;
  },
  t(key) {
    return (DICT[this.lang] && DICT[this.lang][key]) || DICT.it[key] || key;
  },
  applyLang(lang) {
    this.lang = lang === 'en' ? 'en' : 'it';
    Save.data.lang = this.lang;
    Save.save();
    document.documentElement.lang = this.lang;
    document.title = this.lang === 'en'
      ? 'Company Dinner 2026 — Red Curtain Edition'
      : 'Cena della Ditta 2026 — Red Curtain Edition';
    if (this.el.langLabel) this.el.langLabel.textContent = this.lang === 'it' ? 'IT' : 'EN';
    for (const node of document.querySelectorAll('[data-i18n]')) {
      node.textContent = this.t(node.getAttribute('data-i18n'));
    }
    for (const node of document.querySelectorAll('[data-i18n-aria]')) {
      node.setAttribute('aria-label', this.t(node.getAttribute('data-i18n-aria')));
    }
    for (const card of document.querySelectorAll('[data-game]')) {
      const id = card.getAttribute('data-game');
      const game = GAMES.find((g) => g.id === id);
      if (!game) continue;
      const title = card.querySelector('[data-game-title]');
      const desc = card.querySelector('[data-game-desc]');
      if (title) title.textContent = game.title[this.lang];
      if (desc) desc.textContent = game.desc[this.lang];
    }
    if (this.el.hubTitle) {
      const title = this.t('hub.title');
      this.el.hubTitle.setAttribute('aria-label', title);
      this.el.hubTitle.innerHTML = marqueeTitleHtml(title);
    }
    if (this.el.hubSub) this.el.hubSub.textContent = this.t('hub.sub');
    if (this.el.hubKicker) this.el.hubKicker.textContent = this.t('hub.kicker');
    if (this.el.hubTagline) this.el.hubTagline.textContent = this.t('hub.tagline');
    if (this.el.hubFooter) this.el.hubFooter.textContent = this.t('hub.footer');
    if (this.el.ruleLabel) this.el.ruleLabel.textContent = this.t('hub.ruleLabel');
    if (this.el.ruleText) this.el.ruleText.textContent = this.t('hub.rule');
    if (this.el.ctrlJump) this.el.ctrlJump.textContent = this.t('ctrl.jump');
    this.setMuted(this._muted);
    this.updateHub();
    this.updateOutfitLabel();
  },
  setLoading(pct, text) {
    if (this.el.loadingFill) this.el.loadingFill.style.width = Math.round(pct * 100) + '%';
    if (this.el.loadingText && text) this.el.loadingText.textContent = text;
  },
  hideLoading() {
    if (!this.el.loading) return;
    this.el.loading.classList.add('fade');
    setTimeout(() => { this.el.loading.style.display = 'none'; }, 500);
  },
  showHub(focusCardId) {
    this.hideToast();
    this.hideOverlay();
    this.el.hub.classList.remove('hidden');
    this.el.gameHud.classList.add('hidden');
    this.el.runnerControls.classList.add('hidden');
    this.el.djControls.classList.add('hidden');
    this.el.actionBar.classList.add('hidden');
    document.body.dataset.screen = 'hub';
    this.updateHub();
    this.updateOutfitLabel();
    this.focusHub(focusCardId);
  },
  hideHub() {
    this.el.hub.classList.add('hidden');
  },
  focusEl(el) {
    if (!el || typeof el.focus !== 'function') return;
    try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) { /* noop */ } }
  },
  focusHub(cardId) {
    if (!this.el.hub || this.el.hub.classList.contains('hidden')) return;
    const card = cardId ? this.el.hub.querySelector(`[data-game="${cardId}"]`) : null;
    this.focusEl(card || this.el.hubTitle || this.el.hub);
  },
  focusGame() {
    this.focusEl(document.getElementById('game'));
  },
  updateHub() {
    const basePlayed = Save.basePlayedCount();
    for (const game of GAMES) {
      const score = Save.data.scores[game.id] || 0;
      const medal = Save.data.medals[game.id] || 0;
      const played = (Save.data.plays[game.id] || 0) > 0;
      const best = document.querySelector(`[data-best="${game.id}"]`);
      const medalEl = document.querySelector(`[data-medal="${game.id}"]`);
      const card = document.querySelector(`[data-game="${game.id}"]`);
      if (best) best.textContent = String(score);
      if (medalEl) medalEl.textContent = Save.medalLabel(medal);
      if (card) {
        const locked = Save.isLocked(game.id);
        const fresh = card.querySelector('[data-new]');
        if (fresh) fresh.classList.toggle('hidden', played);
        card.classList.toggle('locked', locked);
        card.classList.toggle('played', played && !locked);
        const lock = card.querySelector('[data-lock]');
        if (lock) {
          lock.classList.toggle('hidden', !locked);
          lock.textContent = `${this.t('hub.locked')} · ${basePlayed}/4`;
        }
      }
    }
    if (this.el.hubMedals) {
      this.el.hubMedals.textContent = `🏅 ${Save.earnedMedalsCount()}/${GAMES.length}`;
    }
    if (this.el.hubTotal) {
      this.el.hubTotal.textContent = `${Save.total()} ${this.lang === 'en' ? 'PTS' : 'PT'}`;
    }
    if (this.el.hubDjStatus) {
      this.el.hubDjStatus.textContent = Save.isDjUnlocked()
        ? (this.lang === 'en' ? 'DJ SET READY ★' : 'DJ SET PRONTO ★')
        : `DJ SET ${basePlayed}/4`;
    }
    if (this.el.hubDaily) {
      const daily = Save.dailyProgress();
      const streak = daily.streak > 0 ? ` 🔥${daily.streak}` : '';
      if (daily.done) {
        this.el.hubDaily.textContent = `${this.lang === 'en' ? '★ FULL NIGHT' : '★ SERATA COMPLETA'}${streak}`;
        this.el.hubDaily.classList.add('daily-done');
      } else {
        this.el.hubDaily.textContent = `${this.lang === 'en' ? 'DAILY' : 'SFIDA'} ${daily.played}/${daily.total}${streak}`;
        this.el.hubDaily.classList.remove('daily-done');
      }
    }
    if (this.el.pagellaBtn) {
      this.el.pagellaBtn.classList.toggle('hidden', !Save.allPlayed());
    }
  },
  updateOutfitLabel() {
    if (this.el.outfitLabel) {
      this.el.outfitLabel.textContent = this.t('hub.outfit') + ': ' + OUTFITS[Save.data.outfit].label[this.lang].toUpperCase();
    }
    if (this.el.outfitAvatar) {
      this.el.outfitAvatar.src = `./assets/generated/chars/player_${Save.data.outfit}_front.webp`;
    }
  },
  setMuted(muted) {
    this._muted = !!muted;
    if (this.el.muteBtn) {
      this.el.muteBtn.textContent = muted ? '🔇' : '🔊';
      this.el.muteBtn.setAttribute('aria-label', this.t(muted ? 'aria.unmute' : 'aria.mute'));
    }
  },
  showGameHud(config) {
    this.hideToast();
    this.el.hub.classList.add('hidden');
    this.el.gameHud.classList.remove('hidden');
    document.body.dataset.screen = 'game';
    this.setHud(config);
  },
  setHud(patch) {
    if (!patch) return;
    if (patch.label !== undefined && this.el.ghLabel) this.el.ghLabel.textContent = patch.label;
    if (patch.score !== undefined && this.el.ghScore) this.el.ghScore.textContent = String(patch.score);
    if (patch.title !== undefined && this.el.ghTitle) this.el.ghTitle.textContent = patch.title;
    if (patch.sub !== undefined && this.el.ghSub) this.el.ghSub.textContent = patch.sub;
    if (patch.extra !== undefined && this.el.ghExtra) this.el.ghExtra.textContent = patch.extra;
  },
  setRunnerPlates(count) {
    if (!this.el.ctrlThrow) return;
    const n = Math.max(0, Number(count) || 0);
    this.el.ctrlThrow.classList.toggle('hidden', n <= 0);
    this.el.ctrlThrow.textContent = `🍽 ${n}`;
  },
  showControls(id) {
    const game = gameById(id);
    const kind = game ? game.controls : 'none';
    this.el.runnerControls.classList.toggle('hidden', kind !== 'runner');
    this.el.djControls.classList.toggle('hidden', kind !== 'dj');
    const bar = kind === 'action' || kind === 'hold';
    this.el.actionBar.classList.toggle('hidden', !bar);
    this.el.actionBar.dataset.kind = bar ? kind : '';
    if (this.el.ctrlJump) this.el.ctrlJump.textContent = this.t('ctrl.jump');
    if (this.el.actionBtn) {
      this.el.actionBtn.textContent = bar && game.actionLabel ? game.actionLabel[this.lang] : '';
      this.el.actionBtn.classList.remove('is-held');
    }
  },
  hideGameHud() {
    this.el.gameHud.classList.add('hidden');
    this.el.runnerControls.classList.add('hidden');
    this.el.djControls.classList.add('hidden');
    this.el.actionBar.classList.add('hidden');
    this.setRunnerPlates(0);
  },
  showOverlay(html, options = {}) {
    this.hideToast();
    const wasOpen = this.overlayVisible();
    if (!wasOpen) {
      const act = document.activeElement;
      this._lastFocus = act && act !== document.body ? act : null;
    }
    this.el.overlayPanel.innerHTML = html;
    const heading = this.el.overlayPanel.querySelector('h2');
    if (heading) {
      heading.id = 'panelTitle';
      this.el.overlayPanel.setAttribute('aria-labelledby', 'panelTitle');
    } else {
      this.el.overlayPanel.removeAttribute('aria-labelledby');
    }
    this.el.overlay.classList.remove('hidden');
    this.el.overlay.scrollTop = 0;
    this.el.overlay.dataset.kind = options.kind || 'panel';
    document.body.dataset.screen = 'overlay';
    this.focusEl(this.el.overlayPanel);
  },
  hideOverlay() {
    if (!this.el.overlay) return;
    this.el.overlay.classList.add('hidden');
    this.el.overlayPanel.innerHTML = '';
    this.el.overlay.dataset.kind = '';
    this.el.overlayPanel.removeAttribute('aria-labelledby');
    const back = this._lastFocus;
    this._lastFocus = null;
    if (back && typeof back.focus === 'function' && back.isConnected && back.getClientRects().length > 0) {
      this.focusEl(back);
    }
  },
  focusables() {
    const panel = this.el.overlayPanel;
    return Array.from(panel.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter((el) => el.getClientRects().length > 0);
  },
  trapFocus(event) {
    if (!this.overlayVisible()) return;
    const panel = this.el.overlayPanel;
    const items = this.focusables();
    const active = document.activeElement;
    if (!items.length) {
      event.preventDefault();
      this.focusEl(panel);
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const inside = panel.contains(active);
    if (event.shiftKey) {
      if (!inside || active === panel || active === first) {
        event.preventDefault();
        this.focusEl(last);
      }
    } else if (!inside || active === panel || active === last) {
      event.preventDefault();
      this.focusEl(first);
    }
  },
  announce(text) {
    if (!this.el.srLive) return;
    this.el.srLive.textContent = '';
    clearTimeout(this._liveTimer);
    this._liveTimer = setTimeout(() => {
      if (this.el.srLive) this.el.srLive.textContent = String(text || '');
    }, 40);
  },
  overlayVisible() {
    return this.el.overlay && !this.el.overlay.classList.contains('hidden');
  },
  overlayKind() {
    return (this.el.overlay && this.el.overlay.dataset.kind) || '';
  },
  toast(text) {
    if (!this.el.toast) return;
    this.el.toast.textContent = text;
    this.el.toast.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.el.toast.classList.remove('show'), 2200);
  },
  hideToast() {
    if (!this.el.toast) return;
    clearTimeout(this._toastTimer);
    this.el.toast.classList.remove('show');
    this.el.toast.textContent = '';
  },
  resultsHtml(result) {
    const medal = Save.medalLabel(result.medal);
    const lines = [];
    if (result.best !== undefined) lines.push(`<div class="result-line"><span>${this.t('results.best')}</span><b>${Save.medalLabel(result.bestMedal || result.medal)} ${result.best}</b></div>`);
    if (result.tableViolations) lines.push(`<div class="result-line"><span>${this.t('results.tables')}</span><b>${result.tableViolations}</b></div>`);
    if (result.panettone) lines.push(`<div class="result-line"><span>${this.t('results.panettone')}</span><b>${result.panettone}</b></div>`);
    if (result.tickets) lines.push(`<div class="result-line"><span>${this.t('results.tickets')}</span><b>${result.tickets}</b></div>`);
    if (result.hits !== undefined && result.thrown !== undefined) {
      lines.push(`<div class="result-line"><span>${this.t('results.hits')}</span><b>${result.hits}/${result.thrown}</b></div>`);
    }
    if (result.accuracy !== undefined) {
      lines.push(`<div class="result-line"><span>${this.t('results.accuracy')}</span><b>${result.accuracy}%</b></div>`);
    }
    if (result.tris !== undefined) {
      lines.push(`<div class="result-line"><span>${this.t('results.tris')}</span><b>${result.tris}</b></div>`);
    }
    if (result.perfects !== undefined && result.id === 'outfit') {
      lines.push(`<div class="result-line"><span>${this.t('results.perfects')}</span><b>${result.perfects}/8</b></div>`);
    }
    if (result.maxCombo) {
      lines.push(`<div class="result-line"><span>${this.t('results.maxCombo')}</span><b>×${result.maxCombo}</b></div>`);
    }
    for (const line of this.extraLines(result)) {
      lines.push(`<div class="result-line"><span>${esc(line.label)}</span><b>${esc(line.value)}</b></div>`);
    }
    const nextHint = result.nextMedal
      ? `<div class="result-next">${this.t('results.nextMedal')}: ${result.nextMedal.medal} <b>${result.nextMedal.target}</b></div>`
      : `<div class="result-next result-next-gold">🥇 ${this.t('results.goldEarned')}</div>`;
    return `
      <div class="panel-kicker">${esc(result.title || this.t('results.title'))}</div>
      <div class="result-medal">${medal}</div>
      <div class="result-score">${result.score}<small>${this.t('results.score')}</small></div>
      ${result.record ? `<div class="record">${this.t('results.newRecord')}</div>` : ''}
      ${nextHint}
      ${result.message ? `<p class="result-message">${esc(result.message)}</p>` : ''}
      <div class="result-lines">${lines.join('')}</div>
      ${result.unlocked ? `<div class="unlock">★ ${this.t('results.unlock')} ★</div>` : ''}
      ${result.daily ? `<div class="unlock daily-unlock">★ ${this.t('results.dailyDone')}${result.daily.streak > 0 ? ` · 🔥 ×${result.daily.streak}` : ''} ★</div>` : ''}
      <div class="panel-actions">
        <button class="btn btn-red" data-action="retry">${this.t('btn.restart')}</button>
        <button class="btn btn-cream" data-action="hub">${this.t('btn.hub')}</button>
        <button class="btn btn-ghost btn-share" data-action="share-result">📸 ${this.t('btn.share')}</button>
      </div>`;
  },
  /* New games report stats as { stats: [[dictKey, value], ...] }. */
  extraLines(result) {
    if (!result || !Array.isArray(result.stats)) return [];
    return result.stats.map(([key, value]) => ({ label: this.t(key), value: String(value) }));
  },
  howtoHtml(id, fromPause = false) {
    const game = gameById(id);
    if (!game) return '';
    const lang = this.lang;
    const steps = (game.howto && game.howto[lang]) || [];
    const medals = game.thresholds.map((v, i) => `<span>${Save.medalLabel(i + 1)} ${v}</span>`).join('');
    return `
      <div class="panel-kicker">${this.t('howto.kicker')} · ${game.no}</div>
      <h2>${esc(game.title[lang])}</h2>
      <div class="howto-art"><img src="./${game.art}" alt="" draggable="false"></div>
      <ol class="howto-steps">${steps.map((line) => `<li>${esc(line)}</li>`).join('')}</ol>
      <div class="howto-meta">
        <div><small>${this.t('howto.goal')}</small><p class="howto-medals">${medals}</p></div>
        ${game.keys ? `<div class="howto-keys"><small>${this.t('howto.keys')}</small><p>${esc(game.keys[lang])}</p></div>` : ''}
      </div>
      ${fromPause ? '' : `<p class="panel-note">${this.t('howto.again')}</p>`}
      <div class="panel-actions">
        ${fromPause
          ? `<button class="btn btn-red" data-action="resume">${this.t('btn.resume')}</button>`
          : `<button class="btn btn-red" data-action="howto-play" data-id="${game.id}">▶ ${this.t('btn.play')}</button>
             <button class="btn btn-cream" data-action="close">${this.t('btn.close')}</button>`}
      </div>`;
  },
  settingsHtml() {
    const s = Settings.data;
    const pct = (v) => Math.round(v * 100);
    const motion = ['auto', 'reduce', 'full'].map((m) =>
      `<option value="${m}"${s.motion === m ? ' selected' : ''}>${this.t('settings.motion.' + m)}</option>`).join('');
    const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
    return `
      <div class="panel-kicker">${this.t('info.title')}</div>
      <h2>${this.t('settings.title')}</h2>
      <div class="settings-list">
        <label class="setting">
          <span>🎵 ${this.t('settings.music')}</span>
          <input type="range" min="0" max="100" step="5" value="${pct(s.music)}" data-setting="music" aria-valuetext="${pct(s.music)}%">
          <output>${pct(s.music)}%</output>
        </label>
        <label class="setting">
          <span>🔔 ${this.t('settings.sfx')}</span>
          <input type="range" min="0" max="100" step="5" value="${pct(s.sfx)}" data-setting="sfx" aria-valuetext="${pct(s.sfx)}%">
          <output>${pct(s.sfx)}%</output>
        </label>
        <label class="setting${canVibrate ? '' : ' setting-off'}">
          <span>📳 ${this.t('settings.vibrate')}</span>
          <input type="checkbox" data-setting="vibrate"${s.vibrate ? ' checked' : ''}${canVibrate ? '' : ' disabled'}>
          <output>${s.vibrate ? this.t('settings.on') : this.t('settings.off')}</output>
        </label>
        <label class="setting">
          <span>✨ ${this.t('settings.motion')}</span>
          <select data-setting="motion">${motion}</select>
        </label>
      </div>
      <div class="panel-actions">
        <button class="btn btn-ghost" data-action="howto-reset">${this.t('settings.howtoReset')}</button>
        <button class="btn btn-cream" data-action="close">${this.t('btn.close')}</button>
      </div>`;
  },
  infoHtml(confirmReset = false) {
    return `
      <div class="panel-kicker">${this.t('info.date')} · ${this.t('info.place')}</div>
      <h2>${this.t('info.title')}</h2>
      <p class="panel-copy">${this.t('info.about')}</p>
      <p class="panel-venue"><span aria-hidden="true">📍</span> ${this.t('info.venue')} · <a href="https://www.instagram.com/cena_della_ditta/" target="_blank" rel="noopener noreferrer">@cena_della_ditta</a></p>
      <h3>${this.t('info.rules')}</h3>
      <ul class="rules-list">
        <li>${this.t('info.rule1')}</li>
        <li>${this.t('info.after')}</li>
      </ul>
      <h3>${this.t('info.controls')}</h3>
      <p class="panel-copy">${this.t('info.controlsText')}</p>
      <p class="panel-note">${this.t('info.credits')}</p>
      <div class="panel-actions">
        <button class="btn btn-cream" data-action="close">${this.t('btn.close')}</button>
        ${confirmReset
          ? `<button class="btn btn-red" data-action="reset-confirm">${this.t('btn.resetConfirm')}</button>`
          : `<button class="btn btn-ghost" data-action="reset-arm">${this.t('btn.reset')}</button>`}
      </div>`;
  },
  pagellaHtml() {
    const rows = GAMES.map((game) => {
      const score = Save.data.scores[game.id] || 0;
      const medal = Save.medalLabel(Save.data.medals[game.id] || 0);
      return `<div class="pagella-row"><span>${game.title[this.lang]}</span><b>${medal} ${score}</b></div>`;
    }).join('');
    return `
      <div class="panel-kicker">${this.t('info.date')} · ${this.t('info.place')}</div>
      <h2>${this.t('pagella.title')}</h2>
      <div class="pagella-rank">★ ${esc(Save.dinnerRank(this.lang))} ★</div>
      <div class="result-score">${Save.total()}<small>${this.t('pagella.total')}</small></div>
      <h3>${this.t('pagella.medals')}</h3>
      <div class="pagella-table">${rows}</div>
      <div class="result-line"><span>${this.t('pagella.streak')}</span><b>🔥 ${Save.data.streak || 0}</b></div>
      <div class="result-line"><span>${this.t('pagella.bestStreak')}</span><b>🔥 ${Save.data.bestStreak || 0}</b></div>
      <div class="result-line"><span>${this.t('pagella.tables')}</span><b>${Save.data.tableViolations}</b></div>
      <div class="result-line"><span>${this.t('pagella.panettone')}</span><b>${Save.data.panettone}</b></div>
      <div class="result-line"><span>${this.t('pagella.tickets')}</span><b>${Save.data.tickets}</b></div>
      <p class="panel-note">${this.t('pagella.seeYou')}</p>
      <div class="panel-actions">
        <button class="btn btn-ghost btn-share" data-action="share-pagella">📸 ${this.t('btn.share')}</button>
        <button class="btn btn-cream" data-action="close">${this.t('btn.close')}</button>
      </div>`;
  },
  shareResultPayload(result) {
    const lines = [];
    if (result.best !== undefined) lines.push({ label: this.t('results.best'), value: `${Save.medalLabel(result.bestMedal || result.medal)} ${result.best}` });
    if (result.tableViolations) lines.push({ label: this.t('results.tables'), value: String(result.tableViolations) });
    if (result.panettone) lines.push({ label: this.t('results.panettone'), value: String(result.panettone) });
    if (result.tickets) lines.push({ label: this.t('results.tickets'), value: String(result.tickets) });
    if (result.hits !== undefined && result.thrown !== undefined) lines.push({ label: this.t('results.hits'), value: `${result.hits}/${result.thrown}` });
    if (result.accuracy !== undefined) lines.push({ label: this.t('results.accuracy'), value: `${result.accuracy}%` });
    if (result.tris !== undefined) lines.push({ label: this.t('results.tris'), value: String(result.tris) });
    if (result.perfects !== undefined && result.id === 'outfit') lines.push({ label: this.t('results.perfects'), value: `${result.perfects}/8` });
    if (result.maxCombo) lines.push({ label: this.t('results.maxCombo'), value: `×${result.maxCombo}` });
    lines.push(...this.extraLines(result));
    const next = result.nextMedal
      ? `${this.t('results.nextMedal')}: ${result.nextMedal.medal} ${result.nextMedal.target}`
      : `🥇 ${this.t('results.goldEarned')}`;
    return {
      kind: 'result',
      lang: this.lang,
      slug: result.id || 'result',
      title: result.title || this.t('results.title'),
      score: result.score,
      scoreLabel: this.t('results.score'),
      medal: Save.medalLabel(result.medal),
      record: !!result.record,
      recordLabel: this.t('results.newRecord'),
      next,
      message: result.message || '',
      lines,
      unlockText: result.unlocked ? this.t('results.unlock') : '',
      dailyText: result.daily
        ? `${this.t('results.dailyDone')}${result.daily.streak > 0 ? ` · 🔥 ×${result.daily.streak}` : ''}`
        : ''
    };
  },
  sharePagellaPayload() {
    const rows = GAMES.map((game) => ({
      name: game.title[this.lang],
      score: Save.data.scores[game.id] || 0,
      medal: Save.medalLabel(Save.data.medals[game.id] || 0)
    }));
    return {
      kind: 'pagella',
      lang: this.lang,
      kicker: `${this.t('info.date')} · ${this.t('info.place')}`,
      title: this.t('pagella.title'),
      rank: Save.dinnerRank(this.lang),
      total: Save.total(),
      totalLabel: this.t('pagella.total'),
      rows,
      streak: Save.data.streak || 0,
      bestStreak: Save.data.bestStreak || 0,
      streakLabel: this.t('pagella.streak'),
      bestLabel: this.t('pagella.bestStreak'),
      seeYou: this.t('pagella.seeYou')
    };
  },
  pauseHtml() {
    return `
      <div class="panel-kicker">${this.t('info.title')}</div>
      <h2>${this.t('pause.title')}</h2>
      <p class="panel-copy">${this.t('pause.sub')}</p>
      <div class="panel-actions">
        <button class="btn btn-red" data-action="resume">${this.t('btn.resume')}</button>
        <button class="btn btn-cream" data-action="retry">${this.t('btn.restart')}</button>
        <button class="btn btn-cream" data-action="hub">${this.t('btn.hub')}</button>
        <button class="btn btn-ghost" data-action="howto-pause">? ${this.t('btn.howto')}</button>
      </div>`;
  },
  outfitHtml() {
    const cards = Object.values(OUTFITS).map((outfit) => {
      const isCurrent = Save.data.outfit === outfit.id;
      return `
      <button class="outfit-card ${isCurrent ? 'active' : ''}" data-outfit="${outfit.id}">
        <img src="assets/generated/chars/player_${outfit.id}_front.webp" alt="">
        <strong>${outfit.label[this.lang]}</strong>
        <small>${outfit.desc[this.lang]}</small>
        <span>${isCurrent ? '✓ ' + this.t('outfit.worn') : this.t('outfit.choose')}</span>
      </button>`;
    }).join('');
    return `
      <div class="panel-kicker">${this.t('outfit.title')}</div>
      <h2>${this.t('outfit.title')}</h2>
      <p class="panel-copy">${this.t('outfit.sub')}</p>
      <div class="outfit-grid">${cards}</div>
      <div class="panel-actions"><button class="btn btn-cream" data-action="close">${this.t('btn.close')}</button></div>`;
  }
};

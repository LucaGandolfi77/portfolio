/* Cena della Ditta 2026 — DOM UI, copy IT/EN, hub, HUD and panels */

import { GAMES, OUTFITS, Save } from './state.js';

const DICT = {
  it: {
    'loading': 'APPARECCHIAMO LA TAVOLA…',
    'hub.kicker': '19 DICEMBRE 2026 · FIDENZA',
    'hub.title': 'CENA DELLA DITTA',
    'hub.sub': 'Cinque minigiochi ufficiali. Più o meno.',
    'hub.ruleLabel': 'REGOLA #1',
    'hub.rule': 'NON SALTARE SUI TAVOLI',
    'hub.outfit': 'OUTFIT',
    'hub.changeOutfit': 'CAMBIA OUTFIT',
    'hub.footer': 'Un gioco per la cena aziendale · Fidenza',
    'hub.best': 'RECORD',
    'hub.locked': 'BLOCCATO',
    'hub.lockedHint': 'Gioca gli altri 4 minigiochi',
    'hub.pagella': 'PAGELLA DELLA CENA',
    'hub.info': 'INFO',
    'hub.close': 'CHIUDI',
    'hud.score': 'PUNTI',
    'hud.pause': 'PAUSA',
    'btn.resume': 'RIPRENDI',
    'btn.restart': 'RIGIOCA',
    'btn.hub': 'TORNA ALLA CENA',
    'btn.close': 'CHIUDI',
    'pause.title': 'PAUSA',
    'pause.sub': 'Il panettone può aspettare.',
    'results.title': 'PORTATA COMPLETATA',
    'results.newRecord': 'NUOVO RECORD!',
    'results.score': 'PUNTI',
    'results.medal': 'MEDAGLIA',
    'results.best': 'RECORD',
    'results.tables': 'TAVOLI SALTATI',
    'results.panettone': 'PANETTONI',
    'results.tickets': 'BIGLIETTI RIFFA',
    'results.unlock': 'Hai sbloccato il DJ SET!',
    'info.title': 'CENA DELLA DITTA 2026',
    'info.date': '19 DICEMBRE 2026',
    'info.place': 'Fidenza',
    'info.about': 'Cinque minigiochi per sopravvivere alla cena aziendale: dai tavoli alla riffa, dal miglior outfit al DJ set.',
    'info.rules': 'REGOLAMENTO',
    'info.rule1': 'Non saltare sui tavoli.',
    'info.after': 'Dopo cena: DJ set & bar.',
    'info.credits': 'Un gioco per la Cena della Ditta · Fidenza',
    'pagella.title': 'PAGELLA DELLA CENA',
    'pagella.total': 'PUNTEGGIO TOTALE',
    'pagella.medals': 'MEDAGLIERE',
    'pagella.tables': 'TAVOLI SALTATI',
    'pagella.seeYou': 'Ci vediamo il 19.12.2026 a Fidenza.',
    'outfit.title': 'MIGLIOR OUTFIT',
    'outfit.sub': 'Scegli il look per la cena. Puoi cambiarlo quando vuoi.',
    'outfit.choose': 'INDOSSA',
    'toast.locked': 'Prima gioca gli altri 4 minigiochi.',
    'toast.record': 'Nuovo record!',
    'toast.djUnlocked': 'DJ SET sbloccato!',
    'game.runner.title': 'NON SALTARE SUI TAVOLI',
    'game.runner.sub': 'Schiva i tavoli. Salta solo gli ostacoli bassi.',
    'game.runner.rule': 'REGOLA #1: NON SALTARE SUI TAVOLI',
    'game.throw.title': 'USA & GETTA',
    'game.throw.sub': 'Trascina verso il bersaglio e rilascia.',
    'game.raffle.title': 'RIFFA',
    'game.raffle.sub': 'Ferma i tre rulli. Fai tris.',
    'game.outfit.title': 'MIGLIOR OUTFIT',
    'game.outfit.sub': 'Scegli il look giusto per la situazione.',
    'game.dj.title': 'DJ SET',
    'game.dj.sub': 'Segui il beat. Riempi la pista.',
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
    'loading': 'SETTING THE TABLE…',
    'hub.kicker': '19 DECEMBER 2026 · FIDENZA',
    'hub.title': 'COMPANY DINNER',
    'hub.sub': 'Five official minigames. More or less.',
    'hub.ruleLabel': 'RULE #1',
    'hub.rule': 'DO NOT JUMP ON THE TABLES',
    'hub.outfit': 'OUTFIT',
    'hub.changeOutfit': 'CHANGE OUTFIT',
    'hub.footer': 'A game for the company dinner · Fidenza',
    'hub.best': 'BEST',
    'hub.locked': 'LOCKED',
    'hub.lockedHint': 'Play the other 4 minigames',
    'hub.pagella': 'DINNER REPORT CARD',
    'hub.info': 'INFO',
    'hub.close': 'CLOSE',
    'hud.score': 'SCORE',
    'hud.pause': 'PAUSE',
    'btn.resume': 'RESUME',
    'btn.restart': 'PLAY AGAIN',
    'btn.hub': 'BACK TO DINNER',
    'btn.close': 'CLOSE',
    'pause.title': 'PAUSED',
    'pause.sub': 'The panettone can wait.',
    'results.title': 'COURSE COMPLETE',
    'results.newRecord': 'NEW RECORD!',
    'results.score': 'SCORE',
    'results.medal': 'MEDAL',
    'results.best': 'BEST',
    'results.tables': 'TABLES JUMPED',
    'results.panettone': 'PANETTONI',
    'results.tickets': 'RAFFLE TICKETS',
    'results.unlock': 'You unlocked the DJ SET!',
    'info.title': 'COMPANY DINNER 2026',
    'info.date': '19 DECEMBER 2026',
    'info.place': 'Fidenza',
    'info.about': 'Five minigames to survive the company dinner: from tables to raffle, from best outfit to the DJ set.',
    'info.rules': 'HOUSE RULES',
    'info.rule1': 'Do not jump on the tables.',
    'info.after': 'After dinner: DJ set & bar.',
    'info.credits': 'A game for the Company Dinner · Fidenza',
    'pagella.title': 'DINNER REPORT CARD',
    'pagella.total': 'TOTAL SCORE',
    'pagella.medals': 'MEDAL TABLE',
    'pagella.tables': 'TABLES JUMPED',
    'pagella.seeYou': 'See you on 19.12.2026 in Fidenza.',
    'outfit.title': 'BEST OUTFIT',
    'outfit.sub': 'Choose your dinner look. You can change it any time.',
    'outfit.choose': 'WEAR IT',
    'toast.locked': 'Play the other 4 minigames first.',
    'toast.record': 'New record!',
    'toast.djUnlocked': 'DJ SET unlocked!',
    'game.runner.title': 'DO NOT JUMP ON THE TABLES',
    'game.runner.sub': 'Dodge the tables. Jump only over low obstacles.',
    'game.runner.rule': 'RULE #1: DO NOT JUMP ON THE TABLES',
    'game.throw.title': 'USE & THROW',
    'game.throw.sub': 'Drag towards a target and release.',
    'game.raffle.title': 'RAFFLE',
    'game.raffle.sub': 'Stop the three reels. Get three of a kind.',
    'game.outfit.title': 'BEST OUTFIT',
    'game.outfit.sub': 'Pick the right look for the situation.',
    'game.dj.title': 'DJ SET',
    'game.dj.sub': 'Follow the beat. Fill the floor.',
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

export const UI = {
  lang: 'it',
  el: {},
  init() {
    const ids = ['loading', 'loadingFill', 'loadingText', 'hub', 'gameHud', 'ghLabel', 'ghScore',
      'ghTitle', 'ghSub', 'ghExtra', 'ghPause', 'runnerControls', 'djControls', 'actionBar',
      'actionBtn', 'overlay', 'overlayPanel', 'toast', 'langBtn', 'muteBtn', 'infoBtn',
      'outfitBtn', 'outfitLabel', 'pagellaBtn', 'ruleText', 'ruleLabel', 'hubTitle', 'hubSub',
      'hubKicker', 'hubFooter', 'langLabel'];
    for (const id of ids) this.el[id] = document.getElementById(id);
    this.lang = Save.data.lang;
    this.applyLang(this.lang);
    this.el.loadingFill.style.width = '0%';
    this.el.loadingText.textContent = this.t('loading');
  },
  t(key) {
    return (DICT[this.lang] && DICT[this.lang][key]) || DICT.it[key] || key;
  },
  applyLang(lang) {
    this.lang = lang === 'en' ? 'en' : 'it';
    Save.data.lang = this.lang;
    Save.save();
    document.documentElement.lang = this.lang;
    if (this.el.langLabel) this.el.langLabel.textContent = this.lang === 'it' ? 'IT' : 'EN';
    for (const node of document.querySelectorAll('[data-i18n]')) {
      node.textContent = this.t(node.getAttribute('data-i18n'));
    }
    for (const card of document.querySelectorAll('[data-game]')) {
      const id = card.getAttribute('data-game');
      const game = GAMES.find((g) => g.id === id);
      if (!game) continue;
      const title = card.querySelector('[data-game-title]');
      const desc = card.querySelector('[data-game-desc]');
      if (title) title.textContent = game.title[this.lang];
      if (desc) desc.textContent = game.desc[this.lang];
      const lock = card.querySelector('[data-lock]');
      if (lock) lock.textContent = this.t('hub.locked');
    }
    if (this.el.hubTitle) this.el.hubTitle.innerHTML = esc(this.t('hub.title')) + ' <em>2026</em>';
    if (this.el.hubSub) this.el.hubSub.textContent = this.t('hub.sub');
    if (this.el.hubKicker) this.el.hubKicker.textContent = this.t('hub.kicker');
    if (this.el.hubFooter) this.el.hubFooter.textContent = this.t('hub.footer');
    if (this.el.ruleLabel) this.el.ruleLabel.textContent = this.t('hub.ruleLabel');
    if (this.el.ruleText) this.el.ruleText.textContent = this.t('hub.rule');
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
  showHub() {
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
  },
  hideHub() {
    this.el.hub.classList.add('hidden');
  },
  updateHub() {
    for (const game of GAMES) {
      const score = Save.data.scores[game.id] || 0;
      const medal = Save.data.medals[game.id] || 0;
      const best = document.querySelector(`[data-best="${game.id}"]`);
      const medalEl = document.querySelector(`[data-medal="${game.id}"]`);
      const card = document.querySelector(`[data-game="${game.id}"]`);
      if (best) best.textContent = String(score);
      if (medalEl) medalEl.textContent = Save.medalLabel(medal);
      if (card) {
        const locked = game.id === 'dj' && !Save.isDjUnlocked();
        card.classList.toggle('locked', locked);
        const lock = card.querySelector('[data-lock]');
        if (lock) lock.classList.toggle('hidden', !locked);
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
  },
  setMuted(muted) {
    if (this.el.muteBtn) {
      this.el.muteBtn.textContent = muted ? '🔇' : '🔊';
      this.el.muteBtn.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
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
  showControls(game) {
    this.el.runnerControls.classList.toggle('hidden', game !== 'runner');
    this.el.djControls.classList.toggle('hidden', game !== 'dj');
    this.el.actionBar.classList.toggle('hidden', game !== 'raffle');
    if (this.el.actionBtn) {
      this.el.actionBtn.textContent = game === 'raffle' ? (this.lang === 'it' ? 'FERMA' : 'STOP') : '';
    }
  },
  hideGameHud() {
    this.el.gameHud.classList.add('hidden');
    this.el.runnerControls.classList.add('hidden');
    this.el.djControls.classList.add('hidden');
    this.el.actionBar.classList.add('hidden');
  },
  showOverlay(html, options = {}) {
    this.hideToast();
    this.el.overlayPanel.innerHTML = html;
    this.el.overlay.classList.remove('hidden');
    this.el.overlay.scrollTop = 0;
    this.el.overlay.dataset.kind = options.kind || 'panel';
    document.body.dataset.screen = 'overlay';
  },
  hideOverlay() {
    if (!this.el.overlay) return;
    this.el.overlay.classList.add('hidden');
    this.el.overlayPanel.innerHTML = '';
    this.el.overlay.dataset.kind = '';
  },
  overlayVisible() {
    return this.el.overlay && !this.el.overlay.classList.contains('hidden');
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
    if (result.tableViolations) lines.push(`<div class="result-line"><span>${this.t('results.tables')}</span><b>${result.tableViolations}</b></div>`);
    if (result.panettone) lines.push(`<div class="result-line"><span>${this.t('results.panettone')}</span><b>${result.panettone}</b></div>`);
    if (result.tickets) lines.push(`<div class="result-line"><span>${this.t('results.tickets')}</span><b>${result.tickets}</b></div>`);
    return `
      <div class="panel-kicker">${esc(result.title || this.t('results.title'))}</div>
      <div class="result-medal">${medal}</div>
      <div class="result-score">${result.score}<small>${this.t('results.score')}</small></div>
      ${result.record ? `<div class="record">${this.t('results.newRecord')}</div>` : ''}
      ${result.message ? `<p class="result-message">${esc(result.message)}</p>` : ''}
      <div class="result-lines">${lines.join('')}</div>
      ${result.unlocked ? `<div class="unlock">${this.t('results.unlock')}</div>` : ''}
      <div class="panel-actions">
        <button class="btn btn-red" data-action="retry">${this.t('btn.restart')}</button>
        <button class="btn btn-cream" data-action="hub">${this.t('btn.hub')}</button>
      </div>`;
  },
  infoHtml() {
    return `
      <div class="panel-kicker">${this.t('info.date')} · ${this.t('info.place')}</div>
      <h2>${this.t('info.title')}</h2>
      <p class="panel-copy">${this.t('info.about')}</p>
      <h3>${this.t('info.rules')}</h3>
      <ul class="rules-list">
        <li>${this.t('info.rule1')}</li>
        <li>${this.t('info.after')}</li>
      </ul>
      <p class="panel-note">${this.t('info.credits')}</p>
      <div class="panel-actions"><button class="btn btn-cream" data-action="close">${this.t('btn.close')}</button></div>`;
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
      <div class="result-score">${Save.total()}<small>${this.t('pagella.total')}</small></div>
      <h3>${this.t('pagella.medals')}</h3>
      <div class="pagella-table">${rows}</div>
      <div class="result-line"><span>${this.t('pagella.tables')}</span><b>${Save.data.tableViolations}</b></div>
      <p class="panel-note">${this.t('pagella.seeYou')}</p>
      <div class="panel-actions"><button class="btn btn-cream" data-action="close">${this.t('btn.close')}</button></div>`;
  },
  pauseHtml() {
    return `
      <div class="panel-kicker">CENA DELLA DITTA 2026</div>
      <h2>${this.t('pause.title')}</h2>
      <p class="panel-copy">${this.t('pause.sub')}</p>
      <div class="panel-actions">
        <button class="btn btn-red" data-action="resume">${this.t('btn.resume')}</button>
        <button class="btn btn-cream" data-action="hub">${this.t('btn.hub')}</button>
      </div>`;
  },
  outfitHtml() {
    const cards = Object.values(OUTFITS).map((outfit) => `
      <button class="outfit-card ${Save.data.outfit === outfit.id ? 'active' : ''}" data-outfit="${outfit.id}">
        <img src="assets/generated/chars/player_${outfit.id}_front.webp" alt="">
        <strong>${outfit.label[this.lang]}</strong>
        <small>${outfit.desc[this.lang]}</small>
        <span>${this.t('outfit.choose')}</span>
      </button>`).join('');
    return `
      <div class="panel-kicker">MIGLIOR OUTFIT</div>
      <h2>${this.t('outfit.title')}</h2>
      <p class="panel-copy">${this.t('outfit.sub')}</p>
      <div class="outfit-grid">${cards}</div>
      <div class="panel-actions"><button class="btn btn-cream" data-action="close">${this.t('btn.close')}</button></div>`;
  }
};

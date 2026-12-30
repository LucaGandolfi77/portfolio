/* Streaming — glass media player: custom transport, source switching, resume prompt, theater, PiP, fullscreen, YouTube */
import { SPEEDS } from './config.js';
import { detailsUrl, formatTime, youtubeEmbedUrl, ytIdOf, parseDuration } from './api.js';
import { t } from './i18n.js';

const clamp01 = (v) => Math.max(0, Math.min(1, Number(v) || 0));

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n <= 0) return '';
  if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
  return (n / (1024 * 1024)).toFixed(n >= 100 * 1024 * 1024 ? 0 : 1) + ' MB';
}

export class Player {
  constructor(els, hooks = {}) {
    this.els = els;
    this.hooks = hooks;
    this.video = null;
    this.current = null;
    this.mode = null;
    this.view = 'empty';
    this.visual = 'idle';
    this.sources = [];
    this.sourceIndex = 0;
    this.theater = false;
    this._lastSaved = -1;
    this._lastVolume = 0.8;
    this._resumeChecked = false;
    this._sourceFailed = new Set();
    this._switchToken = 0;
    this._buildSpeedOptions();
    this._bind();
    const initialVolume = clamp01(hooks.volume?.() ?? 0.8);
    if (this.els.volumeBar) this.els.volumeBar.value = String(initialVolume);
    this._syncVolumeIcon(initialVolume);
    const speed = Number(hooks.speed?.() ?? 1);
    if (this.els.speedSel) this.els.speedSel.value = String(SPEEDS.includes(speed) ? speed : 1);
    this._syncAutoplayButton();
    this._syncTheaterButton();
  }

  _visual(state) {
    this.visual = state;
    this.hooks.onVisual?.(state);
  }

  _buildSpeedOptions() {
    if (!this.els.speedSel) return;
    this.els.speedSel.innerHTML = SPEEDS.map((s) => `<option value="${s}">${s}×</option>`).join('');
    this.els.speedSel.value = '1';
  }

  _bind() {
    const e = this.els;
    e.playPauseBtn?.addEventListener('click', () => this.togglePlay());
    e.prevBtn?.addEventListener('click', () => this.hooks.onPrev?.());
    e.nextBtn?.addEventListener('click', () => this.hooks.onNext?.());
    e.closeBtn?.addEventListener('click', () => this.close());
    e.shareBtn?.addEventListener('click', () => this.hooks.onShare?.(this.current));
    e.retryBtn?.addEventListener('click', () => this.hooks.onRetry?.(this.current));
    e.theaterBtn?.addEventListener('click', () => this.setTheater(!this.theater));
    e.autoplayBtn?.addEventListener('click', () => {
      const next = !(this.hooks.autoplay?.() !== false);
      this.hooks.onAutoplayChange?.(next);
      this._syncAutoplayButton();
      this.hooks.onToast?.(t('autoplayNext') + (next ? ' ✓' : ' ✕'));
    });
    e.resumeAccept?.addEventListener('click', () => this._acceptResume());
    e.resumeRestart?.addEventListener('click', () => this._restartFromBeginning());
    e.sourceSel?.addEventListener('change', () => this.setSource(Number(e.sourceSel.value) || 0));
    e.seekBar?.addEventListener('input', () => {
      const v = this.video;
      if (!v || !Number.isFinite(v.duration) || v.duration <= 0) return;
      const ratio = clamp01(Number(e.seekBar.value) / 1000);
      v.currentTime = ratio * v.duration;
      if (e.timeCur) e.timeCur.textContent = formatTime(v.currentTime);
    });
    e.volumeBar?.addEventListener('input', () => {
      this.setVolume(clamp01(Number(e.volumeBar.value)));
    });
    e.muteBtn?.addEventListener('click', () => this.toggleMute());
    e.speedSel?.addEventListener('change', () => {
      this.setSpeed(Number(e.speedSel.value) || 1);
    });
    e.pipBtn?.addEventListener('click', async () => {
      const ok = await this.pip();
      if (!ok) this.hooks.onToast?.(t('pip'));
      this._syncModeButtons();
    });
    e.fsBtn?.addEventListener('click', () => this.fullscreen());
    e.archiveLink?.addEventListener('click', (ev) => {
      if (e.archiveLink.classList.contains('hidden')) ev.preventDefault();
    });
    document.addEventListener('fullscreenchange', () => this._syncModeButtons());
    document.addEventListener('webkitfullscreenchange', () => this._syncModeButtons());
  }

  setView(view) {
    this.view = view;
    const e = this.els;
    e.empty?.classList.toggle('hidden', view !== 'empty');
    e.stage?.classList.toggle('hidden', view !== 'stage');
    e.loading?.classList.toggle('hidden', view !== 'loading');
    e.error?.classList.toggle('hidden', view !== 'error');
    e.player?.classList.toggle('is-empty', view === 'empty');
    e.player?.classList.toggle('is-playing', view === 'stage');
  }

  _updateHead(item) {
    const e = this.els;
    if (e.title) e.title.textContent = item?.title || '';
    const meta = [item?.creator, item?.year, item?.duration ? formatTime(parseDuration(item.duration)) : ''].filter(Boolean).join(' · ');
    if (e.meta) e.meta.textContent = meta;
    if (e.archiveLink) {
      const isArchive = item?.source === 'archive' && item?.id;
      e.archiveLink.classList.toggle('hidden', !isArchive);
      if (isArchive) e.archiveLink.href = detailsUrl(item.id);
    }
    e.shareBtn?.classList.toggle('hidden', !item);
  }

  _hideResume() {
    this.els.resumeChip?.classList.add('hidden');
  }

  _showResume(seconds) {
    const chip = this.els.resumeChip;
    if (!chip) return;
    if (this.els.resumeText) this.els.resumeText.textContent = t('resumeFrom', { time: formatTime(seconds) });
    if (this.els.resumeAccept) this.els.resumeAccept.setAttribute('aria-label', t('resumeFrom', { time: formatTime(seconds) }));
    chip.classList.remove('hidden');
  }

  _acceptResume() {
    this._hideResume();
    this.play();
  }

  _restartFromBeginning() {
    this._hideResume();
    if (this.video) {
      try { this.video.currentTime = 0; } catch (e) {}
      this._lastSaved = -1;
    }
    this.play();
  }

  _renderSources() {
    const wrap = this.els.sourceWrap;
    const sel = this.els.sourceSel;
    if (!wrap || !sel) return;
    if (this.sources.length <= 1) {
      wrap.classList.add('hidden');
      sel.innerHTML = '';
      return;
    }
    sel.innerHTML = this.sources.map((s, i) => {
      const bits = [s.name || ('#' + (i + 1))];
      if (s.format) bits.push(s.format);
      const size = formatBytes(s.size);
      if (size) bits.push(size);
      return `<option value="${i}">${String(bits.join(' · ')).replace(/[<>&"]/g, '')}</option>`;
    }).join('');
    sel.value = String(this.sourceIndex);
    wrap.classList.remove('hidden');
  }

  _hideSources() {
    this.els.sourceWrap?.classList.add('hidden');
    if (this.els.sourceSel) this.els.sourceSel.innerHTML = '';
  }

  _syncAutoplayButton() {
    const btn = this.els.autoplayBtn;
    if (!btn) return;
    const on = this.hooks.autoplay?.() !== false;
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.title = t('autoplayNext');
    btn.setAttribute('aria-label', t('autoplayNext'));
  }

  _syncTheaterButton() {
    const btn = this.els.theaterBtn;
    if (!btn) return;
    const label = t(this.theater ? 'exitTheater' : 'theater');
    btn.classList.toggle('is-on', this.theater);
    btn.setAttribute('aria-pressed', this.theater ? 'true' : 'false');
    btn.title = label;
    btn.setAttribute('aria-label', label);
  }

  _syncModeButtons() {
    const e = this.els;
    if (e.pipBtn) {
      const supported = 'pictureInPictureEnabled' in document ? document.pictureInPictureEnabled && !!this.video : false;
      e.pipBtn.disabled = !supported;
      const active = !!(document.pictureInPictureElement && document.pictureInPictureElement === this.video);
      e.pipBtn.classList.toggle('is-on', active);
      e.pipBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    if (e.fsBtn) {
      const box = e.area?.querySelector('.player-box');
      const active = !!(document.fullscreenElement && box && document.fullscreenElement === box);
      e.fsBtn.disabled = !document.fullscreenEnabled;
      e.fsBtn.classList.toggle('is-on', active);
      e.fsBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  setTheater(on) {
    this.theater = !!on;
    document.body.classList.toggle('is-theater', this.theater);
    this._syncTheaterButton();
    if (this.theater) {
      try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
      try { this.els.player?.scrollIntoView({ block: 'start', behavior: 'instant' }); } catch (e) {}
    }
    this.hooks.onTheater?.(this.theater);
  }

  showLoading(item) {
    this.current = item;
    this.mode = 'loading';
    this.sources = [];
    this._sourceFailed.clear();
    this._clearStage();
    this._hideResume();
    this._hideSources();
    this._updateHead(item);
    this.setView('loading');
    this.hooks.onMode?.('loading');
    this._visual('searching');
  }

  showError(item, message) {
    this.current = item;
    this.mode = 'error';
    this._clearStage();
    this._hideResume();
    this._hideSources();
    this._updateHead(item);
    if (this.els.errorText) this.els.errorText.textContent = message || t('videoError');
    this.setView('error');
    this.hooks.onMode?.('error');
    this._visual('error');
  }

  _clearStage() {
    if (this.video) {
      try { this.video.pause(); } catch (e) { /* noop */ }
      try { this.video.removeAttribute('src'); this.video.load(); } catch (e) {}
    }
    this.video = null;
    if (this.els.area) this.els.area.innerHTML = '';
    this._syncModeButtons();
  }

  open(item) {
    if (!item) return;
    this._switchToken++;
    this._resumeChecked = false;
    this._sourceFailed.clear();
    this.current = item;
    this.sources = [];
    this.sourceIndex = 0;
    this._clearStage();
    this._hideResume();
    this._hideSources();
    this._updateHead(item);
    this.setView('stage');
    this.hooks.onOpen?.(item);
    if (item.source === 'youtube' || (item.url && ytIdOf(item.url))) {
      if (this.hooks.online && !this.hooks.online()) {
        this.showError(item, t('youtubeOffline'));
        return;
      }
      this._youtube(item);
    } else {
      this._video(item);
    }
    this._syncModeButtons();
  }

  _youtube(item) {
    this.mode = 'youtube';
    this.video = null;
    this.sources = [];
    const id = ytIdOf(item.url) || item.id;
    this.els.area.innerHTML =
      `<div class="player-box"><iframe src="${youtubeEmbedUrl(id)}" title="${this._attr(item.title)}" ` +
      `allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" ` +
      `allowfullscreen loading="lazy"></iframe></div>`;
    this.els.transport?.classList.add('is-youtube');
    this._updateTransportMode();
    this._mediaSession(item);
    this.hooks.onMode?.('youtube');
    this._visual('playing');
    this._syncPlayButton();
    this._syncModeButtons();
  }

  _attr(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  _video(item, opts = {}) {
    const token = ++this._switchToken;
    this.mode = 'video';
    const list = (Array.isArray(item.sources) && item.sources.length ? item.sources : [{
      name: item.name || 'video', url: item.url, size: item.size || 0, format: item.format || '', duration: item.duration || ''
    }]).filter((s) => s && s.url);
    if (opts.sourceSwitch !== true || !this.sources.length) this.sources = list;
    const requested = Number.isInteger(opts.sourceIndex) ? opts.sourceIndex : Math.max(0, this.sources.findIndex((s) => s.url === item.url));
    this.sourceIndex = Math.max(0, Math.min(this.sources.length - 1, requested));
    const source = this.sources[this.sourceIndex] || this.sources[0];
    if (!source) {
      this.showError(item, `${t('videoError')} ${t('videoErrorHint')}`);
      return;
    }
    const previousTime = Number(opts.startAt) || 0;
    const sourceSwitch = opts.sourceSwitch === true;
    const shouldPlay = opts.autoplay !== false;
    this.els.area.innerHTML = '<div class="player-box"><video id="streamVideo" class="video" playsinline preload="metadata" crossorigin="anonymous"></video></div>';
    const v = document.getElementById('streamVideo');
    this.video = v;
    this._lastSaved = -1;
    if (!v) return;
    if (!sourceSwitch) this._resetProgress();
    this._hideResume();
    this._renderSources();
    v.src = source.url;
    if (item.thumb) v.poster = item.thumb;
    const vol = clamp01(this.hooks.volume?.() ?? 0.8);
    v.volume = vol;
    v.muted = vol <= 0.001;
    v.playbackRate = Number(this.hooks.speed?.() ?? 1) || 1;
    this.els.transport?.classList.remove('is-youtube');
    this._updateTransportMode();
    this._syncSpeedAndVolume();

    v.addEventListener('loadedmetadata', () => {
      if (this.video !== v || token !== this._switchToken) return;
      const duration = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : parseDuration(item.duration);
      if (this.els.timeDur) this.els.timeDur.textContent = formatTime(duration);
      if (sourceSwitch) {
        if (previousTime > 0 && Number.isFinite(v.duration) && previousTime < v.duration - 1) {
          try { v.currentTime = previousTime; } catch (e) {}
        }
        if (shouldPlay) this.play();
        else this._syncPlayButton();
        this._updatePositionState();
        return;
      }
      if (!this._resumeChecked) {
        this._resumeChecked = true;
        const resume = Number(this.hooks.position?.(item.id) || 0);
        if (resume > 5 && Number.isFinite(v.duration) && resume < v.duration - 10) {
          try { v.currentTime = resume; } catch (e) {}
          this._showResume(resume);
          this._syncPlayButton();
          this._visual('paused');
          this._updatePositionState();
          return;
        }
      }
      if (Number.isFinite(v.duration) && v.duration > 0 && v.currentTime >= v.duration - 0.5) {
        try { v.currentTime = 0; } catch (e) {}
      }
      if (shouldPlay) this.play();
      else this._syncPlayButton();
      this._updatePositionState();
    });
    v.addEventListener('timeupdate', () => {
      if (this.video !== v) return;
      if (this.els.seekBar && Number.isFinite(v.duration) && v.duration > 0) {
        this.els.seekBar.value = String(Math.round((v.currentTime / v.duration) * 1000));
      }
      if (this.els.timeCur) this.els.timeCur.textContent = formatTime(v.currentTime);
      const bucket = Math.floor(v.currentTime / 5);
      if (bucket !== this._lastSaved && v.currentTime > 0) {
        this._lastSaved = bucket;
        this.hooks.onTime?.(item.id, v.currentTime);
      }
      this._updatePositionState();
    });
    v.addEventListener('play', () => { this._syncPlayButton(); this._syncModeButtons(); });
    v.addEventListener('pause', () => { this._syncPlayButton(); this.savePosition(); this._syncModeButtons(); });
    v.addEventListener('ended', () => {
      this.savePosition();
      this._syncPlayButton();
      if (this.hooks.autoplay?.() !== false) this.hooks.onEnded?.();
    });
    v.addEventListener('enterpictureinpicture', () => this._syncModeButtons());
    v.addEventListener('leavepictureinpicture', () => this._syncModeButtons());
    v.addEventListener('error', () => {
      if (this.video !== v || token !== this._switchToken) return;
      this._handleVideoError(item);
    });
    v.addEventListener('click', () => this.togglePlay());
    v.load();
    this._mediaSession(item);
    this.hooks.onMode?.('video');
    this._syncModeButtons();
    this._updateTransportMode();
  }

  _handleVideoError(item) {
    this._sourceFailed.add(this.sourceIndex);
    const next = this.sources.findIndex((s, i) => i !== this.sourceIndex && !this._sourceFailed.has(i));
    if (next >= 0 && this.sources.length > 1) {
      const time = this.video ? Number(this.video.currentTime) || 0 : 0;
      const wasPlaying = this.video ? !this.video.paused : true;
      this.hooks.onToast?.(t('retryingSource'));
      this._video(item, { sourceIndex: next, startAt: time, sourceSwitch: true, autoplay: wasPlaying });
      return;
    }
    const msg = this.sources.length > 1 ? `${t('allSourcesFailed')} ${t('videoErrorHint')}` : `${t('videoError')} ${t('videoErrorHint')}`;
    this.showError(item, msg);
    this.hooks.onError?.(item, msg);
  }

  setSource(index) {
    if (!this.current || !this.sources.length) return;
    const next = Math.max(0, Math.min(this.sources.length - 1, Math.floor(Number(index) || 0)));
    if (next === this.sourceIndex && this.video) return;
    const time = this.video ? Number(this.video.currentTime) || 0 : 0;
    const playing = this.video ? !this.video.paused : true;
    this._sourceFailed.delete(next);
    this._video(this.current, { sourceIndex: next, startAt: time, sourceSwitch: true, autoplay: playing });
  }

  _updatePositionState() {
    if (!('mediaSession' in navigator)) return;
    const v = this.video;
    if (!v || !Number.isFinite(v.duration) || v.duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: v.duration,
        playbackRate: v.playbackRate || 1,
        position: Math.max(0, Math.min(v.duration, v.currentTime || 0))
      });
    } catch (e) { /* optional */ }
  }

  _syncSpeedAndVolume() {
    const v = this.video;
    if (!v) return;
    const vol = clamp01(this.hooks.volume?.() ?? 0.8);
    v.volume = vol;
    v.muted = vol <= 0.001;
    v.playbackRate = Number(this.hooks.speed?.() ?? 1) || 1;
  }

  _updateTransportMode() {
    // YouTube embeds use their own controls; keep only prev/next, theater and autoplay.
    const isYt = this.mode === 'youtube';
    const e = this.els;
    for (const el of [e.playPauseBtn, e.seekBar, e.timeCur, e.timeDur, e.muteBtn, e.volumeBar, e.speedSel, e.pipBtn, e.fsBtn]) {
      el?.classList.toggle('hidden', isYt);
    }
    if (!isYt) {
      for (const el of [e.playPauseBtn, e.seekBar, e.timeCur, e.timeDur, e.muteBtn, e.volumeBar, e.speedSel, e.pipBtn, e.fsBtn]) {
        el?.classList.remove('hidden');
      }
      this._renderSources();
    } else {
      this._hideSources();
    }
  }

  _resetProgress() {
    const e = this.els;
    if (e.seekBar) e.seekBar.value = '0';
    if (e.timeCur) e.timeCur.textContent = '0:00';
    if (e.timeDur) e.timeDur.textContent = '0:00';
    if (e.playPauseBtn) {
      e.playPauseBtn.classList.remove('is-playing');
      e.playPauseBtn.setAttribute('aria-label', t('play'));
    }
  }

  _syncPlayButton() {
    const btn = this.els.playPauseBtn;
    if (!btn) return;
    const playing = !!this.video && !this.video.paused && !this.video.ended;
    btn.classList.toggle('is-playing', playing);
    btn.setAttribute('aria-label', playing ? t('pause') : t('play'));
    if (this.mode === 'video') this._visual(playing ? 'playing' : 'paused');
    try {
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = playing ? 'playing' : (this.view === 'stage' ? 'paused' : 'none');
    } catch (e) { /* optional */ }
  }

  _syncVolumeIcon(v) {
    const btn = this.els.muteBtn;
    if (!btn) return;
    const muted = v <= 0.001;
    btn.classList.toggle('is-muted', muted);
    btn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    btn.title = t(muted ? 'unmute' : 'mute');
    btn.setAttribute('aria-label', t(muted ? 'unmute' : 'mute'));
    btn.classList.toggle('is-on', muted);
  }

  savePosition() {
    if (!this.current || !this.video) return;
    const sec = Number(this.video.currentTime) || 0;
    if (sec > 0) this.hooks.onTime?.(this.current.id, sec);
  }

  play() {
    if (!this.video) return;
    this._hideResume();
    const p = this.video.play();
    if (p && typeof p.catch === 'function') p.catch(() => { /* autoplay policies */ });
    this._syncPlayButton();
  }

  pause() {
    if (!this.video) { this._hideResume(); return; }
    this.video.pause();
    this._hideResume();
    this._syncPlayButton();
  }

  togglePlay() {
    if (!this.video) return;
    if (this.video.paused || this.video.ended) this.play();
    else this.pause();
  }

  seekBy(delta) {
    if (!this.video || !Number.isFinite(this.video.duration)) return;
    this.video.currentTime = Math.max(0, Math.min(this.video.duration, this.video.currentTime + delta));
    this._updatePositionState();
  }

  setVolume(v) {
    const vol = clamp01(v);
    if (this.video) {
      this.video.volume = vol;
      this.video.muted = vol <= 0.0001;
    }
    if (vol > 0) this._lastVolume = vol;
    if (this.els.volumeBar) this.els.volumeBar.value = String(vol);
    this._syncVolumeIcon(vol);
    this.hooks.onVolumeChange?.(vol);
  }

  toggleMute() {
    const current = this.video ? this.video.volume : Number(this.els.volumeBar?.value ?? 0.8);
    if (current > 0.001) {
      this._lastVolume = current;
      this.setVolume(0);
    } else {
      this.setVolume(this._lastVolume || 0.8);
    }
  }

  setSpeed(speed) {
    const value = SPEEDS.includes(Number(speed)) ? Number(speed) : 1;
    if (this.video) this.video.playbackRate = value;
    if (this.els.speedSel) this.els.speedSel.value = String(value);
    this.hooks.onSpeedChange?.(value);
    this._updatePositionState();
  }

  async pip() {
    if (!this.video || !document.pictureInPictureEnabled || typeof this.video.requestPictureInPicture !== 'function') {
      return false;
    }
    try {
      if (document.pictureInPictureElement === this.video) {
        await document.exitPictureInPicture();
      } else {
        await this.video.requestPictureInPicture();
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  fullscreen() {
    const box = this.els.area?.querySelector('.player-box') || this.els.area;
    if (!box) return;
    try {
      if (document.fullscreenElement) document.exitFullscreen?.();
      else if (box.requestFullscreen) box.requestFullscreen().catch(() => {});
    } catch (e) { /* optional */ }
  }

  _mediaSession(item) {
    if (!('mediaSession' in navigator)) return;
    try {
      if (typeof MediaMetadata !== 'undefined') {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: item.title || '',
          artist: item.creator || 'Internet Archive',
          album: 'Streaming — Liquid Glass Cinema',
          artwork: item.thumb ? [{ src: item.thumb, sizes: '512x512', type: 'image/jpeg' }] : []
        });
      }
      const ms = navigator.mediaSession;
      const safe = (action, fn) => { try { ms.setActionHandler(action, fn); } catch (e) {} };
      safe('play', () => this.play());
      safe('pause', () => this.pause());
      safe('seekbackward', () => this.seekBy(-10));
      safe('seekforward', () => this.seekBy(10));
      safe('seekto', (details) => {
        if (!this.video || !details) return;
        const tsec = Number(details.seekTime);
        if (Number.isFinite(tsec) && Number.isFinite(this.video.duration)) {
          this.video.currentTime = Math.max(0, Math.min(this.video.duration, tsec));
          this._updatePositionState();
        }
      });
      safe('nexttrack', () => this.hooks.onNext?.());
      safe('previoustrack', () => this.hooks.onPrev?.());
      safe('stop', () => this.pause());
    } catch (e) { /* unsupported */ }
  }

  close() {
    this.savePosition();
    this._switchToken++;
    this._clearStage();
    this._hideResume();
    this._hideSources();
    this.sources = [];
    this.sourceIndex = 0;
    this.current = null;
    this.mode = null;
    this._resumeChecked = false;
    this.els.transport?.classList.remove('is-youtube');
    this._resetProgress();
    if (this.els.title) this.els.title.textContent = '';
    if (this.els.meta) this.els.meta.textContent = '';
    this.setTheater(false);
    try {
      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = null;
        navigator.mediaSession.playbackState = 'none';
      }
    } catch (e) { /* optional */ }
    this.setView('empty');
    this.hooks.onClose?.();
    this.hooks.onMode?.('empty');
    this._visual('idle');
  }
}

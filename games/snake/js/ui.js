/* Snake Cozy — interfaccia, HUD, pannelli, input e collegamento ai renderer */
(function () {
    'use strict';

    const DICT = {
        it: {
            tagline: 'Giardino di Luce',
            kicker: 'Un giardinetto, sette modi di giocare',
            menuFoot: 'Nessun download: il giardino cresce qui, anche senza rete.',
            score: 'Punteggio', best: 'Record', length: 'Lunghezza', speed: 'Velocità',
            daily: 'Sfida giornaliera', dailySub: 'Record {best} · {date}', dailyBanner: '📅 Sfida del {d}',
            skins: 'Skin', stats: 'Statistiche', records: 'Classifica', install: 'Installa', installApp: 'Installa app',
            pause: 'Pausa', resume: 'Riprendi', restartRun: 'Ricomincia', menu: 'Menu', retry: 'Riprova',
            gameOver: 'Fine partita', victory: 'Vittoria!', defeat: 'Sconfitta', draw: 'Pareggio', timeUp: 'Tempo scaduto!',
            recordNew: '✨ Nuovo record!',
            pauseTitle: 'Un respiro nel giardino', pauseSub: 'Il serpente aspetta, le lucciole no.',
            sound: 'Audio', settings: 'Impostazioni', back: 'Torna al portfolio', close: 'Chiudi',
            keys: 'Frecce o WASD · Spazio pausa · M audio', touchHint: 'Scorri sul prato per sterzare',
            up: 'Su', down: 'Giù', left: 'Sinistra', right: 'Destra', dpad: 'Controlli direzionali',
            boardAria: 'Giardino di gioco',
            battleChip: 'Tu {a} · CPU {b}',
            battleWin: 'Hai vinto! Tu {a} · CPU {b}', battleLose: 'La CPU ha vinto: {b} a {a}', battleDraw: 'Pareggio: {a} a {b}',
            levelChip: 'Livello {a}/{b}', levelProgress: '{a}/{b} frutti', levelUp: '🌿 Livello {a} di {b}!',
            combo: 'Combo ×{n}', shieldChip: 'Scudo ×{n}',
            reason_muro: 'Hai urtato un ostacolo', reason_corpo: 'Ti sei morso la coda',
            reason_tempo: 'Tempo scaduto!', reason_vittoria: 'Giardino completato!',
            reason_inseguitore: 'Lo spiritello ti ha preso', reason_avversario: 'Scontro con la CPU',
            b_goldRush: '🪙 Gold Rush! Frutti dorati ×5', b_blackout: '🌙 Blackout! Si vede solo attorno a te',
            b_quake: '🧱 Tremolio! Nuove rocce nel prato', b_chaser: '👾 Arriva lo spiritello: scappa!',
            b_goldExpired: '⌛ Il miele dorato si è sciolto', b_goldenBonus: '🍯 Miele d’oro! +50',
            b_powerup: '{icon} {name}!',
            skinsHint: 'Sbloccale giocando: ogni 100 XP cresci di livello e sblocchi nuovi colori.',
            skinSelected: 'In uso', skinUnlocked: 'Sbloccata', skinLocked: 'Servono {n} XP',
            skinLockedToast: '🔒 Servono ancora {n} XP', skinUnlockedToast: '🎨 {name} sbloccata!',
            setSound: 'Audio', setSoundHint: 'Effetti sintetizzati, nessun file',
            setReduced: 'Meno effetti', setReducedHint: 'Niente lucciole extra e particelle ridotte',
            setQuality: 'Qualità grafica', setQualityHint: 'La grafica 3D si adatta da sola al dispositivo',
            qAuto: 'Automatica', qHigh: 'Alta', qLow: 'Bassa', qualityToast: 'Qualità grafica: {q}',
            setLang: 'Lingua', langIt: 'Italiano', langEn: 'English',
            statGames: 'Partite', statFood: 'Frutti mangiati', statLevel: 'Livello', statXp: 'XP totali',
            statDaily: 'Giorni daily', statPower: 'Power-up', nextLevel: '{a}/100 XP al livello {b}',
            noRecords: 'Nessun punteggio: gioca la prima partita!',
            recDaily: 'Sfida {d}', achievements: 'Obiettivi', installIos: 'Su iPhone: Condividi → Aggiungi alla Home',
            achToast: '🎁 Obiettivo: {name}',
            dailyChip: 'Sfida di oggi', you: 'Tu', cpu: 'CPU'
        },
        en: {
            tagline: 'Garden of Light',
            kicker: 'A tiny garden, seven ways to play',
            menuFoot: 'Nothing to download: the garden grows right here, even offline.',
            score: 'Score', best: 'Best', length: 'Length', speed: 'Speed',
            daily: 'Daily challenge', dailySub: 'Best {best} · {date}', dailyBanner: '📅 Challenge for {d}',
            skins: 'Skins', stats: 'Stats', records: 'Leaderboard', install: 'Install', installApp: 'Install app',
            pause: 'Pause', resume: 'Resume', restartRun: 'Restart run', menu: 'Menu', retry: 'Try again',
            gameOver: 'Game over', victory: 'You win!', defeat: 'Defeat', draw: 'Draw', timeUp: 'Time’s up!',
            recordNew: '✨ New best!',
            pauseTitle: 'A breath in the garden', pauseSub: 'The snake waits, the fireflies don’t.',
            sound: 'Sound', settings: 'Settings', back: 'Back to portfolio', close: 'Close',
            keys: 'Arrows or WASD · Space pause · M sound', touchHint: 'Swipe on the lawn to steer',
            up: 'Up', down: 'Down', left: 'Left', right: 'Right', dpad: 'Directional controls',
            boardAria: 'Play garden',
            battleChip: 'You {a} · CPU {b}',
            battleWin: 'You win! You {a} · CPU {b}', battleLose: 'CPU wins: {b} to {a}', battleDraw: 'A draw: {a} to {b}',
            levelChip: 'Level {a}/{b}', levelProgress: '{a}/{b} fruits', levelUp: '🌿 Level {a} of {b}!',
            combo: 'Combo ×{n}', shieldChip: 'Shield ×{n}',
            reason_muro: 'You hit an obstacle', reason_corpo: 'You bit your own tail',
            reason_tempo: 'Time is up!', reason_vittoria: 'Garden cleared!',
            reason_inseguitore: 'The wisp caught you', reason_avversario: 'Crash with the CPU',
            b_goldRush: '🪙 Gold Rush! Golden fruit ×5', b_blackout: '🌙 Blackout! You only see around you',
            b_quake: '🧱 Quake! New rocks in the lawn', b_chaser: '👾 A wisp is coming: run!',
            b_goldExpired: '⌛ The golden honey melted away', b_goldenBonus: '🍯 Golden honey! +50',
            b_powerup: '{icon} {name}!',
            skinsHint: 'Unlock them by playing: every 100 XP you level up and unlock new colours.',
            skinSelected: 'In use', skinUnlocked: 'Unlocked', skinLocked: '{n} XP needed',
            skinLockedToast: '🔒 {n} more XP needed', skinUnlockedToast: '🎨 {name} unlocked!',
            setSound: 'Sound', setSoundHint: 'Synthesized effects, no files',
            setReduced: 'Fewer effects', setReducedHint: 'No extra fireflies and fewer particles',
            setQuality: 'Graphics quality', setQualityHint: 'The 3D garden adapts to your device on its own',
            qAuto: 'Automatic', qHigh: 'High', qLow: 'Low', qualityToast: 'Graphics quality: {q}',
            setLang: 'Language', langIt: 'Italiano', langEn: 'English',
            statGames: 'Games', statFood: 'Fruits eaten', statLevel: 'Level', statXp: 'Total XP',
            statDaily: 'Daily days', statPower: 'Power-ups', nextLevel: '{a}/100 XP to level {b}',
            noRecords: 'No scores yet: play your first run!',
            recDaily: 'Challenge {d}', achievements: 'Achievements', installIos: 'On iPhone: Share → Add to Home Screen',
            achToast: '🎁 Achievement: {name}',
            dailyChip: 'Today’s challenge', you: 'You', cpu: 'CPU'
        }
    };

    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function escapeHtml(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    const SnakeUI = {
        game: null,
        events: null,
        storage: null,
        renderer: null,
        canvas: null,
        lang: 'it',
        modal: null,
        modalReturn: null,
        lastFocus: null,
        lastHud: {},
        lastFrame: 0,
        bannerTimer: null,
        toastTimer: null,
        deferredPrompt: null,
        swipeBound: null,
        swipeStart: null,
        ready: false,

        init: function (game, events) {
            this.game = game;
            this.events = events;
            this.storage = window.SnakeStorage;
            this.canvas = document.getElementById('board');
            this.renderer = window.SnakeRender2D.create({
                canvas: this.canvas, game: game, storage: this.storage, events: events
            });
            document.documentElement.dataset.renderer = this.renderer.kind;
            this.lang = this.storage.data.settings.lang === 'en' ? 'en' : 'it';
            window.SnakeAudio.enabled = this.storage.data.settings.sound !== false;
            this.bind();
            this.bindCanvasSwipe();
            this.applyLang();
            this.updateHud(true);
            this.loop = this.loop.bind(this);
            requestAnimationFrame(this.loop);
            return this;
        },

        t: function (key, vars) {
            const local = DICT[this.lang] && DICT[this.lang][key];
            let text = local;
            if (text == null) {
                const sub = window.translations && window.translations.games && window.translations.games.snake;
                if (sub && typeof sub[key] === 'string') text = sub[key];
            }
            if (text == null) text = DICT.en[key] != null ? DICT.en[key] : key;
            if (vars) {
                text = text.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
            }
            return text;
        },

        el: function (id) { return document.getElementById(id); },
        currentSkin: function () {
            return this.storage.SKINS[this.storage.data.settings.skin] || this.storage.SKINS.neon;
        },
        bestKey: function (g) { return g && g.daily ? 'daily:' + g.dailyKey : (g && g.mode ? g.mode.id : 'classic'); },

        /* ------------------------------------------------------------ lingua */
        applyLang: function () {
            this.lang = this.storage.data.settings.lang === 'en' ? 'en' : 'it';
            document.documentElement.lang = this.lang;
            document.title = this.lang === 'en' ? 'Snake Cozy — Garden of Light' : 'Snake Cozy — Giardino di Luce';
            const self = this;
            document.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = self.t(el.dataset.i18n); });
            document.querySelectorAll('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', self.t(el.dataset.i18nAria)); });
            if (this.canvas) this.canvas.setAttribute('aria-label', this.t('boardAria'));
            this.updateSoundButton();
            this.buildMenu();
            this.lastHud = {};
            this.updateHud(true);
        },

        updateSoundButton: function () {
            const on = this.storage.data.settings.sound !== false;
            document.documentElement.dataset.sound = on ? 'on' : 'off';
            const btn = this.el('sound-btn');
            if (btn) {
                btn.setAttribute('aria-label', this.t('sound') + (on ? ' — on' : ' — off'));
                btn.setAttribute('aria-pressed', on ? 'true' : 'false');
            }
        },

        toggleSound: function () {
            const on = !(this.storage.data.settings.sound !== false);
            this.storage.set('sound', on);
            window.SnakeAudio.enabled = on;
            if (on) window.SnakeAudio.click();
            this.updateSoundButton();
        },

        /* ------------------------------------------------------------ menu */
        buildMenu: function () {
            const self = this;
            const grid = this.el('mode-grid');
            const S = this.storage;
            if (grid) {
                grid.innerHTML = '';
                window.SnakeModes.list.forEach(function (mode) {
                    const card = document.createElement('button');
                    card.type = 'button';
                    card.className = 'mode-card mode-' + mode.id;
                    card.dataset.mode = mode.id;
                    const name = window.SnakeModes.name(mode, self.lang);
                    const desc = window.SnakeModes.desc(mode, self.lang);
                    card.innerHTML =
                        '<span class="mode-top"><span class="mode-icon" aria-hidden="true">' + mode.icon + '</span>' +
                        '<span class="mode-best">🏆 ' + (S.best(mode.id) || 0) + '</span></span>' +
                        '<span class="mode-name">' + escapeHtml(name) + '</span>' +
                        '<span class="mode-desc">' + escapeHtml(desc) + '</span>';
                    card.addEventListener('click', function () {
                        window.SnakeAudio.init();
                        self.start(mode.id);
                    });
                    grid.appendChild(card);
                });
            }
            const dailySub = this.el('daily-sub');
            if (dailySub) {
                const key = S.dailyKey();
                const dateLabel = this.fmtDate(new Date());
                dailySub.textContent = this.t('dailySub', { best: S.best('daily:' + key) || 0, date: dateLabel });
            }
        },

        fmtDate: function (d) {
            try {
                return new Date(d).toLocaleDateString(this.lang === 'en' ? 'en-GB' : 'it-IT', { day: '2-digit', month: 'short' });
            } catch (e) { return String(d); }
        },

        /* ------------------------------------------------------------ modali */
        openModal: function (id, opener) {
            const active = document.activeElement;
            this.lastFocus = opener || (active instanceof HTMLElement ? active : null);
            let back = null;
            if (id === 'panel-modal') {
                back = this.modal === 'panel-modal' ? this.modalReturn : (this.modal && this.modal !== id ? this.modal : null);
            }
            this.modalReturn = back;
            document.querySelectorAll('.modal').forEach(function (m) {
                const on = m.id === id;
                m.hidden = !on;
                m.setAttribute('aria-hidden', on ? 'false' : 'true');
            });
            this.modal = id;
            const el = this.el(id);
            if (!el) return;
            const target = el.querySelector('[data-autofocus]') || el.querySelector('button:not([disabled]), select:not([disabled]), input:not([disabled])');
            if (target) {
                setTimeout(function () {
                    try { target.focus({ preventScroll: true }); } catch (e) { /* niente focus */ }
                }, 40);
            }
        },

        closeModal: function (restore = true) {
            const back = restore && this.modal === 'panel-modal' ? this.modalReturn : null;
            document.querySelectorAll('.modal').forEach(function (m) {
                m.hidden = true;
                m.setAttribute('aria-hidden', 'true');
            });
            this.modal = null;
            this.modalReturn = null;
            if (back) {
                const el = this.el(back);
                if (el) {
                    this.modal = back;
                    el.hidden = false;
                    el.setAttribute('aria-hidden', 'false');
                    const target = el.querySelector('[data-autofocus]') || el.querySelector('button:not([disabled]), select:not([disabled]), input:not([disabled])');
                    if (target) {
                        setTimeout(function () {
                            try { target.focus({ preventScroll: true }); } catch (e) { /* niente */ }
                        }, 40);
                    }
                    return;
                }
            }
            const prev = this.lastFocus;
            this.lastFocus = null;
            if (prev && prev.isConnected && typeof prev.focus === 'function') {
                try { prev.focus({ preventScroll: true }); } catch (e) { /* niente */ }
            }
        },

        /* ------------------------------------------------------------ avvio partita */
        start: function (modeId, opts) {
            const mode = window.SnakeModes.get(modeId);
            this.closeModal(false);
            window.SnakeAudio.init();
            window.SnakeAudio.click();
            this.renderer.reset();
            this.game.start(mode, opts || {});
            this.lastHud = {};
            this.grace(0);
            this.updateHud(true);
        },

        startDaily: function () {
            const key = this.storage.dailyKey();
            this.start('classic', {
                daily: true,
                dailyKey: key,
                seed: window.SnakeEngine.hashSeed('snake-' + key)
            });
            this.banner(this.t('dailyBanner', { d: key }), 'gold');
        },

        retry: function () {
            const g = this.game;
            if (!g.mode) return;
            if (g.daily) this.start(g.mode.id, { daily: true, dailyKey: g.dailyKey, seed: g.seedValue });
            else this.start(g.mode.id);
        },

        pauseGame: function () {
            if (this.game.phase === 'playing') {
                this.game.pause();
                window.SnakeAudio.pause();
                this.openModal('pause-modal', this.el('pause-btn'));
            }
        },

        resumeGame: function () {
            if (this.game.phase === 'paused') {
                this.game.resume();
                this.closeModal();
            }
        },

        goMenu: function () {
            const g = this.game;
            if (g.phase === 'playing' || g.phase === 'paused') {
                // uscita volontaria: il record della modalità resta, senza premio XP
                this.storage.setBest(this.bestKey(g), g.score || 0);
            }
            g.toMenu();
            this.renderer.reset();
            this.buildMenu();
            this.lastHud = {};
            this.updateHud(true);
            this.openModal('menu-modal', this.el('menu-btn'));
        },

        grace: function () { /* spazio per estensioni */ },

        /* ------------------------------------------------------------ HUD */
        setText: function (id, val) {
            const el = this.el(id);
            if (!el) return;
            const key = 'txt:' + id;
            if (this.lastHud[key] !== val) {
                el.textContent = String(val);
                this.lastHud[key] = val;
            }
        },

        pop: function (id) {
            const el = this.el(id);
            if (!el) return;
            el.classList.remove('pop');
            void el.offsetWidth;
            el.classList.add('pop');
        },

        updateHud: function (force) {
            const g = this.game, S = this.storage, self = this;
            if (!g) return;
            const playing = g.phase === 'playing' || g.phase === 'paused' || g.phase === 'over';
            this.setText('hud-score', g.score || 0);
            if (g.mode) {
                this.setText('hud-best', Math.max(S.best(this.bestKey(g)), g.score || 0));
                this.setText('hud-length', g.snake ? g.snake.length : 3);
                const speed = g.currentInterval() > 0 ? g.baseInterval / g.currentInterval() : 1;
                this.setText('hud-speed', speed.toFixed(1) + '×');
            }

            // riga modalità
            let modeText = '—';
            let extraText = '';
            if (g.mode) {
                modeText = g.mode.icon + ' ' + window.SnakeModes.name(g.mode, this.lang);
                if (g.daily) extraText = this.t('dailyChip') + ' · ' + g.dailyKey;
                else if (g.mode.id === 'obstacles') {
                    extraText = this.t('levelChip', { a: g.obstacleLevel || 1, b: window.SnakeModes.OBSTACLE_LEVELS }) +
                        ' · ' + this.t('levelProgress', { a: g.obstacleEaten || 0, b: g.obstacleGoal || 5 });
                }
            }
            this.setText('hud-mode', modeText);
            this.setText('hud-extra', extraText);

            const wrap = this.el('timer-wrap');
            if (wrap) {
                const hasTimer = !!(g.mode && g.mode.timeLimit && playing);
                wrap.classList.toggle('hidden', !hasTimer);
                if (hasTimer) {
                    const pct = clamp(((g.timeLeft || 0) / g.mode.timeLimit) * 100, 0, 100);
                    const fill = this.el('timer-fill');
                    if (fill) fill.style.width = pct + '%';
                    this.setText('timer-text', Math.ceil(g.timeLeft || 0) + 's');
                    wrap.classList.toggle('urgent', (g.timeLeft || 0) <= 10);
                }
            }

            // chip effetti
            let html = '';
            if (g.mode && g.mode.battle && g.ai && playing) {
                html += '<span class="chip battle-chip">⚔️ ' + escapeHtml(this.t('battleChip', { a: g.score || 0, b: g.ai.score || 0 })) + '</span>';
            }
            if ((g.combo || 0) >= 3 && playing) {
                html += '<span class="chip combo-chip">🔥 ' + escapeHtml(this.t('combo', { n: g.combo })) + '</span>';
            }
            if (g.effects) {
                Object.keys(g.effects).forEach(function (k) {
                    if (k === 'shield' || k === 'blackout') return;
                    const left = g.effects[k] || 0;
                    if (left > 0 && window.SnakeEvents.POWERUPS[k]) {
                        const def = window.SnakeEvents.POWERUPS[k];
                        html += '<span class="chip effect-chip" style="--chip:' + def.color + '">' + def.icon + ' ' +
                            Math.ceil(left / 1000) + 's</span>';
                    }
                });
                if ((g.effects.shield || 0) > 0) {
                    html += '<span class="chip effect-chip shield-chip">🛡️ ' + escapeHtml(self.t('shieldChip', { n: g.effects.shield })) + '</span>';
                }
                if ((g.effects.blackout || 0) > 0) {
                    html += '<span class="chip effect-chip dark-chip">🌙 ' + Math.ceil(g.effects.blackout / 1000) + 's</span>';
                }
            }
            const eff = this.el('effects');
            if (eff && (force || this.lastHud.effectsHtml !== html)) {
                eff.innerHTML = html;
                this.lastHud.effectsHtml = html;
            }

            // overlay blackout per il 3D
            const bo = this.el('blackout');
            if (bo) {
                const on = this.renderer && this.renderer.kind === '3d' && g.effects && g.effects.blackout > 0 && playing && g.snake;
                bo.classList.toggle('is-on', !!on);
                if (on) {
                    const p = this.renderer.project(g.snake[0].x, g.snake[0].y);
                    bo.style.left = this.canvas.offsetLeft + 'px';
                    bo.style.top = this.canvas.offsetTop + 'px';
                    bo.style.width = this.canvas.offsetWidth + 'px';
                    bo.style.height = this.canvas.offsetHeight + 'px';
                    bo.style.setProperty('--hx', p.x.toFixed(1) + 'px');
                    bo.style.setProperty('--hy', p.y.toFixed(1) + 'px');
                }
            }
            void self;
        },

        banner: function (text, kind) {
            const el = this.el('banner');
            if (!el) return;
            el.textContent = text;
            el.className = 'banner show ' + (kind || '');
            clearTimeout(this.bannerTimer);
            this.bannerTimer = setTimeout(function () { el.className = 'banner'; }, 2300);
        },

        toast: function (text) {
            const el = this.el('toast');
            if (!el) return;
            el.textContent = text;
            el.classList.add('show');
            clearTimeout(this.toastTimer);
            this.toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2000);
        },

        floatScore: function (x, y, text, cls) {
            if (!this.renderer || !this.canvas) return;
            const p = this.renderer.project(x, y);
            const wrap = this.el('board-wrap');
            if (!wrap) return;
            if (wrap.querySelectorAll('.float-score').length > 8) return;
            const span = document.createElement('span');
            span.className = 'float-score ' + (cls || '');
            span.textContent = text;
            span.style.left = (this.canvas.offsetLeft + p.x) + 'px';
            span.style.top = (this.canvas.offsetTop + p.y) + 'px';
            wrap.appendChild(span);
            setTimeout(function () { if (span.parentNode) span.parentNode.removeChild(span); }, 950);
        },

        /* ------------------------------------------------------------ pannelli */
        showPanel: function (kind, opener) {
            const S = this.storage, self = this;
            const body = this.el('panel-body');
            const title = this.el('panel-title');
            if (!body || !title) return;
            let html = '';
            if (kind === 'settings') {
                title.textContent = this.t('settings');
                const q = S.data.settings.quality || 'auto';
                html = '<div class="set-list">' +
                    '<label class="set-row"><span class="set-text"><b>' + this.t('setSound') + '</b><small>' + this.t('setSoundHint') + '</small></span>' +
                    '<span class="switch"><input type="checkbox" id="opt-sound" ' + (S.data.settings.sound !== false ? 'checked' : '') + '><i></i></span></label>' +
                    '<label class="set-row"><span class="set-text"><b>' + this.t('setReduced') + '</b><small>' + this.t('setReducedHint') + '</small></span>' +
                    '<span class="switch"><input type="checkbox" id="opt-reduced" ' + (S.data.settings.reducedFx ? 'checked' : '') + '><i></i></span></label>' +
                    '<label class="set-row"><span class="set-text"><b>' + this.t('setQuality') + '</b><small>' + this.t('setQualityHint') + '</small></span>' +
                    '<select id="opt-quality" class="select">' +
                    '<option value="auto"' + (q === 'auto' ? ' selected' : '') + '>' + this.t('qAuto') + '</option>' +
                    '<option value="high"' + (q === 'high' ? ' selected' : '') + '>' + this.t('qHigh') + '</option>' +
                    '<option value="low"' + (q === 'low' ? ' selected' : '') + '>' + this.t('qLow') + '</option>' +
                    '</select></label>' +
                    '<label class="set-row"><span class="set-text"><b>' + this.t('setLang') + '</b><small>Italiano / English</small></span>' +
                    '<select id="opt-lang" class="select">' +
                    '<option value="it"' + (this.lang === 'it' ? ' selected' : '') + '>' + this.t('langIt') + '</option>' +
                    '<option value="en"' + (this.lang === 'en' ? ' selected' : '') + '>' + this.t('langEn') + '</option>' +
                    '</select></label>' +
                    '</div>';
            } else if (kind === 'skins') {
                title.textContent = this.t('skins');
                html = '<p class="panel-hint">' + this.t('skinsHint') + '</p><div class="skin-grid">';
                Object.keys(S.SKINS).forEach(function (id) {
                    const sk = S.SKINS[id];
                    const name = self.lang === 'en' && sk.nameEn ? sk.nameEn : sk.name;
                    const unlocked = S.skinUnlocked(id);
                    const active = S.data.settings.skin === id;
                    const need = S.skinNeed(id);
                    html += '<button type="button" class="skin-card' + (active ? ' active' : '') + (unlocked ? '' : ' locked') +
                        '" data-skin="' + id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
                        '<span class="skin-swatch" style="--s-head:' + sk.head + ';--s-body:' + sk.body + ';--s-belly:' + sk.belly + ';--s-cheek:' + sk.cheek + '"><i></i><b></b></span>' +
                        '<span class="skin-copy"><b>' + escapeHtml(name) + '</b><small>' +
                        (active ? '✓ ' + self.t('skinSelected') : unlocked ? self.t('skinUnlocked') : self.t('skinLocked', { n: need })) +
                        '</small></span>' +
                        (unlocked ? '' : '<span class="skin-lock" aria-hidden="true">🔒</span>') +
                        '</button>';
                });
                html += '</div>';
            } else if (kind === 'stats') {
                title.textContent = this.t('stats');
                const st = S.data.stats;
                const lvl = S.level();
                const inLvl = S.xpInLevel();
                html = '<div class="stat-grid">' +
                    '<div class="stat-card"><span>' + this.t('statLevel') + '</span><b>' + lvl + '</b></div>' +
                    '<div class="stat-card"><span>' + this.t('statXp') + '</span><b>' + st.xp + '</b></div>' +
                    '<div class="stat-card"><span>' + this.t('statGames') + '</span><b>' + st.games + '</b></div>' +
                    '<div class="stat-card"><span>' + this.t('statFood') + '</span><b>' + st.totalFood + '</b></div>' +
                    '<div class="stat-card"><span>' + this.t('statPower') + '</span><b>' + (st.powerups || 0) + '</b></div>' +
                    '<div class="stat-card"><span>' + this.t('statDaily') + '</span><b>' + (st.dailyDays ? st.dailyDays.length : 0) + '</b></div>' +
                    '</div>' +
                    '<div class="level-progress"><div class="level-row"><span>Lv. ' + lvl + '</span><small>' + this.t('nextLevel', { a: inLvl, b: lvl + 1 }) + '</small></div>' +
                    '<div class="level-bar"><i style="width:' + inLvl + '%"></i></div></div>' +
                    '<h4>' + this.t('achievements') + '</h4><div class="ach-grid">';
                Object.keys(S.ACHIEVEMENTS).forEach(function (id) {
                    const a = S.ACHIEVEMENTS[id];
                    const got = S.has(id);
                    const name = self.lang === 'en' && a.nameEn ? a.nameEn : a.name;
                    const desc = self.lang === 'en' && a.descEn ? a.descEn : a.desc;
                    html += '<div class="ach' + (got ? ' got' : '') + '"><span aria-hidden="true">' + a.icon + '</span><b>' + escapeHtml(name) + '</b><small>' + escapeHtml(desc) + '</small></div>';
                });
                html += '</div>';
            } else if (kind === 'records') {
                title.textContent = this.t('records');
                const lb = S.data.leaderboard || {};
                const groups = [];
                window.SnakeModes.list.forEach(function (m) {
                    if (lb[m.id] && lb[m.id].length) groups.push({ title: window.SnakeModes.name(m, self.lang), key: m.id });
                });
                Object.keys(lb).filter(function (k) { return k.indexOf('daily-') === 0 && lb[k] && lb[k].length; })
                    .sort().reverse().forEach(function (k) { groups.push({ title: self.t('recDaily', { d: k.slice(6) }), key: k }); });
                if (!groups.length) html = '<p class="empty">' + this.t('noRecords') + '</p>';
                groups.forEach(function (grp) {
                    html += '<h4>' + escapeHtml(grp.title) + '</h4><ol class="records-list">';
                    lb[grp.key].forEach(function (e) {
                        html += '<li><span class="rec-date">' + escapeHtml(self.fmtDate(e.date)) + '</span><b>' + (e.score || 0) + '</b></li>';
                    });
                    html += '</ol>';
                });
            }
            body.innerHTML = html;
            this.openModal('panel-modal', opener || null);
            this.bindPanel(kind);
        },

        bindPanel: function (kind) {
            const S = this.storage, self = this;
            if (kind === 'settings') {
                const sound = this.el('opt-sound');
                if (sound) sound.addEventListener('change', function () {
                    S.set('sound', sound.checked);
                    window.SnakeAudio.enabled = sound.checked;
                    if (sound.checked) window.SnakeAudio.init(), window.SnakeAudio.click();
                    self.updateSoundButton();
                });
                const reduced = this.el('opt-reduced');
                if (reduced) reduced.addEventListener('change', function () {
                    S.set('reducedFx', reduced.checked);
                    self.renderer.setReducedFx(reduced.checked);
                });
                const quality = this.el('opt-quality');
                if (quality) quality.addEventListener('change', function () {
                    S.set('quality', quality.value);
                    if (self.renderer.setQuality) self.renderer.setQuality(quality.value);
                    const label = quality.value === 'high' ? self.t('qHigh') : quality.value === 'low' ? self.t('qLow') : self.t('qAuto');
                    self.toast(self.t('qualityToast', { q: label }));
                    self.lastHud = {};
                });
                const lang = this.el('opt-lang');
                if (lang) lang.addEventListener('change', function () {
                    S.set('lang', lang.value);
                    self.lang = lang.value;
                    self.applyLang();
                    self.showPanel('settings');
                });
            } else if (kind === 'skins') {
                document.querySelectorAll('.skin-card').forEach(function (card) {
                    card.addEventListener('click', function () {
                        const id = card.dataset.skin;
                        const sk = S.SKINS[id];
                        const name = self.lang === 'en' && sk.nameEn ? sk.nameEn : sk.name;
                        if (!S.skinUnlocked(id)) {
                            const need = S.skinNeed(id);
                            if (S.data.stats.xp >= need) {
                                S.unlockSkin(id);
                                self.toast(self.t('skinUnlockedToast', { name: name }));
                                window.SnakeAudio.power();
                            } else {
                                self.toast(self.t('skinLockedToast', { n: Math.max(0, need - S.data.stats.xp) }));
                                window.SnakeAudio.click();
                                return;
                            }
                        }
                        S.set('skin', id);
                        self.renderer.setSkin();
                        window.SnakeAudio.click();
                        self.showPanel('skins');
                    });
                });
            }
        },

        /* ------------------------------------------------------------ hooks di gioco */
        hooks: function () {
            const self = this, S = this.storage;
            return {
                onStart: function () { self.lastHud = {}; self.updateHud(true); },

                onEat: function (g, food, gained) {
                    const skin = self.currentSkin();
                    if (food.type === 'golden') window.SnakeAudio.golden();
                    else window.SnakeAudio.eat(g.combo);
                    self.renderer.burst(food.x, food.y, food.type === 'golden' ? '#ffd36b' : skin.spark, food.type === 'golden' ? 26 : 13);
                    self.floatScore(food.x, food.y, '+' + gained, food.type === 'golden' ? 'gold' : '');
                    S.addFood(1);
                    self.pop('hud-score');
                },

                onEffect: function (g, type) {
                    const defs = window.SnakeEvents.POWERUPS;
                    if (type === 'golden') return; // gestito da onEat
                    if (type === 'avversario-out') {
                        self.renderer.burst(g.ai && g.ai.snake ? g.ai.snake[0].x : g.snake[0].x, g.ai && g.ai.snake ? g.ai.snake[0].y : g.snake[0].y, '#c7a6ff', 26);
                        return;
                    }
                    if (type === 'scudo') {
                        window.SnakeAudio.power();
                        const h = g.snake[0];
                        self.renderer.burst(h.x, h.y, '#8ec2ff', 18);
                        self.banner('🛡️', 'power');
                        return;
                    }
                    if (defs[type]) {
                        window.SnakeAudio.power();
                        const def = defs[type];
                        const h = g.snake[0];
                        self.renderer.burst(h.x, h.y, def.color, 16);
                        S.data.stats.powerups = (S.data.stats.powerups || 0) + 1;
                        S.save();
                        if (S.data.stats.powerups >= 10) {
                            const a = S.unlock('power');
                            if (a) {
                                const name = self.lang === 'en' && a.nameEn ? a.nameEn : a.name;
                                self.toast(self.t('achToast', { name: name }));
                            }
                        }
                    }
                },

                onAiEat: function (g, food) {
                    window.SnakeAudio.click();
                    self.renderer.burst(food.x, food.y, '#ffbe8a', 12);
                    self.floatScore(food.x, food.y, '+' + (food.value || 10), 'cpu');
                },

                onBanner: function (key, kind, arg) {
                    if (key === 'powerup') {
                        const def = window.SnakeEvents.POWERUPS[arg];
                        if (!def) return;
                        const name = self.lang === 'en' && def.nameEn ? def.nameEn : def.name;
                        self.banner(self.t('b_powerup', { icon: def.icon, name: name }), kind);
                        return;
                    }
                    if (key === 'levelUp') return;
                    const text = self.t('b_' + key);
                    if (text && text !== 'b_' + key) self.banner(text, kind);
                },

                onLevel: function (g, level) {
                    window.SnakeAudio.levelUp();
                    const h = g.snake[0];
                    self.renderer.burst(h.x, h.y, '#ffe08a', 30);
                    self.banner(self.t('levelUp', { a: level, b: window.SnakeModes.OBSTACLE_LEVELS }), 'gold');
                    self.pop('hud-score');
                },

                onPause: function () {
                    self.lastHud = {};
                },

                onResume: function () {
                    self.lastHud = {};
                },

                onOver: function (g, reason) {
                    const mode = g.mode;
                    const bestKey = self.bestKey(g);
                    const record = S.setBest(bestKey, g.score);
                    S.data.stats.games++;
                    const levelBefore = S.level();
                    const gainedXp = Math.floor(g.score / 4) + g.foodEaten + (g.result === 'vittoria' ? 25 : 0);
                    S.addXp(gainedXp);
                    const levelNow = S.level();

                    const unlocked = [];
                    function give(id) { const a = S.unlock(id); if (a) unlocked.push(a); }
                    if (g.foodEaten >= 1) give('first');
                    if (g.score >= 50) give('fifty');
                    if (g.score >= 100) give('hundred');
                    if (g.combo >= 5) give('combo');
                    if (g.mode.ai && g.result === 'vittoria') give('battle');
                    if (mode.id === 'obstacles' && g.result === 'vittoria') give('puzzle');
                    if (g.daily) {
                        const days = S.markDaily(g.dailyKey);
                        if (days >= 3) give('daily');
                    }
                    S.save();

                    const lbKey = g.daily ? 'daily-' + g.dailyKey : mode.id;
                    S.addLeaderboard(lbKey, {
                        name: g.daily ? g.dailyKey : window.SnakeModes.name(mode, self.lang),
                        score: g.score, date: Date.now()
                    });

                    let titleKey = 'gameOver', subText = self.t('reason_' + reason), emblem = '🍃';
                    if (g.mode.ai) {
                        const a = g.score, b = g.ai ? g.ai.score : 0;
                        if (g.result === 'vittoria') { titleKey = 'victory'; subText = self.t('battleWin', { a: a, b: b }); emblem = '🏆'; }
                        else if (g.result === 'pareggio') { titleKey = 'draw'; subText = self.t('battleDraw', { a: a, b: b }); emblem = '🤝'; }
                        else { titleKey = 'defeat'; subText = self.t('battleLose', { a: a, b: b }); emblem = '🍂'; }
                    } else if (g.result === 'vittoria') {
                        titleKey = 'victory'; subText = self.t('reason_vittoria'); emblem = '🌿';
                    } else if (reason === 'tempo') {
                        titleKey = 'timeUp'; subText = self.t('reason_tempo'); emblem = '⏰';
                    }
                    if (g.daily && !g.mode.ai) subText += ' · ' + self.t('dailyChip');

                    self.el('over-emblem').textContent = emblem;
                    self.el('over-title').textContent = self.t(titleKey);
                    self.el('over-sub').textContent = subText;
                    self.el('over-score').textContent = g.score;
                    self.el('over-best').textContent = S.best(bestKey);
                    self.el('over-xp').textContent = '+' + gainedXp + ' XP · ' + self.t('statLevel') + ' ' + levelNow;
                    self.el('over-record').classList.toggle('hidden', !record);
                    self.el('over-record').textContent = self.t('recordNew');
                    self.el('over-achievements').innerHTML = unlocked.map(function (a) {
                        const name = self.lang === 'en' && a.nameEn ? a.nameEn : a.name;
                        return '<span class="ach-pop">' + a.icon + ' ' + escapeHtml(name) + '</span>';
                    }).join('');
                    self.lastHud = {};
                    self.updateHud(true);
                    self.openModal('over-modal');

                    if (record || g.result === 'vittoria') window.SnakeAudio.win();
                    else if (g.mode.ai) window.SnakeAudio.lose();
                    else window.SnakeAudio.hit();
                    if (levelNow > levelBefore) self.toast('⭐ ' + self.t('statLevel') + ' ' + levelNow + '!');
                },

                onMenu: function () { self.buildMenu(); }
            };
        },

        /* ------------------------------------------------------------ input */
        bind: function () {
            const self = this, g = this.game;

            window.addEventListener('resize', function () { self.renderer.resize(); });

            document.addEventListener('visibilitychange', function () {
                if (document.hidden && g.phase === 'playing') {
                    g.pause();
                    self.openModal('pause-modal');
                }
            });

            document.addEventListener('keydown', function (e) {
                const target = e.target;
                const tag = (target && target.tagName) || '';
                const form = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
                const key = e.key;
                const lower = key.toLowerCase();

                // focus trap nel modale aperto
                if (key === 'Tab' && self.modal) {
                    const el = self.el(self.modal);
                    const focusables = el ? Array.from(el.querySelectorAll('button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex="0"]')).filter(function (x) { return x.offsetParent !== null; }) : [];
                    if (!focusables.length) return;
                    const first = focusables[0], last = focusables[focusables.length - 1];
                    const active = document.activeElement;
                    if (e.shiftKey && (active === first || !el.contains(active))) { e.preventDefault(); last.focus(); }
                    else if (!e.shiftKey && (active === last || !el.contains(active))) { e.preventDefault(); first.focus(); }
                    return;
                }

                if (key === 'Escape') {
                    if (self.modal) {
                        e.preventDefault();
                        if (self.modal === 'pause-modal') self.resumeGame();
                        else if (self.modal === 'panel-modal') self.closeModal();
                        else if (self.modal === 'over-modal') self.goMenu();
                        return;
                    }
                    if (g.phase === 'playing') { e.preventDefault(); self.pauseGame(); }
                    return;
                }

                if (form) return;

                if (self.modal) {
                    if (key === 'Enter' && tag !== 'BUTTON') {
                        if (self.modal === 'over-modal') { e.preventDefault(); self.retry(); }
                        else if (self.modal === 'pause-modal') { e.preventDefault(); self.resumeGame(); }
                    } else if ((key === ' ' || lower === 'p') && self.modal === 'pause-modal' && tag !== 'BUTTON' && !e.repeat) {
                        e.preventDefault();
                        self.resumeGame();
                    }
                    return;
                }

                if (key === ' ' || lower === 'p') {
                    if (tag === 'BUTTON' || tag === 'A') return;
                    e.preventDefault();
                    if (!e.repeat) self.pauseGame();
                    return;
                }
                if (lower === 'm') {
                    if (!e.repeat) self.toggleSound();
                    return;
                }
                if (e.repeat) return;
                if (lower === 'arrowup' || lower === 'w') { e.preventDefault(); g.setDirection(0, -1); }
                else if (lower === 'arrowdown' || lower === 's') { e.preventDefault(); g.setDirection(0, 1); }
                else if (lower === 'arrowleft' || lower === 'a') { e.preventDefault(); g.setDirection(-1, 0); }
                else if (lower === 'arrowright' || lower === 'd') { e.preventDefault(); g.setDirection(1, 0); }
                else if (key === 'Enter' && g.phase === 'over') { e.preventDefault(); self.retry(); }
            });

            // frecce direzionali (touch + tastiera)
            document.querySelectorAll('[data-dir]').forEach(function (btn) {
                const map = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
                const go = function () {
                    const d = map[btn.dataset.dir];
                    window.SnakeAudio.init();
                    g.setDirection(d[0], d[1]);
                };
                btn.addEventListener('pointerdown', function (e) { e.preventDefault(); go(); });
                btn.addEventListener('click', function (e) { if (e.detail === 0) go(); });
            });

            this.el('pause-btn').addEventListener('click', function () {
                if (g.phase === 'playing') self.pauseGame();
                else if (g.phase === 'paused') self.resumeGame();
            });
            this.el('menu-btn').addEventListener('click', function () { self.goMenu(); });
            this.el('pause-resume').addEventListener('click', function () { self.resumeGame(); });
            this.el('pause-retry').addEventListener('click', function () { self.retry(); });
            this.el('pause-menu').addEventListener('click', function () { self.goMenu(); });
            this.el('over-retry').addEventListener('click', function () { self.retry(); });
            this.el('over-menu').addEventListener('click', function () { self.goMenu(); });
            this.el('panel-close').addEventListener('click', function () { self.closeModal(); });
            this.el('panel-modal').addEventListener('pointerdown', function (e) { if (e.target === self.el('panel-modal')) self.closeModal(); });

            this.el('daily-btn').addEventListener('click', function () { self.startDaily(); });
            this.el('skins-btn').addEventListener('click', function () { self.showPanel('skins', self.el('skins-btn')); });
            this.el('stats-btn').addEventListener('click', function () { self.showPanel('stats', self.el('stats-btn')); });
            this.el('records-btn').addEventListener('click', function () { self.showPanel('records', self.el('records-btn')); });
            this.el('menu-settings-btn').addEventListener('click', function () { self.showPanel('settings', self.el('menu-settings-btn')); });
            this.el('settings-btn').addEventListener('click', function () {
                if (self.modal === 'panel-modal') { self.closeModal(); return; }
                self.showPanel('settings', self.el('settings-btn'));
            });
            this.el('sound-btn').addEventListener('click', function () { self.toggleSound(); });

            window.addEventListener('beforeinstallprompt', function (e) {
                e.preventDefault();
                self.deferredPrompt = e;
                self.el('install-btn').classList.remove('hidden');
                self.el('menu-install').classList.remove('hidden');
            });
            const install = function () {
                if (!self.deferredPrompt) return;
                self.deferredPrompt.prompt();
                self.deferredPrompt.userChoice.then(function () { self.deferredPrompt = null; });
            };
            this.el('install-btn').addEventListener('click', install);
            this.el('menu-install').addEventListener('click', install);
        },

        bindCanvasSwipe: function () {
            const self = this, g = this.game;
            if (this.swipeBound) {
                this.swipeBound.el.removeEventListener('pointerdown', this.swipeBound.down);
                this.swipeBound.el.removeEventListener('pointerup', this.swipeBound.up);
                this.swipeBound.el.removeEventListener('pointercancel', this.swipeBound.cancel);
            }
            const down = function (e) {
                if (self.modal || g.phase !== 'playing') { self.swipeStart = null; return; }
                self.swipeStart = { x: e.clientX, y: e.clientY, id: e.pointerId };
            };
            const up = function (e) {
                const s = self.swipeStart;
                self.swipeStart = null;
                if (!s || s.id !== e.pointerId || g.phase !== 'playing') return;
                const dx = e.clientX - s.x, dy = e.clientY - s.y;
                if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
                if (Math.abs(dx) > Math.abs(dy)) g.setDirection(Math.sign(dx), 0);
                else g.setDirection(0, Math.sign(dy));
            };
            const cancel = function () { self.swipeStart = null; };
            const canvas = this.canvas;
            canvas.addEventListener('pointerdown', down);
            canvas.addEventListener('pointerup', up);
            canvas.addEventListener('pointercancel', cancel);
            this.swipeBound = { el: canvas, down: down, up: up, cancel: cancel };
        },

        useRenderer: function (renderer) {
            const old = this.canvas;
            const previous = this.renderer;
            if (old && old.parentNode) old.replaceWith(renderer.canvas);
            this.renderer = renderer;
            this.canvas = renderer.canvas;
            this.canvas.id = 'board';
            this.canvas.classList.add('board-3d');
            this.canvas.setAttribute('aria-label', this.t('boardAria'));
            document.documentElement.dataset.renderer = renderer.kind;
            renderer.setReducedFx(this.storage.data.settings.reducedFx);
            renderer.setSkin();
            this.bindCanvasSwipe();
            renderer.resize();
            renderer.reset();
            if (previous && previous !== renderer && previous.dispose) previous.dispose();
            this.lastHud = {};
        },

        /* ------------------------------------------------------------ loop */
        loop: function (now) {
            const dt = Math.min(50, Math.max(0, now - (this.lastFrame || now)));
            this.lastFrame = now;
            if (this.game) this.game.tick(dt);
            if (this.renderer) this.renderer.frame(dt / 1000, now);
            this.updateHud(false);
            requestAnimationFrame(this.loop);
        },

        /* ------------------------------------------------------------ debug */
        debugState: function () {
            const g = this.game;
            return {
                phase: g.phase,
                mode: g.mode ? g.mode.id : null,
                score: g.score,
                length: g.snake ? g.snake.length : 0,
                daily: !!g.daily,
                dailyKey: g.dailyKey || '',
                obstacleLevel: g.obstacleLevel || 0,
                obstacleEaten: g.obstacleEaten || 0,
                ai: g.ai ? { score: g.ai.score, alive: g.ai.alive } : null,
                result: g.result,
                overReason: g.overReason,
                renderer: this.renderer ? this.renderer.kind : null,
                modal: this.modal,
                lang: this.lang
            };
        }
    };

    window.SnakeUI = SnakeUI;
})();

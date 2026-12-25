/* Snake Cozy — effetti sonori WebAudio sintetizzati (nessun file audio) */
(function () {
    'use strict';

    const SnakeAudio = {
        ctx: null,
        master: null,
        enabled: true,
        init: function () {
            if (!this.enabled) return;
            try {
                if (!this.ctx) {
                    const AC = window.AudioContext || window.webkitAudioContext;
                    if (!AC) return;
                    this.ctx = new AC();
                    this.master = this.ctx.createGain();
                    this.master.gain.value = 0.9;
                    this.master.connect(this.ctx.destination);
                }
                if (this.ctx.state === 'suspended') this.ctx.resume();
            } catch (e) { /* audio non disponibile */ }
        },
        tone: function (freq, dur, type, gain, delay) {
            if (!this.enabled) return;
            this.init();
            if (!this.ctx || !this.master) return;
            delay = delay || 0;
            const t = this.ctx.currentTime + delay;
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = type || 'sine';
            o.frequency.setValueAtTime(freq, t);
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(gain || 0.05, t + 0.012);
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            o.connect(g); g.connect(this.master);
            o.start(t); o.stop(t + dur + 0.04);
        },
        sweep: function (from, to, dur, gain, type) {
            if (!this.enabled) return;
            this.init();
            if (!this.ctx || !this.master) return;
            const t = this.ctx.currentTime;
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = type || 'triangle';
            o.frequency.setValueAtTime(from, t);
            o.frequency.exponentialRampToValueAtTime(to, t + dur);
            g.gain.setValueAtTime(gain || 0.04, t);
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            o.connect(g); g.connect(this.master);
            o.start(t); o.stop(t + dur + 0.04);
        },
        eat: function (combo) {
            const base = 500 + Math.min(10, combo || 0) * 38;
            this.tone(base, 0.08, 'sine', 0.055);
            this.tone(base * 1.5, 0.11, 'sine', 0.04, 0.055);
        },
        golden: function () {
            [784, 988, 1175, 1319].forEach(function (f, i) {
                SnakeAudio.tone(f, 0.16, 'triangle', 0.05, i * 0.06);
            });
        },
        power: function () {
            this.sweep(320, 880, 0.22, 0.055, 'triangle');
            this.tone(1320, 0.09, 'sine', 0.035, 0.16);
        },
        levelUp: function () {
            [523, 659, 784, 1046].forEach(function (f, i) {
                SnakeAudio.tone(f, 0.18, 'triangle', 0.05, i * 0.085);
            });
        },
        hit: function () {
            this.sweep(330, 65, 0.42, 0.07, 'sawtooth');
            this.tone(120, 0.28, 'sine', 0.045);
        },
        win: function () {
            [523, 659, 784, 1046, 1319].forEach(function (f, i) {
                SnakeAudio.tone(f, 0.24, 'triangle', 0.052, i * 0.1);
            });
        },
        lose: function () {
            [392, 330, 262, 196].forEach(function (f, i) {
                SnakeAudio.tone(f, 0.24, 'sine', 0.05, i * 0.13);
            });
        },
        click: function () { this.tone(660, 0.045, 'sine', 0.032); },
        pause: function () { this.tone(392, 0.09, 'sine', 0.04); this.tone(523, 0.1, 'sine', 0.032, 0.07); }
    };

    window.SnakeAudio = SnakeAudio;
})();

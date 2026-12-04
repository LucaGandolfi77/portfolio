/* Snake Neon — persistenza, progressi e classifica */
(function () {
    'use strict';

    const KEY = 'snake.neon.v1';

    function defaults() {
        return {
            settings: { sound: true, lang: 'it', skin: 'neon', reducedFx: false },
            stats: { games: 0, totalFood: 0, xp: 0, bestByMode: {} },
            achievements: {},
            leaderboard: {},
            unlockedSkins: ['neon']
        };
    }

    const SKINS = {
        neon:     { name: 'Menta',    body: '#84c496', head: '#a4dab2', belly: '#d7f0dc', cheek: '#f28f96', glow: 'rgba(132, 196, 150, 0.45)' },
        ice:      { name: 'Mirtillo', body: '#8db7dc', head: '#aecfef', belly: '#e1eef9', cheek: '#f2949c', glow: 'rgba(141, 183, 220, 0.45)' },
        ember:    { name: 'Fragola',  body: '#e58690', head: '#f2a7af', belly: '#fce0e3', cheek: '#d95866', glow: 'rgba(229, 134, 144, 0.45)' },
        gold:     { name: 'Miele',    body: '#e9bd62', head: '#f4d388', belly: '#fdf1cc', cheek: '#ee8980', glow: 'rgba(233, 189, 98, 0.45)' },
        violet:   { name: 'Lavanda',  body: '#b69cd6', head: '#cdbae6', belly: '#efe7f8', cheek: '#f092a3', glow: 'rgba(182, 156, 214, 0.45)' }
    };

    const ACHIEVEMENTS = {
        first:    { name: 'Primo pasto', desc: 'Mangia il primo cibo', icon: '🍎' },
        fifty:    { name: 'Cinquanta', desc: 'Raggiungi 50 punti in una partita', icon: '🎯' },
        hundred:  { name: 'Cento!', desc: 'Raggiungi 100 punti in una partita', icon: '🏆' },
        combo:    { name: 'Combo x5', desc: 'Mangia 5 cibi di fila', icon: '🔥' },
        power:    { name: 'Collezionista', desc: 'Raccogli 10 power-up', icon: '🎁' },
        battle:   { name: 'Dominatore', desc: 'Vinci una partita Battle', icon: '⚔️' },
        puzzle:   { name: 'Navigator', desc: 'Completa un livello Ostacoli', icon: '🧩' },
        daily:    { name: 'Costanza', desc: 'Gioca 3 sfide giornaliere', icon: '📅' }
    };

    const SnakeStorage = {
        SKINS: SKINS,
        ACHIEVEMENTS: ACHIEVEMENTS,
        data: defaults(),

        load: function () {
            try {
                const raw = JSON.parse(localStorage.getItem(KEY));
                if (raw && typeof raw === 'object') {
                    const d = defaults();
                    this.data = {
                        settings: Object.assign(d.settings, raw.settings || {}),
                        stats: Object.assign(d.stats, raw.stats || {}),
                        achievements: Object.assign(d.achievements, raw.achievements || {}),
                        leaderboard: Object.assign(d.leaderboard, raw.leaderboard || {}),
                        unlockedSkins: Array.isArray(raw.unlockedSkins) ? raw.unlockedSkins : d.unlockedSkins
                    };
                    if (!SKINS[this.data.settings.skin]) this.data.settings.skin = 'neon';
                }
            } catch (e) { this.data = defaults(); }
            return this.data;
        },
        save: function () {
            try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) {}
        },
        set: function (key, value) { this.data.settings[key] = value; this.save(); },
        best: function (modeId) { return this.data.stats.bestByMode[modeId] || 0; },
        setBest: function (modeId, score) {
            if (score > this.best(modeId)) { this.data.stats.bestByMode[modeId] = score; this.save(); return true; }
            return false;
        },
        addFood: function (n) { this.data.stats.totalFood += n; this.save(); },
        addXp: function (n) {
            this.data.stats.xp += n;
            this.save();
            return Math.floor(this.data.stats.xp / 100) + 1;
        },
        level: function () { return Math.floor(this.data.stats.xp / 100) + 1; },
        unlock: function (id) {
            if (!ACHIEVEMENTS[id] || this.data.achievements[id]) return null;
            this.data.achievements[id] = Date.now();
            this.save();
            return ACHIEVEMENTS[id];
        },
        has: function (id) { return !!this.data.achievements[id]; },
        addLeaderboard: function (key, entry) {
            const list = this.data.leaderboard[key] || [];
            list.push(entry);
            list.sort(function (a, b) { return b.score - a.score; });
            this.data.leaderboard[key] = list.slice(0, 10);
            this.save();
        },
        leaderboard: function (key) { return this.data.leaderboard[key] || []; },
        dailyKey: function (date) {
            const d = date || new Date();
            return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        }
    };

    window.SnakeStorage = SnakeStorage;
})();

/* Snake Cozy — persistenza, progressi e classifica */
(function () {
    'use strict';

    const KEY = 'snake.neon.v1';

    function defaults() {
        return {
            settings: { sound: true, lang: 'it', skin: 'neon', reducedFx: false, quality: 'auto' },
            stats: { games: 0, totalFood: 0, xp: 0, bestByMode: {}, dailyDays: [], powerups: 0 },
            achievements: {},
            leaderboard: {},
            unlockedSkins: ['neon']
        };
    }

    const SKINS = {
        neon: {
            name: 'Menta', nameEn: 'Mint',
            body: '#59b77d', head: '#86d69e', belly: '#e6f9e9', cheek: '#ff8f9b',
            spark: '#93e8ae', glow: 'rgba(89, 183, 125, 0.45)'
        },
        ice: {
            name: 'Mirtillo', nameEn: 'Blueberry',
            body: '#6ba8de', head: '#9dccf4', belly: '#e9f3fc', cheek: '#ff98a4',
            spark: '#a3d7ff', glow: 'rgba(107, 168, 222, 0.45)'
        },
        ember: {
            name: 'Fragola', nameEn: 'Strawberry',
            body: '#e5707f', head: '#f39da8', belly: '#fde3e7', cheek: '#d24a5a',
            spark: '#ffa2ae', glow: 'rgba(229, 112, 127, 0.45)'
        },
        gold: {
            name: 'Miele', nameEn: 'Honey',
            body: '#e7b24e', head: '#f6cf7e', belly: '#fef3d2', cheek: '#ee8176',
            spark: '#ffd98c', glow: 'rgba(231, 178, 78, 0.45)'
        },
        violet: {
            name: 'Lavanda', nameEn: 'Lavender',
            body: '#a785d5', head: '#c7aeea', belly: '#f2eafb', cheek: '#ee849b',
            spark: '#d7bcff', glow: 'rgba(167, 133, 213, 0.45)'
        }
    };

    const SKIN_COST = { neon: 0, ice: 100, ember: 250, gold: 500, violet: 800 };

    const ACHIEVEMENTS = {
        first:   { name: 'Primo pasto', nameEn: 'First bite', desc: 'Mangia il primo frutto', descEn: 'Eat your first fruit', icon: '🍓' },
        fifty:   { name: 'Cinquanta', nameEn: 'Fifty', desc: 'Raggiungi 50 punti in una partita', descEn: 'Score 50 in a single run', icon: '🎯' },
        hundred: { name: 'Cento!', nameEn: 'Century!', desc: 'Raggiungi 100 punti in una partita', descEn: 'Score 100 in a single run', icon: '🏆' },
        combo:   { name: 'Combo ×5', nameEn: 'Combo ×5', desc: 'Mangia 5 frutti di fila', descEn: 'Eat 5 fruits in a row', icon: '🔥' },
        power:   { name: 'Collezionista', nameEn: 'Collector', desc: 'Raccogli 10 power-up', descEn: 'Pick up 10 power-ups', icon: '🎁' },
        battle:  { name: 'Dominatore', nameEn: 'Champion', desc: 'Vinci una partita Battle', descEn: 'Win a Battle match', icon: '⚔️' },
        puzzle:  { name: 'Giardiniere', nameEn: 'Gardener', desc: 'Completa i 5 livelli di Ostacoli', descEn: 'Clear all 5 Obstacles levels', icon: '🧩' },
        daily:   { name: 'Costanza', nameEn: 'Regular', desc: 'Gioca la sfida giornaliera in 3 giorni diversi', descEn: 'Play the daily challenge on 3 different days', icon: '📅' }
    };

    function merge(before, saved) {
        const d = defaults();
        const s = saved && typeof saved === 'object' ? saved : {};
        const settings = Object.assign(d.settings, s.settings && typeof s.settings === 'object' ? s.settings : {});
        if (!SKINS[settings.skin]) settings.skin = 'neon';
        if (!['auto', 'high', 'low'].includes(settings.quality)) settings.quality = 'auto';
        if (settings.lang !== 'en') settings.lang = 'it';
        const rawStats = s.stats && typeof s.stats === 'object' ? s.stats : {};
        const stats = Object.assign(d.stats, rawStats);
        stats.bestByMode = rawStats.bestByMode && typeof rawStats.bestByMode === 'object' ? rawStats.bestByMode : {};
        stats.dailyDays = Array.isArray(rawStats.dailyDays) ? rawStats.dailyDays.filter(function (k) { return typeof k === 'string'; }) : [];
        if (!Array.isArray(s.unlockedSkins)) s.unlockedSkins = d.unlockedSkins;
        if (s.unlockedSkins.indexOf('neon') < 0) s.unlockedSkins.push('neon');
        const unlocked = s.unlockedSkins.filter(function (id) { return !!SKINS[id]; });
        before.settings = settings;
        before.stats = stats;
        before.achievements = s.achievements && typeof s.achievements === 'object' ? s.achievements : {};
        before.leaderboard = s.leaderboard && typeof s.leaderboard === 'object' ? s.leaderboard : {};
        before.unlockedSkins = unlocked;
        return before;
    }

    const SnakeStorage = {
        SKINS: SKINS,
        SKIN_COST: SKIN_COST,
        ACHIEVEMENTS: ACHIEVEMENTS,
        data: defaults(),

        load: function () {
            try {
                const raw = JSON.parse(localStorage.getItem(KEY));
                this.data = raw ? merge(defaults(), raw) : defaults();
            } catch (e) { this.data = defaults(); }
            return this.data;
        },
        save: function () {
            try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* storage pieno o privato */ }
        },
        set: function (key, value) {
            this.data.settings[key] = value;
            this.save();
        },
        best: function (key) { return this.data.stats.bestByMode[key] || 0; },
        setBest: function (key, score) {
            if (score > this.best(key)) {
                this.data.stats.bestByMode[key] = score;
                this.save();
                return true;
            }
            return false;
        },
        addFood: function (n) { this.data.stats.totalFood += n; this.save(); },
        addXp: function (n) {
            this.data.stats.xp += n;
            this.save();
            return Math.floor(this.data.stats.xp / 100) + 1;
        },
        level: function () { return Math.floor(this.data.stats.xp / 100) + 1; },
        xpInLevel: function () { return this.data.stats.xp % 100; },
        skinNeed: function (id) { return SKIN_COST[id] || 0; },
        skinUnlocked: function (id) { return this.data.unlockedSkins.indexOf(id) >= 0; },
        unlockSkin: function (id) {
            if (!SKINS[id] || this.skinUnlocked(id)) return false;
            this.data.unlockedSkins.push(id);
            this.save();
            return true;
        },
        unlock: function (id) {
            if (!ACHIEVEMENTS[id] || this.data.achievements[id]) return null;
            this.data.achievements[id] = Date.now();
            this.save();
            return ACHIEVEMENTS[id];
        },
        has: function (id) { return !!this.data.achievements[id]; },
        markDaily: function (key) {
            const days = this.data.stats.dailyDays;
            if (days.indexOf(key) >= 0) return days.length;
            days.push(key);
            this.save();
            return days.length;
        },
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

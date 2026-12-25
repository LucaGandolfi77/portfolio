/* Snake Cozy — modalità di gioco */
(function () {
    'use strict';

    const OBSTACLE_LEVELS = 5;
    const OBSTACLE_GOAL = 5;

    function obstacleLayout(game, level) {
        const lv = Math.max(1, level || 1);
        const target = Math.min(44, 8 + lv * 5);
        const cx = Math.floor(game.cols / 2);
        const cy = Math.floor(game.rows / 2);
        const head = game.snake[0];
        let placed = 0, guard = 0;
        while (placed < target && guard++ < 900) {
            const x = Math.floor(game.rng() * game.cols);
            const y = Math.floor(game.rng() * game.rows);
            if (Math.abs(x - cx) <= 2 && Math.abs(y - cy) <= 2) continue;
            if (head && Math.abs(x - head.x) <= 1 && Math.abs(y - head.y) <= 1) continue;
            if (game.occupied(x, y)) continue;
            game.obstacles.push({ x: x, y: y });
            placed++;
        }
    }

    const MODES = [
        {
            id: 'classic', name: 'Classica', nameEn: 'Classic', icon: '🌿',
            desc: 'I bordi si avvolgono: esci da un lato e rientri dall\'altro.',
            descEn: 'Edges wrap around: leave on one side and come back from the other.',
            cols: 24, rows: 24, wrap: true, selfCollision: true,
            interval: 130, timeLimit: 0, speedPerFood: false, ai: false
        },
        {
            id: 'arcade', name: 'Arcade', nameEn: 'Arcade', icon: '🧱',
            desc: 'I muri del giardino uccidono: attento ai bordi.',
            descEn: 'The garden walls are deadly: mind the edges.',
            cols: 24, rows: 24, wrap: false, selfCollision: true,
            interval: 120, timeLimit: 0, speedPerFood: false, ai: false
        },
        {
            id: 'sprint', name: 'Sprint 60s', nameEn: 'Sprint 60s', icon: '⏱️',
            desc: 'Sessanta secondi per fare più punti possibile.',
            descEn: 'Sixty seconds to score as much as you can.',
            cols: 24, rows: 24, wrap: false, selfCollision: true,
            interval: 105, timeLimit: 60, speedPerFood: false, ai: false
        },
        {
            id: 'metro', name: 'Metro', nameEn: 'Metro', icon: '🚀',
            desc: 'Ogni pasto accelera il serpente, fino al limite.',
            descEn: 'Every meal speeds the snake up, up to the limit.',
            cols: 24, rows: 24, wrap: true, selfCollision: true,
            interval: 145, timeLimit: 0, speedPerFood: true, ai: false
        },
        {
            id: 'zen', name: 'Zen', nameEn: 'Zen', icon: '🧘',
            desc: 'Nessuna collisione: scivola nel prato e rilassati.',
            descEn: 'No collisions at all: glide around the lawn and relax.',
            cols: 24, rows: 24, wrap: true, selfCollision: false,
            interval: 175, timeLimit: 0, speedPerFood: false, ai: false,
            disableEvents: true
        },
        {
            id: 'battle', name: 'Battle', nameEn: 'Battle', icon: '⚔️',
            desc: 'Sfida la CPU per 75 secondi: chi mangia di più vince. Schiantala per vincere subito.',
            descEn: 'Duel the CPU for 75 seconds: whoever eats more wins. Crash it to win at once.',
            cols: 24, rows: 24, wrap: true, selfCollision: true,
            interval: 118, timeLimit: 75, speedPerFood: false, ai: true,
            aiInterval: 125, battle: true
        },
        {
            id: 'obstacles', name: 'Ostacoli', nameEn: 'Obstacles', icon: '🧩',
            desc: 'Cinque livelli di rocce e ceppi: mangia 5 frutti per superare ogni livello.',
            descEn: 'Five levels of rocks and stumps: eat 5 fruits to clear each level.',
            cols: 24, rows: 24, wrap: false, selfCollision: true,
            interval: 122, timeLimit: 0, speedPerFood: false, ai: false,
            setup: function (game, opts) {
                game.obstacleLevel = Math.max(1, Math.min(OBSTACLE_LEVELS, opts.level || 1));
                game.obstacleGoal = OBSTACLE_GOAL;
                game.obstacleEaten = 0;
                obstacleLayout(game, game.obstacleLevel);
            },
            onEat: function (game) {
                if (!game.obstacleLevel) return;
                game.obstacleEaten++;
                if (game.obstacleEaten < game.obstacleGoal) return;
                if (game.obstacleLevel >= OBSTACLE_LEVELS) {
                    game.finish('vittoria');
                    return;
                }
                game.obstacleLevel++;
                game.obstacleEaten = 0;
                game.obstacles = [];
                obstacleLayout(game, game.obstacleLevel);
                game.emit('onLevel', game, game.obstacleLevel);
            }
        }
    ];

    const byId = {};
    MODES.forEach(function (m) { byId[m.id] = m; });

    window.SnakeModes = {
        list: MODES,
        get: function (id) { return byId[id] || MODES[0]; },
        has: function (id) { return !!byId[id]; },
        name: function (mode, lang) { return lang === 'en' && mode.nameEn ? mode.nameEn : mode.name; },
        desc: function (mode, lang) { return lang === 'en' && mode.descEn ? mode.descEn : mode.desc; },
        OBSTACLE_LEVELS: OBSTACLE_LEVELS,
        OBSTACLE_GOAL: OBSTACLE_GOAL
    };
})();

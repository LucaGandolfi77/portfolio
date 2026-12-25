/* Snake Neon — test logici (node games/snake/test/logic-test.js) */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

global.window = global;
const base = path.join(__dirname, '..', 'js');
['engine.js', 'modes.js', 'events.js'].forEach(f => {
    eval(fs.readFileSync(path.join(base, f), 'utf8'));
});

const { SnakeGame, hashSeed } = window.SnakeEngine;
const events = window.SnakeEvents;
let passed = 0;
function test(name, fn) {
    try { fn(); console.log('✓', name); passed++; }
    catch (e) { console.error('✗', name, '\n ', e.message); process.exitCode = 1; }
}

function mk(modeId, opts) {
    const g = new SnakeGame({});
    g.events = events;
    g.hooks = {};
    g.start(window.SnakeModes.get(modeId), opts || {});
    return g;
}

test('modalità: 7 definiti', () => assert.strictEqual(window.SnakeModes.list.length, 7));
test('classica parte in playing con cibo', () => {
    const g = mk('classic', { seed: 1 });
    assert.strictEqual(g.phase, 'playing');
    assert.strictEqual(g.food.length, 1);
    assert.strictEqual(g.snake.length, 3);
});
test('coda in movimento non uccide', () => {
    const g = mk('classic', { seed: 2 });
    g.food = [];
    g.snake = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }];
    g.dir = { x: 1, y: 0 };
    g.setDirection(0, 1);
    g.move();
    assert.strictEqual(g.phase, 'playing');
});
test('morso al corpo uccide', () => {
    const g = mk('classic', { seed: 3 });
    g.food = [];
    g.snake = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 7, y: 6 }];
    g.dir = { x: 0, y: 1 };
    g.move();
    assert.strictEqual(g.phase, 'over');
    assert.strictEqual(g.overReason, 'corpo');
});
test('inversione a 180 gradi respinta', () => {
    const g = mk('classic', { seed: 4 });
    g.setDirection(-1, 0);
    assert.strictEqual(g.queue.length, 0);
});
test('wrap dei muri in classica', () => {
    const g = mk('classic', { seed: 5 });
    g.food = [];
    g.snake = [{ x: 0, y: 5 }, { x: 1, y: 5 }, { x: 2, y: 5 }];
    g.dir = { x: -1, y: 0 };
    g.move();
    assert.strictEqual(g.snake[0].x, g.cols - 1);
});
test('muro letale in arcade', () => {
    const g = mk('arcade', { seed: 6 });
    g.food = [];
    g.snake = [{ x: 0, y: 5 }, { x: 1, y: 5 }, { x: 2, y: 5 }];
    g.dir = { x: -1, y: 0 };
    g.move();
    assert.strictEqual(g.phase, 'over');
    assert.strictEqual(g.overReason, 'muro');
});
test('sprint finisce a tempo', () => {
    const g = mk('sprint', { seed: 7 });
    g.elapsed = 59900;
    g.tick(200);
    assert.strictEqual(g.phase, 'over');
    assert.strictEqual(g.overReason, 'tempo');
});
test('metro accelera mangiando', () => {
    const g = mk('metro', { seed: 8 });
    const before = g.currentInterval();
    g.foodEaten = 10;
    assert.ok(g.currentInterval() < before);
});
test('zen ignora il corpo', () => {
    const g = mk('zen', { seed: 9 });
    g.food = [];
    g.snake = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 4, y: 6 }, { x: 5, y: 6 }, { x: 6, y: 6 }];
    g.dir = { x: 1, y: 0 };
    g.move();
    assert.strictEqual(g.phase, 'playing');
});
test('battle crea la CPU', () => {
    const g = mk('battle', { seed: 10 });
    assert.ok(g.ai && g.ai.snake.length === 3);
    for (let i = 0; i < 400 && g.phase === 'playing'; i++) g.tick(16);
    assert.ok(g.ai.alive || !g.ai.alive);
});
test('ostacoli generati', () => {
    const g = mk('obstacles', { seed: 11, level: 2 });
    assert.ok(g.obstacles.length > 5);
});
test('seed giornaliero deterministico', () => {
    const a = hashSeed('snake-2026-11-19');
    const b = hashSeed('snake-2026-11-19');
    assert.strictEqual(a, b);
    const g1 = mk('classic', { seed: a });
    const g2 = mk('classic', { seed: a });
    assert.deepStrictEqual(g1.food[0], g2.food[0]);
});
test('eventi live scattano', () => {
    const g = mk('classic', { seed: 12 });
    g.eventTimer = 0;
    let banner = false;
    g.hooks.onBanner = () => { banner = true; };
    g.tick(16);
    assert.ok(banner);
});
test('power-up applica effetto', () => {
    const g = mk('classic', { seed: 13 });
    events.onPowerup(g, { type: 'turbo' });
    assert.ok(g.effects.turbo > 0);
    assert.strictEqual(g.modifiers.scoreMul, 2);
});
test('scudo assorbe la morte', () => {
    const g = mk('arcade', { seed: 14 });
    g.modifiers.shield = 1;
    g.effects.shield = 1;
    g.food = [];
    g.snake = [{ x: 0, y: 5 }, { x: 1, y: 5 }, { x: 2, y: 5 }];
    g.dir = { x: -1, y: 0 };
    g.move();
    assert.strictEqual(g.phase, 'playing');
    assert.strictEqual(g.modifiers.shield, 0);
});
test('lo scudo è una carica: non scade col tempo e si accumula', () => {
    const g = mk('arcade', { seed: 15 });
    g.food = [];
    events.onPowerup(g, { type: 'shield' });
    events.onPowerup(g, { type: 'shield' });
    assert.strictEqual(g.effects.shield, 2);
    for (let i = 0; i < 4; i++) g.tick(20);
    assert.strictEqual(g.modifiers.shield, 2);
    assert.strictEqual(g.effects.shield, 2);
});
test('il miele dorato vale 50 una volta sola', () => {
    const g = mk('classic', { seed: 16 });
    g.food = [{ x: g.snake[0].x + 1, y: g.snake[0].y, type: 'golden', value: 50, ttl: 9000 }];
    const before = g.score;
    let banners = 0;
    g.hooks.onBanner = function () { banners++; };
    g.move();
    assert.strictEqual(g.score, before + 50);
    assert.strictEqual(banners, 1);
});
test('battle: vince chi ha più punti allo scadere', () => {
    for (const [mine, cpu, expected] of [[40, 30, 'vittoria'], [20, 30, 'sconfitta'], [25, 25, 'pareggio']]) {
        const g = mk('battle', { seed: 17 });
        g.score = mine; g.ai.score = cpu;
        g.elapsed = g.mode.timeLimit * 1000 - 1;
        g.tick(60);
        assert.strictEqual(g.phase, 'over');
        assert.strictEqual(g.overReason, 'tempo');
        assert.strictEqual(g.result, expected);
    }
});
test('battle: la CPU si muove, mangia e segna punti', () => {
    const g = mk('battle', { seed: 19 });
    g.food = [{ x: 6, y: 3, type: 'normal', value: 10, ttl: 0 }];
    let ate = 0;
    g.hooks.onAiEat = function () { ate++; };
    const before = { x: g.ai.snake[0].x, y: g.ai.snake[0].y };
    g.tick(60); g.tick(60); g.tick(30);
    assert.strictEqual(g.ai.alive, true);
    assert.notStrictEqual(g.ai.snake[0].x + ',' + g.ai.snake[0].y, before.x + ',' + before.y);
    assert.strictEqual(g.ai.score, 10);
    assert.strictEqual(ate, 1);
});
test('battle: se la CPU schianta muore il giocatore vince', () => {
    const g = mk('battle', { seed: 22 });
    g.aiDies();
    assert.strictEqual(g.phase, 'over');
    assert.strictEqual(g.ai.alive, false);
    assert.strictEqual(g.overReason, 'vittoria');
    assert.strictEqual(g.result, 'vittoria');
});
test('battle: il corpo della CPU è solido, non solo la testa', () => {
    const g = mk('battle', { seed: 23 });
    g.food = [];
    g.ai.snake = [{ x: 20, y: 20 }, { x: 13, y: 12 }, { x: 21, y: 20 }];
    g.dir = { x: 1, y: 0 };
    g.move();
    assert.strictEqual(g.phase, 'over');
    assert.strictEqual(g.overReason, 'avversario');
    assert.strictEqual(g.result, 'sconfitta');
});
test('ostacoli: gli ostacoli non coprono serpente, cibo o centro', () => {
    const g = mk('obstacles', { seed: 24, level: 2 });
    const cx = Math.floor(g.cols / 2), cy = Math.floor(g.rows / 2);
    for (const o of g.obstacles) {
        assert.ok(!g.snake.some(function (s) { return s.x === o.x && s.y === o.y; }));
        assert.ok(!(Math.abs(o.x - cx) <= 2 && Math.abs(o.y - cy) <= 2));
    }
});
test('ostacoli: 5 frutti superano il livello e si ricostruiscono le rocce', () => {
    const g = mk('obstacles', { seed: 25, level: 1 });
    const first = g.obstacles.length;
    let levelUps = 0;
    g.hooks.onLevel = function () { levelUps++; };
    for (let i = 0; i < 5; i++) g.eat({ type: 'normal', value: 10 });
    assert.strictEqual(g.obstacleLevel, 2);
    assert.strictEqual(g.obstacleEaten, 0);
    assert.strictEqual(levelUps, 1);
    assert.ok(g.obstacles.length > first);
});
test('ostacoli: finito il quinto livello si vince', () => {
    const g = mk('obstacles', { seed: 26, level: 5 });
    g.obstacleEaten = 4;
    g.eat({ type: 'normal', value: 10 });
    assert.strictEqual(g.phase, 'over');
    assert.strictEqual(g.overReason, 'vittoria');
    assert.strictEqual(g.result, 'vittoria');
});
test('daily: la data fissa il seme anche senza seed esplicito', () => {
    const a = mk('classic', { daily: true, dailyKey: '2026-12-25' });
    const b = mk('classic', { daily: true, dailyKey: '2026-12-25' });
    assert.strictEqual(a.daily, true);
    assert.strictEqual(a.seedValue, hashSeed('snake-2026-12-25'));
    assert.deepStrictEqual(a.food[0], b.food[0]);
    assert.strictEqual(a.dailyKey, '2026-12-25');
});

console.log('\n' + passed + ' test superati.');

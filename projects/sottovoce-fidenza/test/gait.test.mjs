import test from 'node:test';
import assert from 'node:assert/strict';
import { body } from '../js/render/body.js';
import { WALL_VERT } from '../js/render/shade.js';
/* Forward is -z. A foot at ground level (within 3 cm of its lowest point) carries the weight and must slide back under the body: otherwise people moonwalk. Running has a moment with both feet in the air, so heights are compared with the ground, not with the other foot. */
const foot = ([hip, knee]) => ({ y: -0.43 * Math.cos(hip) - 0.45 * Math.cos(hip - knee), f: 0.43 * Math.sin(hip) + 0.45 * Math.sin(hip - knee) });
const legs = (branch) => { const m = WALL_VERT.match(branch)[1], g = (n) => new Function('ph', 'am', 'sin', 'max', `return ${m.match(new RegExp(`\\b${n}=([^;]+);`))[1]}`); const h = g('hip'), k = g('knee'); return (t) => [0, Math.PI].map((o) => foot([h(t + o, 1, Math.sin, Math.max), k(t + o, 1, Math.sin, Math.max)])); };
function stance(at, name) { let good = 0, bad = 0, low = 9; for (let t = 0; t < 6.28; t += 0.02) low = Math.min(low, at(t)[0].y); for (let t = 0; t < 6.28; t += 0.05) for (const i of [0, 1]) { const a = at(t)[i], b = at(t + 0.02)[i]; if (a.y > low + 0.03) continue; const d = a.f - b.f; if (d > 0) good += d; else bad -= d; } assert.ok(good > 0.3 && bad < good * 0.05, `${name}: the planted foot goes back ${good.toFixed(2)} m, forward ${bad.toFixed(2)} m`); }
test('passers-by push the ground backwards', () => stance(legs(/if\(aGo\.z<\.5\)\{([^}]*)\}/), 'passer-by'));
test('so does the traveller, walking and running', () => { for (const v of [1.3, 1.8, 3.8]) stance((t) => { const p = body({ mode: 'foot', crank: t, v }, {}, 0, 0); return [foot(p.l), foot(p.r)]; }, `at ${v} m/s`); });
test('cyclists pedal forwards', () => { const at = legs(/else \{([^}]*)\}/); let turn = 0; for (let t = 0; t < 6.28; t += 0.02) { const n = 314; void n; const [a] = at(t), [b] = at(t + 0.02), c = { y: -0.55, f: 0.25 }; turn += (a.y - c.y) * (b.f - c.f) - (a.f - c.f) * (b.y - c.y); } assert.ok(turn > 0.01, `area ${turn}`); });

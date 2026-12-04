import { TABLES } from '../config.js';
import { MULT_STEPS, multiplier, formatScore, highKey } from './scoring.js';
        export function bootPinball(options = {}) {

            /* ============================== UTILS ============================== */
            class Vector {
                constructor(x, y) { this.x = x || 0; this.y = y || 0; }
                add(v) { return new Vector(this.x + v.x, this.y + v.y); }
                sub(v) { return new Vector(this.x - v.x, this.y - v.y); }
                mult(s) { return new Vector(this.x * s, this.y * s); }
                mag() { return Math.hypot(this.x, this.y); }
                norm() { const m = this.mag(); return m === 0 ? new Vector(0, 0) : this.mult(1 / m); }
                dot(v) { return this.x * v.x + this.y * v.y; }
                perp() { return new Vector(-this.y, this.x); }
                dist(v) { return Math.hypot(this.x - v.x, this.y - v.y); }
                clampLen(max) {
                    const m = this.mag();
                    if (m > max) return this.mult(max / m);
                    return new Vector(this.x, this.y);
                }
                clone() { return new Vector(this.x, this.y); }
            }
            const rnd = (a, b) => a + Math.random() * (b - a);

            /* ============================== AUDIO ============================== */
            let actx = null, muted = false;
            try { muted = localStorage.getItem('pb_muted') === '1'; } catch (e) {}
            function ensureAudio() {
                if (!actx) {
                    try {
                        const AC = window.AudioContext || window.webkitAudioContext;
                        if (!AC) return;
                        actx = new AC();
                    } catch (e) {}
                }
                if (actx && actx.state === 'suspended') actx.resume();
            }
            function tone(freq, dur, type, vol, delay, freqEnd) {
                if (!actx || muted) return;
                try {
                    const t0 = actx.currentTime + (delay || 0);
                    const o = actx.createOscillator(), g = actx.createGain();
                    o.type = type || 'sine';
                    o.frequency.setValueAtTime(freq, t0);
                    if (freqEnd) o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
                    g.gain.setValueAtTime(vol, t0);
                    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
                    o.connect(g); g.connect(actx.destination);
                    o.start(t0); o.stop(t0 + dur + 0.05);
                } catch (e) {}
            }
            function noiseHit(dur, vol, fFrom, fTo, delay) {
                if (!actx || muted) return;
                try {
                    if (!noiseHit.buf || noiseHit.bufCtx !== actx) {
                        noiseHit.buf = actx.createBuffer(1, actx.sampleRate * 0.4 | 0, actx.sampleRate);
                        const d = noiseHit.buf.getChannelData(0);
                        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
                        noiseHit.bufCtx = actx;
                    }
                    const t0 = actx.currentTime + (delay || 0);
                    const src = actx.createBufferSource();
                    src.buffer = noiseHit.buf;
                    const f = actx.createBiquadFilter();
                    f.type = 'bandpass'; f.Q.value = 1;
                    f.frequency.setValueAtTime(fFrom, t0);
                    f.frequency.exponentialRampToValueAtTime(Math.max(40, fTo), t0 + dur);
                    const g = actx.createGain();
                    g.gain.setValueAtTime(vol, t0);
                    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
                    src.connect(f); f.connect(g); g.connect(actx.destination);
                    src.start(t0); src.stop(t0 + dur + 0.05);
                } catch (e) {}
            }
            const SFX = {
                flipper() { tone(95, 0.055, 'square', 0.09, 0, 60); },
                bumper(combo) { tone(300 + combo * 90, 0.09, 'triangle', 0.13, 0, (300 + combo * 90) * 1.5); noiseHit(0.05, 0.05, 2200, 900); },
                sling() { tone(170, 0.07, 'square', 0.11, 0, 110); noiseHit(0.06, 0.07, 1600, 600); },
                target() { tone(540, 0.08, 'triangle', 0.11, 0, 700); },
                launch(p) { noiseHit(0.28 + p * 0.2, 0.12, 400 + p * 500, 3200); tone(140 + p * 130, 0.3, 'sawtooth', 0.07, 0, 480 + p * 420); },
                warp() { tone(880, 0.16, 'sine', 0.1, 0, 220); tone(220, 0.16, 'sine', 0.09, 0.1, 990); },
                jackpot() { [523, 659, 784, 1046].forEach((n, i) => tone(n, 0.14, 'square', 0.1, i * 0.08)); tone(1318, 0.4, 'sine', 0.1, 0.34); },
                skillshot() { [784, 988, 1318].forEach((n, i) => tone(n, 0.12, 'sine', 0.12, i * 0.07)); },
                multiball() { [392, 523, 659].forEach((n, i) => tone(n, 0.16, 'sawtooth', 0.08, i * 0.09)); },
                drain() { tone(300, 0.4, 'sawtooth', 0.11, 0, 70); },
                saved() { tone(660, 0.12, 'sine', 0.1); tone(880, 0.16, 'sine', 0.1, 0.1); },
                spinner() { tone(720, 0.05, 'square', 0.06, 0, 900); }
            };

            /* ============================== STATE ============================== */
            let canvas, ctx, bgCanvas, bgCtx;
            let width = 420, height = 720, dpr = 1;

            const SUBSTEPS = 4;
            const GRAVITY = 0.21, FRICTION = 0.9955, WALL_REST = 0.55, MAX_SPEED = 22;
            const FLIPPER_SPEED = 0.3;

            let score = 0, lives = 3, best = 0;
            let frame = 0, state = 'attract'; // attract | playing | gameover
            let paused = false;
            let shakeMag = 0;

            try { best = parseInt(localStorage.getItem('pb_high') || '0', 10) || 0; } catch (e) {}

            let multIdx = 0;
            const mult = () => multiplier(multIdx);

            let balls = [];
            let walls = [], bumpers = [], slings = [], targets = [], leds = [];
            let portals = null, spinner = null, star = null;
            let particles = [], shockwaves = [], floats = [];

            // bonus logic
            let bumperHits = 0, jackpotLit = false;
            let comboCount = 0, comboUntil = 0;
            let skillWindow = 0, skillBumperIdx = 0;
            let charge = 0, charging = false;
            let ledFlashColor = null, ledFlashUntil = 0;

            const keys = { left: false, right: false };
            const C = { cyan: '#00e5ff', magenta: '#ff2bd6', gold: '#ffd166', green: '#57ff9a', red: '#ff4d5e', purple: '#b78bff' };

            /* ============================== TABLES ============================== */
            // Ogni tavolo ha tema, palette, geometria e regole di bonus propri.
            /* TABLES imported from ../config.js */
            let tableIdx = 0;
            const T = () => TABLES[tableIdx];

            // stato bonus del tavolo corrente (azzerato a ogni partita)
            let tstate = { starHits: 0, rageHits: 0, rageUntil: 0, special: null };

            // AUTO / AI
            const auto = { on: false, target: 0.72 };

            const flippers = {
                left:  { pivot: new Vector(), length: 60, restAngle: 0.42, activeAngle: -0.55, angle: 0.42, angVel: 0, side: -1 },
                right: { pivot: new Vector(), length: 60, restAngle: Math.PI - 0.42, activeAngle: Math.PI + 0.55, angle: Math.PI - 0.42, angVel: 0, side: 1 }
            };

            function flipperY() { return height * 0.855; }

            /* ============================== LEVEL ============================== */
            function archYat(x) {
                const r = width / 2, cx = width / 2, cy = width / 2;
                const dx = Math.min(Math.abs(x - cx), r - 1);
                return cy - Math.sqrt(r * r - dx * dx);
            }

            function buildLevel() {
                const W = width, H = height;
                const tab = T();
                walls = []; bumpers = []; slings = []; targets = []; leds = [];
                particles = []; shockwaves = []; floats = [];
                tstate.special = tab.special ? {
                    x: W * tab.special.x, y: H * tab.special.y, r: Math.max(12, W * tab.special.r),
                    cool: 0, flash: 0, hits: 0
                } : null;

                // --- Flippers (prima dei muri: le guide li referenziano) ---
                const gap = W * 0.175, fy = flipperY(), len = Math.max(46, W * 0.115);
                flippers.left.pivot = new Vector(W / 2 - gap, fy);
                flippers.right.pivot = new Vector(W / 2 + gap, fy);
                flippers.left.length = len; flippers.right.length = len;

                // --- Arch (upper semicircle), poco dissipativo per far girare la palla ---
                const r = W / 2, cx = W / 2, cy = W / 2, steps = 26;
                for (let i = 0; i < steps; i++) {
                    const a1 = Math.PI + Math.PI * i / steps, a2 = Math.PI + Math.PI * (i + 1) / steps;
                    walls.push({
                        p1: new Vector(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r),
                        p2: new Vector(cx + Math.cos(a2) * r, cy + Math.sin(a2) * r),
                        soft: true, color: tab.palette.wall
                    });
                }

                // --- Canale orbitale di lancio: arco interno concentrico ---
                const rIn = r - Math.max(38, W * 0.095);
                const chSteps = 22, aStart = -0.07, aEnd = -Math.PI * 0.86;
                for (let i = 0; i < chSteps; i++) {
                    const a1 = aStart + (aEnd - aStart) * i / chSteps;
                    const a2 = aStart + (aEnd - aStart) * (i + 1) / chSteps;
                    walls.push({
                        p1: new Vector(cx + Math.cos(a1) * rIn, cy + Math.sin(a1) * rIn),
                        p2: new Vector(cx + Math.cos(a2) * rIn, cy + Math.sin(a2) * rIn),
                        color: tab.palette.soft, soft: true
                    });
                }

                // --- Divider corsia: dal fondo fino alla bocca del canale ---
                const mouthX = cx + Math.cos(aStart) * rIn;
                const mouthY = cy + Math.sin(aStart) * rIn;
                walls.push({ p1: new Vector(mouthX, mouthY), p2: new Vector(mouthX, H * 0.9), color: tab.palette.wall });
                // Gate one-way: pavimento del canale — blocca le discese (rimandate in orbita),
                // lascia passare la salita del lancio e la ricaduta dei lanci deboli
                walls.push({
                    p1: new Vector(mouthX, mouthY - 2), p2: new Vector(W, mouthY + W * 0.03),
                    oneWay: true, color: 'rgba(255,255,255,0.14)'
                });

                // --- Left wall + inlane guide ---
                walls.push({ p1: new Vector(0, cy), p2: new Vector(0, H * 0.76) });
                walls.push({ p1: new Vector(0, H * 0.76), p2: flippers.left.pivot, color: tab.palette.wall });

                // --- Outer right wall ---
                walls.push({ p1: new Vector(W, archYat(W)), p2: new Vector(W, H) });

                // --- Right inlane guide (divider -> right flipper) ---
                walls.push({ p1: new Vector(mouthX, H * 0.76), p2: flippers.right.pivot, color: tab.palette.wall });

                // --- Slingshots ---
                slings.push({ p1: new Vector(W * 0.175, H * 0.745), p2: new Vector(W * 0.27, H * 0.81), flash: 0 });
                slings.push({ p1: new Vector(W * 0.825, H * 0.745), p2: new Vector(W * 0.73, H * 0.81), flash: 0 });

                // --- Pop bumpers (per-tavolo) ---
                bumpers = tab.bumpers.map(b => mkBumper(W * b[0], H * b[1], W * b[2], b[3]));

                // --- Drop target bank (per-tavolo: NEON / RUNE / PETAL / PAC) ---
                const letters = tab.targets.letters.split('');
                const txs = [];
                for (let i = 0; i < letters.length; i++) {
                    const span = letters.length === 1 ? 0.5 : 0.27 + 0.46 * (i / (letters.length - 1));
                    txs.push(W * span);
                }
                targets = txs.map((tx, i) => ({
                    pos: new Vector(tx, H * tab.targets.y),
                    r: W * tab.targets.r,
                    up: true,
                    riseAt: 0,
                    letter: letters[i],
                    lit: false,
                    flash: 0
                }));

                // --- Orb / star (per-tavolo: SKILL STAR / MANA ORB / MOON / PELLET) ---
                star = { pos: new Vector(W * tab.star.x, H * tab.star.y), r: W * tab.star.r, flash: 0, color: tab.star.color, points: tab.star.points };

                // --- Portals (opzionali: assenti su ARCADE) ---
                portals = tab.portals ? {
                    entry: { pos: new Vector(W * tab.portals.entry[0], H * tab.portals.entry[1]), r: W * 0.048, cool: 0, color: tab.portals.color },
                    exit: { pos: new Vector(W * tab.portals.exit[0], H * tab.portals.exit[1]), r: W * 0.048, cool: 0, color: tab.portals.color }
                } : null;

                // --- Rotating wiper arm (per-tavolo) ---
                spinner = { pivot: new Vector(W * tab.spinner.x, H * tab.spinner.y), length: W * tab.spinner.len, angle: 0.6, dir: 1, speed: 0.028, flash: 0, color: tab.spinner.color };

                // --- LED strips ---
                const nArch = 24;
                for (let i = 0; i <= nArch; i++) {
                    const a = Math.PI + Math.PI * i / nArch;
                    leds.push({ x: cx + Math.cos(a) * (r - W * 0.028), y: cy + Math.sin(a) * (r - W * 0.028), i });
                }
                for (let i = 0; i < 11; i++) leds.push({ x: W * 0.02, y: H * (0.36 + i * 0.036), i: nArch + 1 + i });
                for (let i = 0; i < 11; i++) leds.push({ x: W * 0.98, y: H * (0.36 + i * 0.036), i: nArch + 12 + i });

                resetBallToLane();
                walls.forEach((w, i) => { w.tag = i; });
            }

            function mkBumper(x, y, rad, color) {
                return { pos: new Vector(x, y), radius: rad, base: rad, pulse: 0, color, score: 150 };
            }

            /* ============================== BALL ============================== */
            function makeBall(x, y) {
                return {
                    pos: new Vector(x, y),
                    vel: new Vector(0, 0),
                    radius: Math.max(8, width * 0.023),
                    trail: [],
                    stillFor: 0
                };
            }

            function resetBallToLane() {
                const b = makeBall(width * 0.942, height * 0.86);
                b.inLane = true;
                balls.push(b);
                charge = 0; charging = false;
            }

            function spawnFromPortal() {
                if (portals) {
                    const e = portals.exit;
                    const b = makeBall(e.pos.x, e.pos.y + e.r + 12);
                    b.vel = new Vector(rnd(-2.5, -1), rnd(1.5, 3));
                    balls.push(b);
                    return;
                }
                // tavoli senza portali (es. ARCADE): la palla extra cade dall'alto al centro
                const b = makeBall(width * 0.5 + rnd(-18, 18), height * 0.12);
                b.vel = new Vector(rnd(-1.5, 1.5), 1.4);
                balls.push(b);
            }

            /* ============================== GAME FLOW ============================== */
            function bestKey() { return highKey(T().id); }
            function loadBest() {
                try {
                    const v = parseInt(localStorage.getItem(bestKey()) || '0', 10) || 0;
                    if (v > 0) return v;
                    // fallback legacy per il tavolo space
                    if (T().id === 'space') return parseInt(localStorage.getItem('pb_high') || '0', 10) || 0;
                    return 0;
                } catch (e) { return 0; }
            }

            function startGame() {
                ensureAudio();
                score = 0; lives = 3; multIdx = 0;
                bumperHits = 0; jackpotLit = false; comboCount = 0;
                tstate = { starHits: 0, rageHits: 0, rageUntil: 0, special: null };
                balls = [];
                best = loadBest();
                buildLevel();
                state = 'playing'; paused = false;
                const ss = document.getElementById('startScreen');
                ss.classList.remove('on');
                ss.classList.add('hidden');
                const gos = document.getElementById('gameOverScreen');
                gos.classList.remove('on');
                gos.classList.add('hidden');
                updateHUD();
            }

            function gameOver() {
                state = 'gameover';
                {const D=window.__depth;if(D){const good=score>50000;const r=D.campaign.result(good?'win':'loss');D.meta.record('run');if(good)D.meta.record('score');}}
                SFX.drain();
                const isRecord = score > best;
                if (isRecord) {
                    best = score;
                    try { localStorage.setItem(bestKey(), String(best)); } catch (e) {}
                }
                document.getElementById('finalScore').textContent = formatScore(score);
                document.getElementById('finalBest').textContent = formatScore(best);
                document.getElementById('newRecord').classList.toggle('hidden', !isRecord);
                document.getElementById('gameOverScreen').classList.remove('hidden');
                updateHUD();
            }

            function togglePause(force) {
                if (state !== 'playing') return;
                paused = force !== undefined ? force : !paused;
                document.getElementById('pauseScreen').classList.toggle('hidden', !paused);
            }

            /* ============================== INPUT ============================== */
            function beginCharge() {
                if (auto.on) return; // in AUTO l'AI gestisce il plunger
                if (state !== 'playing' || paused) return;
                const waiting = balls.find(b => b.inLane);
                if (!waiting) return;
                charging = true;
                ensureAudio();
            }
            function releaseCharge() {
                if (auto.on) return; // in AUTO l'AI gestisce il plunger
                if (!charging) return;
                charging = false;
                const waiting = balls.find(b => b.inLane);
                const p = Math.max(0.15, charge);
                charge = 0;
                if (!waiting) return;
                waiting.inLane = false;
                waiting.vel = new Vector(0, -(8.2 + p * 12.6));
                skillWindow = 360;
                skillBumperIdx = (Math.random() * bumpers.length) | 0;
                armSave();
                SFX.launch(p);
            }

            function bindInput() {
                const isLeftKey = code => code === 'ArrowLeft' || code === 'KeyZ' || code === 'KeyA';
                const isRightKey = code => code === 'ArrowRight' || code === 'KeyM' || code === 'KeyD' || code === 'Slash';
                const isPlungerKey = code => code === 'Space' || code === 'Enter' || code === 'ArrowDown' || code === 'KeyS';

                document.addEventListener('keydown', e => {
                    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'Space', 'Slash'].includes(e.code)) e.preventDefault();
                    if (isLeftKey(e.code)) keys.left = true;
                    if (isRightKey(e.code)) keys.right = true;
                    if (isPlungerKey(e.code) && !e.repeat) beginCharge();
                    if (e.code === 'KeyP') togglePause();
                    if (e.code === 'KeyN') toggleMute();
                });
                document.addEventListener('keyup', e => {
                    if (isLeftKey(e.code)) keys.left = false;
                    if (isRightKey(e.code)) keys.right = false;
                    if (isPlungerKey(e.code)) releaseCharge();
                });
                window.addEventListener('blur', () => {
                    keys.left = false;
                    keys.right = false;
                    charging = false;
                    activePointers.clear();
                });

                // Unified pointer controls directly on the canvas (desktop mouse/drag + mobile tap)
                const activePointers = new Map();
                const syncPointerFlippers = () => {
                    let l = false, r = false;
                    for (const p of activePointers.values()) {
                        if (p.role === 'left') l = true;
                        else if (p.role === 'right') r = true;
                    }
                    keys.left = l;
                    keys.right = r;
                };
                canvas.addEventListener('pointerdown', e => {
                    if (state !== 'playing' || paused) return;
                    ensureAudio();
                    const rect = canvas.getBoundingClientRect();
                    if (rect.width < 1 || rect.height < 1) return;
                    const nx = (e.clientX - rect.left) / rect.width;
                    const waiting = balls.some(b => b.inLane);
                    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
                    if (waiting && nx >= 0.82) {
                        activePointers.set(e.pointerId, { role: 'plunger', startY: e.clientY });
                        beginCharge();
                    } else if (nx < 0.5) {
                        activePointers.set(e.pointerId, { role: 'left' });
                        syncPointerFlippers();
                    } else {
                        activePointers.set(e.pointerId, { role: 'right' });
                        syncPointerFlippers();
                    }
                });
                canvas.addEventListener('pointermove', e => {
                    const p = activePointers.get(e.pointerId);
                    if (!p || p.role !== 'plunger' || !charging) return;
                    const rect = canvas.getBoundingClientRect();
                    const dy = e.clientY - p.startY;
                    if (dy > 4) {
                        const dragCharge = Math.min(1, dy / Math.max(48, rect.height * 0.16));
                        if (dragCharge > charge) charge = dragCharge;
                    }
                });
                const endCanvasPointer = e => {
                    const p = activePointers.get(e.pointerId);
                    if (!p) return;
                    activePointers.delete(e.pointerId);
                    if (p.role === 'plunger') releaseCharge();
                    else syncPointerFlippers();
                };
                canvas.addEventListener('pointerup', endCanvasPointer);
                canvas.addEventListener('pointercancel', endCanvasPointer);

                const lz = document.getElementById('leftZone');
                const rz = document.getElementById('rightZone');
                const pb = document.getElementById('plungerBtn');
                const tOn = (k) => (e) => { e.preventDefault(); keys[k] = true; };
                const tOff = (k) => (e) => { e.preventDefault(); keys[k] = false; };
                lz.addEventListener('touchstart', tOn('left'), { passive: false });
                lz.addEventListener('touchend', tOff('left'));
                lz.addEventListener('touchcancel', tOff('left'));
                rz.addEventListener('touchstart', tOn('right'), { passive: false });
                rz.addEventListener('touchend', tOff('right'));
                rz.addEventListener('touchcancel', tOff('right'));
                pb.addEventListener('touchstart', (e) => { e.preventDefault(); beginCharge(); }, { passive: false });
                pb.addEventListener('touchend', (e) => { e.preventDefault(); releaseCharge(); }, { passive: false });
                pb.addEventListener('touchcancel', (e) => { e.preventDefault(); releaseCharge(); });
                pb.addEventListener('mousedown', beginCharge);
                pb.addEventListener('mouseup', releaseCharge);
                pb.addEventListener('mouseleave', () => { if (charging) releaseCharge(); });

                document.getElementById('pauseScreen').addEventListener('click', () => togglePause(false));
                document.getElementById('startBtn').addEventListener('click', startGame);
                document.getElementById('restartBtn').addEventListener('click', startGame);
                document.getElementById('resetBtn').addEventListener('click', () => {
                    // reset immediato della partita in corso (o dalla schermata iniziale)
                    startGame();
                });
                document.getElementById('prevTable').addEventListener('click', () => changeTable(-1));
                document.getElementById('nextTable').addEventListener('click', () => changeTable(1));
                const ab = document.getElementById('autoBtn');
                ab.addEventListener('click', () => {
                    setAuto(!auto.on);
                    ensureAudio();
                });

                const mb = document.getElementById('muteBtn');
                mb.addEventListener('click', toggleMute);
                updateMuteUI();
                document.addEventListener('pointerdown', ensureAudio, { once: true });
            }

            function toggleMute() {
                muted = !muted;
                try { localStorage.setItem('pb_muted', muted ? '1' : '0'); } catch (e) {}
                updateMuteUI();
                if (!muted) { ensureAudio(); tone(340, 0.05, 'square', 0.05); }
            }
            function updateMuteUI() {
                document.getElementById('muteBtn').classList.toggle('muted', muted);
            }

            /* ============================== SCORING / EVENTS ============================== */

            function addScore(points) { score += points; updateHUD(); }

            function floatText(txt, x, y, color, big) {
                floats.push({ txt, x, y, color: color || '#fff', life: big ? 80 : 55, big: !!big });
                if (floats.length > 14) floats.shift();
            }

            function shockwave(x, y, color, maxR) {
                shockwaves.push({ x, y, r: 4, vr: maxR / 14, alpha: 1, color });
            }

            function sparks(x, y, color, n, power) {
                for (let i = 0; i < n; i++) {
                    const a = rnd(0, Math.PI * 2), sp = rnd(1, power || 5);
                    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: rnd(16, 34), maxLife: 34, color, size: rnd(1.5, 3.2) });
                }
                if (particles.length > 260) particles.splice(0, particles.length - 260);
            }

            function advanceMult() {
                if (multIdx < MULT_STEPS.length - 1) {
                    multIdx++;
                    floatText('MULTIPLIER \u00d7' + mult(), width * 0.5, height * 0.42, C.gold, true);
                    SFX.saved();
                    updateHUD();
                }
            }

            function spawnMultiball(reason) {
                if (balls.length >= 3) return;
                spawnFromPortal();
                floatText(reason || 'MULTIBALL!', width * 0.5, height * 0.33, C.magenta, true);
                SFX.multiball();
                ledFlash(C.magenta, 70);
                shakeMag = Math.max(shakeMag, 7);
            }

            function ledFlash(color, frames) {
                ledFlashColor = color;
                ledFlashUntil = frame + frames;
            }

            /* ============================== COLLISION HELPERS ============================== */
            // Segment vs ball with optional surface velocity (moving segments)
            function collideSegmentBall(b, p1, p2, opts) {
                opts = opts || {};
                const oldV = b.vel.clone();
                const seg = p2.sub(p1), len = seg.mag();
                if (len === 0) return false;
                const u = seg.norm();
                const toB = b.pos.sub(p1);
                const proj = toB.dot(u);
                if (proj < -b.radius || proj > len + b.radius) return false;
                const closest = p1.add(u.mult(Math.max(0, Math.min(len, proj))));
                const dVec = b.pos.sub(closest);
                const dist = dVec.mag();
                if (dist >= b.radius + (opts.pad || 0)) return false;

                const n = dist === 0 ? u.perp().norm() : dVec.norm();

                // one-way gate: blocca solo il ritorno dall'alto (palla che scende)
                if (opts.oneWay && b.vel.y <= 0) return false;

                // surface velocity at contact point (omega = rad/frame)
                let sv = new Vector(0, 0);
                if (opts.omega) {
                    sv = u.perp().mult(opts.omega * proj);
                }

                const rel = b.vel.sub(sv);
                const vn = rel.dot(n);
                if (vn < 0) {
                    const rest = opts.rest !== undefined ? opts.rest : WALL_REST;
                    b.vel = rel.sub(n.mult(vn * (1 + rest))).add(sv);
                }

                // extra kick along normal (slingshots / flippers)
                if (opts.kick) b.vel = b.vel.add(n.mult(opts.kick));

                b.pos = closest.add(n.mult(b.radius + 1.2));
                b.vel = b.vel.clampLen(MAX_SPEED);
                if (globalThis.__pinTrace && globalThis.__pinTrace.length < 14) {
                    globalThis.__pinTrace.push({ tag: opts.tag, nx: +n.x.toFixed(2), ny: +n.y.toFixed(2), vin: [oldV.x.toFixed(1), oldV.y.toFixed(1)], vout: [b.vel.x.toFixed(1), b.vel.y.toFixed(1)] });
                }
                return true;
            }

            function collideCircleBall(b, cpos, cradius, rest) {
                const dVec = b.pos.sub(cpos);
                const dist = dVec.mag();
                if (dist >= b.radius + cradius) return null;
                const n = dist === 0 ? new Vector(0, -1) : dVec.norm();
                b.pos = cpos.add(n.mult(b.radius + cradius + 0.8));
                const vn = b.vel.dot(n);
                if (vn < 0) b.vel = b.vel.sub(n.mult(vn * (1 + rest)));
                return n;
            }

            /* ============================== UPDATE ============================== */
            function update() {
                frame++;

                // spinner always animates (even attract)
                if (spinner) {
                    spinner.angle += spinner.dir * spinner.speed;
                    if (spinner.angle > 0.85) { spinner.angle = 0.85; spinner.dir = -1; }
                    if (spinner.angle < -0.85) { spinner.angle = -0.85; spinner.dir = 1; }
                }

                if (state !== 'playing' || paused) { decayFx(); return; }

                // plunger charge
                if (charging && balls.some(b => b.inLane)) {
                    charge = Math.min(1, charge + 0.022);
                }

                if (skillWindow > 0) skillWindow--;
                if (comboUntil > 0 && frame > comboUntil) comboCount = 0;

                // special object movement (ghost wanders, koi pond is still)
                if (tstate.special && T().special.type === 'ghost' && frame > tstate.special.cool) {
                    const sp = tstate.special;
                    sp.x = width * T().special.x + Math.sin(frame * 0.006) * width * T().special.range;
                }

                // AUTO: la AI decide i tasti al posto del giocatore
                if (auto.on) { aiPlunger(); aiFlippers(); }

                // flippers
                updateFlipper(flippers.left, keys.left);
                updateFlipper(flippers.right, keys.right);

                // physics substeps
                for (let s = 0; s < SUBSTEPS; s++) {
                    for (const b of balls) {
                        if (b.inLane) continue;
                        b.vel.y += GRAVITY / SUBSTEPS;
                        b.pos.x += b.vel.x / SUBSTEPS;
                        b.pos.y += b.vel.y / SUBSTEPS;
                    }
                    for (const b of balls) {
                        if (b.inLane) continue;
                        resolveCollisions(b);
                    }
                }

                // trails + stuck detection + re-arm in launcher lane
                for (const b of balls) {
                    if (b.inLane) continue;
                    b.trail.push(b.pos.clone());
                    if (b.trail.length > 9) b.trail.shift();
                    if (b.vel.mag() < 0.6) b.stillFor++; else b.stillFor = 0;
                    if (b.stillFor > 200) { // anti-stuck nudge: spinge SEMPRE verso il centro/flipper
                        b.vel = new Vector((width * 0.5 - b.pos.x) * 0.06, rnd(-7, -4));
                        b.stillFor = 0;
                    }
                    // lancio debole: la palla ricade nella corsia e si riposiziona sul plunger
                    if (b.pos.x > width * 0.90 && b.pos.y > height * 0.84 && b.vel.y >= -0.2 && Math.abs(b.vel.y) < 1.5) {
                        if (globalThis.__pinTrace) globalThis.__pinTrace.push({ ev: 'rearm', y: +b.pos.y.toFixed(0) });
                        b.inLane = true;
                        b.pos = new Vector(width * 0.942, height * 0.86);
                        b.vel = new Vector(0, 0);
                        b.trail.length = 0;
                    }
                }

                handleDrains();

                // targets auto-rise back
                for (const t of targets) {
                    if (!t.up && frame > t.riseAt) { t.up = true; t.flash = 8; }
                }
                // bumper pulses / slings flashes decay
                for (const bp of bumpers) bp.pulse *= 0.88;
                for (const sl of slings) sl.flash = Math.max(0, sl.flash - 1);

                decayFx();
            }

            function decayFx() {
                for (const p of particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life--; }
                particles = particles.filter(p => p.life > 0);
                for (const w of shockwaves) { w.r += w.vr; w.alpha -= 0.055; }
                shockwaves = shockwaves.filter(w => w.alpha > 0);
                for (const f of floats) { f.y -= 0.9; f.life--; }
                floats = floats.filter(f => f.life > 0);
                shakeMag *= 0.86;
                if (shakeMag < 0.2) shakeMag = 0;
                if (star) star.flash = Math.max(0, star.flash - 1);
            }

            function updateFlipper(f, pressed) {
                const target = pressed ? f.activeAngle : f.restAngle;
                const prev = f.angle;
                const diff = target - f.angle;
                f.angle += diff * FLIPPER_SPEED;
                f.angVel = (f.angle - prev);
            }

            /* ============================== AI (AUTO) ============================== */
            // L'AI "capisce" il gioco: carica il plunger con la potenza giusta per il
            // lancio, osserva la palla e attiva il flipper corretto quando sta per
            // cadere nella sua zona. In AUTO le palle perse vengono sempre salvate,
            // quindi la partita non finisce mai (vedi handleDrains).
            function aiPlunger() {
                const lane = balls.find(b => b.inLane);
                if (!lane) { charging = false; return; }
                if (!charging) { charging = true; charge = 0; }
                else if (charge >= auto.target) {
                    charging = false;
                    const p = Math.max(0.15, charge);
                    charge = 0;
                    lane.inLane = false;
                    lane.vel = new Vector(0, -(8.2 + p * 12.6));
                    skillWindow = 360;
                    skillBumperIdx = (Math.random() * bumpers.length) | 0;
                    armSave();
                    SFX.launch(p);
                }
            }

            function aiFlippers() {
                for (const side of ['left', 'right']) {
                    const f = side === 'left' ? flippers.left : flippers.right;
                    const tipX = f.pivot.x + Math.cos(f.angle) * f.length;
                    const tipY = f.pivot.y + Math.sin(f.angle) * f.length;
                    let act = false;
                    for (const b of balls) {
                        if (b.inLane) continue;
                        // considera solo palle sopra la zona dei flipper, dal lato giusto
                        if (b.pos.y < flipperY() - 170) continue;
                        if (side === 'left' ? b.pos.x > width * 0.5 : b.pos.x < width * 0.5) continue;
                        const d = b.pos.dist(new Vector(tipX, tipY));
                        // attiva quando la palla scende verso di lui o è già vicina
                        if (d < 190 && (b.vel.y > 0.4 || d < 95)) { act = true; break; }
                    }
                    keys[side] = act;
                }
            }

            function setAuto(on) {
                auto.on = !!on;
                document.getElementById('autoBtn').classList.toggle('on', auto.on);
                if (auto.on && state !== 'playing') {
                    startGame(); // AUTO da menu o da game over: si parte subito
                }
            }

            function resolveCollisions(b) {
                // Walls
                for (const w of walls) {
                    collideSegmentBall(b, w.p1, w.p2, { oneWay: w.oneWay, rest: w.soft ? 0.76 : WALL_REST, tag: w.tag });
                }

                // Bumpers
                bumpers.forEach((bp, bi) => {
                    const n = collideCircleBall(b, bp.pos, bp.radius + bp.pulse * bp.base * 0.25, 0.4);
                    if (n) {
                        // pop bumper: strong radial kick
                        b.vel = b.vel.add(n.mult(6.8)).clampLen(MAX_SPEED);
                        bp.pulse = 1;
                        bumperHit(bp, bi);
                    }
                });

                // Orb / star target (per-tavolo: SKILL STAR / MANA ORB / MOON / PELLET)
                {
                    const n = collideCircleBall(b, star.pos, star.r, 0.5);
                    if (n) {
                        b.vel = b.vel.add(n.mult(4.5));
                        star.flash = 10;
                        const pts = star.points * mult();
                        addScore(pts);
                        floatText('+' + formatScore(pts), star.pos.x, star.pos.y - 14, star.color);
                        SFX.target();
                        sparks(star.pos.x, star.pos.y, C.gold, 14, 6);
                        // trigger per-tavolo: FIREBALL / MOONLIT / MEGA PELLET
                        const tab = T();
                        if (tab.star.trigger > 0) {
                            tstate.starHits++;
                            if (tstate.starHits >= tab.star.trigger) {
                                tstate.starHits = 0;
                                const jp = tab.star.jackpot * mult();
                                addScore(jp);
                                floatText(tab.star.jackpotName + ' +' + formatScore(jp), width * 0.5, height * 0.28, C.gold, true);
                                SFX.jackpot();
                                ledFlash(C.gold, 90);
                                shockwave(star.pos.x, star.pos.y, C.gold, width * 0.34);
                                advanceMult();
                                spawnMultiball('MULTIBALL!');
                            }
                        }
                    }
                }

                // Drop targets (NEON bank)
                for (const t of targets) {
                    if (!t.up) continue;
                    const n = collideCircleBall(b, t.pos, t.r, 0.4);
                    if (n) {
                        b.vel = b.vel.add(n.mult(3.2));
                        t.up = false;
                        t.riseAt = frame + 620;
                        t.flash = 10;
                        const litIdx = targets.filter(x => !x.up).length;
                        const pts = 500 * litIdx * mult();
                        addScore(pts);
                        floatText(t.letter + ' +' + formatScore(pts), t.pos.x, t.pos.y - 16, C.green);
                        SFX.target();
                        sparks(t.pos.x, t.pos.y, C.green, 12, 5);
                        if (targets.every(x => !x.up)) {
                            // BANK COMPLETE -> JACKPOT + MULTIBALL (nome per-tavolo)
                            addScore(25000 * mult());
                            floatText(T().bankName + ' +' + formatScore(25000 * mult()), width * 0.5, height * 0.4, C.magenta, true);
                            SFX.jackpot();
                            ledFlash(C.magenta, 90);
                            shakeMag = Math.max(shakeMag, 9);
                            shockwave(width * 0.43, height * 0.47, C.magenta, width * 0.4);
                            advanceMult();
                            targets.forEach(x => { x.riseAt = frame + 90; x.lit = true; setTimeout(() => { x.lit = false; }, 2600); });
                            spawnMultiball('MULTIBALL!');
                        }
                    }
                }

                // Slingshots
                for (const sl of slings) {
                    const seg = sl.p2.sub(sl.p1), u = seg.norm();
                    const toB = b.pos.sub(sl.p1);
                    const proj = toB.dot(u);
                    if (proj < 0 || proj > seg.mag()) continue;
                    const closest = sl.p1.add(u.mult(proj));
                    if (b.pos.dist(closest) < b.radius + 2) {
                        const n = b.pos.sub(closest).norm();
                        if (b.vel.dot(n) < 0) {
                            b.vel = b.vel.sub(n.mult(b.vel.dot(n) * 1.6)).add(n.mult(4.6)).clampLen(MAX_SPEED);
                            b.pos = closest.add(n.mult(b.radius + 2.5));
                            sl.flash = 9;
                            addScore(75 * mult());
                            floatText('+75', closest.x, closest.y - 10, C.red);
                            SFX.sling();
                            sparks(closest.x, closest.y, C.red, 8, 4);
                            shakeMag = Math.max(shakeMag, 2.5);
                        }
                    }
                }

                // Portals (per-tavolo: assenti su ARCADE)
                if (portals) for (const [from, to] of [[portals.entry, portals.exit], [portals.exit, portals.entry]]) {
                    if (frame < from.cool) continue;
                    if (b.pos.dist(from.pos) < from.r - b.radius * 0.2) {
                        const exitDir = new Vector(rnd(-1.6, 1.6), rnd(-0.5, 2.2)).norm();
                        sparks(from.pos.x, from.pos.y, from.color, 16, 5);
                        b.pos = to.pos.add(exitDir.mult(to.r + b.radius + 2));
                        b.vel = exitDir.mult(Math.max(5, b.vel.mag()));
                        from.cool = frame + 55;
                        to.cool = frame + 55;
                        addScore(500 * mult());
                        floatText('WARP +500', to.pos.x, to.pos.y - 16, from.color);
                        SFX.warp();
                        sparks(to.pos.x, to.pos.y, to.color, 16, 5);
                        shockwave(to.pos.x, to.pos.y, to.color, width * 0.14);
                    }
                }

                // Spinner arm (rotating wiper)
                {
                    const tipDir = new Vector(Math.cos(spinner.angle), Math.sin(spinner.angle));
                    const p2 = spinner.pivot.add(tipDir.mult(spinner.length));
                    const hit = collideSegmentBall(b, spinner.pivot, p2, { rest: 0.85, omega: spinner.dir * spinner.speed, pad: 3 });
                    if (hit) {
                        addScore(100 * mult());
                        SFX.spinner();
                        sparks((spinner.pivot.x + p2.x) / 2, (spinner.pivot.y + p2.y) / 2, C.purple, 6, 4);
                        spinner.flash = 6;
                    }
                    if (spinner.flash > 0) spinner.flash--;
                }

                // Special object per-tavolo (GHOST / KOI POND)
                if (tstate.special) {
                    const sp = tstate.special;
                    const spec = T().special;
                    if (spec.type === 'ghost') {
                        if (frame > sp.cool) {
                            const n = collideCircleBall(b, new Vector(sp.x, sp.y), sp.r, 0.4);
                            if (n) {
                                sp.cool = frame + 520; sp.flash = 14;
                                const pts = spec.bonus * mult();
                                addScore(pts);
                                floatText(spec.name + ' +' + formatScore(pts), sp.x, sp.y - sp.r - 12, C.gold, true);
                                SFX.jackpot();
                                sparks(sp.x, sp.y, C.red, 18, 7);
                                shockwave(sp.x, sp.y, C.red, width * 0.24);
                                ledFlash(C.red, 60);
                            }
                        }
                    } else if (spec.type === 'koi') {
                        if (frame > sp.cool) {
                            const n = collideCircleBall(b, new Vector(sp.x, sp.y), sp.r, 0.75);
                            if (n) {
                                sp.cool = frame + 70;
                                sp.hits++;
                                if (sp.hits >= 3) {
                                    sp.hits = 0;
                                    const jp = spec.jackpot * mult();
                                    addScore(jp);
                                    floatText(spec.jackpotName + ' +' + formatScore(jp), sp.x, sp.y - sp.r - 14, C.cyan, true);
                                    SFX.multiball();
                                    ledFlash(C.cyan, 70);
                                    shockwave(sp.x, sp.y, C.cyan, width * 0.28);
                                    advanceMult();
                                } else {
                                    const pts = spec.bonus * mult();
                                    addScore(pts);
                                    floatText('PLOP +' + formatScore(pts), sp.x, sp.y - sp.r - 10, C.cyan);
                                    SFX.target();
                                    sparks(sp.x, sp.y, C.cyan, 8, 4);
                                }
                            }
                        }
                    }
                }

                // Flippers
                flipperCollision(b, flippers.left);
                flipperCollision(b, flippers.right);
            }

            function bumperHit(bp, bi) {
                // skill shot: il bumper lampeggiante al momento del lancio
                if (skillWindow > 0 && bi === skillBumperIdx) {
                    skillWindow = 0;
                    const pts = 10000 * mult();
                    addScore(pts);
                    floatText('SKILL SHOT +' + formatScore(pts), bp.pos.x, bp.pos.y - 26, C.gold, true);
                    SFX.skillshot();
                    advanceMult();
                    ledFlash(C.gold, 80);
                    shockwave(bp.pos.x, bp.pos.y, C.gold, width * 0.26);
                }
                // combo
                comboCount = Math.min(comboCount + 1, 5);
                comboUntil = frame + 120;
                const rageOn = frame < tstate.rageUntil;
                const pts = bp.score * comboCount * mult() * (rageOn ? 2 : 1);
                addScore(pts);
                if (comboCount >= 2) floatText('COMBO \u00d7' + comboCount + '  +' + formatScore(pts), bp.pos.x, bp.pos.y - 18, comboCount >= 4 ? C.gold : C.cyan, comboCount >= 4);
                else floatText('+' + formatScore(pts), bp.pos.x, bp.pos.y - 14, C.cyan);
                SFX.bumper(comboCount);
                sparks(bp.pos.x, bp.pos.y, bp.color, 10, 5);
                shockwave(bp.pos.x, bp.pos.y, bp.color, bp.radius * 3);
                shakeMag = Math.max(shakeMag, comboCount * 0.8);

                // rage bonus per-tavolo: POTION MADNESS / FESTIVAL / ELECTRO (bumper doppi)
                if (T().rageCount > 0 && frame > tstate.rageUntil) {
                    tstate.rageHits++;
                    if (tstate.rageHits >= T().rageCount) {
                        tstate.rageHits = 0;
                        tstate.rageUntil = frame + 320;
                        addScore(5000 * mult());
                        floatText(T().rageName + ' \u00d72!', width * 0.5, height * 0.3, C.gold, true);
                        SFX.multiball();
                        ledFlash(C.gold, 60);
                        shockwave(bp.pos.x, bp.pos.y, C.gold, width * 0.3);
                    }
                }

                // jackpot ladder
                if (jackpotLit) {
                    jackpotLit = false;
                    const jp = 20000 * mult();
                    addScore(jp);
                    floatText('BUMPER JACKPOT +' + formatScore(jp), width * 0.47, height * 0.25, C.gold, true);
                    SFX.jackpot();
                    ledFlash(C.gold, 90);
                    shockwave(bp.pos.x, bp.pos.y, C.gold, width * 0.3);
                    shakeMag = Math.max(shakeMag, 9);
                    bumperHits = 0;
                } else {
                    bumperHits++;
                    if (bumperHits >= 12) {
                        jackpotLit = true;
                        floatText('BUMPER JACKPOT LIT!', width * 0.47, height * 0.25, C.gold, true);
                        ledFlash(C.gold, 50);
                    }
                }
            }

            function flipperCollision(b, f) {
                const tip = new Vector(
                    f.pivot.x + Math.cos(f.angle) * f.length,
                    f.pivot.y + Math.sin(f.angle) * f.length
                );
                const hit = collideSegmentBall(b, f.pivot, tip, { rest: 0.5, omega: f.angVel, pad: 5 });
                if (hit) {
                    // extra punch proportional to snap speed while pressed
                    const snap = Math.abs(f.angVel);
                    if (snap > 0.06) {
                        const nrm = b.pos.sub(f.pivot).norm();
                        b.vel = b.vel.add(nrm.mult(snap * 14)).clampLen(MAX_SPEED);
                    }
                    SFX.flipper();
                }
            }

            function handleDrains() {
                for (let i = balls.length - 1; i >= 0; i--) {
                    const b = balls[i];
                    if (b.inLane) continue;
                    if (b.pos.y > height + 40) {
                        if (globalThis.__pinTrace) globalThis.__pinTrace.push({ ev: 'drain', x: +b.pos.x.toFixed(0), y: +b.pos.y.toFixed(0), livesLeft: lives });
                        balls.splice(i, 1);
                        const savedNow = skillSaveActive();
                        if (savedNow) {
                            // ball save: reinsert into play immediately
                            if (balls.length === 0) {
                                resetBallToLane();
                                armSave();
                            } else {
                                spawnFromPortal();
                            }
                            floatText('BALL SAVED', width * 0.5, height * 0.55, C.green, true);
                            SFX.saved();
                            ledFlash(C.green, 50);
                        } else if (balls.length === 0) {
                            if (auto.on) {
                                // AI: la palla non si perde mai — save automatico
                                floatText('AI SAVE', width * 0.5, height * 0.55, C.green, true);
                                SFX.saved();
                                ledFlash(C.green, 50);
                                resetBallToLane();
                            } else {
                                // real ball loss
                                lives--;
                                multIdx = 0;
                                comboCount = 0;
                                updateHUD();
                                if (lives <= 0) { gameOver(); return; }
                                floatText('BALL LOST', width * 0.5, height * 0.55, C.red, true);
                                resetBallToLane();
                            }
                        }
                    }
                }
            }

            let saveUntil = 0;
            function armSave() { saveUntil = frame + 480; }
            function skillSaveActive() { return frame < saveUntil; }

            /* ============================== DRAW ============================== */
            function rebuildBackground() {
                bgCanvas = document.createElement('canvas');
                bgCanvas.width = Math.ceil(width * dpr);
                bgCanvas.height = Math.ceil(height * dpr);
                bgCtx = bgCanvas.getContext('2d');
                bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

                const pal = T().palette;
                const g = bgCtx.createLinearGradient(0, 0, 0, height);
                g.addColorStop(0, pal.bg[0]);
                g.addColorStop(0.5, pal.bg[1]);
                g.addColorStop(1, pal.bg[2]);
                bgCtx.fillStyle = g;
                bgCtx.fillRect(0, 0, width, height);

                // nebula blooms (per-tavolo)
                const neb = (x, y, rr, col) => {
                    const ng = bgCtx.createRadialGradient(x, y, 0, x, y, rr);
                    ng.addColorStop(0, col);
                    ng.addColorStop(1, 'rgba(0,0,0,0)');
                    bgCtx.fillStyle = ng;
                    bgCtx.fillRect(0, 0, width, height);
                };
                pal.neb.forEach(n => neb(width * n[1], height * n[2], width * n[3], n[0]));

                // faint perspective grid on lower third
                bgCtx.strokeStyle = pal.grid;
                bgCtx.lineWidth = 1;
                for (let i = 0; i <= 8; i++) {
                    const yy = height * 0.68 + i * i * 1.4;
                    bgCtx.beginPath(); bgCtx.moveTo(0, yy); bgCtx.lineTo(width, yy); bgCtx.stroke();
                }
            }

            function drawBackground(t) {
                ctx.drawImage(bgCanvas, 0, 0, width, height);

                // drifting stars (3 depths)
                if (!drawBackground.stars) {
                    drawBackground.stars = [];
                    for (let i = 0; i < 70; i++) {
                        drawBackground.stars.push({ x: Math.random(), y: Math.random(), s: rnd(0.5, 2.1), ph: rnd(0, 6.3), sp: rnd(0.0004, 0.0016) });
                    }
                }
                for (const st of drawBackground.stars) {
                    st.y += st.sp; if (st.y > 1) st.y -= 1;
                    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.002 + st.ph));
                    ctx.globalAlpha = tw * 0.8;
                    ctx.fillStyle = st.s > 1.6 ? '#cfe9ff' : '#8fa8c9';
                    ctx.fillRect(st.x * width, st.y * height, st.s, st.s);
                }
                ctx.globalAlpha = 1;
            }

            function neonLine(p1, p2, color, coreWidth, glowWidth) {
                ctx.lineCap = 'round';
                ctx.shadowBlur = 12;
                ctx.shadowColor = color;
                ctx.strokeStyle = color;
                ctx.lineWidth = glowWidth || 5;
                ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
                ctx.shadowBlur = 0;
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = Math.max(1, (coreWidth || 2));
                ctx.globalAlpha = 0.85;
                ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
                ctx.globalAlpha = 1;
            }

            function drawWalls() {
                const wallCol = T().palette.wall;
                for (const w of walls) {
                    neonLine(w.p1, w.p2, w.color || wallCol, 1.6, w.oneWay ? 2.5 : 4);
                }
            }

            function ledModeInfo() {
                if (frame < ledFlashUntil) return { mode: 'flash', color: ledFlashColor };
                const danger = state === 'playing' && balls.some(b => !b.inLane && b.pos.y > flipperY() - 14);
                if (danger) return { mode: 'alarm' };
                if (state !== 'playing') return { mode: 'rainbow' };
                return { mode: 'chase' };
            }

            function drawLEDs(t) {
                const info = ledModeInfo();
                for (const d of leds) {
                    let col = null;
                    if (info.mode === 'flash') col = info.color;
                    else if (info.mode === 'alarm') col = (Math.floor(t / 90) % 2 === d.i % 2) ? C.red : 'rgba(255,77,94,0.14)';
                    else if (info.mode === 'rainbow') {
                        const hue = (t * 0.06 + d.i * 14) % 360;
                        col = 'hsl(' + hue + ',100%,60%)';
                    } else {
                        const hot = ((d.i - Math.floor(t * 0.02)) % 9 + 9) % 9 < 2;
                        col = hot ? C.cyan : 'rgba(0,229,255,0.13)';
                    }
                    ctx.fillStyle = col;
                    if (col[0] !== 'r' || col.indexOf('rgba') !== 0) { ctx.shadowBlur = 7; ctx.shadowColor = col; }
                    ctx.beginPath();
                    ctx.arc(d.x, d.y, Math.max(1.6, width * 0.005), 0, Math.PI * 2);
                    ctx.fill();
                    ctx.shadowBlur = 0;
                }
                if (state === 'playing' && balls.some(b => b.inLane) && !charging && !auto.on) {
                    const pulse = 0.5 + 0.5 * Math.sin(frame * 0.14);
                    ctx.save();
                    ctx.globalAlpha = 0.45 + 0.45 * pulse;
                    ctx.fillStyle = C.cyan;
                    ctx.textAlign = 'center';
                    ctx.font = '800 ' + Math.max(10, width * 0.032) + 'px Orbitron, monospace';
                    ctx.fillText('▲', lx, top - 8 - pulse * 4);
                    ctx.restore();
                }
            }

            function drawInserts() {
                // lettere della bank sopra i drop targets (NEON / RUNE / PETAL / PAC)
                const accent = T().palette.accent;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                for (let i = 0; i < targets.length; i++) {
                    const t = targets[i];
                    const x = t.pos.x, y = t.pos.y - t.r - height * 0.028;
                    const size = Math.max(11, width * 0.052);
                    ctx.font = '900 ' + size + 'px Orbitron, monospace';
                    if (t.lit || !t.up) {
                        ctx.shadowBlur = 14;
                        ctx.shadowColor = accent;
                        ctx.fillStyle = t.lit ? C.gold : '#ffd6f4';
                    } else {
                        ctx.shadowBlur = 0;
                        ctx.fillStyle = 'rgba(255,255,255,0.16)';
                    }
                    ctx.fillText(t.letter, x, y);
                    ctx.shadowBlur = 0;
                }
            }

            function drawTargets() {
                for (const t of targets) {
                    if (!t.up) continue;
                    const wSeg = t.r * 2.1, hSeg = t.r * 0.9;
                    const x = t.pos.x, y = t.pos.y;
                    ctx.save();
                    ctx.translate(x, y);
                    ctx.shadowBlur = 10;
                    ctx.shadowColor = C.green;
                    ctx.fillStyle = t.flash > 0 ? '#ffffff' : C.green;
                    roundRect(-wSeg / 2, -hSeg / 2, wSeg, hSeg, hSeg / 2);
                    ctx.fill();
                    ctx.shadowBlur = 0;
                    ctx.fillStyle = 'rgba(255,255,255,0.75)';
                    roundRect(-wSeg / 2 + 2, -hSeg / 2 + 2, wSeg - 4, 2.4, 1.2);
                    ctx.fill();
                    ctx.restore();
                    if (t.flash > 0) t.flash--;
                }
            }

            function roundRect(x, y, w, h, r) {
                ctx.beginPath();
                ctx.moveTo(x + r, y);
                ctx.arcTo(x + w, y, x + w, y + h, r);
                ctx.arcTo(x + w, y + h, x, y + h, r);
                ctx.arcTo(x, y + h, x, y, r);
                ctx.arcTo(x, y, x + w, y, r);
                ctx.closePath();
            }

            function drawBumpers(t) {
                for (let bIdx = 0; bIdx < bumpers.length; bIdx++) {
                    const bp = bumpers[bIdx];
                    const isSkill = skillWindow > 0 && state === 'playing' && bIdx === skillBumperIdx;
                    const rr = bp.radius * (1 + bp.pulse * 0.22);
                    // outer ring glow
                    ctx.shadowBlur = (16 + bp.pulse * 22) + (isSkill ? 14 : 0);
                    ctx.shadowColor = isSkill ? C.gold : bp.color;
                    ctx.strokeStyle = isSkill ? C.gold : bp.color;
                    ctx.lineWidth = 2.4;
                    ctx.beginPath(); ctx.arc(bp.pos.x, bp.pos.y, rr, 0, Math.PI * 2); ctx.stroke();
                    if (isSkill) {
                        // anello tratteggiato rotante
                        ctx.setLineDash([7, 6]);
                        ctx.lineDashOffset = -t * 0.03;
                        ctx.strokeStyle = '#fff';
                        ctx.lineWidth = 2;
                        ctx.beginPath(); ctx.arc(bp.pos.x, bp.pos.y, rr + 8, 0, Math.PI * 2); ctx.stroke();
                        ctx.setLineDash([]);
                        ctx.lineDashOffset = 0;
                    }
                    // body
                    const grad = ctx.createRadialGradient(bp.pos.x - rr * 0.3, bp.pos.y - rr * 0.35, rr * 0.1, bp.pos.x, bp.pos.y, rr);
                    if (jackpotLit) {
                        grad.addColorStop(0, '#fff6dd');
                        grad.addColorStop(0.55, C.gold);
                        grad.addColorStop(1, '#7a5a10');
                    } else {
                        grad.addColorStop(0, bp.color);
                        grad.addColorStop(0.55, shade(bp.color, -0.45));
                        grad.addColorStop(1, '#0c0a1e');
                    }
                    ctx.fillStyle = grad;
                    ctx.beginPath(); ctx.arc(bp.pos.x, bp.pos.y, rr * 0.86, 0, Math.PI * 2); ctx.fill();
                    // pulsing halo ring
                    const ph = (t * 0.003 + bp.pos.x * 0.01) % 1;
                    ctx.globalAlpha = (1 - ph) * 0.5;
                    ctx.strokeStyle = jackpotLit ? C.gold : bp.color;
                    ctx.lineWidth = 1.6;
                    ctx.beginPath(); ctx.arc(bp.pos.x, bp.pos.y, rr * (0.9 + ph * 0.5), 0, Math.PI * 2); ctx.stroke();
                    ctx.globalAlpha = 1;
                    // cap dot
                    ctx.shadowBlur = 0;
                    ctx.fillStyle = bp.pulse > 0.4 ? '#ffffff' : 'rgba(255,255,255,0.55)';
                    ctx.beginPath(); ctx.arc(bp.pos.x, bp.pos.y, rr * 0.16, 0, Math.PI * 2); ctx.fill();
                    if (bp.pulse > 0.02) bp.pulse *= 0.94;
                }
            }

            function shade(hex, amt) {
                const m = hex.match(/\w\w/g).map(h => parseInt(h, 16));
                const f = 1 + amt;
                return 'rgb(' + m.map(v => Math.max(0, Math.min(255, Math.round(v * f)))).join(',') + ')';
            }

            function drawStar(t) {
                const s = star;
                const isSkill = skillWindow > 0 && state === 'playing';
                const pulse = isSkill ? 1 + 0.18 * Math.sin(t * 0.02) : 1;
                const col = isSkill ? C.gold : (s.color || C.cyan);
                ctx.save();
                ctx.translate(s.pos.x, s.pos.y);
                ctx.rotate(t * 0.0012);
                ctx.shadowBlur = isSkill ? 20 : 10;
                ctx.shadowColor = col;
                ctx.strokeStyle = col;
                ctx.lineWidth = 2;
                ctx.fillStyle = s.flash > 0 ? '#ffffff' : 'rgba(255,255,255,0.10)';
                starPath(s.r * pulse);
                ctx.fill(); ctx.stroke();
                if (isSkill) {
                    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 0.02);
                    ctx.strokeStyle = '#fff';
                    starPath(s.r * pulse * 0.55);
                    ctx.stroke();
                    ctx.globalAlpha = 1;
                }
                ctx.restore();
                ctx.shadowBlur = 0;

                // progress dots del trigger per-tavolo (FIREBALL / MOONLIT / MEGA PELLET)
                const tab = T();
                if (tab.star.trigger > 0) {
                    for (let i = 0; i < tab.star.trigger; i++) {
                        const a = -Math.PI / 2 + (i - (tab.star.trigger - 1) / 2) * 0.55;
                        const px = s.pos.x + Math.cos(a) * (s.r * 1.8);
                        const py = s.pos.y + Math.sin(a) * (s.r * 1.8) - 14;
                        ctx.beginPath();
                        ctx.arc(px, py, 2.6, 0, Math.PI * 2);
                        ctx.fillStyle = i < tstate.starHits ? C.gold : 'rgba(255,255,255,0.18)';
                        ctx.fill();
                    }
                }
            }

            function starPath(rr) {
                ctx.beginPath();
                for (let i = 0; i < 10; i++) {
                    const ang = -Math.PI / 2 + i * Math.PI / 5;
                    const rad = i % 2 === 0 ? rr : rr * 0.45;
                    const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
                    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                }
                ctx.closePath();
            }

            function drawPortals(t) {
                if (!portals) return;
                const spin = t * 0.004;
                [[portals.entry, 1], [portals.exit, -1]].forEach(([p, dirn]) => {
                    ctx.save();
                    ctx.translate(p.pos.x, p.pos.y);
                    ctx.rotate(dirn * spin);
                    ctx.shadowBlur = 14;
                    ctx.shadowColor = p.color;
                    ctx.strokeStyle = p.color;
                    ctx.lineWidth = 2;
                    ctx.setLineDash([6, 5]);
                    ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.stroke();
                    ctx.setLineDash([]);
                    ctx.rotate(-dirn * spin * 2.4);
                    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
                    ctx.lineWidth = 1.2;
                    ctx.setLineDash([3, 7]);
                    ctx.beginPath(); ctx.arc(0, 0, p.r * 0.62, 0, Math.PI * 2); ctx.stroke();
                    ctx.setLineDash([]);
                    // swirl core
                    ctx.shadowBlur = 0;
                    const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, p.r * 0.55);
                    gg.addColorStop(0, p.color);
                    gg.addColorStop(1, 'rgba(0,0,0,0)');
                    ctx.globalAlpha = 0.5;
                    ctx.fillStyle = gg;
                    ctx.beginPath(); ctx.arc(0, 0, p.r * 0.55, 0, Math.PI * 2); ctx.fill();
                    ctx.globalAlpha = 1;
                    ctx.restore();
                });
            }

            function drawSpinner() {
                const tip = new Vector(
                    spinner.pivot.x + Math.cos(spinner.angle) * spinner.length,
                    spinner.pivot.y + Math.sin(spinner.angle) * spinner.length
                );
                const tail = new Vector(
                    spinner.pivot.x - Math.cos(spinner.angle) * spinner.length * 0.25,
                    spinner.pivot.y - Math.sin(spinner.angle) * spinner.length * 0.25
                );
                neonLine(tail, tip, spinner.flash > 0 ? '#ffffff' : (spinner.color || C.purple), 2, 5);
                ctx.shadowBlur = 8;
                ctx.shadowColor = spinner.color || C.purple;
                ctx.fillStyle = '#221540';
                ctx.beginPath(); ctx.arc(spinner.pivot.x, spinner.pivot.y, 4.5, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = spinner.color || C.purple;
                ctx.lineWidth = 1.6;
                ctx.stroke();
                ctx.shadowBlur = 0;
            }

            function drawSlings() {
                for (const sl of slings) {
                    neonLine(sl.p1, sl.p2, sl.flash > 0 ? '#ffffff' : C.red, 1.6, 4);
                    if (sl.flash > 0) sl.flash--;
                }
            }

            function drawFlippers() {
                const flipperCol = T().palette.flipper;
                [flippers.left, flippers.right].forEach(f => {
                    const tip = new Vector(
                        f.pivot.x + Math.cos(f.angle) * f.length,
                        f.pivot.y + Math.sin(f.angle) * f.length
                    );
                    // body
                    ctx.lineCap = 'round';
                    ctx.shadowBlur = 12;
                    ctx.shadowColor = flipperCol;
                    ctx.strokeStyle = flipperCol;
                    ctx.lineWidth = 11;
                    ctx.beginPath(); ctx.moveTo(f.pivot.x, f.pivot.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
                    ctx.shadowBlur = 0;
                    ctx.strokeStyle = '#ffe3f8';
                    ctx.lineWidth = 3.5;
                    ctx.globalAlpha = 0.9;
                    ctx.beginPath(); ctx.moveTo(f.pivot.x, f.pivot.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
                    ctx.globalAlpha = 1;
                    // pivot cap
                    ctx.fillStyle = '#1b1230';
                    ctx.beginPath(); ctx.arc(f.pivot.x, f.pivot.y, 5.5, 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = flipperCol;
                    ctx.lineWidth = 1.6;
                    ctx.stroke();
                });
            }

            function drawPlunger() {
                // lane housing + charge bar
                const lx = width * 0.942;
                const top = height * 0.9, bot = height * 0.985;
                ctx.fillStyle = 'rgba(255,77,94,0.12)';
                roundRect(lx - width * 0.045, top, width * 0.09, bot - top, 6);
                ctx.fill();
                const segs = 8;
                const filled = Math.round(charge * segs);
                for (let i = 0; i < segs; i++) {
                    const sy = bot - (i + 1) * ((bot - top) / segs) + 1.5;
                    const on = i < filled;
                    const col = i < segs * 0.4 ? C.green : (i < segs * 0.75 ? C.gold : C.red);
                    ctx.fillStyle = on ? col : 'rgba(255,255,255,0.08)';
                    if (on) { ctx.shadowBlur = 8; ctx.shadowColor = col; }
                    roundRect(lx - width * 0.036, sy, width * 0.072, (bot - top) / segs - 3, 2.5);
                    ctx.fill();
                    ctx.shadowBlur = 0;
                }
                if (state === 'playing' && balls.some(b => b.inLane) && !charging && !auto.on) {
                    const pulse = 0.5 + 0.5 * Math.sin(frame * 0.14);
                    ctx.save();
                    ctx.globalAlpha = 0.45 + 0.45 * pulse;
                    ctx.fillStyle = C.cyan;
                    ctx.textAlign = 'center';
                    ctx.font = '800 ' + Math.max(10, width * 0.032) + 'px Orbitron, monospace';
                    ctx.fillText('▲', lx, top - 8 - pulse * 4);
                    ctx.restore();
                }
            }

            function drawBallSaveLed() {
                if (!(skillSaveActive() && state === 'playing')) return;
                const blink = Math.floor(frame / 14) % 2 === 0;
                if (!blink) return;
                const x = width * 0.5, y = height * 0.985;
                ctx.font = '700 ' + Math.max(10, width * 0.032) + 'px Orbitron, monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.shadowBlur = 12;
                ctx.shadowColor = C.green;
                ctx.fillStyle = C.green;
                ctx.fillText('BALL SAVE', x, y - 6);
                ctx.shadowBlur = 0;
            }

            function drawMultLadder() {
                const x = width * 0.055;
                const startY = height * 0.56;
                ctx.textAlign = 'right';
                for (let i = 1; i < MULT_STEPS.length; i++) {
                    const y = startY - i * height * 0.035;
                    const on = multIdx >= i;
                    ctx.font = '700 ' + Math.max(9, width * 0.026) + 'px Orbitron, monospace';
                    ctx.fillStyle = on ? C.gold : 'rgba(255,209,102,0.18)';
                    if (on) { ctx.shadowBlur = 9; ctx.shadowColor = C.gold; }
                    ctx.fillText('\u00d7' + MULT_STEPS[i], x, y);
                    ctx.shadowBlur = 0;
                    // chevron tick
                    ctx.strokeStyle = on ? C.gold : 'rgba(255,209,102,0.25)';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(x + width * 0.012, y - 3);
                    ctx.lineTo(x + width * 0.024, y);
                    ctx.lineTo(x + width * 0.012, y + 3);
                    ctx.stroke();
                }
            }

            function drawBalls() {
                for (const b of balls) {
                    // trail (additive)
                    if (!b.inLane) {
                        const trailCol = T().palette.trail;
                        ctx.globalCompositeOperation = 'lighter';
                        for (let i = 0; i < b.trail.length; i++) {
                            const a = (i + 1) / b.trail.length;
                            ctx.globalAlpha = a * 0.28;
                            ctx.fillStyle = trailCol;
                            ctx.beginPath();
                            ctx.arc(b.trail[i].x, b.trail[i].y, b.radius * a * 0.85, 0, Math.PI * 2);
                            ctx.fill();
                        }
                        ctx.globalAlpha = 1;
                        ctx.globalCompositeOperation = 'source-over';
                    }
                    // chrome ball
                    const g = ctx.createRadialGradient(b.pos.x - b.radius * 0.35, b.pos.y - b.radius * 0.4, b.radius * 0.15, b.pos.x, b.pos.y, b.radius);
                    g.addColorStop(0, '#ffffff');
                    g.addColorStop(0.45, '#cfd8ea');
                    g.addColorStop(0.8, '#6d7b96');
                    g.addColorStop(1, '#39435c');
                    ctx.shadowBlur = 9;
                    ctx.shadowColor = 'rgba(0,229,255,0.55)';
                    ctx.fillStyle = g;
                    ctx.beginPath(); ctx.arc(b.pos.x, b.pos.y, b.radius, 0, Math.PI * 2); ctx.fill();
                    ctx.shadowBlur = 0;
                    ctx.fillStyle = 'rgba(255,255,255,0.95)';
                    ctx.beginPath(); ctx.arc(b.pos.x - b.radius * 0.35, b.pos.y - b.radius * 0.4, b.radius * 0.24, 0, Math.PI * 2); ctx.fill();
                }
            }

            function drawParticles() {
                ctx.globalCompositeOperation = 'lighter';
                for (const p of particles) {
                    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
                    ctx.fillStyle = p.color;
                    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
                }
                for (const w of shockwaves) {
                    ctx.globalAlpha = Math.max(0, w.alpha) * 0.7;
                    ctx.strokeStyle = w.color;
                    ctx.lineWidth = 2.4;
                    ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.stroke();
                }
                ctx.globalAlpha = 1;
                ctx.globalCompositeOperation = 'source-over';
                // floating texts
                ctx.textAlign = 'center';
                for (const f of floats) {
                    const a = Math.min(1, f.life / 22);
                    ctx.globalAlpha = a;
                    ctx.font = (f.big ? '800 ' + Math.max(14, width * 0.052) + 'px' : '700 ' + Math.max(10, width * 0.034) + 'px') + ' Orbitron, monospace';
                    ctx.shadowBlur = f.big ? 16 : 8;
                    ctx.shadowColor = f.color;
                    ctx.fillStyle = f.color;
                    ctx.fillText(f.txt, f.x, f.y);
                    ctx.shadowBlur = 0;
                }
                ctx.globalAlpha = 1;
            }

            function drawSpecial(t) {
                if (!tstate.special) return;
                const sp = tstate.special;
                const spec = T().special;
                if (spec.type === 'ghost') {
                    const ready = frame > sp.cool;
                    const x = sp.x, y = sp.y, rr = sp.r;
                    ctx.save();
                    ctx.globalAlpha = ready ? 1 : 0.35;
                    ctx.shadowBlur = ready ? 18 : 6;
                    ctx.shadowColor = ready ? C.gold : C.red;
                    ctx.fillStyle = ready ? 'rgba(255,77,94,0.85)' : 'rgba(255,77,94,0.35)';
                    ctx.beginPath();
                    ctx.arc(x, y - rr * 0.15, rr * 0.85, 0, Math.PI);
                    for (let i = 0; i < 4; i++) {
                        const wx = x - rr * 0.85 + (i * 2 + 1) * rr * 0.425;
                        const wy = y - rr * 0.15;
                        ctx.lineTo(wx, y + rr * 0.4 - Math.abs(Math.sin(i * 1.7)) * rr * 0.35);
                    }
                    ctx.closePath();
                    ctx.fill();
                    ctx.shadowBlur = 0;
                    ctx.fillStyle = '#fff';
                    ctx.beginPath(); ctx.arc(x - rr * 0.32, y - rr * 0.32, rr * 0.16, 0, Math.PI * 2); ctx.fill();
                    ctx.beginPath(); ctx.arc(x + rr * 0.32, y - rr * 0.32, rr * 0.16, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#1a0a12';
                    ctx.beginPath(); ctx.arc(x - rr * 0.32, y - rr * 0.30, rr * 0.07, 0, Math.PI * 2); ctx.fill();
                    ctx.beginPath(); ctx.arc(x + rr * 0.32, y - rr * 0.30, rr * 0.07, 0, Math.PI * 2); ctx.fill();
                    ctx.restore();
                    ctx.textAlign = 'center';
                    ctx.font = '700 ' + Math.max(8, width * 0.026) + 'px Orbitron, monospace';
                    ctx.fillStyle = ready ? C.gold : 'rgba(255,255,255,0.35)';
                    ctx.fillText(ready ? spec.name : 'ESCAPED...', x, y + rr + 14);
                } else if (spec.type === 'koi') {
                    const x = sp.x, y = sp.y, rr = sp.r;
                    ctx.save();
                    ctx.shadowBlur = 14;
                    ctx.shadowColor = C.cyan;
                    ctx.strokeStyle = C.cyan;
                    ctx.lineWidth = 2.4;
                    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.stroke();
                    ctx.shadowBlur = 0;
                    const gg = ctx.createRadialGradient(x, y, 0, x, y, rr);
                    gg.addColorStop(0, 'rgba(90,200,255,0.5)');
                    gg.addColorStop(1, 'rgba(10,60,120,0.25)');
                    ctx.fillStyle = gg;
                    ctx.beginPath(); ctx.arc(x, y, rr * 0.86, 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = '#ffd166';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(x - rr * 0.5, y);
                    ctx.quadraticCurveTo(x, y - rr * 0.42, x + rr * 0.55, y - rr * 0.15);
                    ctx.quadraticCurveTo(x + rr * 0.7, y + rr * 0.05, x + rr * 0.5, y + rr * 0.3);
                    ctx.quadraticCurveTo(x, y + rr * 0.5, x - rr * 0.5, y);
                    ctx.stroke();
                    ctx.restore();
                    for (let i = 0; i < 3; i++) {
                        const px = x - rr * 0.8 + i * rr * 0.8;
                        ctx.beginPath();
                        ctx.arc(px, y - rr - 12, 2.6, 0, Math.PI * 2);
                        ctx.fillStyle = i < sp.hits ? C.cyan : 'rgba(255,255,255,0.18)';
                        ctx.fill();
                    }
                }
            }

            function drawTableTitle(t) {
                const tab = T();
                ctx.textAlign = 'center';
                ctx.font = '800 ' + Math.max(9, width * 0.036) + 'px Orbitron, monospace';
                ctx.shadowBlur = 10;
                ctx.shadowColor = tab.palette.accent;
                ctx.fillStyle = tab.palette.accent;
                ctx.globalAlpha = 0.55 + 0.15 * Math.sin(t * 0.002);
                ctx.fillText(tab.name, width * 0.5, height * 0.055);
                ctx.globalAlpha = 1;
                ctx.shadowBlur = 0;
                ctx.font = Math.max(13, width * 0.042) + 'px sans-serif';
                ctx.fillText(tab.icon, width * 0.5, height * 0.092);
                if (auto.on) {
                    ctx.font = '700 ' + Math.max(9, width * 0.026) + 'px Orbitron, monospace';
                    ctx.shadowBlur = 8;
                    ctx.shadowColor = C.green;
                    ctx.fillStyle = C.green;
                    ctx.fillText('AUTO', width - width * 0.05, height * 0.05);
                    ctx.shadowBlur = 0;
                }
            }

            function draw(t) {
                ctx.save();
                ctx.clearRect(0, 0, width, height);
                if (shakeMag > 0) ctx.translate(rnd(-shakeMag, shakeMag), rnd(-shakeMag, shakeMag));

                drawBackground(t);
                drawTableTitle(t);
                drawWalls();
                drawLEDs(t);
                drawInserts();
                drawTargets();
                drawBumpers(t);
                drawStar(t);
                drawPortals(t);
                drawSpinner();
                drawSlings();
                drawSpecial(t);
                drawPlunger();
                drawMultLadder();
                drawBallSaveLed();
                drawBalls();
                drawFlippers();
                drawParticles();

                ctx.restore();
            }

            /* ============================== HUD / RESIZE ============================== */
            function updateHUD() {
                document.getElementById('score').textContent = formatScore(score);
                document.getElementById('multVal').textContent = mult();
                document.getElementById('balls').textContent = lives;
                document.getElementById('bestVal').textContent = formatScore(best);
                document.getElementById('tableChip').textContent = T().id.toUpperCase();
            }

            function updateStartScreen() {
                const tab = T();
                document.getElementById('tableName').textContent = tab.name;
                document.getElementById('tableTag').textContent = tab.tag;
                document.getElementById('titleAccent').textContent = tab.name.replace('NEON ', '').replace('DRAGON ', '').replace('SAKURA ', '');
                document.getElementById('tableLead').textContent = tab.tag + '. ' + (tab.id === 'space'
                    ? 'Hold to charge the plunger, hit the flashing star for the SKILL SHOT, spell N-E-O-N for the jackpot!'
                    : 'Hit every target to complete the bank, charge the orb, and chase the bonus.');
                const feat = document.getElementById('tableFeat');
                feat.innerHTML = '';
                tab.features.forEach(f => {
                    const span = document.createElement('span');
                    span.textContent = f;
                    feat.appendChild(span);
                });
                const dots = document.getElementById('tableDots');
                dots.innerHTML = '';
                TABLES.forEach((t, i) => {
                    const d = document.createElement('span');
                    d.className = 'table-dot ' + t.id + (i === tableIdx ? ' on' : '');
                    dots.appendChild(d);
                });
                best = loadBest();
                updateHUD();
            }

            function changeTable(dir) {
                tableIdx = (tableIdx + dir + TABLES.length) % TABLES.length;
                updateStartScreen();
                if (state === 'playing') startGame(); // cambio tavolo a partita in corso = nuovo tavolo
                else if (state === 'gameover') {
                    document.getElementById('gameOverScreen').classList.add('hidden');
                    updateStartScreen();
                }
            }

            function resize() {
                const container = document.getElementById('container');
                const availH = container.clientHeight - 20;
                const availW = container.clientWidth - 20;
                if (availH < 40 || availW < 40) return;
                let h = availH;
                let w = h * 0.6;
                if (w > availW) { w = availW; h = w / 0.6; }
                const oldW = width, oldH = height;

                dpr = Math.min(window.devicePixelRatio || 1, window.__pinQuality === 'low' ? 1.25 : 2);
                canvas.style.width = w + 'px';
                canvas.style.height = h + 'px';
                canvas.width = Math.ceil(w * dpr);
                canvas.height = Math.ceil(h * dpr);
                ctx = canvas.getContext('2d');
                ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

                width = w; height = h;

                // rescale live balls proportionally
                const sx = width / oldW, sy = height / oldH;
                for (const b of balls) {
                    b.pos.x *= sx; b.pos.y *= sy;
                    b.trail.forEach(p => { p.x *= sx; p.y *= sy; });
                }

                rebuildBackground();
                buildLevelKeepState();
            }

            // rebuild geometry but preserve game progress (targets lit, jackpot, balls count)
            function buildLevelKeepState() {
                const litLetters = targets.map(t => ({ up: t.up, lit: t.lit }));
                const keepJackpot = jackpotLit, keepHits = bumperHits, keepSkill = skillWindow;
                const keepTstate = tstate;
                const oldBalls = balls;
                buildLevel();
                jackpotLit = keepJackpot; bumperHits = keepHits; skillWindow = keepSkill;
                // restore ball states (positions already rescaled)
                balls = oldBalls;
                targets.forEach((t, i) => { if (litLetters[i]) { t.up = litLetters[i].up; t.lit = litLetters[i].lit; } });
                // restore table bonus state (star/rage hits + special object)
                tstate = keepTstate;
                if (T().special) {
                    const prev = keepTstate.special || { hits: 0, cool: 0, flash: 0 };
                    tstate.special = {
                        x: width * T().special.x, y: height * T().special.y,
                        r: Math.max(12, width * T().special.r),
                        cool: prev.cool, flash: prev.flash, hits: prev.hits
                    };
                }
            }

            /* ============================== LOOP ============================== */
            function loop(t) {
                update();
                draw(t || 0);
                requestAnimationFrame(loop);
            }

            /* ============================== BOOT ============================== */
            function initEngine() {
                canvas = document.getElementById('pin');
                ctx = canvas.getContext('2d');
                bindInput();
                resize();
                updateStartScreen();
                window.addEventListener('resize', resize);
                const container = document.getElementById('container');
                if (container && typeof ResizeObserver !== 'undefined') {
                    new ResizeObserver(() => resize()).observe(container);
                }
                requestAnimationFrame(loop);
            }
            if (document.readyState === 'loading') window.addEventListener('load', initEngine);
            else initEngine();

            // Debug/test hook
            window.__pinDebug = {
                startGame: startGame,
                update: update,
                releaseCharge: releaseCharge,
                beginCharge: beginCharge,
                keys: keys,
                setAuto: setAuto,
                aiFlippers: aiFlippers,
                aiPlunger: aiPlunger,
                changeTable: changeTable,
                expireSave: function () { saveUntil = 0; },
                get auto() { return auto.on; },
                get tableIdx() { return tableIdx; },
                get table() { return T(); },
                get tstate() { return tstate; },
                get state() { return state; },
                get balls() { return balls; },
                get scoreVal() { return score; },
                get multIdx() { return multIdx; },
                geometry: function () {
                    return {
                        walls: walls.length, bumpers: bumpers.length, targets: targets.length,
                        leds: leds.length, slings: slings.length,
                        spinner: spinner && { x: spinner.pivot.x, y: spinner.pivot.y, len: spinner.length },
                        portals: portals && !!portals.entry && !!portals.exit,
                        star: star && { x: star.pos.x, y: star.pos.y },
                        flipL: flippers.left.pivot.clone(), flipR: flippers.right.pivot.clone()
                    };
                }
            };
}
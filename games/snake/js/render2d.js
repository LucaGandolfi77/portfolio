/* Snake Cozy — renderer 2D di riserva (usato se WebGL non è disponibile) */
(function () {
    'use strict';

    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

    class Render2D {
        constructor(opts) {
            this.kind = '2d';
            this.canvas = opts.canvas;
            this.game = opts.game;
            this.storage = opts.storage;
            this.events = opts.events;
            this.ctx = this.canvas.getContext('2d');
            this.particles = [];
            this.shake = 0;
            this.reduced = !!this.storage.data.settings.reducedFx;
            this.cssSize = 480;
            this.resize();
        }

        resize() {
            const wrap = this.canvas.parentElement || document.getElementById('board-wrap');
            if (!wrap) return;
            const landscapeShort = window.innerWidth > window.innerHeight && window.innerHeight <= 560;
            const size = landscapeShort
                ? Math.max(200, Math.floor(Math.min(window.innerHeight - 98, window.innerWidth * 0.42, 350)))
                : Math.max(240, Math.floor(Math.min(wrap.clientWidth || 480, window.innerHeight * 0.6, 640)));
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            this.cssSize = size;
            this.canvas.style.width = size + 'px';
            this.canvas.style.height = size + 'px';
            this.canvas.width = Math.floor(size * dpr);
            this.canvas.height = Math.floor(size * dpr);
        }

        setSkin() {}
        setReducedFx(on) { this.reduced = !!on; }
        setQuality() {}
        reset() { this.particles = []; this.shake = 0; }
        dispose() { this.particles = []; this.ctx = null; }

        project(x, y) {
            const cols = this.game.cols || 24;
            const rows = this.game.rows || 24;
            return { x: (x + 0.5) * (this.cssSize / cols), y: (y + 0.5) * (this.cssSize / rows) };
        }

        burst(x, y, color, n) {
            if (this.reduced) return;
            const cell = this.cellSize();
            for (let i = 0; i < (n || 12); i++) {
                const a = Math.random() * Math.PI * 2;
                const sp = 0.8 + Math.random() * 2.4;
                this.particles.push({
                    x: (x + 0.5) * cell, y: (y + 0.5) * cell,
                    vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                    life: 1, color: color
                });
            }
        }

        cellSize() {
            return this.canvas.width / (this.game.cols || 24);
        }

        roundRect(x, y, w, h, r) {
            const c = this.ctx;
            c.beginPath();
            c.moveTo(x + r, y);
            c.arcTo(x + w, y, x + w, y + h, r);
            c.arcTo(x + w, y + h, x, y + h, r);
            c.arcTo(x, y + h, x, y, r);
            c.arcTo(x, y, x + w, y, r);
            c.closePath();
        }

        drawMeadow(c, cols, rows, cs) {
            for (let y = 0; y < rows; y++) {
                for (let x = 0; x < cols; x++) {
                    const even = (x + y) % 2 === 0;
                    const stripe = (x % 2 === 0) !== (y % 2 === 0);
                    c.fillStyle = even ? '#d9e7c4' : (stripe ? '#cfe0b7' : '#d2e2bb');
                    c.fillRect(x * cs, y * cs, cs + 0.5, cs + 0.5);
                    if ((x * 7 + y * 13) % 19 === 0) {
                        c.fillStyle = 'rgba(116, 152, 92, 0.28)';
                        const gx = x * cs + cs * 0.28, gy = y * cs + cs * 0.72;
                        c.beginPath();
                        c.moveTo(gx, gy);
                        c.lineTo(gx - cs * 0.06, gy - cs * 0.16);
                        c.lineTo(gx + cs * 0.03, gy - cs * 0.04);
                        c.lineTo(gx + cs * 0.08, gy - cs * 0.18);
                        c.lineTo(gx + cs * 0.11, gy);
                        c.fill();
                    }
                }
            }
        }

        drawCozyFood(c, f, cs, now) {
            const cx = (f.x + 0.5) * cs;
            const bob = Math.sin(now / 240 + f.x * 0.9 + f.y * 0.5) * cs * 0.04;
            const cy = (f.y + 0.5) * cs + bob;
            const r = cs * 0.34;

            c.fillStyle = 'rgba(72, 58, 34, 0.18)';
            c.beginPath();
            c.ellipse(cx, (f.y + 0.82) * cs, r * 0.85, r * 0.3, 0, 0, Math.PI * 2);
            c.fill();

            if (f.type === 'golden') {
                const glow = c.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.75);
                glow.addColorStop(0, 'rgba(255, 226, 130, 0.75)');
                glow.addColorStop(1, 'rgba(255, 226, 130, 0)');
                c.fillStyle = glow;
                c.beginPath(); c.arc(cx, cy, r * 1.75, 0, Math.PI * 2); c.fill();
                c.fillStyle = '#eeb23b';
                c.beginPath();
                c.moveTo(cx, cy - r * 1.05);
                c.bezierCurveTo(cx + r * 0.95, cy - r * 0.1, cx + r * 0.85, cy + r * 0.95, cx, cy + r * 0.95);
                c.bezierCurveTo(cx - r * 0.85, cy + r * 0.95, cx - r * 0.95, cy - r * 0.1, cx, cy - r * 1.05);
                c.fill();
                c.fillStyle = '#fff3b8';
                c.beginPath();
                c.ellipse(cx - r * 0.24, cy + r * 0.12, r * 0.18, r * 0.34, -0.3, 0, Math.PI * 2);
                c.fill();
                return;
            }

            const kind = (f.x * 3 + f.y * 5) % 3;
            if (kind === 0) {
                c.fillStyle = '#e05563';
                c.beginPath();
                c.moveTo(cx, cy + r * 0.92);
                c.bezierCurveTo(cx - r * 1.0, cy + r * 0.35, cx - r * 0.9, cy - r * 0.65, cx, cy - r * 0.55);
                c.bezierCurveTo(cx + r * 0.9, cy - r * 0.65, cx + r * 1.0, cy + r * 0.35, cx, cy + r * 0.92);
                c.fill();
                c.fillStyle = '#fff2d1';
                [[-0.28, -0.08], [0.26, -0.05], [-0.14, 0.28], [0.16, 0.3], [0, 0.56]].forEach(function (pt) {
                    c.beginPath(); c.arc(cx + pt[0] * r, cy + pt[1] * r, r * 0.08, 0, Math.PI * 2); c.fill();
                });
                c.fillStyle = '#5d9652';
                c.beginPath();
                c.ellipse(cx - r * 0.24, cy - r * 0.58, r * 0.28, r * 0.13, -0.35, 0, Math.PI * 2);
                c.ellipse(cx + r * 0.24, cy - r * 0.58, r * 0.28, r * 0.13, 0.35, 0, Math.PI * 2);
                c.ellipse(cx, cy - r * 0.64, r * 0.16, r * 0.24, 0, 0, Math.PI * 2);
                c.fill();
            } else if (kind === 1) {
                c.fillStyle = '#d9534f';
                c.beginPath();
                c.arc(cx - r * 0.2, cy + r * 0.08, r * 0.72, 0, Math.PI * 2);
                c.arc(cx + r * 0.2, cy + r * 0.08, r * 0.72, 0, Math.PI * 2);
                c.fill();
                c.fillStyle = 'rgba(255, 245, 225, 0.48)';
                c.beginPath(); c.ellipse(cx - r * 0.34, cy - r * 0.16, r * 0.16, r * 0.26, -0.4, 0, Math.PI * 2); c.fill();
                c.strokeStyle = '#7a5230'; c.lineWidth = Math.max(1.5, cs * 0.06); c.lineCap = 'round';
                c.beginPath(); c.moveTo(cx, cy - r * 0.45); c.lineTo(cx + r * 0.08, cy - r * 0.88); c.stroke();
                c.fillStyle = '#689f5c';
                c.beginPath(); c.ellipse(cx + r * 0.3, cy - r * 0.7, r * 0.28, r * 0.14, -0.4, 0, Math.PI * 2); c.fill();
            } else {
                c.fillStyle = '#c88b4e';
                c.beginPath();
                c.ellipse(cx, cy + r * 0.22, r * 0.64, r * 0.72, 0, 0, Math.PI * 2);
                c.fill();
                c.fillStyle = 'rgba(255, 242, 214, 0.35)';
                c.beginPath(); c.ellipse(cx - r * 0.2, cy + r * 0.22, r * 0.14, r * 0.3, -0.2, 0, Math.PI * 2); c.fill();
                c.fillStyle = '#7b502e';
                c.beginPath();
                c.ellipse(cx, cy - r * 0.24, r * 0.76, r * 0.42, 0, 0, Math.PI);
                c.lineTo(cx + r * 0.76, cy - r * 0.12);
                c.quadraticCurveTo(cx, cy + r * 0.02, cx - r * 0.76, cy - r * 0.12);
                c.closePath();
                c.fill();
                c.strokeStyle = '#623e21'; c.lineWidth = Math.max(1.5, cs * 0.06); c.lineCap = 'round';
                c.beginPath(); c.moveTo(cx, cy - r * 0.62); c.lineTo(cx + r * 0.08, cy - r * 0.92); c.stroke();
            }
        }

        drawCuteSnake(c, body, dir, cs, skin) {
            if (!body || !body.length) return;
            c.fillStyle = 'rgba(72, 58, 34, 0.16)';
            body.forEach(function (s, i) {
                const taper = i === 0 ? 0.43 : Math.max(0.28, 0.40 - (i / Math.max(6, body.length)) * 0.1);
                c.beginPath();
                c.arc((s.x + 0.5) * cs, (s.y + 0.56) * cs, cs * taper, 0, Math.PI * 2);
                c.fill();
            });
            for (let i = body.length - 1; i >= 0; i--) {
                const s = body[i];
                const cx = (s.x + 0.5) * cs;
                const cy = (s.y + 0.5) * cs;
                const isHead = i === 0;
                const taper = isHead ? 0.44 : Math.max(0.28, 0.40 - (i / Math.max(6, body.length)) * 0.1);
                const rad = cs * taper;
                if (i > 0) {
                    const prev = body[i - 1];
                    const dx = prev.x - s.x, dy = prev.y - s.y;
                    if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) {
                        c.strokeStyle = skin.body;
                        c.lineWidth = rad * 1.75;
                        c.lineCap = 'round';
                        c.beginPath();
                        c.moveTo(cx, cy);
                        c.lineTo((prev.x + 0.5) * cs, (prev.y + 0.5) * cs);
                        c.stroke();
                    }
                }
                c.fillStyle = isHead ? skin.head : skin.body;
                c.beginPath();
                c.arc(cx, cy, rad, 0, Math.PI * 2);
                c.fill();
                if (!isHead && i % 2 === 1 && skin.belly) {
                    c.fillStyle = skin.belly;
                    c.globalAlpha = 0.42;
                    c.beginPath();
                    c.arc(cx, cy - rad * 0.15, rad * 0.42, 0, Math.PI * 2);
                    c.fill();
                    c.globalAlpha = 1;
                }
                if (isHead) {
                    const d = dir || { x: 1, y: 0 };
                    const px = d.y !== 0 ? 1 : 0;
                    const py = d.x !== 0 ? 1 : 0;
                    const fwdX = d.x * cs * 0.11;
                    const fwdY = d.y * cs * 0.11;
                    c.fillStyle = skin.cheek || '#f28f96';
                    c.globalAlpha = 0.75;
                    const chOff = cs * 0.24;
                    const chBackX = -d.x * cs * 0.04;
                    const chBackY = -d.y * cs * 0.04;
                    c.beginPath();
                    c.arc(cx + chBackX + px * chOff, cy + chBackY + py * chOff, cs * 0.085, 0, Math.PI * 2);
                    c.arc(cx + chBackX - px * chOff, cy + chBackY - py * chOff, cs * 0.085, 0, Math.PI * 2);
                    c.fill();
                    c.globalAlpha = 1;
                    const eyeSep = cs * 0.16;
                    const eyeR = cs * 0.095;
                    const e1x = cx + fwdX + px * eyeSep, e1y = cy + fwdY + py * eyeSep;
                    const e2x = cx + fwdX - px * eyeSep, e2y = cy + fwdY - py * eyeSep;
                    c.fillStyle = '#fffdf8';
                    c.beginPath(); c.arc(e1x, e1y, eyeR, 0, Math.PI * 2); c.fill();
                    c.beginPath(); c.arc(e2x, e2y, eyeR, 0, Math.PI * 2); c.fill();
                    c.fillStyle = '#3b2b1e';
                    const pOffX = d.x * cs * 0.028, pOffY = d.y * cs * 0.028;
                    c.beginPath(); c.arc(e1x + pOffX, e1y + pOffY, eyeR * 0.62, 0, Math.PI * 2); c.fill();
                    c.beginPath(); c.arc(e2x + pOffX, e2y + pOffY, eyeR * 0.62, 0, Math.PI * 2); c.fill();
                    c.fillStyle = '#ffffff';
                    c.beginPath(); c.arc(e1x + pOffX - eyeR * 0.2, e1y + pOffY - eyeR * 0.2, eyeR * 0.24, 0, Math.PI * 2); c.fill();
                    c.beginPath(); c.arc(e2x + pOffX - eyeR * 0.2, e2y + pOffY - eyeR * 0.2, eyeR * 0.24, 0, Math.PI * 2); c.fill();
                }
            }
        }

        frame(dt, now) {
            const g = this.game, c = this.ctx;
            if (!c || !g) return;
            const size = this.canvas.width;
            const cols = g.cols || 24, rows = g.rows || 24;
            const cs = size / cols;
            c.clearRect(0, 0, size, size);

            c.save();
            if (this.shake > 0 && !this.reduced) {
                c.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
                this.shake *= 0.9;
                if (this.shake < 0.4) this.shake = 0;
            }

            this.drawMeadow(c, cols, rows, cs);

            const self = this;
            (g.obstacles || []).forEach(function (o) {
                const ox = o.x * cs + cs * 0.1, oy = o.y * cs + cs * 0.12;
                const ow = cs * 0.8, oh = cs * 0.78;
                c.fillStyle = 'rgba(72, 58, 34, 0.2)';
                self.roundRect(ox, oy + cs * 0.06, ow, oh, cs * 0.24);
                c.fill();
                c.fillStyle = '#9c8369';
                self.roundRect(ox, oy, ow, oh, cs * 0.24);
                c.fill();
                c.fillStyle = '#7ca776';
                self.roundRect(ox + ow * 0.14, oy + oh * 0.08, ow * 0.72, oh * 0.26, cs * 0.12);
                c.fill();
            });

            (g.food || []).forEach(function (f) { self.drawCozyFood(c, f, cs, now); });

            (g.powerups || []).forEach(function (p) {
                const def = self.events.POWERUPS[p.type];
                const px = (p.x + 0.5) * cs, py = (p.y + 0.5) * cs;
                c.save();
                c.fillStyle = 'rgba(72, 58, 34, 0.18)';
                c.beginPath(); c.arc(px, py + cs * 0.06, cs * 0.37, 0, Math.PI * 2); c.fill();
                c.fillStyle = '#fffaf0';
                c.strokeStyle = def.color;
                c.lineWidth = Math.max(2, cs * 0.08);
                c.beginPath(); c.arc(px, py, cs * 0.37, 0, Math.PI * 2); c.fill(); c.stroke();
                c.font = cs * 0.42 + 'px sans-serif';
                c.textAlign = 'center'; c.textBaseline = 'middle';
                c.fillText(def.icon, px, py + cs * 0.03);
                c.restore();
            });

            if (g.chaser) {
                const chx = (g.chaser.x + 0.5) * cs, chy = (g.chaser.y + 0.5) * cs;
                c.save();
                c.fillStyle = 'rgba(72, 58, 34, 0.22)';
                c.beginPath(); c.ellipse(chx, chy + cs * 0.28, cs * 0.3, cs * 0.12, 0, 0, Math.PI * 2); c.fill();
                c.fillStyle = '#8d5b8c';
                c.beginPath(); c.arc(chx, chy, cs * 0.36, 0, Math.PI * 2); c.fill();
                c.fillStyle = '#fffdf8';
                c.beginPath(); c.arc(chx - cs * 0.12, chy - cs * 0.04, cs * 0.07, 0, Math.PI * 2); c.fill();
                c.beginPath(); c.arc(chx + cs * 0.12, chy - cs * 0.04, cs * 0.07, 0, Math.PI * 2); c.fill();
                c.fillStyle = '#3b2b1e';
                c.beginPath(); c.arc(chx - cs * 0.12, chy - cs * 0.03, cs * 0.04, 0, Math.PI * 2); c.fill();
                c.beginPath(); c.arc(chx + cs * 0.12, chy - cs * 0.03, cs * 0.04, 0, Math.PI * 2); c.fill();
                c.restore();
            }

            if (g.ai && g.ai.alive) {
                this.drawCuteSnake(c, g.ai.snake, g.ai.dir, cs, {
                    head: '#f3b384', body: '#dd8d5c', belly: '#ffe3c9', cheek: '#e56573'
                });
            }

            const skin = this.storage.SKINS[this.storage.data.settings.skin] || this.storage.SKINS.neon;
            const body = (g.snake && g.snake.length) ? g.snake : [{ x: 12, y: 12 }, { x: 11, y: 12 }, { x: 10, y: 12 }];
            this.drawCuteSnake(c, body, g.dir, cs, skin);

            for (let i = this.particles.length - 1; i >= 0; i--) {
                const p = this.particles[i];
                p.x += p.vx * dt * 0.06; p.y += p.vy * dt * 0.06;
                p.vy += dt * 0.0003; p.life -= dt * 0.0016;
                if (p.life <= 0) { this.particles.splice(i, 1); continue; }
                c.save();
                c.globalAlpha = p.life;
                c.fillStyle = p.color;
                const sr = cs * 0.12 * p.life + cs * 0.03;
                c.beginPath(); c.arc(p.x, p.y, sr * 0.75, 0, Math.PI * 2); c.fill();
                c.restore();
            }

            if (g.effects && g.effects.blackout > 0 && body[0]) {
                const hx = (body[0].x + 0.5) * cs, hy = (body[0].y + 0.5) * cs;
                const grad = c.createRadialGradient(hx, hy, cs * 1.2, hx, hy, cs * 7);
                grad.addColorStop(0, 'rgba(38,29,44,0)');
                grad.addColorStop(1, 'rgba(38,29,44,0.84)');
                c.fillStyle = grad; c.fillRect(0, 0, size, size);
            }
            c.restore();
        }
    }

    window.SnakeRender2D = {
        create: function (opts) { return new Render2D(opts); }
    };
})();

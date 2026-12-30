/**
 * track.js — vista 2D della corsa in stile Liquid Glass:
 * prato a bande, pista sabbiosa, corsie, tribune, bunting tartan, meteo e cavalli animati.
 */

import { coatForHorse } from './coats.js';

const TAU = Math.PI * 2;
const TARTAN = ['#a33347', '#0f4a3b', '#e0b75a', '#f2ead8', '#1d3d69', '#c9576c'];

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function createTrack(canvas) {
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, dpr = 1;
  const dust = new Map();

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nw = Math.max(120, Math.round(rect.width));
    const nh = Math.max(120, Math.round(rect.height));
    if (nw === w && nh === h && canvas.width === Math.round(nw * dpr)) return;
    w = nw;
    h = nh;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function trackGeometry() {
    const cx = w / 2, cy = h / 2;
    const rX = Math.min(w * 0.42, h * 0.62);
    const rY = rX * (h / w) * 0.74;
    return { cx, cy, rX, rY };
  }

  function pointOn(angle, g, laneT) {
    const rx = g.rX * 0.55 + (g.rX - g.rX * 0.55) * laneT;
    const ry = g.rY * 0.42 + (g.rY - g.rY * 0.42) * laneT;
    return { x: g.cx + Math.cos(angle) * rx, y: g.cy + Math.sin(angle) * ry, rx, ry };
  }

  function drawBackdrop(now, weatherId) {
    const g = ctx.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h / 2, Math.max(w, h) * 0.72);
    g.addColorStop(0, '#155a45');
    g.addColorStop(0.55, '#0a3328');
    g.addColorStop(1, '#04161a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // soft glass sheen
    const sheen = ctx.createLinearGradient(0, 0, w, h);
    sheen.addColorStop(0, 'rgba(255,255,255,.08)');
    sheen.addColorStop(0.35, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(240,199,117,.05)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    if (weatherId === 'sun' || !weatherId) {
      const sun = ctx.createRadialGradient(w * 0.86, h * 0.1, 0, w * 0.86, h * 0.1, Math.max(w, h) * 0.42);
      sun.addColorStop(0, 'rgba(255, 216, 142, .35)');
      sun.addColorStop(1, 'rgba(255, 216, 142, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);
    }
    if (weatherId === 'cloud' || weatherId === 'rain') {
      const drift = Math.sin(now / 9000) * w * 0.04;
      ctx.fillStyle = weatherId === 'rain' ? 'rgba(8, 20, 30, .28)' : 'rgba(10, 24, 28, .18)';
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.ellipse(w * (0.16 + i * 0.24) + drift, h * (0.16 + (i % 2) * 0.12), w * 0.16, h * 0.1, 0, 0, TAU);
        ctx.fill();
      }
    }
  }

  function drawInfield(g) {
    const inner = pointOn(0, g, 0);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(g.cx, g.cy, inner.rx, inner.ry, 0, 0, TAU);
    ctx.clip();
    const grad = ctx.createRadialGradient(g.cx, g.cy - inner.ry * 0.2, 0, g.cx, g.cy, inner.rx);
    grad.addColorStop(0, '#4f8f5c');
    grad.addColorStop(0.6, '#2a6846');
    grad.addColorStop(1, '#1b4a36');
    ctx.fillStyle = grad;
    ctx.fillRect(g.cx - inner.rx, g.cy - inner.ry, inner.rx * 2, inner.ry * 2);
    // mowing stripes
    for (let i = -6; i < 6; i += 1) {
      if (i % 2 === 0) continue;
      ctx.fillStyle = 'rgba(255, 255, 255, .045)';
      ctx.beginPath();
      ctx.ellipse(g.cx + i * inner.rx * 0.16, g.cy, inner.rx * 0.08, inner.ry * 1.2, 0, 0, TAU);
      ctx.fill();
    }
    // central rosette / royal emblem
    const cw = Math.max(26, inner.rx * 0.42);
    const cy = g.cy;
    ctx.save();
    ctx.translate(g.cx, cy);
    ctx.strokeStyle = 'rgba(240, 199, 117, .5)';
    ctx.lineWidth = Math.max(1, inner.ry * 0.025);
    ctx.beginPath();
    ctx.ellipse(0, 0, cw, cw * 0.42, 0, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(7, 42, 34, .55)';
    ctx.beginPath();
    ctx.ellipse(0, 0, cw * 0.82, cw * 0.33, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(240, 199, 117, .78)';
    ctx.font = `700 ${Math.max(7, Math.min(13, cw * 0.24))}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ROYAL DERBY', 0, 0);
    ctx.restore();
    ctx.restore();
  }

  function drawRails(g, now) {
    // outer rail + inner rail
    ctx.strokeStyle = 'rgba(248, 242, 228, .58)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(g.cx, g.cy, g.rX * 1.03, g.rY * 1.05, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(248, 242, 228, .3)';
    ctx.lineWidth = 1;
    const inner = pointOn(0, g, 0);
    ctx.beginPath();
    ctx.ellipse(g.cx, g.cy, inner.rx * 0.97, inner.ry * 0.94, 0, 0, TAU);
    ctx.stroke();

    // tartan bunting around the outer rail
    const count = 48;
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * TAU;
      const sway = Math.sin(now / 1400 + i * 0.7) * 1.2;
      const x = g.cx + Math.cos(a) * g.rX * 1.075;
      const y = g.cy + Math.sin(a) * g.rY * 1.1;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = TARTAN[i % TARTAN.length];
      ctx.beginPath();
      ctx.moveTo(-3.6, 0);
      ctx.lineTo(3.6, 0);
      ctx.lineTo(sway, 7.2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.22)';
      ctx.lineWidth = .6;
      ctx.stroke();
      ctx.restore();
    }

    // grandstands / glass pavilions around the outside
    const stands = 26;
    for (let i = 0; i < stands; i += 1) {
      const a = (i / stands) * TAU;
      const x = g.cx + Math.cos(a) * g.rX * 1.17;
      const y = g.cy + Math.sin(a) * g.rY * 1.24;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a + Math.PI / 2);
      const sw = Math.max(8, g.rX * 0.045);
      const sh = Math.max(7, g.rY * 0.13);
      ctx.fillStyle = 'rgba(5, 26, 23, .8)';
      roundRect(ctx, -sw / 2, -sh / 2, sw, sh, 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240, 199, 117, .35)';
      ctx.lineWidth = .8;
      ctx.stroke();
      // tiny crowd lights
      for (let j = 0; j < 2; j += 1) {
        ctx.fillStyle = j % 2 ? 'rgba(240, 199, 117, .7)' : TARTAN[(i + j) % TARTAN.length];
        ctx.fillRect(-sw * 0.28 + j * sw * 0.34, -sh * 0.28, sw * 0.22, sh * 0.22);
      }
      ctx.restore();
    }
  }

  function drawTrackRing(g) {
    // track base ring
    ctx.beginPath();
    ctx.ellipse(g.cx, g.cy, g.rX, g.rY, 0, 0, TAU);
    const inner = pointOn(0, g, 0);
    ctx.ellipse(g.cx, g.cy, inner.rx, inner.ry, 0, 0, TAU);
    const sand = ctx.createLinearGradient(g.cx - g.rX, g.cy - g.rY, g.cx + g.rX, g.cy + g.rY);
    sand.addColorStop(0, '#b08a62');
    sand.addColorStop(0.5, '#9a7452');
    sand.addColorStop(1, '#7a5840');
    ctx.fillStyle = sand;
    ctx.fill('evenodd');

    // lane lines and lane tint
    const lanes = 8;
    for (let i = 0; i <= lanes; i += 1) {
      const t = i / lanes;
      const rx = inner.rx + (g.rX - inner.rx) * t;
      const ry = inner.ry + (g.rY - inner.ry) * t;
      ctx.beginPath();
      ctx.ellipse(g.cx, g.cy, rx, ry, 0, 0, TAU);
      ctx.strokeStyle = i === lanes || i === 0 ? 'rgba(255, 248, 232, .42)' : 'rgba(255, 248, 232, .18)';
      ctx.lineWidth = i === lanes || i === 0 ? 1.6 : 1;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(g.cx, g.cy, g.rX, g.rY, 0, 0, TAU);
    ctx.ellipse(g.cx, g.cy, inner.rx, inner.ry, 0, 0, TAU);
    ctx.strokeStyle = 'rgba(6, 30, 24, .25)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawFinishLine(g) {
    const finish = pointOn(0, g, 0.5);
    ctx.save();
    ctx.translate(finish.x, finish.y);
    ctx.rotate(Math.PI / 2);
    const size = Math.max(5, g.rY * 0.1);
    // tartan edging
    [-1, 1].forEach((side) => {
      TARTAN.slice(0, 4).forEach((color, idx) => {
        ctx.fillStyle = color;
        const x = side < 0 ? -size * 2.72 + idx * size * 0.18 : size * 2 + idx * size * 0.18;
        ctx.fillRect(x, -size, size * 0.18, size * 2);
      });
    });
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        ctx.fillStyle = (row + col) % 2 ? '#11130f' : '#fffaf0';
        ctx.fillRect(-size * 2 + col * size, -size + row * size, size, size);
      }
    }
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(255, 250, 235, .88)';
    ctx.font = `700 ${Math.max(7, Math.min(10, w / 90))}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('THE WINNING POST', finish.x + g.rX * 0.06, finish.y - g.rY * 0.14);
    ctx.restore();
  }

  function drawHorse(horse, x, y, angle, flags, now) {
    const s = Math.max(7, Math.min(w, h) / 36);
    const scale = 0.86 + horse.progress * 0.1;
    const coat = coatForHorse(horse.id);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI / 2);
    ctx.scale(scale, scale);

    // shadow
    ctx.fillStyle = 'rgba(0, 0, 0, .3)';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.25, s * 1.55, s * 0.52, 0, 0, TAU);
    ctx.fill();

    // highlight rings (bet / selected / leader)
    if (flags.bet || flags.selected || flags.leader) {
      ctx.strokeStyle = flags.selected ? '#fff3c4' : (flags.bet ? 'rgba(240, 199, 117, .95)' : 'rgba(70, 224, 178, .7)');
      ctx.lineWidth = flags.bet || flags.selected ? 2.4 : 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 1.95, s * 1.12, 0, 0, TAU);
      ctx.stroke();
      if (flags.bet) {
        ctx.fillStyle = 'rgba(240, 199, 117, .12)';
        ctx.fill();
      }
    }

    // tail
    ctx.strokeStyle = coat.mane;
    ctx.lineWidth = s * 0.26;
    ctx.lineCap = 'round';
    const tailSwing = Math.sin(horse.stride + now / 240) * s * 0.4;
    ctx.beginPath();
    ctx.moveTo(-s * 1.2, 0);
    ctx.quadraticCurveTo(-s * 1.9, -s * 0.42, -s * 1.7, tailSwing);
    ctx.stroke();

    // legs
    ctx.strokeStyle = coat.coat;
    ctx.lineWidth = s * 0.2;
    const legs = [[-0.82, -1.12], [-0.12, -1.04], [0.5, -1.12], [1.02, -0.68]];
    legs.forEach((leg, i) => {
      const swing = Math.sin(horse.stride + i * 1.7) * s * 0.58;
      ctx.beginPath();
      ctx.moveTo(leg[0] * s, -0.12 * s);
      ctx.lineTo(leg[0] * s + swing * 0.45, -0.12 * s + (leg[1] + 0.15) * -s);
      ctx.stroke();
      // hoof
      ctx.fillStyle = '#1a1310';
      ctx.beginPath();
      ctx.arc(leg[0] * s + swing * 0.45, s * 1.02, s * 0.12, 0, TAU);
      ctx.fill();
    });

    // body with coat gradient
    const body = ctx.createLinearGradient(-s, -s, s, s);
    body.addColorStop(0, coat.coat);
    body.addColorStop(0.6, coat.coat);
    body.addColorStop(1, '#241813');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 1.36, s * 0.63, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, .3)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // sheen
    ctx.strokeStyle = 'rgba(255, 255, 255, .16)';
    ctx.lineWidth = s * 0.1;
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.1, s * 0.9, s * 0.34, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();

    // neck + head
    ctx.fillStyle = coat.coat;
    ctx.beginPath();
    ctx.ellipse(s * 1.04, -s * 0.42, s * 0.36, s * 0.66, -0.35, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(s * 1.32, -s * 0.78, s * 0.52, s * 0.33, 0.22, 0, TAU);
    ctx.fill();
    // ears
    ctx.fillStyle = coat.coat;
    ctx.beginPath();
    ctx.moveTo(s * 1.18, -s * 1.02);
    ctx.lineTo(s * 1.3, -s * 1.28);
    ctx.lineTo(s * 1.4, -s * 1.02);
    ctx.closePath();
    ctx.fill();

    // mane
    ctx.strokeStyle = coat.mane;
    ctx.lineWidth = s * 0.18;
    ctx.beginPath();
    ctx.moveTo(s * 0.92, -s * 0.2);
    ctx.quadraticCurveTo(s * 1.05, -s * 0.7, s * 1.18, -s * 0.98);
    ctx.stroke();

    // saddle cloth in silks + trim
    ctx.fillStyle = '#f5eedc';
    roundRect(ctx, -s * 0.56, -s * 0.58, s * 0.72, s * 0.62, s * 0.12);
    ctx.fill();
    ctx.fillStyle = horse.color;
    roundRect(ctx, -s * 0.5, -s * 0.53, s * 0.6, s * 0.42, s * 0.1);
    ctx.fill();
    ctx.strokeStyle = '#e0b75a';
    ctx.lineWidth = Math.max(1, s * 0.06);
    ctx.stroke();

    // jockey: crouched body + cap in silks
    ctx.fillStyle = horse.color;
    ctx.beginPath();
    ctx.ellipse(s * 0.18, -s * 0.82, s * 0.34, s * 0.46, -0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f7f2e6';
    roundRect(ctx, -s * 0.3, -s * 1.18, s * 0.52, s * 0.18, s * 0.06);
    ctx.fill();
    ctx.fillStyle = horse.color;
    ctx.beginPath();
    ctx.arc(s * 0.34, -s * 1.05, s * 0.3, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, .5)';
    ctx.lineWidth = Math.max(1, s * 0.06);
    ctx.beginPath();
    ctx.arc(s * 0.34, -s * 1.05, s * 0.3, -2.5, -1);
    ctx.stroke();
    ctx.restore();

    // label pill
    if (flags.label) {
      const label = horse.name.length > 14 ? horse.name.slice(0, 13) + '…' : horse.name;
      ctx.save();
      ctx.font = `${flags.bet || flags.selected ? '700' : '600'} ${Math.max(8, Math.min(11, w / 70))}px Inter, system-ui, sans-serif`;
      const tw = ctx.measureText(label).width;
      const lx = x, ly = y - s * 2.65;
      const hh = Math.max(14, Math.min(18, w / 48));
      ctx.fillStyle = flags.bet || flags.selected ? 'rgba(20, 46, 34, .88)' : 'rgba(4, 22, 18, .72)';
      roundRect(ctx, lx - tw / 2 - 6, ly - hh + 3, tw + 12, hh, 7);
      ctx.fill();
      ctx.strokeStyle = flags.bet || flags.selected ? 'rgba(240, 199, 117, .8)' : 'rgba(255, 255, 255, .18)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = flags.bet || flags.selected ? '#ffe9b0' : 'rgba(247, 250, 244, .94)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, lx, ly - hh / 2 + 4);
      ctx.restore();
    }
    if (flags.leader) {
      ctx.save();
      ctx.fillStyle = '#ffd98f';
      ctx.font = `700 ${Math.max(8, Math.min(10, w / 78))}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText('★ LEADER', x, y - s * 3.55);
      ctx.restore();
    }
  }

  function drawDust(now) {
    for (const [id, p] of dust) {
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 1;
      p.vx *= 0.97;
      p.vy *= 0.97;
      if (p.life <= 0) dust.delete(id);
      ctx.globalAlpha = Math.max(0, p.life / p.max) * 0.35;
      ctx.fillStyle = '#dcc8a4';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    void now;
  }

  function draw(state, now = 0) {
    if (!w || !h) resize();
    if (!w || !h) return;
    const { race, bets, timer, selectedId, weatherId } = state;
    ctx.clearRect(0, 0, w, h);
    drawBackdrop(now, weatherId);
    const g = trackGeometry();
    drawInfield(g);
    drawTrackRing(g);
    drawRails(g, now);
    drawFinishLine(g);

    // distance markers
    for (let i = 1; i < 4; i += 1) {
      const a = (i / 4) * TAU;
      const p = pointOn(a, g, 0.5);
      ctx.fillStyle = 'rgba(255, 250, 235, .55)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.4, 0, TAU);
      ctx.fill();
    }

    if (race && race.horses.length) {
      const ordered = [...race.horses].sort((a, b) => b.progress - a.progress);
      const leader = ordered[0];
      ordered.forEach((horse) => {
        const laneT = (horse.lane + 0.5) / race.horses.length;
        const angle = ((horse.distance % race.distance) / race.distance) * TAU;
        const p = pointOn(angle, g, laneT);
        const isBet = !!(bets && bets[horse.id]);
        const isLeader = horse === leader && race.timer > 0;
        const label = race.timer > 0 || isBet || selectedId === horse.id;
        drawHorse(horse, p.x, p.y, angle, {
          bet: isBet,
          leader: isLeader,
          selected: selectedId === horse.id,
          label
        }, now);
        if (race.timer > 0 && Math.random() < 0.14) {
          const key = horse.id + Math.floor(now / 110);
          if (!dust.has(key)) {
            dust.set(key, {
              x: p.x, y: p.y,
              vx: -Math.cos(angle) * 0.55 + (Math.random() - 0.5) * 0.2,
              vy: -Math.sin(angle) * 0.45 + (Math.random() - 0.5) * 0.2,
              life: 18 + Math.random() * 12, max: 30, size: 1.4 + Math.random() * 2.1
            });
          }
        }
      });
    }
    drawDust(now);

    if (weatherId === 'rain') {
      ctx.strokeStyle = 'rgba(190, 225, 240, .28)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 46; i += 1) {
        const x = (i * 137 + now * 0.32) % (w + 20);
        const y = (i * 89 + now * 0.72) % (h + 20);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 4, y + 12);
        ctx.stroke();
      }
    } else if (weatherId === 'wind') {
      ctx.strokeStyle = 'rgba(230, 248, 238, .16)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 7; i += 1) {
        const y = (i * 53 + (now * 0.12) % 50) % h;
        const x = ((i * 211 + now * 0.25) % (w + 160)) - 80;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 34, y - 9, x + 72, y);
        ctx.stroke();
      }
    }
  }

  if ('ResizeObserver' in window) {
    try {
      new ResizeObserver(() => { resize(); }).observe(canvas);
    } catch (e) { /* optional */ }
  }

  resize();
  return { resize, draw };
}

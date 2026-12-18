/* 05 — DJ SET */

import { Assets } from '../assets.js';
import { Renderer } from '../render.js';
import { FX } from '../effects.js';
import { Audio } from '../audio.js';
import { Save } from '../state.js';

const TIME = 45;
const LANES = 4;
const LANE_COLORS = ['#ffdc3d', '#ff5f70', '#fff3dc', '#ffb04a'];
const LANE_KEYS = ['D', 'F', 'J', 'K'];
const BEAT_SEC = 0.5; // 120 BPM synced with Audio dj mode

const PATTERNS = [
  [0, 1, 2, 3],
  [3, 2, 1, 0],
  [0, 2, 1, 3],
  [1, 2, 1, 0],
  [2, 3, 2, 1],
  [0, 1, 3, 2]
];

const CROWD_CAST = ['colleague', 'zia', 'waiter', 'host', 'photographer', 'boss'];

export function createDj(api) {
  const state = {
    time: 0,
    left: TIME,
    score: 0,
    combo: 0,
    maxCombo: 0,
    notes: [],
    beatTimer: 0.6,
    beatIndex: 0,
    pattern: PATTERNS[0],
    patternStep: 0,
    laneFlash: [0, 0, 0, 0],
    hype: 0,
    over: false,
    hits: 0,
    perfects: 0,
    misses: 0,
    feedback: 0,
    hintAlpha: 1
  };

  function reset() {
    Object.assign(state, {
      time: 0,
      left: TIME,
      score: 0,
      combo: 0,
      maxCombo: 0,
      notes: [],
      beatTimer: 0.6,
      beatIndex: 0,
      pattern: PATTERNS[0],
      patternStep: 0,
      laneFlash: [0, 0, 0, 0],
      hype: 0,
      over: false,
      hits: 0,
      perfects: 0,
      misses: 0,
      feedback: 0,
      hintAlpha: 1
    });
  }

  function laneX(i) { return Renderer.w * (0.17 + i * 0.22); }
  function hitY() { return Math.min(Renderer.h * 0.77, Renderer.h - 108); }
  function noteSize() { return Math.min(Renderer.w, Renderer.h) * 0.056; }

  function hud() {
    const mult = Math.min(5, 1 + Math.floor(state.combo / 6));
    api.hud({
      label: api.t('hud.score'),
      score: Math.floor(state.score),
      title: api.t('game.dj.title'),
      sub: api.t('game.dj.sub'),
      extra: `×${mult} (${state.combo}) · ${Math.ceil(state.left)}s`
    });
  }

  function spawnBeat() {
    if (state.patternStep >= state.pattern.length) {
      state.pattern = PATTERNS[Math.floor(Math.random() * PATTERNS.length)];
      state.patternStep = 0;
    }
    const lane = state.pattern[state.patternStep++];
    const startY = Math.max(92, Renderer.h * 0.16);
    state.notes.push({ lane, y: startY, dead: false });

    // Climax doubles on downbeats after 20s
    if (state.time > 20 && state.beatIndex % 4 === 0 && Math.random() < 0.48) {
      const other = (lane + 2) % LANES;
      state.notes.push({ lane: other, y: startY, dead: false });
    }
    state.beatIndex++;
  }

  function endGame() {
    if (state.over) return;
    state.over = true;
    const totalNotes = state.hits + state.misses;
    const accuracy = totalNotes ? Math.round((state.hits / totalNotes) * 100) : 0;
    Audio.sfx(state.score > 0 ? 'jackpot' : 'fail');
    FX.flash('#f4cf7a', 0.32);
    if (state.score > 0) FX.confetti(Renderer.w / 2, Renderer.h * 0.38, 42);
    setTimeout(() => api.end({
      score: Math.floor(state.score),
      maxCombo: state.maxCombo,
      hits: state.hits,
      perfects: state.perfects,
      misses: state.misses,
      accuracy,
      message: api.lang === 'en'
        ? `ACCURACY ${accuracy}% · MAX COMBO ${state.maxCombo}`
        : `PRECISIONE ${accuracy}% · COMBO MAX ${state.maxCombo}`
    }), 550);
  }

  function update(dt) {
    if (state.over) return;
    state.time += dt;
    state.left -= dt;
    if (state.left <= 0) { state.left = 0; endGame(); return; }
    if (state.time > 3.5) state.hintAlpha = Math.max(0, state.hintAlpha - dt * 1.2);

    for (let i = 0; i < LANES; i++) {
      state.laneFlash[i] = Math.max(0, state.laneFlash[i] - dt * 4.5);
    }

    // Stop spawning in the final 1.4s so remaining notes can be finished cleanly
    if (state.left > 1.4) {
      state.beatTimer -= dt;
      if (state.beatTimer <= 0) {
        spawnBeat();
        // Progress from quarter beats (0.5s) to occasional syncopated 8th beats (0.25s)
        const syncopate = state.time > 14 && state.beatIndex % 4 === 2 && Math.random() < (state.time > 28 ? 0.55 : 0.3);
        state.beatTimer += syncopate ? BEAT_SEC * 0.5 : BEAT_SEC;
      }
    }

    const speed = Renderer.h * (0.56 + Math.min(0.22, state.time * 0.0045));
    const line = hitY();
    const missWindow = Renderer.h * 0.08;

    for (let i = state.notes.length - 1; i >= 0; i--) {
      const note = state.notes[i];
      note.y += speed * dt;
      if (!note.dead && note.y > line + missWindow) {
        note.dead = true;
        state.misses++;
        state.combo = 0;
        state.hype = Math.max(0, state.hype - 0.1);
        state.feedback = 0.25;
        Audio.sfx('miss');
        FX.floatText(laneX(note.lane), line - 26, 'MISS', '#e0263a', 14);
      }
      if (note.y > Renderer.h + 50) state.notes.splice(i, 1);
    }
    state.feedback = Math.max(0, state.feedback - dt);
    hud();
  }

  function hit(lane) {
    if (state.over) return;
    state.hintAlpha = 0;
    state.laneFlash[lane] = 1;
    const line = hitY();
    const okWindow = Renderer.h * 0.155;
    const goodWindow = Renderer.h * 0.095;
    const perfectWindow = Renderer.h * 0.044;

    let best = null;
    let bestDist = Infinity;
    for (const note of state.notes) {
      if (note.dead || note.lane !== lane) continue;
      const dist = Math.abs(note.y - line);
      if (dist < okWindow && dist < bestDist) {
        best = note;
        bestDist = dist;
      }
    }

    if (best) {
      best.dead = true;
      state.hits++;
      state.combo++;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      state.hype = Math.min(1, state.hype + 0.065);
      const mult = Math.min(5, 1 + Math.floor(state.combo / 6));

      let base = 60;
      let grade = 'OK';
      let color = '#fff3dc';
      if (bestDist <= perfectWindow) {
        base = 150;
        grade = 'PERFECT!';
        color = '#ffdc3d';
        state.perfects++;
        Audio.sfx('perfect');
        FX.burst(laneX(lane), line, '#ffdc3d', 18, 190);
        FX.ring(laneX(lane), line, '#ffdc3d', 62);
      } else if (bestDist <= goodWindow) {
        base = 100;
        grade = 'GOOD';
        color = '#fff3dc';
        Audio.sfx('good');
        FX.burst(laneX(lane), line, LANE_COLORS[lane], 13, 155);
        FX.ring(laneX(lane), line, LANE_COLORS[lane], 48);
      } else {
        Audio.sfx('pop');
        FX.burst(laneX(lane), line, LANE_COLORS[lane], 8, 110);
      }

      const pts = base * mult;
      state.score += pts;
      FX.floatText(laneX(lane), line - 34, `${grade} +${pts}`, color, bestDist <= perfectWindow ? 18 : 15);
    } else {
      state.combo = 0;
      state.hype = Math.max(0, state.hype - 0.05);
      state.feedback = 0.2;
      Audio.sfx('click');
      FX.floatText(laneX(lane), line - 26, 'MISS', '#ff8f9c', 13);
    }
    hud();
  }

  function draw(ctx) {
    const w = Renderer.w;
    const h = Renderer.h;
    const beatPhase = Audio.getBeatPhase();
    const beatPulse = Math.pow(1 - beatPhase, 2);
    const fever = state.combo >= 18;

    Renderer.cover(Assets.bg('dj'), 1.04 + beatPulse * 0.012);
    Renderer.vignette(0.38, 0.56);

    // Sweeping disco spotlight beams
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const angle = Math.sin(state.time * (1.1 + i * 0.35) + i * 2) * 0.48;
      const sx = w * (0.2 + i * 0.3);
      ctx.save();
      ctx.translate(sx, 0);
      ctx.rotate(angle);
      const beam = ctx.createLinearGradient(0, 0, 0, h * 0.85);
      beam.addColorStop(0, fever ? 'rgba(255,220,61,0.22)' : 'rgba(244,207,122,0.13)');
      beam.addColorStop(1, 'rgba(244,207,122,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(18, 0);
      ctx.lineTo(95, h * 0.85);
      ctx.lineTo(-95, h * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Pulsing speakers flanking the DJ booth
    const spkSize = Math.min(h * 0.13, 115) * (1 + beatPulse * 0.08);
    Renderer.spriteFit(Assets.prop('speaker'), w * 0.16, h * 0.20, spkSize, spkSize, 0.9, 0.5);
    Renderer.spriteFit(Assets.prop('speaker'), w * 0.84, h * 0.20, spkSize, spkSize, 0.9, 0.5, true);

    // DJ bouncing behind the lanes
    const djH = Math.min(h * 0.175, 160);
    const djW = djH * (512 / 768);
    Renderer.sprite(Assets.char('dj'), w / 2, Math.max(82, h * 0.115) - beatPulse * 7, djW, djH);

    // Live dance floor crowd that fills up as you hit beats!
    const dancersCount = Math.min(CROWD_CAST.length, Math.floor(state.hype * CROWD_CAST.length + (state.hits >= 2 ? 1 : 0)));
    const crowdH = Math.min(h * 0.145, 128);
    const crowdW = crowdH * (512 / 768);
    const slots = [0.08, 0.92, 0.26, 0.74, 0.38, 0.62];
    for (let i = 0; i < dancersCount; i++) {
      const charId = i === 0 ? Save.data.outfit + '_front' : CROWD_CAST[i];
      const bounce = Math.abs(Math.sin((state.time * Math.PI * 2) + i * 0.9)) * (8 + beatPulse * 8);
      const cx = w * slots[i];
      const cy = h * 0.275 - bounce;
      Renderer.sprite(Assets.char(charId), cx, cy, crowdW, crowdH, 0.88, i % 2 === 1);
    }

    // Hype / Dance floor fill meter
    const barW = Math.min(w * 0.52, 260);
    const barY = Math.max(82, h * 0.105);
    Renderer.progress(w / 2 - barW / 2, barY, barW, state.hype, fever ? '#ffdc3d' : '#f4cf7a', 'rgba(16, 5, 10,0.55)', 7);
    if (fever) {
      Renderer.outlinedText('★ FEVER ★', w / 2, barY + 18, 12, '#ffdc3d');
    }

    const size = noteSize();
    const line = hitY();
    const laneW = Math.min(w * 0.20, 118);

    // Lane columns & hit receptors
    for (let i = 0; i < LANES; i++) {
      const x = laneX(i);
      const flash = state.laneFlash[i];
      ctx.save();
      const grad = ctx.createLinearGradient(0, h * 0.24, 0, h);
      grad.addColorStop(0, 'rgba(8, 2, 5,0)');
      grad.addColorStop(0.5, 'rgba(8, 2, 5,0.34)');
      grad.addColorStop(1, 'rgba(8, 2, 5,0.72)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - laneW / 2, h * 0.24, laneW, h * 0.76);

      if (flash > 0.01) {
        ctx.globalAlpha = flash * 0.34;
        ctx.fillStyle = LANE_COLORS[i];
        ctx.fillRect(x - laneW / 2, h * 0.24, laneW, line - h * 0.24 + 22);
        ctx.globalAlpha = 1;
      }

      ctx.strokeStyle = LANE_COLORS[i] + '55';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x - laneW / 2, h * 0.26);
      ctx.lineTo(x - laneW / 2, h);
      ctx.moveTo(x + laneW / 2, h * 0.26);
      ctx.lineTo(x + laneW / 2, h);
      ctx.stroke();

      // Hit line & receptor ring
      ctx.strokeStyle = LANE_COLORS[i];
      ctx.globalAlpha = 0.65 + flash * 0.35;
      ctx.lineWidth = 2.5 + flash * 2;
      ctx.beginPath();
      ctx.moveTo(x - laneW / 2 + 6, line);
      ctx.lineTo(x + laneW / 2 - 6, line);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x, line, size * (0.48 + flash * 0.14), 0, Math.PI * 2);
      ctx.fillStyle = flash > 0.05 ? LANE_COLORS[i] + '55' : 'rgba(16, 5, 10,0.55)';
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (w >= 720) {
        Renderer.text(LANE_KEYS[i], x, line, 12, 'rgba(255,243,220,0.72)', 'center', 800, 'system-ui, sans-serif');
      }
    }

    // Notes (neon vinyl beat discs)
    for (const note of state.notes) {
      if (note.dead) continue;
      const x = laneX(note.lane);
      const color = LANE_COLORS[note.lane];
      const r = size * 0.44;
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, note.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = 'rgba(255,243,220,0.95)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(x, note.y, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#140608';
      ctx.beginPath();
      ctx.arc(x, note.y, r * 0.34, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff3dc';
      ctx.beginPath();
      ctx.arc(x, note.y, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (state.hintAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = state.hintAlpha * 0.9;
      const hint = w >= 720
        ? (api.lang === 'en' ? 'PRESS D F J K OR 1 2 3 4 ON THE BEAT!' : 'PREMI D F J K O 1 2 3 4 A TEMPO!')
        : (api.lang === 'en' ? 'TAP THE 4 PADS ON THE LINE!' : 'TOCCA I 4 TASTI SULLA LINEA!');
      Renderer.outlinedText(hint, w / 2, line - 54, Math.min(14, w * 0.036), '#fff3dc');
      ctx.restore();
    }

    FX.draw(ctx);
    FX.drawFlash(ctx, w, h);
  }

  function pointerDown(x, y) {
    if (y < Renderer.h * 0.42) return;
    const lane = Math.max(0, Math.min(LANES - 1, Math.floor(x / (Renderer.w / LANES))));
    hit(lane);
  }

  function key(code) {
    if (code === 'Digit1' || code === 'KeyD') hit(0);
    else if (code === 'Digit2' || code === 'KeyF') hit(1);
    else if (code === 'Digit3' || code === 'KeyJ') hit(2);
    else if (code === 'Digit4' || code === 'KeyK') hit(3);
  }

  function action(name) {
    if (name === 'lane0') hit(0);
    else if (name === 'lane1') hit(1);
    else if (name === 'lane2') hit(2);
    else if (name === 'lane3') hit(3);
  }

  function start() {
    reset();
    hud();
    Audio.startMusic('dj');
    FX.floatText(Renderer.w / 2, Renderer.h * 0.44, 'DJ SET!', '#ffdc3d', 26);
  }

  function destroy() {}

  return { start, update, draw, pointerDown, key, action, destroy };
}

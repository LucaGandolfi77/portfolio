/* ═══════════════════════════════════════════════════════════════
   SCALPEL-2 — Surgical Scene
   One persistent render callback owns the operating theatre:
   background, organ, holographic reticle and ambient particles.
   ═══════════════════════════════════════════════════════════════ */

var S2 = S2 || {};

S2.Scene = (function() {
  'use strict';

  var active = false;
  var chapter = null;
  var organId = null;
  var enteredAt = 0;
  var time = 0;
  var flash = 0;
  var flashColor = '56, 214, 255';
  var dust = [];
  var removeRender = null;

  var ORGAN_ANIM = {
    heart: 'heartbeat',
    brain: 'breathe',
    airway: 'breathe',
    alien_lungs: 'breathe',
    uterus: 'breathe',
    bloodstream: 'flow',
    appendix: 'inflame',
    gallbladder: 'inflame',
    kidney: 'breathe',
    hip: 'still',
    knee: 'still',
    chest: 'breathe',
    bones: 'still',
    esophagus: 'still'
  };

  function init() {
    if (removeRender) return;
    removeRender = S2.Renderer.onRender(render);
    for (var i = 0; i < 34; i++) {
      dust.push({
        x: Math.random(),
        y: Math.random(),
        r: 0.6 + Math.random() * 2.2,
        speed: 0.00008 + Math.random() * 0.00022,
        drift: (Math.random() - 0.5) * 0.00012,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.12 + Math.random() * 0.35
      });
    }
  }

  function enter(nextChapter) {
    init();
    chapter = nextChapter || null;
    organId = chapter ? chapter.organ : null;
    active = true;
    enteredAt = performance.now();
    time = 0;
    flash = 0;
  }

  function exit() {
    active = false;
    chapter = null;
    organId = null;
  }

  function setOrgan(id, nextChapter) {
    init();
    organId = id;
    chapter = nextChapter || chapter;
    active = true;
    enteredAt = performance.now();
  }

  function pulse(color) {
    flash = 1;
    if (color === 'red') flashColor = '255, 92, 92';
    else if (color === 'green') flashColor = '74, 255, 168';
    else flashColor = '56, 214, 255';
  }

  function cover(ctx, img, w, h, zoom, ox, oy) {
    var iw = img.width;
    var ih = img.height;
    var scale = Math.max(w / iw, h / ih) * zoom;
    var dw = iw * scale;
    var dh = ih * scale;
    ctx.drawImage(img, (w - dw) / 2 + ox, (h - dh) / 2 + oy, dw, dh);
  }

  function drawBackground(ctx, w, h) {
    var field = S2.Assets.background('field');
    if (field) {
      var z = 1.045 + Math.sin(time * 0.0004) * 0.008;
      var ox = Math.sin(time * 0.00023) * 6;
      var oy = Math.cos(time * 0.00019) * 4;
      cover(ctx, field, w, h, z, ox, oy);
      ctx.fillStyle = 'rgba(2, 8, 18, 0.36)';
      ctx.fillRect(0, 0, w, h);
    } else {
      var g = ctx.createRadialGradient(w / 2, h * 0.44, 0, w / 2, h * 0.44, Math.max(w, h) * 0.75);
      g.addColorStop(0, '#17354f');
      g.addColorStop(0.45, '#0b1d31');
      g.addColorStop(1, '#050b14');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    /* Overhead surgical light */
    var light = ctx.createRadialGradient(w / 2, -h * 0.08, 0, w / 2, h * 0.2, Math.max(w, h) * 0.72);
    light.addColorStop(0, 'rgba(150, 230, 255, 0.18)');
    light.addColorStop(0.35, 'rgba(70, 160, 220, 0.08)');
    light.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);
  }

  function organPulse(id, t) {
    var anim = ORGAN_ANIM[id] || 'still';
    var scale = 1;
    var sx = 1;
    var sy = 1;
    var rot = 0;

    if (anim === 'heartbeat') {
      var b1 = Math.pow(Math.max(0, Math.sin(t * 0.0085)), 8);
      var b2 = Math.pow(Math.max(0, Math.sin(t * 0.0085 - 0.55)), 8) * 0.55;
      scale = 1 + (b1 + b2) * 0.038;
    } else if (anim === 'breathe') {
      sx = 1 + Math.sin(t * 0.0018) * 0.014;
      sy = 1 - Math.sin(t * 0.0018) * 0.008;
    } else if (anim === 'inflame') {
      scale = 1 + Math.sin(t * 0.0034) * 0.012;
    } else if (anim === 'flow') {
      rot = Math.sin(t * 0.0009) * 0.025;
      scale = 1 + Math.sin(t * 0.0022) * 0.01;
    }

    return { scale: scale, sx: sx, sy: sy, rot: rot };
  }

  function drawHoloRing(ctx, cx, cy, radius, t) {
    var cyan = '56, 214, 255';
    ctx.save();
    ctx.translate(cx, cy);

    /* Outer broken ring */
    ctx.save();
    ctx.rotate(t * 0.00018);
    ctx.strokeStyle = 'rgba(' + cyan + ', 0.38)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([radius * 0.14, radius * 0.07, radius * 0.03, radius * 0.07]);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    /* Counter-rotating arc */
    ctx.save();
    ctx.rotate(-t * 0.00027);
    ctx.strokeStyle = 'rgba(' + cyan + ', 0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([]);
    for (var i = 0; i < 3; i++) {
      var a0 = (i / 3) * Math.PI * 2 + 0.25;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.93, a0, a0 + 0.5);
      ctx.stroke();
    }
    ctx.restore();

    /* Tick marks */
    ctx.strokeStyle = 'rgba(' + cyan + ', 0.3)';
    ctx.lineWidth = 1;
    for (var j = 0; j < 32; j++) {
      var a = (j / 32) * Math.PI * 2 + t * 0.0001;
      var inner = radius * (j % 4 === 0 ? 1.02 : 1.045);
      var outer = radius * 1.065;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
      ctx.stroke();
    }

    /* Four corner brackets */
    ctx.strokeStyle = 'rgba(' + cyan + ', 0.55)';
    ctx.lineWidth = 2;
    var r = radius * 1.12;
    for (var k = 0; k < 4; k++) {
      var ang = Math.PI / 4 + k * Math.PI / 2;
      var bx = Math.cos(ang) * r;
      var by = Math.sin(ang) * r;
      ctx.beginPath();
      ctx.arc(0, 0, r, ang - 0.12, ang + 0.12);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx * 0.92, by * 0.92, 2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(' + cyan + ', 0.8)';
      ctx.fill();
    }

    ctx.restore();
  }

  function drawDust(ctx, w, h, t) {
    for (var i = 0; i < dust.length; i++) {
      var p = dust[i];
      var y = (p.y - t * p.speed) % 1;
      if (y < 0) y += 1;
      var x = (p.x + Math.sin(t * 0.0004 + p.phase) * 0.02 + t * p.drift) % 1;
      if (x < 0) x += 1;
      var alpha = p.alpha * (0.55 + 0.45 * Math.sin(t * 0.001 + p.phase));
      ctx.beginPath();
      ctx.arc(x * w, y * h, p.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(140, 225, 255, ' + alpha.toFixed(3) + ')';
      ctx.fill();
    }
  }

  function render(ctx, w, h, frame) {
    if (!active) return;
    time = performance.now() - enteredAt;

    drawBackground(ctx, w, h);

    var isPortrait = h > w;
    var size = Math.min(w, h) * (isPortrait ? 0.58 : 0.54);
    var cx = w / 2;
    var cy = h * (isPortrait ? 0.46 : 0.48);

    /* Glow pool behind organ */
    var glow = ctx.createRadialGradient(cx, cy, size * 0.1, cx, cy, size * 0.78);
    glow.addColorStop(0, 'rgba(52, 152, 219, 0.22)');
    glow.addColorStop(0.5, 'rgba(24, 92, 140, 0.12)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - size, cy - size, size * 2, size * 2);

    drawHoloRing(ctx, cx, cy, size * 0.55, time);

    var img = S2.Assets.organ(organId);
    var anim = organPulse(organId, time);
    var fade = Math.min(1, (performance.now() - enteredAt) / 450);
    fade = 1 - Math.pow(1 - fade, 3);

    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(cx, cy + Math.sin(time * 0.0016) * 4);
    ctx.rotate(anim.rot);
    ctx.scale(anim.scale * anim.sx, anim.scale * anim.sy);

    if (img) {
      /* Soft contact shadow under the organ */
      ctx.save();
      ctx.globalAlpha = 0.45 * fade;
      ctx.filter = 'blur(18px)';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.beginPath();
      ctx.ellipse(0, size * 0.34, size * 0.34, size * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.drawImage(img, -size / 2, -size / 2, size, size);
    } else {
      var fallback = S2.Organs && S2.Organs[organId];
      if (fallback && fallback.render) {
        fallback.render(ctx, 0, 0, size * 0.48, frame);
      }
    }
    ctx.restore();

    drawDust(ctx, w, h, time);

    /* Step / action flash */
    if (flash > 0) {
      var f = ctx.createRadialGradient(cx, cy, size * 0.2, cx, cy, size * 0.9);
      f.addColorStop(0, 'rgba(' + flashColor + ', ' + (flash * 0.22).toFixed(3) + ')');
      f.addColorStop(1, 'rgba(' + flashColor + ', 0)');
      ctx.fillStyle = f;
      ctx.fillRect(0, 0, w, h);
      flash = Math.max(0, flash - 0.035);
    }

    /* Bottom fade keeps the instrument bar legible */
    var bottom = ctx.createLinearGradient(0, h * 0.68, 0, h);
    bottom.addColorStop(0, 'rgba(3, 9, 18, 0)');
    bottom.addColorStop(1, 'rgba(3, 9, 18, 0.88)');
    ctx.fillStyle = bottom;
    ctx.fillRect(0, h * 0.68, w, h * 0.32);
  }

  return {
    init: init,
    enter: enter,
    exit: exit,
    setOrgan: setOrgan,
    pulse: pulse,
    isActive: function() { return active; }
  };

})();

window.S2 = window.S2 || {};
window.S2.Scene = S2.Scene;

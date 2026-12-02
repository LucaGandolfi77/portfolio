/* ═══════════════════════════════════════════════════════════════
   SCALPEL-2 — Step Engine
   ═══════════════════════════════════════════════════════════════ */

var S2 = S2 || {};

S2.Steps = (function() {
  'use strict';

  var currentStep = null;
  var stepIndex = 0;
  var steps = [];
  var activeInstrument = null;
  var stepTimer = null;
  var stepResults = [];
  var onStepCompleteCallback = null;
  var onAllCompleteCallback = null;

  /* ─── Step Types ─── */
  var STEP_TYPES = {
    tap: TapStep,
    swipe: SwipeStep,
    stitch: StitchStep,
    navigate: NavigateStep,
    timing: TimingStep,
    draw: DrawStep
  };

  /* ─── Named Surgical Paths ─── */
  function hashName(name) {
    var h = 0;
    for (var i = 0; i < name.length; i++) {
      h = ((h << 5) - h + name.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
  }

  function buildPathPoints(name, w, h, mode) {
    var cx = w / 2;
    var cy = h / 2;
    var unit = Math.min(w, h) * 0.52;
    var seed = hashName(name || 'incision');
    var phase = (seed % 100) / 100 * Math.PI * 2;
    var count = 42;
    var points = [];

    var isVertical = /throat|esophagus|airway|alien_chest|alien_lungs|monitor|scan|bubble|clot|brain_scan|kidney_scan|pressure|oxygen|ventilat/i.test(name);
    var isDiagonal = /remove|extract|graft|placenta|gallbladder|object|stone|tumor|bypass|tunnel|duct|clot|repair|seal|finish|wrap|set/i.test(name);
    var isZigzag = /throat|esophagus|zigzag|nerve/i.test(name);

    for (var i = 0; i < count; i++) {
      var t = i / (count - 1);
      var x, y;

      if (isVertical) {
        y = cy - unit * 0.62 + t * unit * 1.24;
        var sway = isZigzag ? Math.sin(t * Math.PI * 5 + phase) * unit * 0.14 : Math.sin(t * Math.PI * 2 + phase) * unit * 0.09;
        x = cx + sway;
      } else if (isDiagonal) {
        x = cx - unit * 0.52 + t * unit * 1.04;
        y = cy - unit * 0.28 + t * unit * 0.56 + Math.sin(t * Math.PI * 2 + phase) * unit * 0.08;
      } else {
        x = cx - unit * 0.56 + t * unit * 1.12;
        var arc = mode === 'navigate' ? Math.sin(t * Math.PI) * unit * 0.14 : Math.sin(t * Math.PI * 2 + phase) * unit * 0.07;
        y = cy + arc;
      }

      points.push({ x: x, y: y });
    }

    return points;
  }

  /* ─── Base Step Class ─── */
  function BaseStep(config) {
    this.config = config;
    this.type = config.type;
    this.instrument = config.instrument;
    this.desc = config.desc || '';
    this.timeLimit = config.timeLimit || 10000;
    this.completed = false;
    this.failed = false;
    this.accuracy = 0;
    this.targets = [];
    this.interacted = false;
  }

  BaseStep.prototype.start = function() {
    activeInstrument = this.instrument;
    S2.HUD.setActiveInstrument(this.instrument);
    S2.HUD.showTimer(this.timeLimit, this.timeLimit);
    S2.Input.setActive(true);

    var self = this;
    stepTimer = S2.Timer.create(this.timeLimit, {
      onTick: function(remaining, pct) {
        S2.HUD.updateTimer(remaining, self.timeLimit);
      },
      onDanger: function() {
        S2.Toast.warning('Time running out!');
      },
      onComplete: function() {
        self.fail();
      }
    });
    stepTimer.start();
  };

  BaseStep.prototype.complete = function(accuracy) {
    this.completed = true;
    this.accuracy = Math.round(accuracy);
    S2.Input.setActive(false);
    if (stepTimer) stepTimer.stop();
    S2.HUD.hideTimer();

    stepResults.push({
      type: this.type,
      instrument: this.instrument,
      accuracy: this.accuracy,
      completed: true
    });

    S2.Audio.play('success');
    S2.Audio.hapticSuccess();
    S2.HUD.showAccuracy('+' + this.accuracy + '%', accuracy >= 90 ? 'perfect' : 'good');
    S2.HUD.updateStepDots(stepIndex + 1);
    S2.Scene.pulse('green');

    S2.Particles.emitBurst(
      S2.Renderer.getWidth() / 2,
      S2.Renderer.getHeight() / 2,
      'heal',
      15
    );

    if (onStepCompleteCallback) {
      onStepCompleteCallback(this, stepIndex, steps.length);
    }
  };

  BaseStep.prototype.fail = function() {
    this.failed = true;
    this.accuracy = 0;
    S2.Input.setActive(false);
    if (stepTimer) stepTimer.stop();
    S2.HUD.hideTimer();

    stepResults.push({
      type: this.type,
      instrument: this.instrument,
      accuracy: 0,
      completed: false
    });

    S2.Audio.play('miss');
    S2.Audio.hapticFail();
    S2.HUD.showAccuracy('MISS', 'miss');
    S2.HUD.markStepFailed(stepIndex);
    S2.Scene.pulse('red');

    if (onStepCompleteCallback) {
      onStepCompleteCallback(this, stepIndex, steps.length);
    }
  };

  /* ─── Tap Step ─── */
  function TapStep(config) {
    BaseStep.call(this, config);
    this.pointsNeeded = config.points || 1;
    this.pointsHit = 0;
    this.hitRadius = config.hitRadius || 40;
  }

  TapStep.prototype = Object.create(BaseStep.prototype);

  TapStep.prototype.start = function() {
    BaseStep.prototype.start.call(this);
    this.generateTargets();

    var self = this;
    this._tapHandler = function(data) {
      self.onTap(data.x, data.y);
    };
    S2.Input.onTap(this._tapHandler);
  };

  TapStep.prototype.generateTargets = function() {
    var w = S2.Renderer.getWidth();
    var h = S2.Renderer.getHeight();
    var cx = w / 2;
    var cy = h / 2;

    this.targets = [];
    for (var i = 0; i < this.pointsNeeded; i++) {
      var angle = (i / this.pointsNeeded) * Math.PI * 2 - Math.PI / 2;
      var r = Math.min(w, h) * 0.24;
      this.targets.push({
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r,
        hit: false
      });
    }

    var self = this;
    this._removeRender = S2.Renderer.onRender(function(ctx, w, h, frame) {
      for (var i = 0; i < self.targets.length; i++) {
        var t = self.targets[i];
        if (t.hit) continue;
        var pulse = Math.sin(frame * 0.1 + i * 0.8) * 4 + 19;

        var glow = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, pulse * 1.6);
        glow.addColorStop(0, 'rgba(56, 214, 255, 0.22)');
        glow.addColorStop(1, 'rgba(56, 214, 255, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(t.x - pulse * 1.6, t.y - pulse * 1.6, pulse * 3.2, pulse * 3.2);

        S2.Renderer.drawCircleStroke(t.x, t.y, pulse, 'rgba(126, 232, 255, 0.75)', 1.5, 0.9);
        S2.Renderer.drawCircleStroke(t.x, t.y, 8, 'rgba(180, 245, 255, 0.9)', 1.5, 0.9);
        S2.Renderer.drawLine(t.x - 12, t.y, t.x - 5, t.y, 'rgba(180, 245, 255, 0.8)', 1.5, 0.9);
        S2.Renderer.drawLine(t.x + 5, t.y, t.x + 12, t.y, 'rgba(180, 245, 255, 0.8)', 1.5, 0.9);
        S2.Renderer.drawLine(t.x, t.y - 12, t.x, t.y - 5, 'rgba(180, 245, 255, 0.8)', 1.5, 0.9);
        S2.Renderer.drawLine(t.x, t.y + 5, t.x, t.y + 12, 'rgba(180, 245, 255, 0.8)', 1.5, 0.9);
      }
    });
  };

  TapStep.prototype.onTap = function(x, y) {
    if (this.completed || this.failed) return;

    for (var i = 0; i < this.targets.length; i++) {
      var t = this.targets[i];
      if (t.hit) continue;

      var dx = x - t.x;
      var dy = y - t.y;
      var dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < this.hitRadius) {
        t.hit = true;
        this.pointsHit++;
        S2.Audio.play('hit');
        S2.Particles.emitBurst(t.x, t.y, 'spark', 8);

        if (this.pointsHit >= this.pointsNeeded) {
          this.complete(100);
        }
        return;
      }
    }

    S2.Audio.play('miss');
    this.interacted = true;
  };

  TapStep.prototype.cleanup = function() {
    if (this._removeRender) this._removeRender();
    S2.Input.clearAll();
  };

  /* ─── Swipe Step ─── */
  function SwipeStep(config) {
    BaseStep.call(this, config);
    this.pathType = config.path || 'straight';
    this.pathPoints = [];
    this.pathProgress = 0;
  }

  SwipeStep.prototype = Object.create(BaseStep.prototype);

  SwipeStep.prototype.start = function() {
    BaseStep.prototype.start.call(this);
    this.generatePath();

    var self = this;
    this._moveHandler = function(data) {
      self.onSwipeMove(data.x, data.y);
    };
    this._endHandler = function(data) {
      self.onSwipeEnd(data);
    };
    S2.Input.onMove(this._moveHandler);
    S2.Input.onEnd(this._endHandler);
  };

  SwipeStep.prototype.generatePath = function() {
    var w = S2.Renderer.getWidth();
    var h = S2.Renderer.getHeight();

    this.pathPoints = buildPathPoints(this.pathType, w, h, 'swipe');
    var self = this;

    this._removeRender = S2.Renderer.onRender(function(ctx, w, h, frame) {
      if (self.pathPoints.length < 2) return;
      var pts = self.pathPoints;
      var last = pts.length - 1;
      var end = Math.max(1, Math.floor(self.pathProgress * last));

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      /* Wide glow under the cut line */
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = 'rgba(56, 214, 255, 0.10)';
      ctx.lineWidth = 18;
      ctx.stroke();

      /* Dashed guide */
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var j = 1; j < pts.length; j++) ctx.lineTo(pts[j].x, pts[j].y);
      ctx.setLineDash([6, 9]);
      ctx.strokeStyle = 'rgba(126, 232, 255, 0.38)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      /* Completed part of the incision */
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var k = 1; k <= end; k++) ctx.lineTo(pts[k].x, pts[k].y);
      ctx.strokeStyle = '#8ceaff';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#38d6ff';
      ctx.shadowBlur = 14;
      ctx.stroke();
      ctx.shadowBlur = 0;

      /* Tick dots */
      for (var d = 0; d < pts.length; d += 3) {
        var done = d <= end;
        ctx.beginPath();
        ctx.arc(pts[d].x, pts[d].y, done ? 2.2 : 1.4, 0, Math.PI * 2);
        ctx.fillStyle = done ? 'rgba(180, 245, 255, 0.9)' : 'rgba(126, 232, 255, 0.3)';
        ctx.fill();
      }

      /* Start marker */
      var pulse = Math.sin(frame * 0.11) * 3 + 11;
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, pulse, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(126, 232, 255, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#8ceaff';
      ctx.fill();

      /* End arrow */
      var tip = pts[last];
      var prev = pts[last - 1];
      var angle = Math.atan2(tip.y - prev.y, tip.x - prev.x);
      ctx.save();
      ctx.translate(tip.x, tip.y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-12, -6);
      ctx.lineTo(-12, 6);
      ctx.closePath();
      ctx.fillStyle = 'rgba(126, 232, 255, 0.8)';
      ctx.fill();
      ctx.restore();

      /* Glowing cutting head */
      if (self.pathProgress > 0.01) {
        var head = pts[Math.min(end, last)];
        var glow = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 22);
        glow.addColorStop(0, 'rgba(180, 245, 255, 0.75)');
        glow.addColorStop(1, 'rgba(56, 214, 255, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(head.x - 22, head.y - 22, 44, 44);
      }

      ctx.restore();
    });
  };

  SwipeStep.prototype.onSwipeMove = function(x, y) {
    if (this.completed || this.failed) return;

    var closest = this.findClosestPoint(x, y);
    if (closest > this.pathProgress) {
      this.pathProgress = closest;
      if (S2.Particles && Math.random() < 0.45) {
        S2.Particles.emitAt(x, y, 'spark');
      }
    }
  };

  SwipeStep.prototype.onSwipeEnd = function(data) {
    if (this.completed || this.failed) return;

    var accuracy = Math.round(this.pathProgress * 100);
    if (this.pathProgress >= 0.18) {
      this.complete(accuracy);
    } else {
      this.fail();
    }
  };

  SwipeStep.prototype.findClosestPoint = function(x, y) {
    var closest = 0;
    var minDist = Infinity;

    for (var i = 0; i < this.pathPoints.length; i++) {
      var p = this.pathPoints[i];
      var dx = x - p.x;
      var dy = y - p.y;
      var dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 50 && dist < minDist) {
        minDist = dist;
        closest = i / (this.pathPoints.length - 1);
      }
    }

    return closest;
  };

  SwipeStep.prototype.cleanup = function() {
    if (this._removeRender) this._removeRender();
    S2.Input.clearAll();
  };

  /* ─── Stitch Step ─── */
  function StitchStep(config) {
    BaseStep.call(this, config);
    this.pointsNeeded = config.points || 5;
    this.pointsHit = 0;
    this.mistakes = 0;
    this.currentSide = 0;
  }

  StitchStep.prototype = Object.create(BaseStep.prototype);

  StitchStep.prototype.start = function() {
    BaseStep.prototype.start.call(this);
    this.generateTargets();

    var self = this;
    this._tapHandler = function(data) {
      self.onTap(data.x, data.y);
    };
    S2.Input.onTap(this._tapHandler);
  };

  StitchStep.prototype.generateTargets = function() {
    var w = S2.Renderer.getWidth();
    var h = S2.Renderer.getHeight();
    var cx = w / 2;
    var cy = h / 2;

    this.targets = [];
    for (var i = 0; i < this.pointsNeeded; i++) {
      var side = i % 2 === 0 ? -1 : 1;
      var yOff = (i - this.pointsNeeded / 2) * 30;
      this.targets.push({
        x: cx + side * 40,
        y: cy + yOff,
        side: side,
        hit: false
      });
    }

    var self = this;
    this._removeRender = S2.Renderer.onRender(function(ctx, w, h, frame) {
      /* Open wound */
      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 40, cy - 70);
      ctx.lineTo(cx - 40, cy + 70);
      ctx.moveTo(cx + 40, cy - 70);
      ctx.lineTo(cx + 40, cy + 70);
      ctx.strokeStyle = 'rgba(231, 76, 60, 0.35)';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 150, 140, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      /* Thread between the two edges */
      for (var s = 0; s < self.targets.length; s += 2) {
        if (s + 1 >= self.targets.length) break;
        var a = self.targets[s];
        var b = self.targets[s + 1];
        if (!a.hit || !b.hit) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = 'rgba(243, 156, 18, 0.75)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      for (var i = 0; i < self.targets.length; i++) {
        var t = self.targets[i];
        if (t.hit) {
          S2.Renderer.drawCircle(t.x, t.y, 5, 'rgba(243, 156, 18, 0.8)');
          continue;
        }
        var isNext = t.side === self.currentSide;
        var pulse = Math.sin(frame * 0.1 + i) * 3 + 11;
        var color = isNext ? 'rgba(255, 209, 102, 0.95)' : 'rgba(243, 156, 18, 0.45)';
        S2.Renderer.drawCircle(t.x, t.y, pulse, isNext ? 'rgba(243, 156, 18, 0.25)' : 'rgba(243, 156, 18, 0.08)');
        S2.Renderer.drawCircleStroke(t.x, t.y, 10, color, isNext ? 2 : 1.2, 0.95);
      }
    });
  };

  StitchStep.prototype.onTap = function(x, y) {
    if (this.completed || this.failed) return;

    for (var i = 0; i < this.targets.length; i++) {
      var t = this.targets[i];
      if (t.hit) continue;

      var dx = x - t.x;
      var dy = y - t.y;
      var dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 40 && t.side === this.currentSide) {
        t.hit = true;
        this.pointsHit++;
        this.currentSide = this.currentSide === 0 ? 1 : 0;
        S2.Audio.play('sutures');
        S2.Particles.emitBurst(t.x, t.y, 'spark', 5);

        if (this.pointsHit >= this.pointsNeeded) {
          var accuracy = Math.max(30, 100 - this.mistakes * 10);
          this.complete(accuracy);
        }
        return;
      }
    }

    this.mistakes++;
    S2.Audio.play('miss');
  };

  StitchStep.prototype.cleanup = function() {
    if (this._removeRender) this._removeRender();
    S2.Input.clearAll();
  };

  /* ─── Navigate Step ─── */
  function NavigateStep(config) {
    BaseStep.call(this, config);
    this.pathType = config.path || 'straight';
    this.progress = 0;
  }

  NavigateStep.prototype = Object.create(BaseStep.prototype);

  NavigateStep.prototype.start = function() {
    BaseStep.prototype.start.call(this);
    this.generatePath();

    var self = this;
    this._moveHandler = function(data) {
      self.onMove(data.x, data.y);
    };
    this._endHandler = function(data) {
      self.onEnd(data);
    };
    S2.Input.onMove(this._moveHandler);
    S2.Input.onEnd(this._endHandler);
  };

  NavigateStep.prototype.generatePath = function() {
    var w = S2.Renderer.getWidth();
    var h = S2.Renderer.getHeight();

    this.pathPoints = buildPathPoints(this.pathType, w, h, 'navigate');
    var self = this;

    this._removeRender = S2.Renderer.onRender(function(ctx, w, h, frame) {
      if (self.pathPoints.length < 2) return;
      var pts = self.pathPoints;
      var last = pts.length - 1;
      var end = Math.min(Math.floor(self.progress * last), last);

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      /* Guide corridor */
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = 'rgba(178, 126, 255, 0.10)';
      ctx.lineWidth = 26;
      ctx.stroke();

      ctx.setLineDash([5, 10]);
      ctx.strokeStyle = 'rgba(196, 154, 255, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      /* Traversed part */
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var k = 1; k <= end; k++) ctx.lineTo(pts[k].x, pts[k].y);
      ctx.strokeStyle = '#d3b4ff';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#b27eff';
      ctx.shadowBlur = 14;
      ctx.stroke();
      ctx.shadowBlur = 0;

      /* Start and target */
      var pulse = Math.sin(frame * 0.1) * 3 + 9;
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, pulse, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(211, 180, 255, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      var target = pts[last];
      ctx.save();
      ctx.translate(target.x, target.y);
      ctx.rotate(Math.PI / 4 + Math.sin(frame * 0.05) * 0.08);
      var tSize = 7 + Math.sin(frame * 0.1) * 1.5;
      ctx.strokeStyle = 'rgba(211, 180, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-tSize, -tSize, tSize * 2, tSize * 2);
      ctx.restore();

      /* Probe head */
      if (self.progress > 0.01) {
        var head = pts[end];
        var glow = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 24);
        glow.addColorStop(0, 'rgba(226, 205, 255, 0.8)');
        glow.addColorStop(1, 'rgba(178, 126, 255, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(head.x - 24, head.y - 24, 48, 48);
      }

      ctx.restore();
    });
  };

  NavigateStep.prototype.onMove = function(x, y) {
    if (this.completed || this.failed) return;

    var newProgress = this.findProgress(x, y);
    if (newProgress > this.progress) {
      this.progress = Math.min(newProgress, 1);
      if (S2.Particles && Math.random() < 0.4) {
        S2.Particles.emitAt(x, y, 'spark');
      }
    }

    if (this.progress >= 0.9) {
      this.complete(this.progress * 100);
    }
  };

  NavigateStep.prototype.onEnd = function(data) {
    if (this.completed || this.failed) return;

    if (this.progress >= 0.5) {
      this.complete(this.progress * 100);
    }
  };

  NavigateStep.prototype.findProgress = function(x, y) {
    var closest = 0;
    var minDist = Infinity;

    for (var i = 0; i < this.pathPoints.length; i++) {
      var p = this.pathPoints[i];
      var dx = x - p.x;
      var dy = y - p.y;
      var dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 60 && dist < minDist) {
        minDist = dist;
        closest = i / (this.pathPoints.length - 1);
      }
    }

    return closest;
  };

  NavigateStep.prototype.cleanup = function() {
    if (this._removeRender) this._removeRender();
    S2.Input.clearAll();
  };

  /* ─── Timing Step ─── */
  function TimingStep(config) {
    BaseStep.call(this, config);
    this.target = config.target || 0.5;
    this.markerPos = 0;
    this.markerSpeed = config.speed || 0.02;
    this.markerDir = 1;
  }

  TimingStep.prototype = Object.create(BaseStep.prototype);

  TimingStep.prototype.start = function() {
    BaseStep.prototype.start.call(this);

    var self = this;
    this._tapHandler = function() {
      self.onTap();
    };
    S2.Input.onTap(this._tapHandler);

    this._removeRender = S2.Renderer.onRender(function(ctx, w, h, frame) {
      var barW = w * 0.6;
      var barH = 20;
      var barX = (w - barW) / 2;
      var barY = h * 0.4;

      S2.Renderer.drawRoundRect(barX, barY, barW, barH, 4, 'rgba(255, 255, 255, 0.1)');

      var targetX = barX + self.target * barW;
      S2.Renderer.drawRoundRect(targetX - 15, barY, 30, barH, 4, 'rgba(39, 174, 96, 0.4)');

      var markerX = barX + self.markerPos * barW;
      S2.Renderer.drawCircle(markerX, barY + barH / 2, 8, '#f39c12');
    });

    this._updateInterval = setInterval(function() {
      self.markerPos += self.markerSpeed * self.markerDir;
      if (self.markerPos >= 1 || self.markerPos <= 0) {
        self.markerDir *= -1;
      }
    }, 16);
  };

  TimingStep.prototype.onTap = function() {
    if (this.completed || this.failed) return;

    var diff = Math.abs(this.markerPos - this.target);
    var accuracy = Math.max(0, 100 - diff * 200);

    if (diff < 0.15) {
      this.complete(accuracy);
    } else if (diff < 0.3) {
      this.complete(accuracy);
    } else {
      this.complete(accuracy);
    }
  };

  TimingStep.prototype.cleanup = function() {
    if (this._removeRender) this._removeRender();
    if (this._updateInterval) clearInterval(this._updateInterval);
    S2.Input.clearAll();
  };

  /* ─── Draw Step ─── */
  function DrawStep(config) {
    BaseStep.call(this, config);
    this.drawPoints = [];
  }

  DrawStep.prototype = Object.create(BaseStep.prototype);

  DrawStep.prototype.start = function() {
    BaseStep.prototype.start.call(this);

    var self = this;
    this._drawHandler = function(data) {
      self.onDraw(data.points);
    };
    this._endHandler = function() {
      self.onEnd();
    };
    S2.Input.onDraw(this._drawHandler);
    S2.Input.onEnd(this._endHandler);

    this._removeRender = S2.Renderer.onRender(function(ctx, w, h, frame) {
      var cx = w / 2;
      var cy = h / 2;
      S2.Renderer.drawCircleStroke(cx, cy, 60, 'rgba(155, 89, 182, 0.3)', 2);

      if (self.drawPoints.length > 1) {
        S2.Renderer.drawPath(self.drawPoints, '#9b59b6', 3, false, 0.8);
      }
    });
  };

  DrawStep.prototype.onDraw = function(points) {
    this.drawPoints = points || [];
  };

  DrawStep.prototype.onEnd = function() {
    if (this.completed || this.failed) return;

    if (this.drawPoints.length > 10) {
      var accuracy = Math.min(100, 70 + Math.random() * 30);
      this.complete(accuracy);
    } else {
      this.fail();
    }
  };

  DrawStep.prototype.cleanup = function() {
    if (this._removeRender) this._removeRender();
    S2.Input.clearAll();
  };

  /* ─── Step Management ─── */
  function stop() {
    if (currentStep) {
      currentStep.cleanup();
      currentStep = null;
    }
    if (stepTimer) {
      stepTimer.stop();
      stepTimer = null;
    }
    S2.Input.setActive(false);
    S2.Input.clearAll();
  }

  function startSteps(procedureSteps, onStepComplete, onAllComplete) {
    stop();
    steps = procedureSteps.slice();
    stepIndex = 0;
    stepResults = [];
    onStepCompleteCallback = onStepComplete;
    onAllCompleteCallback = onAllComplete;

    if (S2.HUD && S2.HUD.buildStepDots) {
      S2.HUD.buildStepDots(steps.length);
    }

    startNextStep();
  }

  function startNextStep() {
    if (stepIndex >= steps.length) {
      if (onAllCompleteCallback) {
        onAllCompleteCallback(stepResults);
      }
      return;
    }

    var config = steps[stepIndex];
    var StepClass = STEP_TYPES[config.type];

    if (!StepClass) {
      console.error('[Steps] Unknown step type:', config.type);
      stepIndex++;
      startNextStep();
      return;
    }

    if (S2.HUD && S2.HUD.setStepInfo) {
      S2.HUD.setStepInfo(config.desc, stepIndex, steps.length);
    }

    currentStep = new StepClass(config);
    currentStep.start();
  }

  function onInstrumentSelect(instrumentId) {
    if (currentStep && !currentStep.completed && !currentStep.failed) {
      if (instrumentId !== currentStep.instrument) {
        S2.Audio.play('miss');
        S2.HUD.showWrongInstrument(instrumentId);
      }
    }
  }

  function advanceStep() {
    if (currentStep) {
      currentStep.cleanup();
      currentStep = null;
    }
    if (stepTimer) {
      stepTimer.stop();
      stepTimer = null;
    }
    stepIndex++;
    startNextStep();
  }

  function getStepIndex() {
    return stepIndex;
  }

  function getStepCount() {
    return steps.length;
  }

  function getResults() {
    return stepResults;
  }

  return {
    startSteps: startSteps,
    stop: stop,
    advanceStep: advanceStep,
    onInstrumentSelect: onInstrumentSelect,
    getStepIndex: getStepIndex,
    getStepCount: getStepCount,
    getResults: getResults,
    STEP_TYPES: STEP_TYPES
  };

})();

window.S2 = window.S2 || {};
window.S2.Steps = S2.Steps;

/* ═══════════════════════════════════════════════════════════════
   SCALPEL-2 — HUD System
   ═══════════════════════════════════════════════════════════════ */

var S2 = S2 || {};

S2.HUD = (function() {
  'use strict';

  var hud, score, combo, accuracy, timerBar, timerFill, timerText;
  var instrumentBar, powerupBar, stepDots, stepIndexEl, stepNameEl, hrEl, pauseBtn;
  var ecg;
  var visible = false;
  var stepTotal = 0;
  var failedSteps = {};

  function init() {
    hud = document.getElementById('hud');
    score = document.getElementById('hud-score');
    combo = document.getElementById('hud-combo');
    accuracy = document.getElementById('hud-accuracy');
    timerBar = document.getElementById('timer-bar');
    timerFill = document.getElementById('timer-fill');
    timerText = document.getElementById('timer-text');
    instrumentBar = document.getElementById('instrument-bar');
    powerupBar = document.getElementById('powerup-bar');
    stepDots = document.getElementById('step-dots');
    stepIndexEl = document.getElementById('hud-step-index');
    stepNameEl = document.getElementById('hud-step-name');
    hrEl = document.getElementById('hud-hr');
    pauseBtn = document.getElementById('hud-pause');
    ecg = document.getElementById('ecg-mini');

    if (pauseBtn) {
      pauseBtn.addEventListener('click', function() {
        if (S2.Audio) { S2.Audio.play('click'); S2.Audio.hapticTap(); }
        var state = S2.StateMachine ? S2.StateMachine.getState() : null;
        if (state === 'sandbox' && S2.Sandbox) {
          S2.Sandbox.pausePractice();
        } else if (S2.Story) {
          S2.Story.pauseSurgery();
        }
      });
    }
  }

  function show() {
    if (hud) hud.classList.remove('hidden');
    if (ecg) ecg.classList.add('show');
    visible = true;
  }

  function hide() {
    if (hud) hud.classList.add('hidden');
    if (timerBar) timerBar.classList.add('hidden');
    if (instrumentBar) instrumentBar.classList.add('hidden');
    if (powerupBar) powerupBar.classList.add('hidden');
    if (ecg) ecg.classList.remove('show');
    visible = false;
  }

  function updateScore(value) {
    if (score) score.textContent = value;
  }

  function updateCombo(value) {
    if (combo) {
      combo.textContent = 'x' + value;
      combo.classList.toggle('hot', value >= 3);
      if (value > 1) {
        combo.classList.remove('bump');
        void combo.offsetWidth;
        combo.classList.add('bump');
      }
    }
  }

  function updateAccuracy(value) {
    if (accuracy) {
      accuracy.textContent = value + '%';
      accuracy.className = '';
      if (value >= 80) accuracy.classList.add('good');
      else if (value >= 50) accuracy.classList.add('warn');
      else accuracy.classList.add('bad');
    }
  }

  function showTimer(remaining, total) {
    if (timerBar) timerBar.classList.remove('hidden');
    updateTimer(remaining, total);
  }

  function hideTimer() {
    if (timerBar) timerBar.classList.add('hidden');
  }

  function updateTimer(remaining, total) {
    var pct = Math.max(0, Math.min(100, (remaining / total) * 100));
    if (timerFill) {
      timerFill.style.width = pct + '%';
      timerFill.classList.toggle('danger', pct < 25);
    }
    if (timerText) timerText.textContent = Math.max(0, Math.ceil(remaining / 1000)) + 's';
  }

  function setVitals(hr) {
    if (hrEl) hrEl.textContent = hr;
  }

  function setStepInfo(desc, index, total) {
    stepTotal = total || stepTotal;
    if (stepIndexEl) stepIndexEl.textContent = 'STEP ' + (index + 1) + ' / ' + total;
    if (stepNameEl) {
      stepNameEl.textContent = desc || '';
      stepNameEl.classList.remove('swap');
      void stepNameEl.offsetWidth;
      stepNameEl.classList.add('swap');
    }
    updateStepDots(index);
  }

  function buildStepDots(total) {
    stepTotal = total;
    failedSteps = {};
    if (!stepDots) return;
    var html = '';
    for (var i = 0; i < total; i++) {
      html += '<span class="step-dot" data-step="' + i + '"></span>';
    }
    stepDots.innerHTML = html;
  }

  function updateStepDots(index) {
    if (!stepDots) return;
    var dots = stepDots.querySelectorAll('.step-dot');
    for (var i = 0; i < dots.length; i++) {
      dots[i].classList.remove('active', 'completed', 'failed');
      if (i < index) {
        dots[i].classList.add(failedSteps[i] ? 'failed' : 'completed');
      } else if (i === index) {
        dots[i].classList.add('active');
      }
    }
  }

  function markStepFailed(index) {
    failedSteps[index] = true;
    updateStepDots(index + 1);
  }

  function setPausable(enabled) {
    if (pauseBtn) pauseBtn.classList.toggle('hidden', !enabled);
  }

  function instrumentImage(inst) {
    if (S2.Assets && S2.Assets.MANIFEST && S2.Assets.MANIFEST.instruments[inst.id]) {
      return S2.Assets.MANIFEST.instruments[inst.id];
    }
    return null;
  }

  function buildInstrumentBar(instruments, activeInstrument) {
    if (!instrumentBar) return;
    instrumentBar.classList.remove('hidden');

    var html = '';
    for (var i = 0; i < instruments.length; i++) {
      var inst = S2.Instruments[instruments[i]];
      if (!inst) continue;

      var classes = ['instrument-btn'];
      if (activeInstrument === inst.id) classes.push('active');

      html += '<button class="' + classes.join(' ') + '" data-instrument="' + inst.id + '" aria-label="' + inst.name + '">';
      var src = instrumentImage(inst);
      if (src) {
        html += '<img class="instrument-img" src="' + src + '" alt="" draggable="false">';
      } else {
        html += '<span class="instrument-icon">' + inst.icon + '</span>';
      }
      html += '<span class="instrument-label">' + inst.name + '</span>';
      html += '</button>';
    }

    instrumentBar.innerHTML = html;

    var buttons = instrumentBar.querySelectorAll('.instrument-btn');
    for (var j = 0; j < buttons.length; j++) {
      buttons[j].addEventListener('click', function() {
        var instId = this.getAttribute('data-instrument');
        if (S2.Audio) { S2.Audio.play('click'); S2.Audio.hapticTap(); }
        setActiveInstrument(instId);
        if (typeof S2.Steps !== 'undefined' && S2.Steps.onInstrumentSelect) {
          S2.Steps.onInstrumentSelect(instId);
        }
      });
    }
  }

  function setActiveInstrument(instrumentId) {
    if (!instrumentBar) return;
    var buttons = instrumentBar.querySelectorAll('.instrument-btn');
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      if (btn.getAttribute('data-instrument') === instrumentId) {
        btn.classList.add('active');
        btn.classList.remove('wrong');
      } else {
        btn.classList.remove('active');
      }
    }
  }

  function showWrongInstrument(instrumentId) {
    if (!instrumentBar) return;
    var buttons = instrumentBar.querySelectorAll('.instrument-btn');
    for (var i = 0; i < buttons.length; i++) {
      (function(btn) {
        if (btn.getAttribute('data-instrument') === instrumentId) {
          btn.classList.add('wrong');
          setTimeout(function() { btn.classList.remove('wrong'); }, 500);
        }
      })(buttons[i]);
    }
  }

  function showPowerups(powerups) {
    if (!powerupBar) return;
    if (!powerups || powerups.length === 0) {
      powerupBar.classList.add('hidden');
      return;
    }
    powerupBar.classList.remove('hidden');
    var html = '';
    for (var i = 0; i < powerups.length; i++) {
      html += '<div class="powerup-chip">' + powerups[i].icon + ' ' + powerups[i].name + '</div>';
    }
    powerupBar.innerHTML = html;
  }

  function showAccuracy(text, type) {
    var indicator = document.getElementById('accuracy-indicator');
    if (!indicator) return;
    indicator.textContent = text;
    indicator.className = 'show ' + type;
    setTimeout(function() {
      indicator.className = '';
    }, 800);
  }

  return {
    init: init,
    show: show,
    hide: hide,
    updateScore: updateScore,
    updateCombo: updateCombo,
    updateAccuracy: updateAccuracy,
    showTimer: showTimer,
    hideTimer: hideTimer,
    updateTimer: updateTimer,
    setVitals: setVitals,
    setPausable: setPausable,
    setStepInfo: setStepInfo,
    buildStepDots: buildStepDots,
    updateStepDots: updateStepDots,
    markStepFailed: markStepFailed,
    buildInstrumentBar: buildInstrumentBar,
    setActiveInstrument: setActiveInstrument,
    showWrongInstrument: showWrongInstrument,
    showPowerups: showPowerups,
    showAccuracy: showAccuracy
  };

})();

window.S2 = window.S2 || {};
window.S2.HUD = S2.HUD;

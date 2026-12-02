/* ═══════════════════════════════════════════════════════════════
   SCALPEL-2 — Sandbox Mode
   ═══════════════════════════════════════════════════════════════ */

var S2 = S2 || {};

S2.Sandbox = (function() {
  'use strict';

  var selectedInstrument = null;

  var ORGANS = [
    { id: 'appendix', name: 'Appendix', emoji: '🔴' },
    { id: 'esophagus', name: 'Esophagus', emoji: '🟤' },
    { id: 'heart', name: 'Heart', emoji: '❤️' },
    { id: 'brain', name: 'Brain', emoji: '🧠' },
    { id: 'alien_lungs', name: 'Alien Lungs', emoji: '👽' }
  ];

  function showSelect() {
    S2.StateMachine.transition(S2.StateMachine.STATES.SANDBOX_SELECT);

    var html = '<h1>SANDBOX</h1>';
    html += '<h2>Select an organ to practice</h2>';
    html += '<div class="chapter-list">';

    for (var i = 0; i < ORGANS.length; i++) {
      var organ = ORGANS[i];
      html += '<div class="chapter-card" data-organ="' + organ.id + '">';
      html += '<div class="ch-index">' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</div>';
      html += '<div class="ch-icon">' + organ.emoji + '</div>';
      html += '<div class="ch-info">';
      html += '<div class="ch-title">' + organ.name + '</div>';
      html += '<div class="ch-sub">Practice mode · No timer</div>';
      html += '</div>';
      html += '<div class="ch-status">▶</div>';
      html += '</div>';
    }

    html += '</div>';
    html += S2.Overlay.buildButton({ icon: '←', label: 'BACK', action: 'back' });

    S2.Overlay.show(html);

    var cards = document.querySelectorAll('.chapter-card');
    for (var j = 0; j < cards.length; j++) {
      cards[j].addEventListener('click', function() {
        var organId = this.getAttribute('data-organ');
        S2.Audio.play('click');
        S2.Audio.hapticTap();
        startPractice(organId);
      });
    }
  }

  var selectedOrgan = null;
  var currentProcedure = null;
  var currentChapter = null;
  var practicePaused = false;

  function pausePractice() {
    if (practicePaused) return;
    practicePaused = true;
    S2.Timer.pauseAll();
    S2.Input.setActive(false);

    var html = '<div class="screen-head">';
    html += '<div class="screen-kicker">PRACTICE MODE</div>';
    html += '<h1>PAUSED</h1>';
    if (selectedOrgan) html += '<div class="screen-sub">' + selectedOrgan.name + ' · No timer</div>';
    html += '</div>';
    html += S2.Overlay.buildButton({ icon: '▶', label: 'RESUME PRACTICE', type: 'primary', action: 'navigate', target: 'S2.Sandbox.resumePractice' });
    html += S2.Overlay.buildButton({ icon: '←', label: 'QUIT TO SANDBOX', action: 'navigate', target: 'S2.Sandbox.quitPractice' });
    S2.Overlay.show(html, { reset: true });
  }

  function resumePractice() {
    if (!practicePaused) return;
    practicePaused = false;
    S2.Timer.resumeAll();
    S2.Input.setActive(true);
    S2.Overlay.hide();
  }

  function quitPractice() {
    practicePaused = false;
    S2.Steps.stop();
    S2.Timer.stopAll();
    S2.HUD.hide();
    S2.Scene.exit();
    S2.Particles.clear();
    S2.Overlay.hide();
    showSelect();
  }

  function startPractice(organId) {
    selectedOrgan = ORGANS.find(function(o) { return o.id === organId; });
    if (!selectedOrgan) return;
    practicePaused = false;

    var chapter = S2.Chapters.find(function(c) { return c.organ === organId; });
    if (chapter) {
      currentProcedure = S2.Procedures['chapter' + chapter.id];
      currentChapter = chapter;
    } else {
      currentProcedure = S2.Procedures.chapter1;
      currentChapter = S2.Chapters[0];
    }

    S2.StateMachine.transition(S2.StateMachine.STATES.SANDBOX);

    S2.Overlay.hide();
    S2.HUD.show();
    S2.HUD.setPausable(true);
    S2.HUD.updateScore(0);
    S2.HUD.updateCombo(0);
    S2.HUD.updateAccuracy(100);
    S2.HUD.buildInstrumentBar(currentChapter.instruments, currentChapter.instruments[0]);

    S2.Renderer.setHeartRate(74);
    S2.HUD.setVitals(74);
    S2.Scene.enter(currentChapter);

    S2.Scoring.reset();
    S2.Complications.reset();
    S2.Powerups.reset();

    S2.Steps.startSteps(
      currentProcedure,
      function(step, index, total) {
        S2.Scoring.addStepScore(step.accuracy, 0);
        S2.HUD.updateAccuracy(S2.Scoring.getAccuracy());
        setTimeout(function() {
          S2.Steps.advanceStep();
        }, 600);
      },
      function(results) {
        S2.HUD.hide();
        S2.Scene.exit();
        var finalResults = S2.Scoring.getResults('0:00');
        S2.Menu.showResults(finalResults);
      }
    );
  }

  return {
    showSelect: showSelect,
    startPractice: startPractice,
    pausePractice: pausePractice,
    resumePractice: resumePractice,
    quitPractice: quitPractice
  };

})();

window.S2 = window.S2 || {};
window.S2.Sandbox = S2.Sandbox;

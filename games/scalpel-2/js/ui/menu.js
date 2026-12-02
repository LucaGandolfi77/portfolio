/* ═══════════════════════════════════════════════════════════════
   SCALPEL-2 — Menu System
   ═══════════════════════════════════════════════════════════════ */

var S2 = S2 || {};

S2.Menu = (function() {
  'use strict';

  function setState(state) {
    if (S2.StateMachine.forceTransition) {
      S2.StateMachine.forceTransition(state);
    } else {
      S2.StateMachine.transition(state);
    }
  }

  function hero(save) {
    var total = S2.Chapters.length;
    var done = 0;
    for (var id in save.completed) {
      if (save.completed.hasOwnProperty(id)) done++;
    }
    var score = 0;
    for (var key in save.scores) {
      if (save.scores.hasOwnProperty(key)) score += save.scores[key];
    }

    var html = '<div class="menu-hero">';
    html += '<div class="hero-badge">HOLOGRAPHIC THEATRE · 2088</div>';
    html += '<h1 class="hero-title">SCALPEL<span>2</span></h1>';
    html += '<div class="hero-tagline">Every cut tells a story.</div>';
    html += '<div class="hero-stats">';
    html += '<div class="hero-stat"><b>' + total + '</b><span>CHAPTERS</span></div>';
    html += '<div class="hero-stat"><b>' + done + '</b><span>SAVED</span></div>';
    html += '<div class="hero-stat"><b>' + score + '</b><span>SCORE</span></div>';
    html += '</div>';
    html += '</div>';
    return html;
  }

  function showTitle() {
    setState(S2.StateMachine.STATES.TITLE);

    var save = S2.Save.load();
    var soundOn = !(save.settings && save.settings.sound === false);

    var html = '<div class="title-grid">';
    html += hero(save);
    html += '<div class="menu-body">';
    html += '<div class="menu-section menu-story">';
    html += '<div class="menu-section-title">STORY MODE</div>';
    html += S2.Overlay.buildButton({ icon: '▶', label: 'CONTINUE STORY', type: 'primary', action: 'navigate', target: 'S2.Menu.continueStory' });
    html += S2.Overlay.buildButton({ icon: '▦', label: 'CHAPTER SELECT', action: 'navigate', target: 'S2.Menu.showChapterSelect' });
    html += S2.Overlay.buildButton({ icon: '◷', label: 'DAILY SURGERY', action: 'navigate', target: 'S2.Daily.showDaily' });
    html += '</div>';

    html += '<div class="menu-section">';
    html += '<div class="menu-section-title">PRACTICE &amp; LEARN</div>';
    html += S2.Overlay.buildButton({ icon: '✚', label: 'SANDBOX', action: 'navigate', target: 'S2.Sandbox.showSelect' });
    html += S2.Overlay.buildButton({ icon: '◎', label: 'ANATOMY VIEWER', action: 'navigate', target: 'S2.Anatomy.showSelect' });
    html += S2.Overlay.buildButton({ icon: '?', label: 'HOW TO PLAY', action: 'navigate', target: 'S2.Tutorial.showTutorial' });
    html += '</div>';
    html += '</div>';

    html += '<div class="menu-footer">';
    html += '<button class="menu-utility" data-action="navigate" data-target="S2.Menu.toggleSound">' + (soundOn ? '🔊 SOUND ON' : '🔇 SOUND OFF') + '</button>';
    html += '<span class="menu-version">v2.0 · BLENDER ASSET PACK</span>';
    html += '</div>';
    html += '</div>';

    S2.Overlay.show(html, { reset: true, wide: true });
  }

  function continueStory() {
    var save = S2.Save.load();
    var next = null;

    for (var i = 0; i < S2.Chapters.length; i++) {
      var ch = S2.Chapters[i];
      if (S2.Progression.isChapterUnlocked(ch.id) && !(save.completed && save.completed[ch.id])) {
        next = ch;
        break;
      }
    }

    if (next) {
      S2.Story.startChapter(next.id);
    } else {
      S2.Overlay.show(
        '<h1>ALL CHAPTERS CLEARED</h1>' +
        '<h2>You are a true surgeon</h2>' +
        '<div class="results-card"><div class="grade" style="color:#f1c40f">S</div><div class="detail">Every patient is safe. Replay any chapter to improve your grade.</div></div>' +
        S2.Overlay.buildButton({ icon: '▦', label: 'CHAPTER SELECT', type: 'primary', action: 'navigate', target: 'S2.Menu.showChapterSelect' }) +
        S2.Overlay.buildButton({ icon: '←', label: 'BACK', action: 'back' })
      );
    }
  }

  function showChapterSelect() {
    setState(S2.StateMachine.STATES.CHAPTER_SELECT);

    var chapters = S2.Chapters;
    var save = S2.Save.load();
    var completedCount = 0;
    for (var c in save.completed) {
      if (save.completed.hasOwnProperty(c)) completedCount++;
    }

    var html = '<div class="screen-head">';
    html += '<div class="screen-kicker">STORY MODE</div>';
    html += '<h1>SELECT CHAPTER</h1>';
    html += '<div class="screen-sub">' + completedCount + ' of ' + chapters.length + ' operations complete</div>';
    html += '<div class="progress-track"><div class="progress-fill" style="width:' + Math.round(completedCount / chapters.length * 100) + '%"></div></div>';
    html += '</div>';
    html += '<div class="chapter-list">';

    for (var i = 0; i < chapters.length; i++) {
      var ch = chapters[i];
      var unlocked = S2.Progression.isChapterUnlocked(ch.id);
      var completed = save.completed && save.completed[ch.id];
      var grade = save.bestGrades ? save.bestGrades[ch.id] : null;
      var score = save.scores ? save.scores[ch.id] : 0;
      var patient = S2.Patients[ch.patient];

      var classes = ['chapter-card'];
      if (!unlocked) classes.push('locked');
      if (completed) classes.push('completed');

      html += '<div class="' + classes.join(' ') + '" data-chapter="' + ch.id + '">';
      html += '<div class="ch-index">' + (ch.id < 10 ? '0' + ch.id : ch.id) + '</div>';
      html += '<div class="ch-icon">' + (patient ? patient.emoji : '🏥') + '</div>';
      html += '<div class="ch-info">';
      html += '<div class="ch-title">' + ch.title + '</div>';
      html += '<div class="ch-sub">' + ch.subtitle + '</div>';
      html += '<div class="ch-meta"><span class="difficulty-badge ' + ch.difficulty + '">' + ch.difficulty + '</span>';
      if (score) html += '<span class="ch-score">' + score + ' pts</span>';
      html += '</div>';
      html += '</div>';
      html += '<div class="ch-status">' + (completed ? (grade || '✓') : (unlocked ? '▶' : '🔒')) + '</div>';
      html += '</div>';
    }

    html += '</div>';
    html += S2.Overlay.buildButton({ icon: '←', label: 'BACK', action: 'navigate', target: 'S2.Menu.showTitle' });

    S2.Overlay.show(html, { reset: true });

    var cards = document.querySelectorAll('.chapter-card:not(.locked)');
    for (var j = 0; j < cards.length; j++) {
      cards[j].addEventListener('click', function() {
        var chapterId = parseInt(this.getAttribute('data-chapter'), 10);
        S2.Audio.play('click');
        S2.Audio.hapticTap();
        S2.Story.startChapter(chapterId);
      });
    }
  }

  function showBriefing(chapter) {
    setState(S2.StateMachine.STATES.BRIEFING);

    var patient = S2.Patients[chapter.patient];
    var html = '<div class="screen-head briefing-head">';
    html += '<div class="screen-kicker">CHAPTER ' + chapter.id + ' · ' + chapter.difficulty.toUpperCase() + '</div>';
    html += '<h1>' + chapter.title + '</h1>';
    html += '<div class="screen-sub">' + chapter.subtitle + '</div>';
    html += '</div>';

    if (patient) {
      html += S2.Overlay.buildPatientCard(patient, chapter.instruments);
    }

    html += '<div class="briefing-meta">';
    html += '<span><b>' + chapter.steps + '</b> steps</span>';
    html += '<span><b>' + Math.round(chapter.timeLimit / 1000) + 's</b> total</span>';
    html += '<span><b>' + chapter.instruments.length + '</b> instruments</span>';
    html += '</div>';

    html += S2.Overlay.buildButton({ icon: '▶', label: 'BEGIN OPERATION', type: 'primary', action: 'navigate', target: 'S2.Story.startSurgery' });
    html += S2.Overlay.buildButton({ icon: '←', label: 'BACK', action: 'navigate', target: 'S2.Menu.showChapterSelect' });

    S2.Overlay.show(html, { reset: true });
  }

  function showResults(data) {
    setState(S2.StateMachine.STATES.RESULTS);

    var grade = S2.Difficulty.getGrade(data.accuracy);
    var current = S2.Story.getCurrentChapter();

    var html = '<div class="screen-head">';
    html += '<div class="screen-kicker">OPERATION COMPLETE</div>';
    html += '<h1>SURGERY COMPLETE</h1>';
    html += '</div>';

    html += S2.Overlay.buildResultsCard({
      grade: grade.letter,
      gradeColor: grade.color,
      score: data.score,
      detail: grade.label,
      accuracy: data.accuracy,
      combo: data.maxCombo,
      time: data.time
    });

    if (current && current.id < S2.Chapters.length) {
      html += S2.Overlay.buildButton({ icon: '→', label: 'NEXT CHAPTER', type: 'primary', action: 'navigate', target: 'S2.Menu.nextChapter' });
    } else {
      html += S2.Overlay.buildButton({ icon: '▦', label: 'CHAPTER SELECT', type: 'primary', action: 'navigate', target: 'S2.Menu.showChapterSelect' });
    }
    html += S2.Overlay.buildButton({ icon: '↻', label: 'REPLAY CHAPTER', action: 'navigate', target: 'S2.Menu.replayChapter' });
    html += S2.Overlay.buildButton({ icon: '⌂', label: 'MAIN MENU', action: 'navigate', target: 'S2.Menu.showTitle' });

    S2.Overlay.show(html, { reset: true });
  }

  function showPause() {
    setState(S2.StateMachine.STATES.PAUSED);

    var chapter = S2.Story.getCurrentChapter();
    var html = '<div class="screen-head">';
    html += '<div class="screen-kicker">THEATRE PAUSED</div>';
    html += '<h1>PAUSED</h1>';
    if (chapter) html += '<div class="screen-sub">' + chapter.title + ' · ' + chapter.subtitle + '</div>';
    html += '</div>';

    html += S2.Overlay.buildButton({ icon: '▶', label: 'RESUME OPERATION', type: 'primary', action: 'navigate', target: 'S2.Story.resumeSurgery' });
    html += S2.Overlay.buildButton({ icon: '↻', label: 'RESTART CHAPTER', action: 'navigate', target: 'S2.Menu.replayChapter' });
    html += S2.Overlay.buildButton({ icon: '⌂', label: 'QUIT TO MENU', type: 'danger', action: 'navigate', target: 'S2.Menu.quitToMenu' });

    S2.Overlay.show(html, { reset: true });
  }

  function nextChapter() {
    var current = S2.Story.getCurrentChapter();
    if (!current) {
      showChapterSelect();
      return;
    }
    if (current.id < S2.Chapters.length) {
      S2.Story.startChapter(current.id + 1);
    } else {
      showChapterSelect();
    }
  }

  function replayChapter() {
    var current = S2.Story.getCurrentChapter();
    if (current) {
      S2.Story.startChapter(current.id);
    } else {
      showChapterSelect();
    }
  }

  function quitToMenu() {
    S2.Steps.stop();
    S2.Timer.stopAll();
    S2.HUD.hide();
    S2.Scene.exit();
    S2.Particles.clear();
    S2.Overlay.hide();
    showTitle();
  }

  function toggleSound() {
    var save = S2.Save.load();
    if (!save.settings) save.settings = {};
    save.settings.sound = save.settings.sound === false;
    S2.Save.save(save);
    S2.Audio.setEnabled(save.settings.sound);
    if (save.settings.sound) S2.Audio.play('click');
    showTitle();
  }

  return {
    showTitle: showTitle,
    continueStory: continueStory,
    showChapterSelect: showChapterSelect,
    showBriefing: showBriefing,
    showResults: showResults,
    showPause: showPause,
    nextChapter: nextChapter,
    replayChapter: replayChapter,
    quitToMenu: quitToMenu,
    toggleSound: toggleSound
  };

})();

window.S2 = window.S2 || {};
window.S2.Menu = S2.Menu;

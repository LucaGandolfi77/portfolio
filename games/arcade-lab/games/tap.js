window.Games = window.Games || {};
window.Games.tap = function (ctx) {
  var stage = ctx.stage;
  var best = 0;
  if (ctx.Save) {
    var scores = ctx.Save.getHighScores('tap');
    if (scores.length > 0) best = scores[0].score;
  }

  ctx.head('01', 'Tap Rush', 'reaction',
    'Tap the target as fast as you can in 20s.',
    '<div class="stat-row">' +
      '<div class="stat"><span>time</span><strong id="tap-time">20</strong></div>' +
      '<div class="stat"><span>hits</span><strong id="tap-score">0</strong></div>' +
      '<div class="stat"><span>best</span><strong id="tap-best">' + best + '</strong></div>' +
    '</div>' +
    '<div class="playfield" id="tap-field">' +
      '<button class="target target-ready" id="tap-target" aria-label="Tap target">⊕</button>' +
    '</div>' +
    '<div class="controls">' +
      '<button class="button primary" id="tap-start">Start run</button>' +
      '<span class="notice-inline" id="tap-note">Tap the target to begin</span>' +
    '</div>'
  );

  var running = false, s = 0, t = 20, timer;
  var target = document.getElementById('tap-target');
  var field = document.getElementById('tap-field');
  var startBtn = document.getElementById('tap-start');
  var noteEl = document.getElementById('tap-note');

  function centerTarget() {
    var fw = field.clientWidth || 300;
    var fh = field.clientHeight || 280;
    var tw = target.offsetWidth || 64;
    var th = target.offsetHeight || 64;
    target.style.left = Math.max(0, Math.round((fw - tw) / 2)) + 'px';
    target.style.top = Math.max(0, Math.round((fh - th) / 2)) + 'px';
  }

  function move() {
    var pad = 12;
    var tw = target.offsetWidth || 64;
    var th = target.offsetHeight || 64;
    var maxX = Math.max(0, field.clientWidth - tw - pad * 2);
    var maxY = Math.max(0, field.clientHeight - th - pad * 2);
    target.style.left = Math.round(pad + Math.random() * maxX) + 'px';
    target.style.top = Math.round(pad + Math.random() * maxY) + 'px';
  }

  function startRun(initialHit) {
    running = true;
    s = initialHit ? 1 : 0;
    t = 20;
    target.classList.remove('target-ready');
    document.getElementById('tap-score').textContent = s;
    document.getElementById('tap-time').textContent = t;
    startBtn.textContent = 'Restart';
    noteEl.textContent = '';
    move();
    clearInterval(timer);
    if (ctx.Session) ctx.Session.trackStart('tap');
    timer = setInterval(function () {
      /* The player switched to another game: stop this timer. */
      if (!target.isConnected) { clearInterval(timer); return; }
      t--;
      document.getElementById('tap-time').textContent = t;
      if (t <= 0) {
        clearInterval(timer);
        running = false;
        target.classList.add('target-ready');
        centerTarget();
        startBtn.textContent = 'Play again';
        if (ctx.Save) ctx.Save.addScore('tap', s);
        if (s > best) {
          best = s;
          var bestEl = document.getElementById('tap-best');
          if (bestEl) bestEl.textContent = best;
        }
        if (ctx.Session) ctx.Session.trackComplete('tap', s, s > 0);
        if (ctx.Audio) ctx.Audio.score();
        noteEl.textContent = 'Done: ' + s + ' hits';
      }
    }, 1000);
  }

  centerTarget();

  target.onclick = function () {
    if (!running) {
      if (ctx.Audio) ctx.Audio.tap();
      startRun(true);
      return;
    }
    s++;
    document.getElementById('tap-score').textContent = s;
    if (ctx.Audio) ctx.Audio.tap();
    move();
  };

  startBtn.onclick = function () {
    startRun(false);
  };
};

"use strict";

var Minigames = (function () {

  /* ── timer registry: leaving a chapter must not leave games running ── */
  var timers = [];
  var intervals = [];
  var cancelCurrent = null;

  function later(fn, ms) {
    var id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  }
  function every(fn, ms) {
    var id = setInterval(fn, ms);
    intervals.push(id);
    return id;
  }
  function clearAll() {
    timers.forEach(clearTimeout); timers = [];
    intervals.forEach(clearInterval); intervals = [];
  }
  function cancel() {
    clearAll();
    if (cancelCurrent) { var c = cancelCurrent; cancelCurrent = null; c(); }
  }

  /* ── puzzle ── */
  function createPuzzle(el, config, onDone) {
    var N = config.rows * config.cols;
    var tiles = [];
    for (var i = 0; i < N; i++) tiles.push(i);
    for (var s = 0; s < 200; s++) {
      var idx = tiles.indexOf(N - 1);
      var neighbors = [];
      var row = Math.floor(idx / config.cols);
      var col = idx % config.cols;
      if (row > 0) neighbors.push(idx - config.cols);
      if (row < config.rows - 1) neighbors.push(idx + config.cols);
      if (col > 0) neighbors.push(idx - 1);
      if (col < config.cols - 1) neighbors.push(idx + 1);
      var swap = neighbors[Math.floor(Math.random() * neighbors.length)];
      var tmp = tiles[idx]; tiles[idx] = tiles[swap]; tiles[swap] = tmp;
    }
    var moves = 0;
    var html = '<div class="puzzle-grid" style="display:grid;grid-template-columns:repeat(' + config.cols + ',1fr);gap:4px;max-width:300px;margin:0 auto">';
    tiles.forEach(function (t, i) {
      var empty = t === N - 1;
      html += '<button class="puzzle-tile' + (empty ? ' empty' : '') + '" data-idx="' + i + '">' + (empty ? '' : t + 1) + '</button>';
    });
    html += '</div>';
    html += '<div class="puzzle-moves" style="text-align:center;margin-top:8px;font-size:13px;color:var(--dim)">' + I18n.t("puzzleMoves") + ' <span id="puzzle-moves">0</span></div>';
    el.innerHTML = html;

    /* Listen on every position: which one is empty changes after each move. */
    el.querySelectorAll('.puzzle-tile').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var i = parseInt(this.dataset.idx, 10);
        var idx = tiles.indexOf(N - 1);
        if (i === idx) return;
        var r1 = Math.floor(i / config.cols), c1 = i % config.cols;
        var r2 = Math.floor(idx / config.cols), c2 = idx % config.cols;
        if ((Math.abs(r1 - r2) + Math.abs(c1 - c2)) !== 1) return;
        var tmp = tiles[i]; tiles[i] = tiles[idx]; tiles[idx] = tmp;
        moves++;
        var mvEl = el.querySelector('#puzzle-moves');
        if (mvEl) mvEl.textContent = moves;
        renderTiles();
        if (isSolved()) {
          el.querySelectorAll('.puzzle-tile').forEach(function (b) { b.disabled = true; });
          later(function () { onDone({ moves: moves }); }, 400);
        }
      });
    });
    function renderTiles() {
      el.querySelectorAll('.puzzle-tile').forEach(function (btn, i) {
        var t = tiles[i];
        var empty = t === N - 1;
        btn.textContent = empty ? '' : t + 1;
        btn.classList.toggle('empty', empty);
      });
    }
    function isSolved() {
      for (var i = 0; i < N; i++) { if (tiles[i] !== i) return false; }
      return true;
    }
  }

  /* ── spot the difference ── */
  var DIFF_POOL = ["⛵", "🌳", "🪑", "🐱", "💡", "🏠", "☁️", "⭐", "❤️", "📖", "🔑", "🕯️"];

  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function createSpotDiff(el, config, onDone) {
    var rounds = config.rounds || 5;
    var round = 0, found = 0;
    var html = '<div class="diff-header"><span id="diff-progress">1/' + rounds + '</span></div>';
    html += '<div class="diff-scene" id="diff-scene"></div>';
    html += '<div class="diff-found" id="diff-found">' + I18n.t("diffFound") + ' 0/' + rounds + '</div>';
    el.innerHTML = html;
    renderRound();

    function renderRound() {
      if (round >= rounds) {
        later(function () { onDone({ found: found }); }, 500);
        return;
      }
      var scene = el.querySelector('#diff-scene');
      var base = shuffle(DIFF_POOL).slice(0, 6);
      var changed = Math.floor(Math.random() * base.length);
      var replacement = DIFF_POOL.filter(function (x) { return base.indexOf(x) < 0; })[0];
      var sceneItems = base.slice();
      sceneItems[changed] = replacement;
      var h = '<div class="diff-room">';
      h += '<div class="diff-room-title">' + I18n.t("diffRound") + ' ' + (round + 1) + '</div>';
      h += '<div class="diff-label">' + I18n.t("diffOriginal") + '</div>';
      h += '<div class="diff-objects diff-reference">';
      base.forEach(function (o) { h += '<span class="diff-obj">' + o + '</span>'; });
      h += '</div>';
      h += '<div class="diff-label">' + I18n.t("diffScene") + '</div>';
      h += '<div class="diff-objects diff-target">';
      sceneItems.forEach(function (o, i) { h += '<button class="diff-obj" data-pos="' + i + '">' + o + '</button>'; });
      h += '</div>';
      h += '<div class="diff-hint">' + I18n.t("diffHint") + '</div>';
      h += '</div>';
      scene.innerHTML = h;
      el.querySelector('#diff-progress').textContent = (round + 1) + '/' + rounds;
      el.querySelectorAll('.diff-target .diff-obj').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var pos = parseInt(this.dataset.pos, 10);
          if (pos === changed) {
            found++;
            this.classList.add('found');
            el.querySelector('#diff-found').textContent = I18n.t("diffFound") + ' ' + found + '/' + rounds;
            round++;
            later(renderRound, 450);
          } else {
            this.classList.add('wrong');
            var self = this;
            later(function () { self.classList.remove('wrong'); }, 450);
          }
        });
      });
    }
  }

  /* ── swipe: reality or fiction ── */
  function createSwipe(el, config, onDone) {
    var cards = shuffle(config.cards);
    var idx = 0;
    var correct = 0;
    var total = cards.length;
    var html = '<div class="swipe-container" id="swipe-container">';
    html += '<div class="swipe-progress" id="swipe-progress">1/' + total + '</div>';
    html += '<div class="swipe-card" id="swipe-card"><div class="swipe-text"></div></div>';
    html += '<div class="swipe-actions">';
    html += '<button class="swipe-btn left" id="swipe-left">' + I18n.t("swipeLeft") + '</button>';
    html += '<button class="swipe-btn right" id="swipe-right">' + I18n.t("swipeRight") + '</button>';
    html += '</div></div>';
    el.innerHTML = html;
    renderCard();
    function renderCard() {
      if (idx >= cards.length) {
        later(function () { onDone({ correct: correct, total: total }); }, 400);
        return;
      }
      el.querySelector('.swipe-text').textContent = cards[idx].text;
      el.querySelector('#swipe-progress').textContent = (idx + 1) + '/' + total;
    }
    el.querySelector('#swipe-left').addEventListener('click', function () { swipe(false); });
    el.querySelector('#swipe-right').addEventListener('click', function () { swipe(true); });
    function swipe(answer) {
      var card = cards[idx];
      var ok = answer === card.real;
      if (ok) correct++;
      idx++;
      var cardEl = el.querySelector('#swipe-card');
      cardEl.classList.add(ok ? 'good' : 'bad');
      later(function () {
        cardEl.classList.remove('good', 'bad');
        renderCard();
      }, 350);
    }
  }

  /* ── tower of lies ── */
  function createTower(el, config, onDone) {
    var lies = config.lies.slice();
    var removed = 0;
    var html = '<div class="tower-title">' + I18n.t("towerTitle") + '</div>';
    html += '<div class="tower-stack" id="tower-stack">';
    lies.forEach(function (lie, i) {
      html += '<button class="tower-block" data-idx="' + i + '">';
      html += '<span class="tower-lie">' + lie + '</span></button>';
    });
    html += '</div>';
    html += '<div class="tower-hint">' + I18n.t("towerHint") + '</div>';
    html += '<div class="tower-revealed" id="tower-revealed"></div>';
    el.innerHTML = html;
    var expected = 0;
    el.querySelectorAll('.tower-block').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var i = parseInt(this.dataset.idx, 10);
        if (i !== expected) {
          this.classList.add('shake');
          var self = this;
          later(function () { self.classList.remove('shake'); }, 400);
          return;
        }
        this.classList.add('removed');
        this.disabled = true;
        expected++;
        removed++;
        var rev = el.querySelector('#tower-revealed');
        if (expected === lies.length) {
          rev.innerHTML = '<div class="tower-truth">' + I18n.t("towerTruth") + '</div>';
          later(function () { onDone({ removed: removed }); }, 1200);
        } else {
          rev.innerHTML += '<div class="tower-truth">"' + lies[i] + '" ' + I18n.t("towerRemoved") + '</div>';
        }
      });
    });
  }

  /* ── fragments ── */
  function createFragments(el, config, onDone) {
    var frags = config.fragments.slice();
    var indices = frags.map(function (_, i) { return i; });
    indices = shuffle(indices);
    var html = '<div class="frag-title">' + I18n.t("fragTitle") + '</div>';
    html += '<div class="frag-source" id="frag-source">';
    indices.forEach(function (origIdx) {
      html += '<button class="frag-piece" data-orig="' + origIdx + '">' + frags[origIdx] + '</button>';
    });
    html += '</div>';
    html += '<div class="frag-target" id="frag-target"></div>';
    html += '<div class="frag-hint">' + I18n.t("fragHint") + '</div>';
    el.innerHTML = html;
    var expectedIdx = 0;
    el.querySelectorAll('.frag-piece').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var orig = parseInt(this.dataset.orig, 10);
        if (orig === expectedIdx) {
          this.classList.add('placed');
          this.disabled = true;
          expectedIdx++;
          el.querySelector('#frag-target').innerHTML += '<div class="frag-placed">' + frags[orig] + '</div>';
          if (expectedIdx === frags.length) {
            later(function () { onDone({ correct: true }); }, 600);
          }
        } else {
          this.classList.add('shake');
          var self = this;
          later(function () { self.classList.remove('shake'); }, 400);
        }
      });
    });
  }

  /* ── gentle: falling words ── */
  function createGentle(el, config, onDone) {
    var collected = 0;
    var duration = config.roundDuration * 1000;
    var words = I18n.chapterLang().GENTLE_WORDS.slice();
    var html = '<div class="gentle-title">' + I18n.t("gentleTitle") + '</div>';
    html += '<div class="gentle-desc">' + I18n.t("gentleDesc") + '</div>';
    html += '<div class="gentle-scene" id="gentle-scene"></div>';
    html += '<div class="gentle-collected" id="gentle-collected"></div>';
    el.innerHTML = html;
    var scene = el.querySelector('#gentle-scene');
    later(finish, duration);
    every(spawnWord, 900);
    function spawnWord() {
      if (collected >= 100) return;
      var w = words[Math.floor(Math.random() * words.length)];
      var wordEl = document.createElement('div');
      wordEl.className = 'gentle-word';
      wordEl.textContent = w;
      wordEl.style.left = (10 + Math.random() * 80) + '%';
      wordEl.style.animationDuration = (4 + Math.random() * 3) + 's';
      wordEl.addEventListener('click', function () {
        collected++;
        el.querySelector('#gentle-collected').textContent = collected;
        this.classList.add('caught');
        var self = this;
        later(function () { self.remove(); }, 300);
      });
      scene.appendChild(wordEl);
      later(function () { if (wordEl.parentNode) wordEl.remove(); }, 7000);
    }
    function finish() {
      onDone({ collected: collected });
    }
  }

  /* ── breathing ── */
  function createBreathing(el, config, onDone) {
    var cycle = 0;
    var total = config.cycles;
    var html = '<div class="breath-container">';
    html += '<div class="breath-circle" id="breath-circle"></div>';
    html += '<div class="breath-label" id="breath-label">' + I18n.t("breathPrep") + '</div>';
    html += '<div class="breath-count" id="breath-count">' + I18n.t("breathCycle") + ' 0/' + total + '</div>';
    html += '</div>';
    el.innerHTML = html;
    var circle = el.querySelector('#breath-circle');
    var label = el.querySelector('#breath-label');
    var count = el.querySelector('#breath-count');
    later(runCycle, 1500);
    function runCycle() {
      if (cycle >= total) {
        label.textContent = I18n.t("breathDone");
        circle.className = 'breath-circle done';
        later(function () { onDone({ cycles: total }); }, 1000);
        return;
      }
      circle.className = 'breath-circle inhale';
      label.textContent = I18n.t("breathInhale");
      later(function () {
        circle.className = 'breath-circle hold';
        label.textContent = I18n.t("breathHold");
        later(function () {
          circle.className = 'breath-circle exhale';
          label.textContent = I18n.t("breathExhale");
          later(function () {
            cycle++;
            count.textContent = I18n.t("breathCycle") + ' ' + cycle + '/' + total;
            runCycle();
          }, config.exhale);
        }, config.hold);
      }, config.inhale);
    }
  }

  function instructionFor(config) {
    var byType = {
      puzzle: I18n.t("inst_puzzle"),
      spotDiff: I18n.t("inst_spotDiff"),
      swipe: I18n.t("inst_swipe"),
      tower: I18n.t("inst_tower"),
      fragments: I18n.t("inst_fragments"),
      gentle: I18n.t("inst_gentle"),
      breathing: I18n.t("inst_breathing"),
      listening: I18n.t("inst_listening")
    };
    return byType[config.type] || config.description || "";
  }

  /* ── listening ── */
  function createListening(el, config, onDone) {
    var idx = 0;
    var words = config.testimonies;
    var html = '<div class="listen-title">' + I18n.t("listenTitle") + '</div>';
    html += '<div class="listen-desc">' + I18n.t("listenDesc") + '</div>';
    html += '<div class="listen-word" id="listen-word"></div>';
    html += '<div class="listen-progress" id="listen-progress"></div>';
    el.innerHTML = html;
    showWord();
    function showWord() {
      if (idx >= words.length) {
        showQuestion();
        return;
      }
      var w = words[idx];
      var wordEl = el.querySelector('#listen-word');
      wordEl.textContent = w.word;
      wordEl.className = 'listen-word appear';
      el.querySelector('#listen-progress').textContent = (idx + 1) + '/' + words.length;
      later(function () {
        wordEl.className = 'listen-word fade';
        later(function () {
          idx++;
          showWord();
        }, 500);
      }, w.duration);
    }
    function showQuestion() {
      var h = '<div class="listen-question">' + config.question + '</div>';
      h += '<div class="listen-options">';
      config.options.forEach(function (opt) {
        h += '<button class="listen-opt" data-opt="' + opt + '">' + opt + '</button>';
      });
      h += '</div>';
      el.innerHTML = h;
      el.querySelectorAll('.listen-opt').forEach(function (btn) {
        btn.addEventListener('click', function () { onDone({ answer: this.dataset.opt }); });
      });
    }
  }

  function launch(containerId, minigameConfig, onDone) {
    var el = document.getElementById(containerId);
    if (!el) return;
    cancel();
    var finished = false;
    function finish(result) {
      if (finished) return;
      finished = true;
      cancelCurrent = null;
      clearAll();
      onDone(result);
    }
    cancelCurrent = function () { finished = true; };

    el.innerHTML = '';
    var config = minigameConfig;

    var head = document.createElement('div');
    head.className = 'mg-head';
    head.innerHTML =
      '<div class="mg-actions">' +
      '<button class="mg-btn" id="mg-howto" type="button">' + I18n.t("mgHowTo") + '</button>' +
      '<button class="mg-btn" id="mg-skip" type="button">' + I18n.t("mgSkip") + '</button>' +
      '</div>' +
      '<div class="mg-instructions" id="mg-instructions" hidden></div>';
    el.appendChild(head);

    var body = document.createElement('div');
    body.className = 'mg-body';
    el.appendChild(body);

    document.getElementById('mg-howto').addEventListener('click', function () {
      var inst = document.getElementById('mg-instructions');
      var open = inst.hasAttribute('hidden');
      inst.hidden = !open;
      if (open) inst.innerHTML = '<strong>' + I18n.t("mgHowToTitle") + '</strong> ' + instructionFor(config);
      this.classList.toggle('on', open);
    });
    document.getElementById('mg-skip').addEventListener('click', function () {
      finish({ skipped: true });
    });

    switch (config.type) {
      case 'puzzle': createPuzzle(body, config, finish); break;
      case 'spotDiff': createSpotDiff(body, config, finish); break;
      case 'swipe': createSwipe(body, config, finish); break;
      case 'tower': createTower(body, config, finish); break;
      case 'fragments': createFragments(body, config, finish); break;
      case 'gentle': createGentle(body, config, finish); break;
      case 'breathing': createBreathing(body, config, finish); break;
      case 'listening': createListening(body, config, finish); break;
    }
  }

  return { launch: launch, cancel: cancel };

})();

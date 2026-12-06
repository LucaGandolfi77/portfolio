"use strict";

var UI = (function () {

  var audioCtx = null;
  var typewriterTimer = null;
  var typewriterEl = null;
  var typewriterFull = "";
  var finaleTimer = null;
  var initialized = false;

  function init() {
    if (!initialized) {
      initialized = true;
      Engine.on("stateChange", render);
      Engine.on("narrativeAdvance", renderNarrative);
      Engine.on("narrativeComplete", showMinigameOrQuote);
      Engine.on("quoteCollected", showQuotePopup);
      Engine.on("minigameComplete", onMinigameComplete);
      Engine.on("achievementEarned", showAchievementPopup);
      setupButtons();
    }
    render();
  }

  function finishTypewriter() {
    if (!typewriterTimer) return false;
    clearInterval(typewriterTimer);
    typewriterTimer = null;
    if (typewriterEl) {
      typewriterEl.textContent = typewriterFull;
      typewriterEl.classList.add("done");
    }
    return true;
  }

  function sourceLine(quote) {
    return quote.source + (quote.page ? ", " + quote.page : "");
  }

  function initAudio() {
    if (audioCtx) return;
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { }
  }

  function playTone(freq, dur, vol) {
    if (!audioCtx) return;
    try {
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      var t = audioCtx.currentTime;
      osc.frequency.setValueAtTime(freq, t);
      osc.type = "sine";
      gain.gain.setValueAtTime(vol || 0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.start(t);
      osc.stop(t + dur);
    } catch (e) { }
  }

  function playPageTurn() {
    playTone(800, 0.08, 0.04);
    setTimeout(function () { playTone(1200, 0.06, 0.03); }, 30);
  }

  function playCollect() {
    playTone(523, 0.15, 0.06);
    setTimeout(function () { playTone(659, 0.15, 0.05); }, 100);
    setTimeout(function () { playTone(784, 0.2, 0.05); }, 200);
  }

  function playFinale() {
    playTone(523, 0.3, 0.07);
    setTimeout(function () { playTone(659, 0.3, 0.06); }, 300);
    setTimeout(function () { playTone(784, 0.3, 0.06); }, 600);
    setTimeout(function () { playTone(1047, 0.5, 0.07); }, 900);
  }

  function setupButtons() {
    document.addEventListener("click", initAudio, { once: true });
  }

  function syncStatic() {
    var installTitle = document.getElementById("install-title");
    if (installTitle) installTitle.textContent = I18n.t("installTitle");
    var installDesc = document.getElementById("install-desc");
    if (installDesc) installDesc.textContent = I18n.t("installDesc");
    var installBtn = document.getElementById("install-btn");
    if (installBtn) installBtn.textContent = I18n.t("installBtn");
    var theme = document.getElementById("theme-toggle");
    if (theme) theme.setAttribute("aria-label", I18n.t("themeAria"));
    var lang = document.getElementById("lang-toggle");
    if (lang) lang.setAttribute("aria-label", I18n.t("langAria"));
  }

  function render() {
    var s = Engine.getState();
    if (typeof Minigames !== "undefined") Minigames.cancel();
    syncStatic();
    hideAll();
    switch (s.screen) {
      case "title": showTitle(); break;
      case "map": showMap(); break;
      case "chapter": showChapter(s); break;
      case "quaderno": showQuaderno(); break;
      case "finale": showFinale(); break;
      case "achievements": showAchievements(); break;
    }
  }

  function hideAll() {
    ["title-screen", "map-screen", "chapter-screen", "quaderno-screen", "finale-screen", "achievements-screen"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.classList.add("hidden");
    });
    if (finaleTimer) { clearInterval(finaleTimer); finaleTimer = null; }
  }

  function showTitle() {
    var el = document.getElementById("title-screen");
    if (!el) return;
    var sub = el.querySelector(".title-sub");
    if (sub) sub.textContent = I18n.t("titleSub");
    var desc = el.querySelector(".title-desc");
    if (desc) desc.innerHTML = I18n.t("titleDesc");
    var start = el.querySelector("#title-start");
    if (start) start.textContent = I18n.t("titleStart");
    el.classList.remove("hidden");
  }

  function showMap() {
    var el = document.getElementById("map-screen");
    if (!el) return;
    var s = Engine.getState();
    var ch = I18n.chapterLang();
    var html = '<div class="map-header">';
    html += '<h2 class="map-title">' + I18n.t("mapTitle") + '</h2>';
    html += '<div class="map-progress">' + s.completedChapters.length + '/' + ch.CHAPTERS.length + ' ' + I18n.t("mapChapters") + '</div>';
    html += '</div><div class="map-chapters">';
    ch.CHAPTERS.forEach(function (c, i) {
      var unlocked = s.unlockedChapters.includes(i);
      var done = s.completedChapters.includes(i);
      var cls = "map-chapter" + (done ? " done" : "") + (unlocked ? "" : " locked");
      html += '<button class="' + cls + '" data-chapter="' + i + '" ' + (unlocked ? '' : 'disabled') + '>';
      html += '<img class="mc-emblem" src="assets/emblem-' + c.id + '.webp" alt="" loading="lazy">';
      html += '<span class="mc-text">';
      html += '<div class="mc-year">' + c.year + '</div>';
      html += '<div class="mc-title">' + c.title + '</div>';
      html += '<div class="mc-book">' + c.book + '</div>';
      html += '</span>';
      if (done) html += '<div class="mc-check">✓</div>';
      if (!unlocked) html += '<div class="mc-lock">🔒</div>';
      html += '</button>';
    });
    html += '</div>';
    if (Engine.allChaptersDone()) {
      html += '<button class="map-finale-btn" id="go-finale">' + I18n.t("mapFinale") + '</button>';
    }
    html += '<button class="map-quaderno-btn" id="go-quaderno">' + I18n.t("mapQuaderno") + ' (' + s.collectedQuotes.length + '/' + ch.CHAPTERS.length + ')</button>';
    html += '<button class="map-ach-btn" id="go-achievements">' + I18n.t("mapAchievements") + ' (' + s.achievements.length + '/' + Engine.getAchievements().length + ')</button>';
    el.innerHTML = html;
    el.classList.remove("hidden");

    el.querySelectorAll(".map-chapter:not(.locked)").forEach(function (btn) {
      btn.addEventListener("click", function () {
        playPageTurn();
        Engine.openChapter(parseInt(this.dataset.chapter));
      });
    });
    var finBtn = el.querySelector("#go-finale");
    if (finBtn) finBtn.addEventListener("click", function () { playFinale(); Engine.showFinale(); });
    var qBtn = el.querySelector("#go-quaderno");
    if (qBtn) qBtn.addEventListener("click", function () { Engine.showQuaderno(); });
    var achBtn = el.querySelector("#go-achievements");
    if (achBtn) achBtn.addEventListener("click", function () { Engine.setScreen("achievements"); });
  }

  function showChapter(s) {
    var el = document.getElementById("chapter-screen");
    if (!el) return;
    var ch = I18n.chapterLang().CHAPTERS[s.currentChapter];
    if (!ch) return;
    if (typeof Minigames !== "undefined") Minigames.cancel();

    var html = '<div class="ch-header">';
    html += '<button class="ch-back" id="ch-back">' + I18n.t("chBack") + '</button>';
    html += '<div class="ch-book-info"><img class="ch-emblem" src="assets/emblem-' + ch.id + '.webp" alt="">';
    html += '<span><span class="ch-year">' + ch.year + '</span> · ' + ch.book + '</span></div>';
    html += '</div>';
    html += '<h2 class="ch-title">' + ch.title + '</h2>';
    html += '<div class="ch-subtitle">' + ch.subtitle + '</div>';

    html += '<div class="ch-narrative" id="ch-narrative"></div>';
    html += '<button class="ch-advance" id="ch-advance">' + I18n.t("chContinue") + '</button>';
    html += '<button class="ch-skip" id="skip-btn">' + I18n.t("chSkip") + '</button>';

    html += '<div class="ch-minigame hidden" id="ch-minigame"></div>';
    html += '<div class="ch-quote hidden" id="ch-quote"></div>';

    el.innerHTML = html;
    el.classList.remove("hidden");

    el.querySelector("#ch-back").addEventListener("click", function () {
      finishTypewriter();
      if (typeof Minigames !== "undefined") Minigames.cancel();
      Engine.finishChapter();
    });
    el.querySelector("#ch-advance").addEventListener("click", function () {
      playPageTurn();
      if (finishTypewriter()) return;
      Engine.advanceNarrative();
    });
    el.querySelector("#skip-btn").addEventListener("click", function () {
      finishTypewriter();
      Engine.skipNarrative();
    });

    renderNarrative();
  }

  function renderNarrative() {
    var s = Engine.getState();
    var ch = I18n.chapterLang().CHAPTERS[s.currentChapter];
    if (!ch) return;
    var el = document.getElementById("ch-narrative");
    var advBtn = document.getElementById("ch-advance");
    if (!el) return;

    if (typewriterTimer) { clearInterval(typewriterTimer); typewriterTimer = null; }

    var text = ch.narrative[s.narrativeIndex] || "";
    el.innerHTML = '<p class="narrative-text"></p>';
    var p = el.querySelector(".narrative-text");
    typewriterEl = p;
    typewriterFull = text;
    var i = 0;
    typewriterTimer = setInterval(function () {
      if (i < text.length) {
        p.textContent += text[i];
        i++;
      } else {
        clearInterval(typewriterTimer);
        typewriterTimer = null;
        p.classList.add("done");
      }
    }, 22);

    if (advBtn) {
      var isLast = s.narrativeIndex >= ch.narrative.length - 1;
      advBtn.textContent = isLast ? I18n.t("chListenQuote") : I18n.t("chContinue");
    }
  }

  function showMinigameOrQuote() {
    var s = Engine.getState();
    var ch = I18n.chapterLang().CHAPTERS[s.currentChapter];
    if (!ch) return;
    var narrativeEl = document.getElementById("ch-narrative");
    var advBtn = document.getElementById("ch-advance");
    var skipBtn = document.getElementById("skip-btn");
    var minigameEl = document.getElementById("ch-minigame");
    var quoteEl = document.getElementById("ch-quote");

    if (narrativeEl) narrativeEl.classList.add("hidden");
    if (advBtn) advBtn.classList.add("hidden");
    if (skipBtn) skipBtn.classList.add("hidden");

    if (s.minigameDone) {
      showQuoteOnly(ch, quoteEl);
      return;
    }

    quoteEl.classList.remove("hidden");
    quoteEl.innerHTML = '<div class="quote-box">';
    quoteEl.innerHTML += '<div class="quote-text">"' + ch.quote.text + '"</div>';
    quoteEl.innerHTML += '<div class="quote-source">— ' + sourceLine(ch.quote) + '</div>';
    quoteEl.innerHTML += '</div>';
    quoteEl.innerHTML += '<button class="quote-continue" id="quote-start-mg">' + I18n.t("quoteContinue") + '</button>';
    quoteEl.classList.remove("hidden");

    document.getElementById("quote-start-mg").addEventListener("click", function () {
      playPageTurn();
      quoteEl.classList.add("hidden");
      minigameEl.classList.remove("hidden");
      Minigames.launch("ch-minigame", ch.minigame, function (result) {
        Engine.completeMinigame(result);
      });
    });
  }

  function showQuoteOnly(ch, quoteEl) {
    if (!quoteEl) return;
    quoteEl.innerHTML = '<div class="quote-box">';
    quoteEl.innerHTML += '<div class="quote-text">"' + ch.quote.text + '"</div>';
    quoteEl.innerHTML += '<div class="quote-source">— ' + sourceLine(ch.quote) + '</div>';
    quoteEl.innerHTML += '</div>';
    quoteEl.innerHTML += '<button class="quote-continue" id="quote-done">' + I18n.t("quoteBackMap") + '</button>';
    quoteEl.classList.remove("hidden");
    document.getElementById("quote-done").addEventListener("click", function () {
      playPageTurn();
      Engine.finishChapter();
    });
  }

  function showQuotePopup(ch) {
    playCollect();
    var popup = document.getElementById("quote-popup");
    if (!popup) return;
    popup.innerHTML = '<div class="qp-inner">' + I18n.t("quoteCollected") + '<br><span class="qp-title">' + ch.title + '</span></div>';
    popup.classList.add("show");
    setTimeout(function () { popup.classList.remove("show"); }, 2000);
  }

  function onMinigameComplete(data) {
    var s = Engine.getState();
    var ch = I18n.chapterLang().CHAPTERS[s.currentChapter];
    if (!ch) return;
    var minigameEl = document.getElementById("ch-minigame");
    var quoteEl = document.getElementById("ch-quote");
    if (minigameEl) minigameEl.classList.add("hidden");
    showQuoteOnly(ch, quoteEl);
  }

  function showQuaderno() {
    var el = document.getElementById("quaderno-screen");
    if (!el) return;
    var s = Engine.getState();
    var ch = I18n.chapterLang();
    var html = '<div class="q-header">';
    html += '<button class="q-back" id="q-back">' + I18n.t("chBack") + '</button>';
    html += '<h2 class="q-title">' + I18n.t("quadernoTitle") + '</h2>';
    html += '</div>';

    ch.CHAPTERS.forEach(function (c) {
      var collected = s.collectedQuotes.includes(c.id);
      html += '<div class="q-entry' + (collected ? '' : ' locked') + '">';
      if (collected) {
        html += '<div class="q-book">' + c.book + ' (' + c.year + ')</div>';
        html += '<div class="q-quote">"' + c.quote.text + '"</div>';
        html += '<div class="q-page">' + c.quote.page + '</div>';
      } else {
        html += '<div class="q-locked">' + I18n.t("quadernoLocked") + '</div>';
      }
      html += '</div>';
    });

    html += '<div class="q-moral">';
    html += '<div class="q-moral-text">' + I18n.t("quadernoMoral");
    html += '<br>«' + I18n.t("quadernoMoralQuote") + '»</div>';
    html += '<div class="q-moral-attr">— Emmanuel Carrère</div>';
    html += '</div>';

    el.innerHTML = html;
    el.classList.remove("hidden");

    el.querySelector("#q-back").addEventListener("click", function () { Engine.setScreen("map"); });
  }

  function showFinale() {
    var el = document.getElementById("finale-screen");
    if (!el) return;
    var f = I18n.chapterLang().FINALE;
    var html = '<div class="finale-container">';
    html += '<div class="finale-book" id="finale-book">';
    html += '<div class="finale-lines" id="finale-lines"></div>';
    html += '<div class="finale-source">' + f.source + '</div>';
    html += '</div>';
    html += '<div class="finale-moral hidden" id="finale-moral">';
    html += '<div class="finale-moral-text">' + f.moral + '</div>';
    html += '<div class="finale-final">' + f.final + '</div>';
    html += '<div class="finale-cta">' + f.callToAction + '</div>';
    html += '<button class="finale-share" id="finale-share">' + I18n.t("finaleShare") + '</button>';
    html += '<button class="finale-restart" id="finale-restart">' + I18n.t("finaleRestart") + '</button>';
    html += '</div></div>';
    el.innerHTML = html;
    el.classList.remove("hidden");

    var linesEl = el.querySelector("#finale-lines");
    var lineIdx = 0;
    finaleTimer = setInterval(function () {
      if (lineIdx >= f.lines.length) {
        clearInterval(finaleTimer);
        finaleTimer = null;
        setTimeout(function () {
          var moral = el.querySelector("#finale-moral");
          if (moral) moral.classList.remove("hidden");
          playFinale();
        }, 800);
        return;
      }
      var div = document.createElement("div");
      div.className = "finale-line";
      div.textContent = f.lines[lineIdx];
      linesEl.appendChild(div);
      lineIdx++;
    }, 1500);

    var shareBtn = el.querySelector("#finale-share");
    if (shareBtn) {
      shareBtn.addEventListener("click", function () {
        if (navigator.share) {
          navigator.share({ title: I18n.t("shareBookTitle"), text: f.shareText }).catch(function () { });
        } else if (navigator.clipboard) {
          navigator.clipboard.writeText(f.shareText).then(function () {
            var popup = document.getElementById("quote-popup");
            if (popup) {
              popup.innerHTML = '<div class="qp-inner">' + I18n.t("copied") + '</div>';
              popup.classList.add("show");
              setTimeout(function () { popup.classList.remove("show"); }, 2000);
            }
          }).catch(function () { });
        }
      });
    }
    var restartBtn = el.querySelector("#finale-restart");
    if (restartBtn) {
      restartBtn.addEventListener("click", function () { Engine.reset(); });
    }
  }

  function showAchievements() {
    var el = document.getElementById("achievements-screen");
    if (!el) return;
    var achievements = Engine.getAchievements();
    var earned = achievements.filter(function (a) { return a.earned; }).length;
    var html = '<div class="ach-header">';
    html += '<button class="ach-back" id="ach-back">' + I18n.t("chBack") + '</button>';
    html += '<h2 class="ach-title">' + I18n.t("mapAchievements") + '</h2>';
    html += '</div>';
    html += '<div class="ach-progress">' + earned + '/' + achievements.length + ' ' + I18n.t("achEarned") + '</div>';
    html += '<div class="ach-grid">';
    achievements.forEach(function (a) {
      html += '<div class="ach-card' + (a.earned ? '' : ' locked') + '">';
      html += '<div class="ach-card-icon">' + a.icon + '</div>';
      html += '<div class="ach-card-title">' + a.title + '</div>';
      html += '<div class="ach-card-desc">' + a.desc + '</div>';
      html += '</div>';
    });
    html += '</div>';
    el.innerHTML = html;
    el.classList.remove("hidden");
    el.querySelector("#ach-back").addEventListener("click", function () { Engine.setScreen("map"); });
  }

  function showAchievementPopup(ids) {
    if (!ids || ids.length === 0) return;
    var achievements = Engine.getAchievements();
    var popup = document.getElementById("achievement-popup");
    if (!popup) return;
    var a = achievements.find(function (x) { return x.id === ids[0]; });
    if (!a) return;
    popup.innerHTML = '<div class="achievement-icon">' + a.icon + '</div>' +
      '<div class="achievement-label">' + I18n.t("achLabel") + '</div>' +
      '<div class="achievement-title">' + a.title + '</div>' +
      '<div class="achievement-desc">' + a.desc + '</div>';
    popup.classList.add("show");
    playCollect();
    setTimeout(function () { popup.classList.remove("show"); }, 3000);
  }

  return { init: init };

})();

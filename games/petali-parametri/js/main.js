(function() {
  const chapters = StoryData.chapters;
  const $ = id => document.getElementById(id);
  let currentView = 'menu', currentChapter = 0, dialogueIdx = 0, skipping = false;

  // PWA Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Drifting petals share the cover's palette.
  for (let i = 0; i < 13; i++) {
    const petal = document.createElement('i');
    petal.className = 'petal';
    petal.style.left = (i * 37 % 100) + '%';
    petal.style.animationDuration = (11 + i % 7) + 's';
    petal.style.animationDelay = -i * 2.3 + 's';
    petal.style.scale = .5 + i % 4 * .25;
    $('menu-view').appendChild(petal);
  }

  // Save system
  const SAVE_KEY = 'pp_save_v1';
  function loadSave() { try { const r = localStorage.getItem(SAVE_KEY); return r ? JSON.parse(r) : { completedChapters: [], money: 0 }; } catch(e) { return { completedChapters: [], money: 0 }; } }
  function saveSave(d) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(d)); } catch(e) {} }
  function addMoney(d, m) { d.money = (d.money || 0) + m; saveSave(d); }
  function completeChapter(d, idx) { if (!d.completedChapters.includes(idx)) { d.completedChapters.push(idx); saveSave(d); } }
  function isChapterDone(d, idx) { return d.completedChapters.includes(idx); }
  function isChapterUnlocked(d, idx) { return idx === 0 || d.completedChapters.includes(idx - 1) || d.completedChapters.includes(idx); }
  function progress(d) { return Math.round((d.completedChapters.length / chapters.length) * 100); }

  // Menu
  function renderMenu() {
    MiniGames.stop();
    $('story-overlay').classList.remove('on');
    $('game-view').inert = false;
    currentView = 'menu';
    document.body.classList.remove('playing');
    $('menu-view').style.display = '';
    $('game-view').style.display = 'none';
    const d = loadSave();
    const count = d.completedChapters.length;
    const finished = count >= chapters.length;
    const action = finished ? 'btn-garden-menu' : count ? 'btn-continue' : 'btn-new';
    const label = finished ? 'Giardino infinito' : count ? 'Continua il viaggio' : 'Inizia il viaggio';
    $('menu-actions').innerHTML = `
      <button class="journey" id="${action}">${label} <span>→</span></button>
      <button class="index" id="open-index"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20"/></svg>Capitoli · ${count}/${chapters.length}</button>`;
    $('open-index').onclick = () => {
      $('chapter-list').innerHTML = chapters.map((ch,i) => `
        <button data-ch="${i}" ${isChapterUnlocked(d,i) ? '' : 'disabled'}>
          <b>0${i+1}</b>${ch.title}<span>${isChapterDone(d,i) ? '✓' : isChapterUnlocked(d,i) ? '→' : '·'}</span>
        </button>`).join('') + (count ? '<button id="restart">Ricomincia il viaggio</button>' : '');
      $('chapter-list').querySelectorAll('[data-ch]').forEach(btn => btn.onclick = () => {
        $('chapters').close();
        startChapter(+btn.dataset.ch);
      });
      if (count) $('restart').onclick = newJourney;
      $('chapters').showModal();
    };
    if (!count) $('btn-new').onclick = newJourney;
    function newJourney() {
      if (count && !confirm('Vuoi ricominciare da capo? Il progresso attuale verrà cancellato.')) return;
      $('chapters').close();
      saveSave({ completedChapters: [], money: 0 });
      startChapter(0);
    }
    if ($('btn-continue')) $('btn-continue').onclick = () => startChapter(count);
    const gb = document.getElementById('btn-garden-menu');
    if (gb) gb.onclick = startGarden;
  }

  // Chapter bar
  function renderChapterBar() {
    const d = loadSave();
    $('chbar').innerHTML = chapters.map((ch, i) => {
      let cls = 'chap';
      if (i === currentChapter) cls += ' on';
      else if (isChapterDone(d, i)) cls += ' done';
      else if (!isChapterUnlocked(d, i)) cls += ' locked';
      return `<div class="${cls}" data-ch="${i}"><span class="emoji">${ch.icon}</span>${i + 1}</div>`;
    }).join('');
    $('chbar').querySelectorAll('.chap:not(.locked)').forEach(el => {
      el.onclick = () => { const idx = +el.dataset.ch; if (isChapterUnlocked(loadSave(), idx)) startChapter(idx); };
    });
    const active = $('chbar').querySelector('.chap.on');
    if (active) active.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }

  function updateProgress() {
    const d = loadSave();
    const p = progress(d);
    $('prog-bar').style.width = Math.min(100, p) + '%';
    $('prog-pct').textContent = p + '%';
  }

  // Start chapter
  function startChapter(idx) {
    if (idx >= chapters.length) { renderMenu(); return; }
    MiniGames.stop();
    currentChapter = idx;
    currentView = 'game';
    document.body.classList.add('playing');
    $('menu-view').style.display = 'none';
    $('game-view').style.display = '';
    $('chapter-title').textContent = chapters[idx].icon + ' ' + chapters[idx].title;
    renderChapterBar();
    updateProgress();
    dialogueIdx = 0;
    skipping = false;
    showDialogue(chapters[idx]);
  }

  function showScene(who) {
    $('game-view').inert = true;
    $('story-overlay').dataset.scene = who;
    $('story-chapter').textContent = `Capitolo ${currentChapter + 1} · ${chapters[currentChapter].title}`;
  }
  $('story-back').onclick = renderMenu;

  // Dialogue
  function showDialogue(ch) {
    const overlay = $('story-overlay');
    const d = ch.dialogue[dialogueIdx];
    if (!d) { overlay.classList.remove('on'); startMinigame(ch); return; }
    overlay.classList.add('on');
    showScene(d.who);
    $('story-speaker').textContent = d.who.charAt(0).toUpperCase() + d.who.slice(1);
    $('story-speaker').className = 'speaker ' + d.who;
    const text = $('story-text');
    text.scrollTop = 0;
    text.textContent = d.text;
    text.getAnimations().forEach(animation => animation.cancel());
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      text.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:270});
    const isLast = dialogueIdx >= ch.dialogue.length - 1;
    $('story-acts').innerHTML = `
      <button class="btn small ghost" id="story-skip">Salta dialogo</button>
      <button class="btn primary" id="story-next">${isLast ? 'Gioca →' : 'Avanti →'}</button>
    `;
    $('story-next').focus({preventScroll:true});
    document.getElementById('story-next').onclick = () => { dialogueIdx++; showDialogue(ch); };
    document.getElementById('story-skip').onclick = () => {
      skipping = true; dialogueIdx = ch.dialogue.length;
      $('story-overlay').classList.remove('on');
      startMinigame(ch);
    };
  }

  // Minigame
  function startMinigame(ch) {
    $('game-view').inert = false;
    const area = $('game-area');
    area.scrollTop = 0;
    MiniGames.start(ch.minigame, area, (passed, score) => {
      if (ch.lesson && !skipping) {
        $('story-overlay').classList.add('on');
        showScene('aurelio');
        $('story-text').scrollTop = 0;
        $('story-speaker').textContent = 'Il Sapere di Aurelio';
        $('story-speaker').className = 'speaker aurelio';
        $('story-text').textContent = ch.lesson;
        $('story-acts').innerHTML = `<button class="btn primary" id="lesson-ok">${passed ? '✅ Prossimo capitolo' : '🔄 Riprova'}</button>`;
        $('lesson-ok').focus({preventScroll:true});
        document.getElementById('lesson-ok').onclick = () => {
          $('story-overlay').classList.remove('on');
          if (passed) {
            const d = loadSave(); completeChapter(d, currentChapter); addMoney(d, score);
            updateProgress(); renderChapterBar();
            if (currentChapter < chapters.length - 1) startChapter(currentChapter + 1);
            else renderMenu();
          } else startChapter(currentChapter);
        };
      } else if (passed) {
        const d = loadSave(); completeChapter(d, currentChapter); addMoney(d, score);
        updateProgress(); renderChapterBar();
        if (currentChapter < chapters.length - 1) startChapter(currentChapter + 1);
        else renderMenu();
      } else startChapter(currentChapter);
    });
  }

  // Concept overlay
  function showConcept(key) {
    const c = Concepts[key];
    if (!c) return;
    $('concept-title').textContent = c.title;
    $('concept-body').innerHTML = c.body;
    $('concept-overlay').classList.add('on');
  }
  $('concept-close').onclick = () => $('concept-overlay').classList.remove('on');

  // Garden
  function startGarden() {
    currentView = 'garden';
    document.body.classList.add('playing');
    $('menu-view').style.display = 'none';
    $('game-view').style.display = '';
    $('chapter-title').textContent = '🌸 Giardino Infinito';
    $('chbar').innerHTML = '<div class="chap on" style="background:var(--sage);border-color:var(--sage)"><span class="emoji">🌸</span>GIARDINO</div>';
    $('prog-bar').style.width = '100%';
    $('prog-pct').textContent = '∞';
    Garden.start($('game-area'));
  }

  // Back
  $('btn-menu').onclick = renderMenu;

  // Init
  renderMenu();
})();

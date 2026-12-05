(() => {
  const { T, L } = window.I18n;
  const chapters = StoryData.chapters;
  const $ = id => document.getElementById(id);
  const SAVE_KEY = 'pp_save_v1';

  const UI = {
    docTitle: T('Petali & Parametri 🌸', 'Petals & Parameters 🌸'),
    desc: T('Una storia d’amore tra una gatta e un fiore per scoprire come funzionano gli LLM.', 'A love story between a cat and a flower, to discover how LLMs work.'),
    h1: T('Petali &<br><span>Parametri</span>', 'Petals &<br><span>Parameters</span>'),
    sub: T('Una gatta, un fiore, e l’anima di un poeta che vive nei numeri.', 'A cat, a flower, and the soul of a poet living in numbers.'),
    heroAlt: T('Musa la gattina e Primo il fiore davanti al vecchio computer', 'Musa the kitten and Primo the flower by the old computer'),
    resume: T('🌸 Continua il viaggio', '🌸 Continue the journey'), progress: T('Progresso', 'Progress'),
    go: T('Continua →', 'Continue →'), fresh: T('🐱 Nuovo viaggio', '🐱 New journey'),
    garden: T('🌸 Giardino Infinito', '🌸 Endless Garden'),
    confirmTitle: T('Ricominciare?', 'Start over?'),
    confirmText: T('Il progresso dei capitoli verrà cancellato. Il giardino resta.', 'Chapter progress will be erased. Your garden stays.'),
    yes: T('Ricomincia', 'Start over'), no: T('Annulla', 'Cancel'),
    skip: T('⏭️ Salta', '⏭️ Skip'), next: T('Avanti →', 'Next →'), play: T('🎮 Gioca!', '🎮 Play!'),
    close: T('Chiudi ✕', 'Close ✕'), menu: T('Menu principale', 'Main menu'), card: T('Scheda del Sapere', 'Knowledge card'),
    lang: T('Switch to English', 'Passa all’italiano'), chapter: T('Capitolo', 'Chapter'),
    lesson: T('Il Sapere di Aurelio', 'Aurelio’s Notes'),
    names: { musa: T('Musa', 'Musa'), primo: T('Primo', 'Primo'), narratore: T('Narratore', 'Narrator') },
    fiction: T('Aurelio, Musa e Primo sono di fantasia; i concetti tecnici sono semplificati.', 'Aurelio, Musa and Primo are fictional; technical ideas are simplified.')
  };
  const PORTRAIT = { musa: 'musa', primo: 'primo', narratore: 'book', lesson: 'computer' };

  let view = 'menu', current = 0, line = 0, typer = null, overlay = null, cardKey = null, confirming = false;

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

  /* ---------- save ---------- */
  function load() {
    try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (d && Array.isArray(d.completedChapters)) return d; } catch (e) {}
    return { completedChapters: [], money: 0 };
  }
  const store = d => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(d)); } catch (e) {} };
  const done = (d, i) => d.completedChapters.includes(i);
  const unlocked = (d, i) => i === 0 || done(d, i - 1) || done(d, i);
  const percent = d => Math.min(100, Math.round(d.completedChapters.length / chapters.length * 100));

  /* ---------- static texts ---------- */
  function applyTexts() {
    document.documentElement.lang = I18n.lang;
    document.title = L(UI.docTitle);
    document.querySelector('meta[name="description"]').content = L(UI.desc);
    $('menu-title').innerHTML = L(UI.h1);
    $('menu-sub').textContent = L(UI.sub);
    $('menu-note').textContent = L(UI.fiction);
    $('hero').alt = L(UI.heroAlt);
    $('concept-close').textContent = L(UI.close);
    for (const [id, label] of [['btn-menu', UI.menu], ['btn-card', UI.card], ['story-card', UI.card]]) { $(id).title = L(label); $(id).setAttribute('aria-label', L(label)); }
    document.querySelectorAll('.lang').forEach(b => { b.textContent = I18n.lang === 'it' ? 'EN' : 'IT'; b.setAttribute('aria-label', L(UI.lang)); b.lang = I18n.lang === 'it' ? 'en' : 'it'; });
  }

  /* ---------- menu ---------- */
  function renderMenu() {
    stopAll();
    view = 'menu';
    $('menu-view').hidden = false;
    $('game-view').hidden = true;
    drawMenu();
  }
  function drawMenu() {
    const d = load();
    const has = d.completedChapters.length > 0;
    const finished = d.completedChapters.length >= chapters.length;
    $('menu-actions').innerHTML = confirming
      ? `<div class="continue-banner column"><b>${L(UI.confirmTitle)}</b><span>${L(UI.confirmText)}</span></div>
         <button type="button" class="btn red" data-m="reset">${L(UI.yes)}</button><button type="button" class="btn" data-m="cancel">${L(UI.no)}</button>`
      : `${has && !finished ? `<div class="continue-banner"><div class="cb-text">${L(UI.resume)}<small>${L(UI.progress)}: ${percent(d)}%</small></div><button type="button" class="btn small green" data-m="resume">${L(UI.go)}</button></div>` : ''}
         <button type="button" class="btn primary" data-m="new">${L(UI.fresh)}</button>
         ${finished ? `<button type="button" class="btn green" data-m="garden">${L(UI.garden)}</button>` : ''}`;
  }
  $('menu-actions').onclick = e => {
    const m = e.target.closest('[data-m]')?.dataset.m;
    if (!m) return;
    const d = load();
    if (m === 'new' && d.completedChapters.length) { confirming = true; return drawMenu(); }
    if (m === 'cancel') { confirming = false; return drawMenu(); }
    if (m === 'new' || m === 'reset') { confirming = false; store({ completedChapters: [], money: 0 }); return startChapter(0); }
    if (m === 'resume') {
      const first = chapters.findIndex((_, i) => !done(d, i));
      return startChapter(first < 0 ? 0 : first);
    }
    if (m === 'garden') startGarden();
  };

  /* ---------- chapters ---------- */
  function header() {
    if (view === 'garden') {
      $('chapter-title').textContent = L(UI.garden);
      $('chbar').innerHTML = '';
      $('prog-wrap').hidden = $('btn-card').hidden = true;
      return;
    }
    const d = load(), ch = chapters[current];
    $('prog-wrap').hidden = $('btn-card').hidden = false;
    $('chapter-title').textContent = ch.icon + ' ' + L(ch.title);
    $('chbar').innerHTML = chapters.map((c, i) => `<button type="button" class="chap${i === current ? ' on' : done(d, i) ? ' done' : ''}" data-ch="${i}" ${unlocked(d, i) ? '' : 'disabled'} aria-label="${L(UI.chapter)} ${i + 1}: ${L(c.title)}"><span class="emoji">${c.icon}</span>${i + 1}</button>`).join('');
    $('prog-bar').style.width = percent(d) + '%';
    $('prog-pct').textContent = percent(d) + '%';
    $('chbar').querySelector('.chap.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  $('chbar').onclick = e => { const b = e.target.closest('[data-ch]'); if (b && !b.disabled) startChapter(+b.dataset.ch); };

  function stopAll() {
    clearInterval(typer);
    MiniGames.stop();
    Garden.stop();
    overlay = null;
    $('story-overlay').classList.remove('on');
    $('concept-overlay').classList.remove('on');
    $('game-area').innerHTML = '';
  }
  function showGameView() { $('menu-view').hidden = true; $('game-view').hidden = false; }

  function startChapter(idx) {
    if (idx >= chapters.length) return renderMenu();
    stopAll();
    current = idx; view = 'game'; line = 0;
    showGameView(); header();
    overlay = 'dialogue';
    drawDialogue(true);
  }

  /* ---------- story overlay ---------- */
  function drawDialogue(animate) {
    clearInterval(typer);
    const ch = chapters[current];
    const isLesson = overlay === 'lesson';
    const d = isLesson ? null : ch.dialogue[line];
    const who = isLesson ? 'lesson' : d.who;
    const text = L(isLesson ? ch.lesson : d.text);
    $('story-overlay').classList.add('on');
    $('story-art').src = `assets/${PORTRAIT[who]}.webp`;
    $('story-speaker').textContent = L(isLesson ? UI.lesson : UI.names[who]);
    $('story-speaker').className = 'speaker ' + who;
    const box = $('story-text');
    box.classList.toggle('lesson', isLesson);
    $('story-full').textContent = text; /* read at once by screen readers */
    if (animate && !isLesson && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let i = 0;
      box.textContent = '';
      typer = setInterval(() => { i += 2; box.textContent = text.slice(0, i); if (i >= text.length) clearInterval(typer); }, 30);
      box.onclick = () => { clearInterval(typer); box.textContent = text; };
    } else { box.textContent = text; box.onclick = null; }
    $('story-acts').innerHTML = isLesson
      ? `<button type="button" class="btn primary" data-s="closeLesson">${L(UI.close)}</button>`
      : `<button type="button" class="btn small ghost" data-s="skip">${L(UI.skip)}</button>
         <button type="button" class="btn primary" data-s="next">${L(line >= ch.dialogue.length - 1 ? UI.play : UI.next)}</button>`;
  }
  $('story-acts').onclick = e => {
    const s = e.target.closest('[data-s]')?.dataset.s;
    if (!s) return;
    if (s === 'next' && line < chapters[current].dialogue.length - 1) { line++; return drawDialogue(true); }
    clearInterval(typer);
    overlay = null;
    $('story-overlay').classList.remove('on');
    if (s === 'next' || s === 'skip') startMinigame();
  };

  function startMinigame() {
    const idx = current;
    MiniGames.start(chapters[idx].id, $('game-area'), {
      onDone(passed, score) {
        if (!passed) return;
        const d = load();
        if (!done(d, idx)) { d.completedChapters.push(idx); d.money = (d.money || 0) + score; store(d); }
        header();
      },
      onContinue() { if (idx < chapters.length - 1) startChapter(idx + 1); else renderMenu(); },
      onCard: () => showCard(chapters[idx].id)
    });
  }

  /* ---------- knowledge cards ---------- */
  function drawCard() {
    const c = Concepts[cardKey];
    $('concept-title').textContent = L(c.title);
    $('concept-body').innerHTML = L(c.body) + `<hr><p class="summary">${L(chapters.find(x => x.id === cardKey).lesson)}</p>`;
  }
  function showCard(key) {
    cardKey = key;
    drawCard();
    $('concept-overlay').classList.add('on');
    document.querySelector('.concept-box').scrollTop = 0;
    $('concept-close').focus({ preventScroll: true });
  }
  const closeCard = () => $('concept-overlay').classList.remove('on');
  $('concept-close').onclick = closeCard;
  $('concept-overlay').onclick = e => { if (e.target === e.currentTarget) closeCard(); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCard(); });
  $('btn-card').onclick = () => showCard(chapters[current].id);
  $('story-card').onclick = () => showCard(chapters[current].id);

  /* ---------- garden ---------- */
  function startGarden() {
    stopAll();
    view = 'garden';
    showGameView(); header();
    Garden.start($('game-area'));
  }

  /* ---------- language ---------- */
  document.querySelectorAll('.lang').forEach(b => b.addEventListener('click', () => {
    I18n.set(I18n.lang === 'it' ? 'en' : 'it');
    applyTexts();
    if (view === 'menu') return drawMenu();
    header();
    if (view === 'garden') Garden.render(); else MiniGames.render();
    if (overlay) drawDialogue(false);
    if ($('concept-overlay').classList.contains('on')) drawCard();
  }));

  $('btn-menu').onclick = () => { confirming = false; renderMenu(); };

  /* ---------- petals ---------- */
  for (let i = 0; i < 6; i++) {
    const p = document.createElement('img');
    p.className = 'petal'; p.src = 'assets/petal.webp'; p.alt = '';
    p.style.left = Math.random() * 100 + '%';
    p.style.width = 12 + Math.random() * 12 + 'px';
    p.style.animationDuration = 10 + Math.random() * 12 + 's';
    p.style.animationDelay = Math.random() * 10 + 's';
    document.body.appendChild(p);
  }

  applyTexts();
  renderMenu();
})();

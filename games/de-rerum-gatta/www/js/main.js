/* De Rerum Gatta — gioco principale: giardino, storia, erbario, biblioteca, quaderno */
'use strict';

(() => {
  const _m = typeof Monetization !== 'undefined' ? Monetization.init('dererumgatta') : null;
  let S = SaveSys.load();
  let currentSeason = 'primavera';

  const $ = id => document.getElementById(id);
  const tr = (it, en) => I18n.L(it, en);
  /* Lingua salvata nel profilo o ereditata dalla lingua del sito. */
  S.lang = I18n.setLang(S.lang || I18n.detect());

  let lastFocus = null;
  function focusInto(el) {
    lastFocus = document.activeElement;
    const target = el && el.querySelector('button:not([disabled]), textarea, input');
    if (target) setTimeout(() => target.focus({ preventScroll: true }), 30);
  }
  function restoreFocus() {
    if (lastFocus && lastFocus.focus) {
      try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* focus lost */ }
    }
    lastFocus = null;
  }
  const el = (tag, cls, parent) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (parent) parent.appendChild(n);
    return n;
  };
  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const firstLine = s => String(s || '').split('\n').find(Boolean) || '';
  const quoteKindLabel = kind => kind === 'verified'
    ? tr('citazione verificata', 'verified quotation')
    : kind === 'paraphrase'
      ? tr('parafrasi dichiarata', 'declared paraphrase')
      : kind === 'attributed'
        ? tr('attribuzione della tradizione', 'traditional attribution')
        : '';

  /* Bridge to the optional 3D layer. Every call is safe when WebGL or the
     module is unavailable: the rest of the game keeps working in 2D. */
  function threeCall(name, ...args) {
    const g = window.Garden3D;
    if (!g || typeof g[name] !== 'function') return null;
    try { return g[name](...args); }
    catch (e) { console.warn('[garden3d]', name, e); return null; }
  }

  /* ---------- stato ---------- */
  function save() { SaveSys.store(S); }
  function bloomed(id) { return !!S.flowers[id]; }
  function isAvailable(id) {
    const idx = FLOWERS.findIndex(f => f.id === id);
    if (idx <= 0) return true;
    return bloomed(FLOWERS[idx - 1].id);
  }
  function isFlowerLocked(flower) {
    if (!_m || _m.isFull()) return false;
    return flower.season !== 'primavera';
  }
  function isChapterLocked(chapterIdx) {
    if (!_m || _m.isFull()) return false;
    return chapterIdx > 0;
  }
  function purrLevel() {
    const n = Object.keys(S.flowers).length;
    let lvl = PURR_LEVELS[0];
    for (const l of PURR_LEVELS) if (n >= l.min) lvl = l;
    return lvl;
  }
  function seasonBloomed(seasonId) {
    return FLOWERS.filter(f => f.season === seasonId).every(f => bloomed(f.id));
  }
  function flowerState(f) {
    return isFlowerLocked(f) ? 'locked' : (bloomed(f.id) ? 'fiore' : (isAvailable(f.id) ? 'germoglio' : 'seme'));
  }
  function allFlowerStates() {
    const states = {};
    FLOWERS.forEach(f => { states[f.id] = flowerState(f); });
    return states;
  }
  function showLockedFlower(f) {
    AudioSys.click();
    threeCall('focusFlower', f.id);
    _m.showPaywall({
      title: tr('Fiore Bloccato', 'Flower Locked'),
      subtitle: tr('Sblocca "' + f.name + '" con il Full Game', 'Unlock "' + f.name + '" with the Full Game'),
      features: [
        {ic:'🌸',text:tr('20 fiori in 4 stagioni', '20 flowers across 4 seasons')},
        {ic:'📕',text:tr('6 capitoli narrativi', '6 story chapters')},
        {ic:'💌',text:tr('6 lettere d\'amore', '6 love letters')},
        {ic:'🌿',text:tr('Erbario completo', 'Full Herbarium')},
        {ic:'🌌',text:tr('7 costellazioni nel cielo', '7 constellations in the sky')},
      ]
    });
  }
  function showWaitingSeed(f) {
    AudioSys.click();
    threeCall('focusFlower', f.id);
    showStory({
      emoji: '🌰', from: tr('La Gatta Filosofa', 'The Philosopher Cat'),
      text: tr(
        'Questo seme aspetta ancora. Prima fai sbocciare il fiore che lo precede: il giardino cresce in ordine, come una frase che non salta le parole.\n\nNon avere fretta. Il tempo, qui, è dalla nostra parte.',
        'This seed is still waiting. First bloom the flower before it: the garden grows in order, like a sentence that never skips words.\n\nNo hurry. Time, here, is on our side.'
      )
    }, 'garden');
  }

  /* ---------- navigazione ---------- */
  let ambienceTimer = null;

  function stopAmbience() {
    if (ambienceTimer) { clearInterval(ambienceTimer); ambienceTimer = null; }
    AudioSys.rainStop();
    AudioSys.windStop();
  }

  function startAmbience(screen) {
    stopAmbience();
    if (S.muted) return;
    if (screen === 'screen-menu') {
      AudioSys.rainStart();
    } else if (screen === 'screen-garden') {
      AudioSys.windStart();
      ambienceTimer = setInterval(() => {
        if (document.hidden || S.muted) return;
        if (S.night) AudioSys.cricket();
        else AudioSys.bird();
      }, 9000 + Math.random() * 5000);
    }
  }

  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('on'));
    $(id).classList.add('on');
    window.scrollTo(0, 0);
    threeCall('setScreen', id);
    startAmbience(id);
  }

  /* ---------- menu ---------- */
  function renderMenu() {
    threeCall('setScreen', 'screen-menu');
    threeCall('setNight', S.night);
    const actions = $('menu-actions');
    actions.innerHTML = '';

    const primary = el('div', 'menu-primary', actions);
    const btn = el('button', 'btn primary big', primary);
    btn.textContent = S.seenIntro ? tr('🌷 Torna nel giardino', '🌷 Return to the garden') : tr('🌷 Entra nel giardino', '🌷 Enter the garden');
    btn.addEventListener('click', () => {
      if (!S.seenIntro) {
        S.seenIntro = true; save();
        showStory(LETTERS.prologo, 'start');
      } else {
        openGarden();
      }
    });
    const guide = el('button', 'btn', primary);
    guide.textContent = tr('🐾 Come si gioca', '🐾 How to play');
    guide.addEventListener('click', () => { AudioSys.click(); showStory(ONBOARDING, 'menu'); });
    const walk = el('button', 'btn green', primary);
    walk.textContent = tr('🚶 Modalità Passeggiata', '🚶 Stroll Mode');
    walk.addEventListener('click', () => showWalk());

    const bookLabel = el('div', 'menu-label', actions);
    bookLabel.textContent = tr('Il libro del giardino', 'The garden book');
    const secondary = el('div', 'menu-secondary', actions);
    const addTile = (label, handler) => {
      const b = el('button', 'btn menu-tile', secondary);
      b.textContent = label;
      b.addEventListener('click', () => { AudioSys.click(); handler(); });
      return b;
    };
    addTile(tr('📖 Lettere', '📖 Letters'), showLetters);
    addTile(tr('📕 Capitoli', '📕 Chapters'), showChapters);
    addTile(tr('❓ FAQ', '❓ FAQ'), () => showFaq(() => { renderMenu(); show('screen-menu'); }));
    addTile(tr('📚 Versi ', '📚 Verses ') + Object.keys(S.flowers).length + '/' + FLOWERS.length, showLibrary);
    addTile(tr('🌿 Erbario ', '🌿 Herbarium ') + Object.keys(S.flowers).length + '/' + FLOWERS.length, showErbario);
    addTile(tr('🪶 Quaderno', '🪶 Notebook'), showQuaderno);
    addTile(tr('🌌 Cielo', '🌌 Sky'), showSky);
    addTile(tr('📅 Calendario', '📅 Calendar'), showCalendar);
    const serraCount = CALENDAR_FLOWERS.filter(f => calendarFlowerLit(f)).length;
    addTile(tr('🏡 Serra ', '🏡 Greenhouse ') + serraCount + '/' + CALENDAR_FLOWERS.length, showSerra);
    const reading = addTile(S.readingMode ? tr('🌿 Vista 3D', '🌿 3D View') : tr('🪶 Vista lettura', '🪶 Reading View'), () => {
      S.readingMode = !S.readingMode;
      save();
      document.body.classList.toggle('reading', !!S.readingMode);
      threeCall(S.readingMode ? 'pause' : 'resume');
      renderMenu();
    });
    reading.setAttribute('aria-pressed', S.readingMode ? 'true' : 'false');

    const utility = el('div', 'menu-utility', actions);
    const night = el('button', 'btn small', utility);
    night.textContent = S.night ? tr('☀️ Giorno', '☀️ Day') : tr('🌙 Notte', '🌙 Night');
    night.setAttribute('aria-pressed', S.night ? 'true' : 'false');
    night.setAttribute('aria-label', S.night ? tr('Passa alla modalità giorno', 'Switch to day mode') : tr('Passa alla modalità notturna', 'Switch to night mode'));
    night.addEventListener('click', () => {
      S.night = !S.night; save(); setNight(S.night); renderMenu();
    });
    const mute = el('button', 'btn small', utility);
    mute.textContent = S.muted ? tr('🔇 Suoni spenti', '🔇 Sound off') : tr('🔊 Suoni accesi', '🔊 Sound on');
    mute.setAttribute('aria-pressed', S.muted ? 'true' : 'false');
    mute.addEventListener('click', () => {
      S.muted = !S.muted;
      AudioSys.setMuted(S.muted);
      save();
      if (!S.muted) startAmbience('screen-menu');
      renderMenu();
    });
    const langBtn = el('button', 'btn small', utility);
    langBtn.id = 'lang-toggle';
    langBtn.textContent = I18n.lang === 'en' ? '🌐 Italiano' : '🌐 English';
    langBtn.setAttribute('aria-label', I18n.lang === 'en' ? 'Passa a italiano' : 'Switch to English');
    langBtn.addEventListener('click', () => {
      S.lang = I18n.lang === 'en' ? 'it' : 'en';
      save();
      I18n.setLang(S.lang, { persist: true });
      renderMenu();
    });

    // Full Game button
    if (_m && !_m.isFull()) {
      const fullBtn = el('button', 'btn full-game-btn', actions);
      fullBtn.textContent = tr('🔓 Full Game — Sblocca tutto ($4.99)', '🔓 Full Game — Unlock everything ($4.99)');
      fullBtn.addEventListener('click', () => {
        _m.showUpgrade({
          title: 'DE RERUM GATTA FULL',
          subtitle: tr('Accedi a tutto il giardino dell\'universo', 'Unlock the whole garden of the universe'),
          features: [
            {ic:'🌸',text:tr('20 fiori (Estate, Autunno, Inverno)', '20 flowers (Summer, Autumn, Winter)')},
            {ic:'📕',text:tr('6 capitoli narrativi', '6 story chapters')},
            {ic:'💌',text:tr('6 lettere d\'amore', '6 love letters')},
            {ic:'🌿',text:tr('Erbario completo', 'Full Herbarium')},
            {ic:'🌌',text:tr('7 costellazioni nel cielo', '7 constellations in the sky')},
          ],
          onPurchase: (tier) => {
            if (tier === 'full') {
              renderMenu();
              openGarden();
            }
          }
        });
      });
    }
  }

  /* ---------- notte / giorno ---------- */
  function setNight(on) {
    document.body.classList.toggle('night', !!on);
    const theme = document.querySelector('meta[name="theme-color"]');
    if (theme) theme.setAttribute('content', on ? '#141428' : '#e8a0b4');
    ['sky-toggle', 'sky-toggle-2', 'sky-toggle-3', 'sky-toggle-4'].forEach(id => {
      const b = $(id);
      if (b) {
        b.textContent = on ? '☀️' : '🌙';
        b.setAttribute('aria-label', on ? tr('Passa alla modalità giorno', 'Switch to day mode') : tr('Passa alla modalità notturna', 'Switch to night mode'));
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    });
    threeCall('setNight', !!on);
  }

  /* ---------- giardino ---------- */
  function openGarden() {
    show('screen-garden');
    renderGarden();
  }

  function renderGarden() {
    // purrometro
    const n = Object.keys(S.flowers).length;
    const lvl = purrLevel();
    $('purr-name').textContent = lvl.emoji + ' ' + lvl.name;
    $('purr-bar').style.width = Math.min(100, (n / FLOWERS.length) * 100) + '%';
    $('purr-count').textContent = n + ' / ' + FLOWERS.length + tr(' fiori', ' flowers');

    // stagioni
    const tabs = $('season-tabs');
    tabs.innerHTML = '';
    SEASONS.forEach(se => {
      const b = el('button', 'season-tab' + (se.id === currentSeason ? ' on' : ''), tabs);
      b.innerHTML = '<span class="s-emoji">' + se.emoji + '</span><span class="s-name">' + se.name + '</span>';
      if (se.id === currentSeason) b.classList.add('on');
      b.setAttribute('aria-pressed', se.id === currentSeason ? 'true' : 'false');
      b.addEventListener('click', () => {
        AudioSys.click();
        currentSeason = se.id;
        threeCall('setSeason', se.id);
        renderGarden();
      });
    });
    threeCall('setSeason', currentSeason);

    // fiori della stagione
    const beds = $('flower-beds');
    beds.innerHTML = '';
    const flowers = FLOWERS.filter(f => f.season === currentSeason);
    const states = allFlowerStates();
    flowers.forEach(f => {
      const locked = states[f.id] === 'locked';
      const state = states[f.id];
      const card = el('button', 'flower-card' + (locked ? ' mono-locked' : ''), beds);
      card.classList.add('st-' + (locked ? 'seme' : state));
      if (state === 'seme') card.classList.add('is-waiting');
      card.innerHTML = '<div class="f-emoji">' + (locked ? '🔒' : state === 'fiore' ? f.emoji : state === 'germoglio' ? '🌱' : '🌰') + '</div>' +
        '<div class="f-name">' + esc(f.name) + '</div>' +
        '<div class="f-cat">' + (locked ? '🔓 Full Game' : state === 'fiore' ? tr('🌸 in fiore', '🌸 in bloom') : state === 'germoglio' ? tr('🐾 da curare', '🐾 needs care') : tr('🌰 seme in attesa', '🌰 waiting seed')) + '</div>';
      if (state === 'seme') {
        card.title = tr('Prima fai sbocciare il fiore precedente', 'First bloom the previous flower');
        card.setAttribute('aria-disabled', 'true');
      }
      if (locked) {
        card.addEventListener('click', () => showLockedFlower(f));
      } else if (state === 'seme') {
        card.addEventListener('click', () => showWaitingSeed(f));
      } else {
        card.addEventListener('click', () => {
          AudioSys.click();
          threeCall('focusFlower', f.id);
          if (state === 'fiore') showConcept(f.id);
          else openFlower(f);
        });
      }
    });
    threeCall('setFlowers', states);

    // lettera della stagione
    const letterBtn = $('season-letter');
    letterBtn.style.display = 'none';
    if (seasonBloomed(currentSeason) && LETTERS[currentSeason]) {
      letterBtn.style.display = 'block';
      letterBtn.onclick = () => showStory(LETTERS[currentSeason], 'garden');
    }

    // finale
    const finaleBtn = $('finale-letter');
    finaleBtn.style.display = 'none';
    if (Object.keys(S.flowers).length >= FLOWERS.length) {
      finaleBtn.style.display = 'block';
      finaleBtn.onclick = () => showStory(LETTERS.finale, 'garden');
    }
  }

  /* ---------- storia ---------- */
  function closeStory() {
    $('story-overlay').classList.remove('on');
    threeCall('hidePortrait');
  }

  function afterStory(back) {
    if (back === 'start' || back === 'garden') openGarden();
    else if (back === 'menu' || back === 'walk-end') { renderMenu(); show('screen-menu'); }
    else if (back === 'chapters') showChapters();
    else if (back === 'letters') { /* stay on the letters screen */ }
  }

  function setStoryPostscript(text) {
    const old = document.getElementById('story-postscript');
    if (old) old.remove();
    if (!text) return;
    const txt = $('story-text');
    const ps = el('div', 'letter-ps', txt.parentNode);
    ps.id = 'story-postscript';
    ps.textContent = text;
    txt.insertAdjacentElement('afterend', ps);
  }

  function showStory(story, back) {
    $('story-portrait').textContent = story.emoji || '🐱';
    $('story-speaker').textContent = story.from;
    $('story-text').textContent = story.text;
    $('story-text').classList.remove('narrator');
    $('story-step').textContent = '';
    $('story-step').classList.remove('on');
    setStoryPostscript(story.postscript || '');
    const acts = $('story-acts');
    acts.innerHTML = '';
    const ok = el('button', 'btn primary', acts);
    ok.textContent = tr('Continua', 'Continue');
    ok.addEventListener('click', () => {
      closeStory();
      afterStory(back);
    });
    $('story-overlay').classList.add('on');
    $('story-overlay').setAttribute('aria-modal', 'true');
    focusInto($('story-overlay'));
    // The 3D portrait shows the Gatta reading the letters; dialogue beats
    // override this with the cat of the current flower.
    if (S.readingMode) threeCall('hidePortrait');
    else if (story.from && story.from.indexOf('Gatta') !== -1) threeCall('showPortrait', 'gatta', 'reading');
    else if (story.postscript || story.emoji === '💌') threeCall('showPortrait', 'gatta', 'reading');
    else threeCall('showPortrait', 'gatta', 'reading');
    if (story.emoji === '💌' || (story.from && story.from.indexOf('lettera') !== -1)) {
      if (AudioSys.page) AudioSys.page(); else AudioSys.meow();
    } else {
      AudioSys.meow();
    }
  }

  /* ---------- fiore: storia in battute → minigioco → vittoria ---------- */
  function showFlowerStory(f) {
    const beats = (f.beats && f.beats.length)
      ? f.beats
      : [{ who: 'cat', text: f.story || '', mood: 'wise' }];
    let i = 0;

    function render() {
      const b = beats[i];
      const narrator = b.who === 'narrator';
      $('story-portrait').textContent = narrator ? '🌿' : f.catEmoji;
      $('story-speaker').textContent = narrator ? tr('Il giardino', 'The garden') : f.cat;
      $('story-text').textContent = b.text;
      $('story-text').classList.toggle('narrator', narrator);
      setStoryPostscript('');
      $('story-step').textContent = tr('Battuta ', 'Line ') + (i + 1) + tr(' di ', ' of ') + beats.length;
      $('story-step').classList.add('on');
      if (S.readingMode) threeCall('hidePortrait');
      else threeCall('showPortrait', f.id, b.mood || 'idle');

      const acts = $('story-acts');
      acts.innerHTML = '';
      if (i < beats.length - 1) {
        const next = el('button', 'btn primary', acts);
        next.textContent = tr('Avanti →', 'Next →');
        next.addEventListener('click', () => { i++; render(); AudioSys.click(); });
        const skip = el('button', 'btn ghost', acts);
        skip.textContent = tr('⏩ Salta al gioco', '⏩ Skip to game');
        skip.addEventListener('click', () => { closeStory(); startMinigame(f); });
      } else {
        const play = el('button', 'btn primary', acts);
        play.textContent = tr('🌼 Innaffia il fiore: gioca!', '🌼 Water the flower: play!');
        play.addEventListener('click', () => { closeStory(); startMinigame(f); });
        const skip = el('button', 'btn ghost', acts);
        skip.textContent = tr('⏩ Salta al gioco', '⏩ Skip to game');
        skip.addEventListener('click', () => { closeStory(); startMinigame(f); });
      }
    }

    render();
    $('story-overlay').classList.add('on');
    focusInto($('story-overlay'));
    AudioSys.meow();
  }

  function openFlower(f) {
    showFlowerStory(f);
  }

  function startMinigame(f) {
    show('screen-game');
    const info = MINIGAME_INFO[f.minigame];
    $('mg-title').textContent = info.title;
    $('mg-sub').textContent = info.sub;
    const host = $('mg-host');
    host.innerHTML = '';
    $('btn-garden').style.display = 'block';
    // A one-card briefing before the interaction: what to do, which idea is
    // behind it, and how to win. It is skippable by starting immediately.
    const intro = el('div', 'mg-intro', host);
    intro.innerHTML = '<div class="mg-intro-emoji">' + esc(f.catEmoji || '🌼') + '</div>' +
      '<div class="mg-intro-title">' + esc(info.title) + '</div>' +
      '<p class="mg-intro-text">' + esc(info.sub) + '</p>' +
      '<p class="mg-intro-topic"><b>' + tr('Idea:', 'Idea:') + '</b> ' + esc(f.concept) + '</p>' +
      '<div class="mg-intro-actions"></div>';
    const actions = intro.querySelector('.mg-intro-actions');
    const begin = el('button', 'btn primary', actions);
    begin.textContent = tr('Ho capito, giochiamo →', 'Got it, let\'s play →');
    begin.addEventListener('click', () => {
      host.innerHTML = '';
      threeCall('hidePortrait');
      Minigames.run(f.minigame, host,
        () => onMinigameWin(f),
        () => onMinigameLose(f)
      );
      AudioSys.purrStart();
    });
    const faq = el('button', 'btn', actions);
    faq.textContent = tr('❓ Rivedi la regola', '❓ Review the rule');
    faq.addEventListener('click', () => showFaq(() => startMinigame(f)));
  }

  function onMinigameWin(f) {
    AudioSys.purrStop();
    S.flowers[f.id] = true;
    save();
    threeCall('bloom', f.id);
    $('btn-garden').style.display = 'none';
    const host = $('mg-host');
    host.innerHTML = '';
    const box = el('div', 'win-box', host);
    box.innerHTML = '<div class="win-emoji">' + f.emoji + '</div>' +
      '<div class="win-title">' + esc(f.name) + tr(' è in fiore!', ' is in bloom!') + '</div>' +
      '<div class="win-closing">' + esc(f.closing || '') + '</div>' +
      '<div class="win-quote">«' + esc(f.quote) + '»</div>' +
      '<div class="win-src">— ' + esc(f.quoteSource) + '</div>' +
      '<div class="win-fact"><b>' + tr('Nella vita vera:', 'In real life:') + '</b> ' + esc(f.practical) + '</div>' +
      '<div class="win-philo"><b>' + tr('Il Diario della Gatta:', 'The Cat\'s Diary:') + '</b> ' + esc(f.philosophy) + '</div>' +
      '<div class="win-seed">🌱 ' + esc(f.seed || '') + '</div>';
    const acts = el('div', 'mg-acts', box);
    const cardBtn = el('button', 'btn primary', acts);
    cardBtn.textContent = tr('📗 Aggiungi all\'Erbario', '📗 Add to the Herbarium');
    cardBtn.addEventListener('click', () => showConcept(f));
    const cont = el('button', 'btn', acts);
    cont.textContent = tr('🌷 Torna al giardino', '🌷 Back to the garden');
    cont.addEventListener('click', () => openGarden());
    if (AudioSys.bloom) AudioSys.bloom();
    AudioSys.chime();
  }

  function onMinigameLose(f) {
    AudioSys.purrStop();
    $('btn-garden').style.display = 'none';
    const host = $('mg-host');
    host.innerHTML = '';
    const box = el('div', 'win-box', host);
    box.innerHTML = '<div class="win-emoji">🐾</div>' +
      '<div class="win-title">' + tr('La Gatta Filosofa fa le fusa', 'The Philosopher Cat purrs') + '</div>' +
      '<div class="win-quote">«' + tr(
        'Non importa. Il giardino non ha fretta: ogni errore è un passo, non una caduta. Riprova quando vuoi.',
        'Never mind. The garden is in no hurry: every mistake is a step, not a fall. Try again whenever you like.'
      ) + '»</div>';
    const acts = el('div', 'mg-acts', box);
    const retry = el('button', 'btn primary', acts);
    retry.textContent = tr('🔄 Riprova', '🔄 Try again');
    retry.addEventListener('click', () => startMinigame(f));
    const cont = el('button', 'btn', acts);
    cont.textContent = tr('🌷 Torna al giardino', '🌷 Back to the garden');
    cont.addEventListener('click', () => openGarden());
    AudioSys.wrong();
  }

  /* ---------- scheda concetto (Erbario) ---------- */
  function showConcept(f) {
    $('concept-title').textContent = f.emoji + ' ' + f.name;
    const kind = quoteKindLabel(f.quoteKind);
    const deep = f.deep ? '<p class="c-deep"><b>' + tr('📖 Approfondimento:', '📖 In depth:') + '</b> ' + esc(f.deep) + '</p>' : '';
    const closing = f.closing ? '<p class="c-catline">«' + esc(f.closing) + '»<br><span class="c-catname">— ' + esc(f.cat) + '</span></p>' : '';
    $('concept-body').innerHTML =
      '<p class="c-cat">' + esc(f.catEmoji) + ' <b>' + esc(f.cat) + '</b> · ' + esc(f.concept) + '</p>' +
      '<p class="c-term">' + esc(f.formula) + '</p>' +
      '<p><b>' + tr('Citazione:', 'Quotation:') + '</b> <span class="c-quote">«' + esc(f.quote) + '»</span><br><span class="c-paper">— ' + esc(f.quoteSource) + '</span>' +
      (kind ? '<br><span class="c-kind">' + esc(kind) + '</span>' : '') + '</p>' +
      '<p><b>' + tr('🌍 Nella vita vera:', '🌍 In real life:') + '</b> ' + esc(f.practical) + '</p>' +
      '<p><b>' + tr('🪶 Filosofia:', '🪶 Philosophy:') + '</b> ' + esc(f.philosophy) + '</p>' + deep + closing;
    $('concept-overlay').classList.add('on');
    focusInto($('concept-overlay'));
    AudioSys.click();
  }

  function closeConcept() {
    $('concept-overlay').classList.remove('on');
    restoreFocus();
  }

  /* ---------- biblioteca dei versi ---------- */
  function showLibrary() {
    show('screen-library');
    const list = $('lib-list');
    list.innerHTML = '';
    FLOWERS.forEach(f => {
      if (!bloomed(f.id)) return;
      const card = el('div', 'lib-card', list);
      const kind = quoteKindLabel(f.quoteKind);
      card.innerHTML = '<div class="lib-emoji">' + f.emoji + '</div>' +
        '<div class="lib-q">«' + esc(f.quote) + '»</div>' +
        '<div class="lib-src">— ' + esc(f.quoteSource) + (kind ? ' · ' + esc(kind) : '') + '</div>';
    });
    if (list.children.length === 0) {
      list.innerHTML = '<p class="empty">' + tr('Fai sbocciare i fiori per raccogliere i versi. 📖', 'Bloom the flowers to gather their verses. 📖') + '</p>';
    }
  }

  /* ---------- erbario ---------- */
  function showErbario() {
    show('screen-erbario');
    const list = $('erb-list');
    list.innerHTML = '';
    FLOWERS.forEach(f => {
      if (!bloomed(f.id)) return;
      const card = el('button', 'erb-card', list);
      card.innerHTML = '<div class="erb-emoji">' + f.emoji + '</div><div class="erb-name">' + esc(f.name) + '</div>';
      card.addEventListener('click', () => showConcept(f));
    });
    if (list.children.length === 0) {
      list.innerHTML = '<p class="empty">' + tr('Nessun fiore nell\'erbario, ancora. 🌱', 'No flowers in the herbarium yet. 🌱') + '</p>';
    }
  }

  /* ---------- quaderno dei pensieri ---------- */
  function showQuaderno() {
    show('screen-quaderno');
    const list = $('quad-list');
    list.innerHTML = '';
    QUESTIONS.forEach((q, i) => {
      const card = el('div', 'quad-card', list);
      const qEl = el('div', 'quad-q', card);
      qEl.textContent = (i + 1) + '. ' + q.q;
      const hint = el('div', 'quad-hint', card);
      hint.textContent = '🌱 ' + q.hint;
      const ta = el('textarea', 'quad-ta', card);
      ta.placeholder = tr('Scrivi qui il tuo pensiero…', 'Write your thought here…');
      ta.setAttribute('aria-label', (i + 1) + '. ' + q.q);
      ta.value = S.notes[i] || '';
      ta.addEventListener('input', () => { S.notes[i] = ta.value; save(); });
    });
    if (QUESTIONS.length === 0) list.innerHTML = '<p class="empty">' + tr('Ancora nessuna domanda.', 'No questions yet.') + '</p>';
  }

  /* ---------- esportazione del quaderno ---------- */
  function quadernoText() {
    const lines = [];
    lines.push(tr('DE RERUM GATTA — Il Quaderno del Giardiniere', 'DE RERUM GATTA — The Gardener\'s Notebook'));
    lines.push(tr('Generato il ', 'Generated on ') + new Date().toLocaleString(I18n.lang === 'en' ? 'en-GB' : 'it-IT'));
    lines.push(tr('Fiori sbocciati: ', 'Bloomed flowers: ') + Object.keys(S.flowers).length + ' / ' + FLOWERS.length);
    lines.push(tr('Purrometro: ', 'Purrometer: ') + purrLevel().name);
    lines.push(tr('Modalità notturna: ', 'Night mode: ') + (S.night ? tr('sì 🌙', 'yes 🌙') : tr('no ☀️', 'no ☀️')));
    lines.push('');
    QUESTIONS.forEach((q, i) => {
      lines.push((i + 1) + '. ' + q.q);
      lines.push(tr('   Risposta: ', '   Answer: ') + ((S.notes[i] && S.notes[i].trim()) ? S.notes[i].trim() : tr('(nessuna risposta)', '(no answer)')));
      lines.push('');
    });
    lines.push(tr('«Il grande libro dell\'universo è scritto in lingua matematica.» — Galileo Galilei', '«The great book of the universe is written in the language of mathematics.» — Galileo Galilei'));
    return lines.join('\n');
  }

  function exportQuaderno() {
    const text = quadernoText();
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = tr('quaderno-de-rerum-gatta.txt', 'notebook-de-rerum-gatta.txt');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    $('quad-export').textContent = tr('✅ Esportato!', '✅ Exported!');
    setTimeout(() => { $('quad-export').textContent = tr('📤 Esporta il Quaderno (.txt)', '📤 Export the Notebook (.txt)'); }, 2000);
    AudioSys.click();
  }

  /* ---------- cielo notturno e costellazioni ---------- */
  let currentConstellation = 'primavera';

  function constellationLit(id) {
    if (SKY_CONSTELLATIONS[id].kind === 'season') {
      const flowers = FLOWERS.filter(f => f.season === id);
      return flowers.map(f => bloomed(f.id));
    }
    if (id === 'gatta') {
      const n = Object.keys(S.flowers).length;
      return PURR_LEVELS.map(l => n >= l.min);
    }
    if (id === 'lettere') {
      const letters = [LETTERS.prologo, ...SEASONS.map(s => LETTERS[s.id]).filter(Boolean), LETTERS.finale];
      return letters.map((l, i) => {
        if (l === LETTERS.prologo) return S.seenIntro || S.walkDone;
        if (l === LETTERS.finale) return Object.keys(S.flowers).length >= FLOWERS.length || S.walkDone;
        const se = SEASONS.find(s => LETTERS[s.id] === l);
        return se ? (seasonBloomed(se.id) || S.walkDone) : false;
      });
    }
    if (id === 'pensieri') {
      return QUESTIONS.map((q, i) => !!(S.notes[i] && S.notes[i].trim()));
    }
    return [];
  }

  function constellationLabel(id) {
    if (id === 'gatta') return PURR_LEVELS.map(l => l.name);
    if (id === 'lettere') return [tr('Prologo', 'Prologue'), ...SEASONS.map(s => s.name), tr('Finale', 'Finale')];
    if (id === 'pensieri') return QUESTIONS.map((_, i) => String(i + 1));
    return FLOWERS.filter(f => f.season === id).map(f => {
      if (I18n.lang !== 'en') return f.name.split('di ')[1] || f.name;
      return f.name.replace(/^(Il|La|Lo|L\'|The)\s+/i, '');
    });
  }

  function renderSkyConstellation() {
    const canvas = $('sky-canvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // sfondo notte
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0d0d22');
    grad.addColorStop(1, '#1c1c3d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // stelle di fondo
    for (let i = 0; i < 90; i++) {
      const x = (i * 73.7) % W, y = (i * 37.3) % H;
      ctx.fillStyle = 'rgba(255,255,255,' + (0.15 + ((i * 13) % 5) / 20) + ')';
      ctx.fillRect(x, y, 1.5, 1.5);
    }

    const constel = SKY_CONSTELLATIONS[currentConstellation];
    const pts = constel.pts;
    const lit = constellationLit(currentConstellation);
    const labels = constellationLabel(currentConstellation);
    let litCount = 0;

    // unisci le stelle accese
    ctx.strokeStyle = 'rgba(212,168,83,.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    let started = false;
    pts.forEach((p, i) => {
      if (lit[i]) {
        const [x, y] = p;
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
        litCount++;
      }
    });
    ctx.stroke();

    pts.forEach((p, i) => {
      const [x, y] = p;
      const on = !!lit[i];
      // alone
      ctx.beginPath();
      ctx.arc(x, y, on ? 9 : 5, 0, Math.PI * 2);
      ctx.fillStyle = on ? 'rgba(232,160,180,.25)' : 'rgba(255,255,255,.05)';
      ctx.fill();
      // stella
      ctx.beginPath();
      ctx.arc(x, y, on ? 4 : 2, 0, Math.PI * 2);
      ctx.fillStyle = on ? '#e8a0b4' : '#5a5a7a';
      ctx.fill();
      // nome
      ctx.font = '9px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = on ? '#f3c0cf' : '#55556f';
      ctx.fillText(on ? labels[i] : '?', x, y + 16);
    });

    const hint = constel.kind === 'season'
      ? tr('ogni fiore della stagione sbocciato accende una stella.', 'each bloomed flower of the season lights a star.')
      : constel.kind === 'goal' && currentConstellation === 'gatta'
        ? tr('ogni livello di fusa raggiunto accende una stella.', 'each purr level reached lights a star.')
        : currentConstellation === 'lettere'
          ? tr('ogni lettera sbloccata accende una stella.', 'each unlocked letter lights a star.')
          : tr('ogni pensiero scritto accende una stella.', 'each written thought lights a star.');
    $('sky-stats').textContent = constel.name + tr(' — stelle accese: ', ' — stars lit: ') + litCount + ' / ' + pts.length + ' · ' + hint;
    AudioSys.meow();
  }

  function showSky(id) {
    show('screen-sky');
    const tabs = $('sky-tabs');
    tabs.innerHTML = '';
    Object.keys(SKY_CONSTELLATIONS).forEach(key => {
      const c = SKY_CONSTELLATIONS[key];
      const b = el('button', 'sky-tab' + (key === (id || currentConstellation) ? ' on' : ''), tabs);
      const shortName = c.short || c.name.replace('La Costellazione ', '').replace(' della ', ' ').replace(' dei ', ' ').replace(' dell\'', ' ').replace(' delle ', ' ');
      b.innerHTML = '<span class="st-emoji">' + c.emoji + '</span><span class="st-name">' + esc(shortName) + '</span>';
      b.setAttribute('aria-pressed', key === (id || currentConstellation) ? 'true' : 'false');
      b.addEventListener('click', () => {
        currentConstellation = key;
        renderSkyConstellation();
        showSky(key);
      });
    });
    currentConstellation = id || currentConstellation;
    renderSkyConstellation();
  }

  /* ---------- calendario del giardiniere ---------- */
  const MONTH_NAMES = {
    it: ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  };
  const DAY_NAMES = {
    it: ['Do', 'Lu', 'Ma', 'Me', 'Gi', 'Ve', 'Sa'],
    en: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
  };
  let calMonth = new Date().getMonth();
  const monthName = m => MONTH_NAMES[I18n.lang === 'en' ? 'en' : 'it'][m];

  function calendarFlowerLit(f) { return !!S.calendar[f.id]; }

  function renderCalendar() {
    $('cal-title').textContent = monthName(calMonth) + ' ' + new Date().getFullYear();
    const now = new Date();
    const today = now.getDate();
    const thisMonth = now.getMonth();

    // frecce
    $('cal-prev').disabled = false;
    $('cal-next').disabled = false;

    // griglia
    const grid = $('cal-grid');
    grid.innerHTML = '';
    const daysInMonth = new Date(now.getFullYear(), calMonth + 1, 0).getDate();
    const firstDay = new Date(now.getFullYear(), calMonth, 1).getDay(); // 0=domenica
    DAY_NAMES[I18n.lang === 'en' ? 'en' : 'it'].forEach(d => {
      const h = el('div', 'cal-day cal-head', grid);
      h.textContent = d;
    });
    for (let i = 0; i < firstDay; i++) {
      el('div', 'cal-day cal-empty', grid);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const cell = el('div', 'cal-day', grid);
      cell.textContent = d;
      if (calMonth === thisMonth && d === today) cell.classList.add('cal-today');
      // fiore del mese in questo giorno?
      const f = CALENDAR_FLOWERS.find(cf => cf.month === calMonth && cf.day === d);
      if (f) {
        const lit = calendarFlowerLit(f);
        const unlocked = new Date(now.getFullYear(), f.month, f.day) <= now;
        cell.classList.add('cal-flower');
        if (lit) cell.classList.add('cal-lit');
        const badge = el('span', 'cal-flower-emoji', cell);
        badge.textContent = lit ? f.emoji : (unlocked ? f.emoji : '🔒');
        cell.addEventListener('click', () => openCalendarFlower(f));
      }
    }

    // riepilogo
    const collected = CALENDAR_FLOWERS.filter(f => calendarFlowerLit(f)).length;
    $('cal-count').textContent = tr('Fiori del calendario: ', 'Calendar flowers: ') + collected + ' / ' + CALENDAR_FLOWERS.length;
  }

  function openCalendarFlower(f) {
    const now = new Date();
    const unlocked = new Date(now.getFullYear(), f.month, f.day) <= now;
    $('cal-flower-emoji').textContent = f.emoji;
    $('cal-flower-name').textContent = f.name;
    const body = $('cal-flower-body');
    body.innerHTML = '';
    if (!unlocked) {
      const p = el('p', 'mg-hint', body);
      p.textContent = tr('🌙 Non è ancora sbocciato. Torna il ', '🌙 Not bloomed yet. Come back on ') + f.day + ' ' + monthName(f.month) + '!';
    } else if (calendarFlowerLit(f)) {
      const p = el('p', 'mg-hint', body);
      p.textContent = f.blurb;
      const q = el('p', 'cal-quote', body);
      q.textContent = '«' + f.quote + '» — ' + f.quoteSource;
      const p2 = el('p', 'mg-tips', body);
      p2.textContent = tr('✅ Già raccolto: è nel tuo calendario per sempre.', '✅ Already picked: it is in your calendar forever.');
    } else {
      const p = el('p', 'mg-hint', body);
      p.textContent = f.blurb;
      const q = el('p', 'mg-hint', body);
      q.textContent = f.q;
      const opts = el('div', 'mg-grid three', body);
      f.opts.forEach((o, i) => {
        const b = el('button', 'mg-btn', opts);
        b.textContent = o;
        b.addEventListener('click', () => {
          if (i === f.correct) {
            b.classList.add('correct');
            AudioSys.chime();
            S.calendar = S.calendar || {};
            S.calendar[f.id] = true;
            save();
            body.innerHTML = '';
            const ok = el('p', 'cal-quote', body);
            ok.textContent = '«' + f.quote + '» — ' + f.quoteSource;
            const expl = el('p', 'mg-tips', body);
            expl.textContent = '🌸 ' + f.expl + tr(' Il fiore è nel tuo calendario!', ' The flower is in your calendar!');
            renderCalendar();
          } else {
            AudioSys.wrong(); shake(b);
            const t = el('p', 'mg-tips', body);
            t.textContent = tr('Riprova: pensa al concetto del fiore.', 'Try again: think about the flower\'s concept.');
          }
        });
      });
    }
    $('cal-flower-panel').classList.add('on');
    focusInto($('cal-flower-panel'));
  }

  /* ---------- modalità passeggiata ---------- */
  function walkEntry(step) {
    const s = STORY_PATH[step];
    if (!s) return null;
    if (s.type === 'letter') {
      const l = LETTERS[s.key];
      if (!l) return null;
      return { emoji: l.emoji, from: l.from, text: l.text + (l.postscript ? '\n\n' + l.postscript : '') };
    }
    const f = FLOWERS.find(x => x.id === s.id);
    if (!f) return null;
    const story = (f.beats || []).map(b => b.text).join('\n\n');
    return { emoji: f.catEmoji, from: f.cat + ' · ' + f.name, text: story + '\n\n«' + f.quote + '» — ' + f.quoteSource };
  }

  function showWalk() {
    const total = STORY_PATH.length;
    let idx = S.walkIdx || 0;
    if (idx >= total) idx = total - 1;
    show('screen-walk');
    $('walk-progress').textContent = tr('Passo ', 'Step ') + (idx + 1) + tr(' di ', ' of ') + total;
    const e = walkEntry(idx) || { emoji: '🐾', from: tr('Il giardino', 'The garden'), text: tr('Questa pagina è ancora da scrivere.', 'This page is still unwritten.') };
    $('walk-portrait').textContent = e.emoji;
    $('walk-speaker').textContent = e.from;
    $('walk-text').textContent = e.text;
    $('walk-prev').style.visibility = idx > 0 ? 'visible' : 'hidden';
    const last = idx >= total - 1;
    $('walk-next').textContent = last ? tr('🏁 Concludi la passeggiata', '🏁 Finish the stroll') : tr('Avanti →', 'Next →');
    $('walk-next').classList.toggle('primary', last);
  }

  /* ---------- capitoli ---------- */
  function chapterDone(ch) {
    if (ch.letter === 'prologo') return S.seenIntro || S.walkDone;
    if (ch.letter === 'finale') return Object.keys(S.flowers).length >= FLOWERS.length || S.walkDone;
    const se = SEASONS.find(s => LETTERS[s.id] === LETTERS[ch.letter]);
    return se ? seasonBloomed(se.id) : false;
  }

  function showChapters() {
    show('screen-chapters');
    const list = $('chapters-list');
    list.innerHTML = '';
    CHAPTERS.forEach((ch, idx) => {
      const done = chapterDone(ch);
      const locked = isChapterLocked(idx);
      const card = el('button', 'chapter-card' + (done ? ' done' : '') + (locked ? ' mono-locked' : ''), list);
      card.innerHTML = '<div class="ch-emoji">' + (locked ? '🔒' : esc(ch.emoji)) + '</div>' +
        '<div class="ch-body"><div class="ch-num">' + esc(ch.num) + (done ? ' ✅' : '') + '</div>' +
        '<div class="ch-name">' + esc(ch.name) + '</div><div class="ch-desc">' + (locked ? tr('🔓 Full Game per sbloccare', '🔓 Full Game to unlock') : esc(ch.desc)) + '</div></div>';
      if (locked) {
        card.addEventListener('click', () => {
          AudioSys.click();
          _m.showPaywall({
            title: tr('Capitolo Bloccato', 'Chapter Locked'),
            subtitle: tr('Sblocca "' + ch.name + '" con il Full Game', 'Unlock "' + ch.name + '" with the Full Game'),
            features: [
              {ic:'🌸',text:tr('20 fiori in 4 stagioni', '20 flowers across 4 seasons')},
              {ic:'📕',text:tr('6 capitoli narrativi', '6 story chapters')},
              {ic:'💌',text:tr('6 lettere d\'amore', '6 love letters')},
              {ic:'🌿',text:tr('Erbario completo', 'Full Herbarium')},
            ]
          });
        });
      } else {
        card.addEventListener('click', () => showStory(LETTERS[ch.letter], 'chapters'));
      }
    });
  }

  /* ---------- FAQ ---------- */
  let faqReturn = null;

  function showFaq(returnFn) {
    faqReturn = typeof returnFn === 'function' ? returnFn : null;
    show('screen-faq');
    const list = $('faq-list');
    list.innerHTML = '';
    FAQ.forEach((f, i) => {
      const card = el('div', 'faq-card', list);
      const qEl = el('div', 'faq-q', card);
      qEl.textContent = (i + 1) + '. ' + f.q;
      const aEl = el('div', 'faq-a', card);
      aEl.textContent = f.a;
      const refEl = el('div', 'faq-ref', card);
      refEl.textContent = f.ref;
    });
    const note = el('div', 'faq-card citation-note', list);
    note.innerHTML = '<div class="faq-q">📚 ' + esc(CITATION_NOTE.title) + '</div><div class="faq-a">' + esc(CITATION_NOTE.text) + '</div>';
  }

  /* ---------- lettere ---------- */
  function showLetters() {
    const list = [
      LETTERS.prologo,
      ...SEASONS.map(s => LETTERS[s.id]).filter(Boolean),
      LETTERS.finale,
    ].filter(l => l);
    show('screen-letters');
    const wrap = $('letters-list');
    wrap.innerHTML = '';
    list.forEach((l, i) => {
      const isFinale = l === LETTERS.finale;
      const isFree = i === 0;
      const locked = !isFree && !S.walkDone && !!_m && !_m.isFull();
      const unlocked = isFree || (S.walkDone ||
        (isFinale ? Object.keys(S.flowers).length >= FLOWERS.length
                  : seasonBloomed(SEASONS[i - 1] ? SEASONS[i - 1].id : '')));
      const season = isFinale ? null : SEASONS[i - 1];
      const hint = isFinale
        ? tr('Completa tutti i fiori per leggere', 'Bloom every flower to read')
        : season ? tr('Completa ' + season.name + ' per leggere', 'Complete ' + season.name + ' to read') : tr('Si sblocca con la stagione', 'Unlocks with the season');
      const preview = locked
        ? tr('🔓 Full Game per leggere', '🔓 Full Game to read')
        : unlocked
          ? (l.place ? l.place + ' · ' : '') + firstLine(l.text) + '…'
          : '🔒 ' + hint;
      const card = el('button', 'letter-card' + (unlocked && !locked ? '' : ' locked') + (locked ? ' mono-locked' : ''), wrap);
      card.innerHTML = '<div class="letter-emoji">' + (locked ? '🔒' : l.emoji) + '</div><div class="letter-from">' + esc(l.from) + '</div>' +
        '<div class="letter-preview">' + esc(preview) + '</div>';
      if (locked) {
        card.addEventListener('click', () => {
          AudioSys.click();
          _m.showPaywall({
            title: tr('Lettera Bloccata', 'Letter Locked'),
            subtitle: tr('Leggi tutte le lettere con il Full Game', 'Read every letter with the Full Game'),
            features: [
              {ic:'🌸',text:tr('20 fiori in 4 stagioni', '20 flowers across 4 seasons')},
              {ic:'📕',text:tr('6 capitoli narrativi', '6 story chapters')},
              {ic:'💌',text:tr('6 lettere d\'amore', '6 love letters')},
              {ic:'🌿',text:tr('Erbario completo', 'Full Herbarium')},
              {ic:'🌌',text:tr('7 costellazioni nel cielo', '7 constellations in the sky')},
            ]
          });
        });
      } else if (unlocked) {
        card.addEventListener('click', () => showStory(l, 'letters'));
      }
    });
  }

  /* ---------- calendario ---------- */
  function showCalendar() {
    show('screen-calendar');
    calMonth = new Date().getMonth();
    renderCalendar();
  }

  /* ---------- serra ---------- */
  function calendarDateStr(f) {
    return f.day + ' ' + monthName(f.month);
  }

  function showSerra() {
    show('screen-serra');
    const now = new Date();
    const grid = $('serra-grid');
    grid.innerHTML = '';
    const byMonth = {};
    CALENDAR_FLOWERS.forEach(f => { (byMonth[f.month] = byMonth[f.month] || []).push(f); });
    Object.keys(byMonth).sort((a, b) => a - b).forEach(m => {
      const monthGroup = el('div', 'serra-month', grid);
      const head = el('div', 'serra-month-name', monthGroup);
      head.textContent = monthName(parseInt(m));
      const inner = el('div', 'serra-grid-inner', monthGroup);
      byMonth[m].forEach(f => {
        const lit = calendarFlowerLit(f);
        const unlocked = new Date(now.getFullYear(), f.month, f.day) <= now;
        const card = el('button', 'serra-card' + (lit ? ' lit' : unlocked ? ' ready' : ' locked'), inner);
        card.innerHTML = '<div class="serra-emoji">' + (lit ? f.emoji : '🌱') + '</div>' +
          '<div class="serra-name">' + esc(f.name) + '</div>' +
          '<div class="serra-date">' + (lit ? tr('🌸 in fiore', '🌸 in bloom') : unlocked ? tr('📥 da raccogliere', '📥 ready to pick') : '🔒 ' + esc(calendarDateStr(f))) + '</div>';
        if (!lit && !unlocked) {
          card.disabled = true;
        } else {
          card.addEventListener('click', () => openCalendarFlower(f));
        }
      });
    });
    const collected = CALENDAR_FLOWERS.filter(f => calendarFlowerLit(f)).length;
    $('serra-count').textContent = tr('Fiori nella serra: ', 'Flowers in the greenhouse: ') + collected + ' / ' + CALENDAR_FLOWERS.length +
      tr(' — tocca un fiore pronto per raccoglierlo.', ' — tap a ready flower to pick it.');
    AudioSys.meow();
  }

  /* ---------- eventi globali ---------- */
  $('btn-garden').addEventListener('click', () => { AudioSys.purrStop(); openGarden(); });
  $('btn-home').addEventListener('click', () => { AudioSys.purrStop(); show('screen-menu'); renderMenu(); });
  $('concept-close').addEventListener('click', () => closeConcept());
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape') return;
    if ($('concept-overlay').classList.contains('on')) { closeConcept(); return; }
    if ($('cal-flower-panel').classList.contains('on')) {
      $('cal-flower-panel').classList.remove('on');
      restoreFocus();
    }
  });
  $('btn-back-library').addEventListener('click', () => openGarden());
  $('btn-back-erbario').addEventListener('click', () => openGarden());
  $('btn-back-quaderno').addEventListener('click', () => openGarden());
  $('btn-back-letters').addEventListener('click', () => openGarden());
  $('btn-back-chapters').addEventListener('click', () => openGarden());
  $('btn-back-faq').addEventListener('click', () => {
    const fn = faqReturn;
    faqReturn = null;
    if (fn) fn();
    else openGarden();
  });
  $('btn-back-walk').addEventListener('click', () => openGarden());
  $('btn-back-sky').addEventListener('click', () => openGarden());
  $('btn-back-calendar').addEventListener('click', () => openGarden());
  $('btn-back-serra').addEventListener('click', () => openGarden());
  $('cal-prev').addEventListener('click', () => { calMonth = (calMonth + 11) % 12; renderCalendar(); });
  $('cal-next').addEventListener('click', () => { calMonth = (calMonth + 1) % 12; renderCalendar(); });
  $('cal-flower-close').addEventListener('click', () => {
    $('cal-flower-panel').classList.remove('on');
    restoreFocus();
  });
  ['sky-toggle', 'sky-toggle-2', 'sky-toggle-3', 'sky-toggle-4'].forEach(id => {
    const b = $(id);
    if (!b) return;
    b.addEventListener('click', () => {
      S.night = !S.night;
      save();
      setNight(S.night);
      AudioSys.click();
    });
  });
  $('quad-export').addEventListener('click', () => exportQuaderno());
  $('walk-prev').addEventListener('click', () => {
    const idx = (S.walkIdx || 0) - 1;
    if (idx < 0) return;
    S.walkIdx = idx; save(); showWalk();
  });
  $('walk-next').addEventListener('click', () => {
    const idx = S.walkIdx || 0;
    const last = idx >= STORY_PATH.length - 1;
    if (last) {
      S.walkDone = true;
      save();
      showStory({
        emoji: '🐾', from: tr('La Gatta Filosofa', 'The Philosopher Cat'),
        text: tr(
          'La passeggiata finisce qui, ma il giardino resta. Le lettere sono state lette, i fiori ricordano la tua voce.\n\nSe vuoi, torna a giocare: ogni fiore è una pagina che puoi rileggere. E se vuoi solo sederti, la panchina è sempre asciutta.',
          'The stroll ends here, but the garden remains. The letters have been read, and the flowers remember your voice.\n\nIf you like, come back to play: every flower is a page you can read again. And if you only want to sit, the bench is always dry.'
        )
      }, 'walk-end');
      return;
    }
    S.walkIdx = idx + 1;
    save();
    showWalk();
  });

  /* ---------- bridge for the optional 3D layer ---------- */
  function pickFlower(id) {
    const f = FLOWERS.find(x => x.id === id);
    if (!f) return;
    const state = flowerState(f);
    if (state === 'locked') showLockedFlower(f);
    else if (state === 'seme') showWaitingSeed(f);
    else if (state === 'fiore') { AudioSys.click(); threeCall('focusFlower', f.id); showConcept(f); }
    else { AudioSys.click(); threeCall('focusFlower', f.id); openFlower(f); }
  }

  window.Dererum = {
    state: () => ({
      screen: document.querySelector('.screen.on')?.id || 'screen-menu',
      season: currentSeason,
      night: !!S.night,
      readingMode: !!S.readingMode,
      lang: I18n.lang,
      flowers: allFlowerStates(),
    }),
    pickFlower,
    closeOverlays: () => {
      closeStory();
      closeConcept();
      $('cal-flower-panel').classList.remove('on');
    },
    refresh3D: () => {
      threeCall('setScreen', document.querySelector('.screen.on')?.id || 'screen-menu');
      threeCall('setSeason', currentSeason);
      threeCall('setFlowers', allFlowerStates());
      threeCall('setNight', !!S.night);
      if (S.readingMode) threeCall('pause'); else threeCall('resume');
    },
  };

  document.addEventListener('pointerdown', () => AudioSys.unlock(), { once: true });

  /* ---------- avvio ---------- */
  document.body.classList.toggle('reading', !!S.readingMode);
  AudioSys.setMuted(S.muted);
  setNight(S.night);
  renderMenu();
  show('screen-menu');
})();

/* De Rerum Gatta — gioco principale: giardino, storia, erbario, biblioteca, quaderno */
'use strict';

(() => {
  const _m = typeof Monetization !== 'undefined' ? Monetization.init('dererumgatta') : null;
  let S = SaveSys.load();
  let currentSeason = 'primavera';

  const $ = id => document.getElementById(id);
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
    ? 'citazione verificata'
    : kind === 'paraphrase'
      ? 'parafrasi dichiarata'
      : kind === 'attributed'
        ? 'attribuzione della tradizione'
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
      title: 'Fiore Bloccato',
      subtitle: 'Sblocca "' + f.name + '" con il Full Game',
      features: [
        {ic:'🌸',text:'18 fiori in 4 stagioni'},
        {ic:'📕',text:'6 capitoli narrativi'},
        {ic:'💌',text:'6 lettere d\'amore'},
        {ic:'🌿',text:'Erbario completo'},
        {ic:'🌌',text:'7 costellazioni nel cielo'},
      ]
    });
  }
  function showWaitingSeed(f) {
    AudioSys.click();
    threeCall('focusFlower', f.id);
    showStory({
      emoji: '🌰', from: 'La Gatta Filosofa',
      text: 'Questo seme aspetta ancora. Prima fai sbocciare il fiore che lo precede: il giardino cresce in ordine, come una frase che non salta le parole.\n\nNon avere fretta. Il tempo, qui, è dalla nostra parte.'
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
    btn.textContent = S.seenIntro ? '🌷 Torna nel giardino' : '🌷 Entra nel giardino';
    btn.addEventListener('click', () => {
      if (!S.seenIntro) {
        S.seenIntro = true; save();
        showStory(LETTERS.prologo, 'start');
      } else {
        openGarden();
      }
    });
    const guide = el('button', 'btn', primary);
    guide.textContent = '🐾 Come si gioca';
    guide.addEventListener('click', () => { AudioSys.click(); showStory(ONBOARDING, 'menu'); });
    const walk = el('button', 'btn green', primary);
    walk.textContent = '🚶 Modalità Passeggiata';
    walk.addEventListener('click', () => showWalk());

    const bookLabel = el('div', 'menu-label', actions);
    bookLabel.textContent = 'Il libro del giardino';
    const secondary = el('div', 'menu-secondary', actions);
    const addTile = (label, handler) => {
      const b = el('button', 'btn menu-tile', secondary);
      b.textContent = label;
      b.addEventListener('click', () => { AudioSys.click(); handler(); });
      return b;
    };
    addTile('📖 Lettere', showLetters);
    addTile('📕 Capitoli', showChapters);
    addTile('❓ FAQ', () => showFaq(() => { renderMenu(); show('screen-menu'); }));
    addTile('📚 Versi ' + Object.keys(S.flowers).length + '/' + FLOWERS.length, showLibrary);
    addTile('🌿 Erbario ' + Object.keys(S.flowers).length + '/' + FLOWERS.length, showErbario);
    addTile('🪶 Quaderno', showQuaderno);
    addTile('🌌 Cielo', showSky);
    addTile('📅 Calendario', showCalendar);
    const serraCount = CALENDAR_FLOWERS.filter(f => calendarFlowerLit(f)).length;
    addTile('🏡 Serra ' + serraCount + '/' + CALENDAR_FLOWERS.length, showSerra);
    const reading = addTile(S.readingMode ? '🌿 Vista 3D' : '🪶 Vista lettura', () => {
      S.readingMode = !S.readingMode;
      save();
      document.body.classList.toggle('reading', !!S.readingMode);
      threeCall(S.readingMode ? 'pause' : 'resume');
      renderMenu();
    });
    reading.setAttribute('aria-pressed', S.readingMode ? 'true' : 'false');

    const utility = el('div', 'menu-utility', actions);
    const night = el('button', 'btn small', utility);
    night.textContent = S.night ? '☀️ Giorno' : '🌙 Notte';
    night.setAttribute('aria-label', S.night ? 'Passa alla modalità giorno' : 'Passa alla modalità notturna');
    night.addEventListener('click', () => {
      S.night = !S.night; save(); setNight(S.night); renderMenu();
    });
    const mute = el('button', 'btn small', utility);
    mute.textContent = S.muted ? '🔇 Suoni spenti' : '🔊 Suoni accesi';
    mute.addEventListener('click', () => {
      S.muted = !S.muted;
      AudioSys.setMuted(S.muted);
      save();
      if (!S.muted) startAmbience('screen-menu');
      renderMenu();
    });


    // Full Game button
    if (_m && !_m.isFull()) {
      const fullBtn = el('button', 'btn full-game-btn', actions);
      fullBtn.textContent = '🔓 Full Game — Sblocca tutto ($4.99)';
      fullBtn.addEventListener('click', () => {
        _m.showUpgrade({
          title: 'DE RERUM GATTA FULL',
          subtitle: 'Accedi a tutto il giardino dell\'universo',
          features: [
            {ic:'🌸',text:'18 fiori (Estate, Autunno, Inverno)'},
            {ic:'📕',text:'6 capitoli narrativi'},
            {ic:'💌',text:'6 lettere d\'amore'},
            {ic:'🌿',text:'Erbario completo'},
            {ic:'🌌',text:'7 costellazioni nel cielo'},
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
        b.setAttribute('aria-label', on ? 'Passa alla modalità giorno' : 'Passa alla modalità notturna');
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
    $('purr-count').textContent = n + ' / ' + FLOWERS.length + ' fiori';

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
        '<div class="f-cat">' + (locked ? '🔓 Full Game' : state === 'fiore' ? '🌸 in fiore' : state === 'germoglio' ? '🐾 da curare' : '🌰 seme in attesa') + '</div>';
      if (state === 'seme') {
        card.title = 'Prima fai sbocciare il fiore precedente';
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
    ok.textContent = 'Continua';
    ok.addEventListener('click', () => {
      closeStory();
      afterStory(back);
    });
    $('story-overlay').classList.add('on');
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
      $('story-speaker').textContent = narrator ? 'Il giardino' : f.cat;
      $('story-text').textContent = b.text;
      $('story-text').classList.toggle('narrator', narrator);
      setStoryPostscript('');
      $('story-step').textContent = 'Battuta ' + (i + 1) + ' di ' + beats.length;
      $('story-step').classList.add('on');
      if (S.readingMode) threeCall('hidePortrait');
      else threeCall('showPortrait', f.id, b.mood || 'idle');

      const acts = $('story-acts');
      acts.innerHTML = '';
      if (i < beats.length - 1) {
        const next = el('button', 'btn primary', acts);
        next.textContent = 'Avanti →';
        next.addEventListener('click', () => { i++; render(); AudioSys.click(); });
        const skip = el('button', 'btn ghost', acts);
        skip.textContent = '⏩ Salta al gioco';
        skip.addEventListener('click', () => { closeStory(); startMinigame(f); });
      } else {
        const play = el('button', 'btn primary', acts);
        play.textContent = '🌼 Innaffia il fiore: gioca!';
        play.addEventListener('click', () => { closeStory(); startMinigame(f); });
        const skip = el('button', 'btn ghost', acts);
        skip.textContent = '⏩ Salta al gioco';
        skip.addEventListener('click', () => { closeStory(); startMinigame(f); });
      }
    }

    render();
    $('story-overlay').classList.add('on');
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
      '<p class="mg-intro-topic"><b>Idea:</b> ' + esc(f.concept) + '</p>' +
      '<div class="mg-intro-actions"></div>';
    const actions = intro.querySelector('.mg-intro-actions');
    const begin = el('button', 'btn primary', actions);
    begin.textContent = 'Ho capito, giochiamo →';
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
    faq.textContent = '❓ Rivedi la regola';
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
      '<div class="win-title">' + esc(f.name) + ' è in fiore!</div>' +
      '<div class="win-closing">' + esc(f.closing || '') + '</div>' +
      '<div class="win-quote">«' + esc(f.quote) + '»</div>' +
      '<div class="win-src">— ' + esc(f.quoteSource) + '</div>' +
      '<div class="win-fact"><b>Nella vita vera:</b> ' + esc(f.practical) + '</div>' +
      '<div class="win-philo"><b>Il Diario della Gatta:</b> ' + esc(f.philosophy) + '</div>' +
      '<div class="win-seed">🌱 ' + esc(f.seed || '') + '</div>';
    const acts = el('div', 'mg-acts', box);
    const cardBtn = el('button', 'btn primary', acts);
    cardBtn.textContent = '📗 Aggiungi all\'Erbario';
    cardBtn.addEventListener('click', () => showConcept(f));
    const cont = el('button', 'btn', acts);
    cont.textContent = '🌷 Torna al giardino';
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
      '<div class="win-title">La Gatta Filosofa fa le fusa</div>' +
      '<div class="win-quote">«Non importa. Il giardino non ha fretta: ogni errore è un passo, non una caduta. Riprova quando vuoi.»</div>';
    const acts = el('div', 'mg-acts', box);
    const retry = el('button', 'btn primary', acts);
    retry.textContent = '🔄 Riprova';
    retry.addEventListener('click', () => startMinigame(f));
    const cont = el('button', 'btn', acts);
    cont.textContent = '🌷 Torna al giardino';
    cont.addEventListener('click', () => openGarden());
    AudioSys.wrong();
  }

  /* ---------- scheda concetto (Erbario) ---------- */
  function showConcept(f) {
    $('concept-title').textContent = f.emoji + ' ' + f.name;
    const kind = quoteKindLabel(f.quoteKind);
    const deep = f.deep ? '<p class="c-deep"><b>📖 Approfondimento:</b> ' + esc(f.deep) + '</p>' : '';
    const closing = f.closing ? '<p class="c-catline">«' + esc(f.closing) + '»<br><span class="c-catname">— ' + esc(f.cat) + '</span></p>' : '';
    $('concept-body').innerHTML =
      '<p class="c-cat">' + esc(f.catEmoji) + ' <b>' + esc(f.cat) + '</b> · ' + esc(f.concept) + '</p>' +
      '<p class="c-term">' + esc(f.formula) + '</p>' +
      '<p><b>Citazione:</b> <span class="c-quote">«' + esc(f.quote) + '»</span><br><span class="c-paper">— ' + esc(f.quoteSource) + '</span>' +
      (kind ? '<br><span class="c-kind">' + esc(kind) + '</span>' : '') + '</p>' +
      '<p><b>🌍 Nella vita vera:</b> ' + esc(f.practical) + '</p>' +
      '<p><b>🪶 Filosofia:</b> ' + esc(f.philosophy) + '</p>' + deep + closing;
    $('concept-overlay').classList.add('on');
    AudioSys.click();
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
      list.innerHTML = '<p class="empty">Fai sbocciare i fiori per raccogliere i versi. 📖</p>';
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
      list.innerHTML = '<p class="empty">Nessun fiore nell\'erbario, ancora. 🌱</p>';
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
      ta.placeholder = 'Scrivi qui il tuo pensiero…';
      ta.value = S.notes[i] || '';
      ta.addEventListener('input', () => { S.notes[i] = ta.value; save(); });
    });
    if (QUESTIONS.length === 0) list.innerHTML = '<p class="empty">Ancora nessuna domanda.</p>';
  }

  /* ---------- esportazione del quaderno ---------- */
  function quadernoText() {
    const lines = [];
    lines.push('DE RERUM GATTA — Il Quaderno del Giardiniere');
    lines.push('Generato il ' + new Date().toLocaleString('it-IT'));
    lines.push('Fiori sbocciati: ' + Object.keys(S.flowers).length + ' / ' + FLOWERS.length);
    lines.push('Purrometro: ' + purrLevel().name);
    lines.push('Modalità notturna: ' + (S.night ? 'sì 🌙' : 'no ☀️'));
    lines.push('');
    QUESTIONS.forEach((q, i) => {
      lines.push((i + 1) + '. ' + q.q);
      lines.push('   Risposta: ' + ((S.notes[i] && S.notes[i].trim()) ? S.notes[i].trim() : '(nessuna risposta)'));
      lines.push('');
    });
    lines.push('«Il grande libro dell\'universo è scritto in lingua matematica.» — Galileo Galilei');
    return lines.join('\n');
  }

  function exportQuaderno() {
    const text = quadernoText();
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'quaderno-de-rerum-gatta.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    $('quad-export').textContent = '✅ Esportato!';
    setTimeout(() => { $('quad-export').textContent = '📤 Esporta il Quaderno (.txt)'; }, 2000);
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
    if (id === 'gatta') return ['Fusa timide', 'Fusa contente', 'Motore acceso', 'Sisma d\'amore', 'Purrfection'];
    if (id === 'lettere') return ['Prologo', 'Primavera', 'Estate', 'Autunno', 'Inverno', 'Finale'];
    if (id === 'pensieri') return ['1', '2', '3', '4', '5', '6', '7', '8'];
    return FLOWERS.filter(f => f.season === id).map(f => f.name.split('di ')[1] || f.name);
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
      ? 'ogni fiore della stagione sbocciato accende una stella.'
      : constel.kind === 'goal' && currentConstellation === 'gatta'
        ? 'ogni livello di fusa raggiunto accende una stella.'
        : currentConstellation === 'lettere'
          ? 'ogni lettera sbloccata accende una stella.'
          : 'ogni pensiero scritto accende una stella.';
    $('sky-stats').textContent = constel.name + ' — stelle accese: ' + litCount + ' / ' + pts.length + ' · ' + hint;
    AudioSys.meow();
  }

  function showSky(id) {
    show('screen-sky');
    const tabs = $('sky-tabs');
    tabs.innerHTML = '';
    Object.keys(SKY_CONSTELLATIONS).forEach(key => {
      const c = SKY_CONSTELLATIONS[key];
      const b = el('button', 'sky-tab' + (key === (id || currentConstellation) ? ' on' : ''), tabs);
      b.innerHTML = '<span class="st-emoji">' + c.emoji + '</span><span class="st-name">' + c.name.replace('La Costellazione ', '').replace(' della ', ' ') + '</span>';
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
  const MONTH_NAMES = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
  let calMonth = new Date().getMonth();

  function calendarFlowerLit(f) { return !!S.calendar[f.id]; }

  function renderCalendar() {
    $('cal-title').textContent = MONTH_NAMES[calMonth] + ' ' + new Date().getFullYear();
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
    const dayNames = ['Do', 'Lu', 'Ma', 'Me', 'Gi', 'Ve', 'Sa'];
    dayNames.forEach(d => {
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
    $('cal-count').textContent = 'Fiori del calendario: ' + collected + ' / ' + CALENDAR_FLOWERS.length;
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
      p.textContent = '🌙 Non è ancora sbocciato. Torna il ' + f.day + ' ' + MONTH_NAMES[f.month] + '!';
    } else if (calendarFlowerLit(f)) {
      const p = el('p', 'mg-hint', body);
      p.textContent = f.blurb;
      const q = el('p', 'cal-quote', body);
      q.textContent = '«' + f.quote + '» — ' + f.quoteSource;
      const p2 = el('p', 'mg-tips', body);
      p2.textContent = '✅ Già raccolto: è nel tuo calendario per sempre.';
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
            expl.textContent = '🌸 ' + f.expl + ' Il fiore è nel tuo calendario!';
            renderCalendar();
          } else {
            AudioSys.wrong(); shake(b);
            const t = el('p', 'mg-tips', body);
            t.textContent = 'Riprova: pensa al concetto del fiore.';
          }
        });
      });
    }
    $('cal-flower-panel').classList.add('on');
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
    $('walk-progress').textContent = 'Passo ' + (idx + 1) + ' di ' + total;
    const e = walkEntry(idx) || { emoji: '🐾', from: 'Il giardino', text: 'Questa pagina è ancora da scrivere.' };
    $('walk-portrait').textContent = e.emoji;
    $('walk-speaker').textContent = e.from;
    $('walk-text').textContent = e.text;
    $('walk-prev').style.visibility = idx > 0 ? 'visible' : 'hidden';
    const last = idx >= total - 1;
    $('walk-next').textContent = last ? '🏁 Concludi la passeggiata' : 'Avanti →';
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
        '<div class="ch-name">' + esc(ch.name) + '</div><div class="ch-desc">' + (locked ? '🔓 Full Game per sbloccare' : esc(ch.desc)) + '</div></div>';
      if (locked) {
        card.addEventListener('click', () => {
          AudioSys.click();
          _m.showPaywall({
            title: 'Capitolo Bloccato',
            subtitle: 'Sblocca "' + ch.name + '" con il Full Game',
            features: [
              {ic:'🌸',text:'18 fiori in 4 stagioni'},
              {ic:'📕',text:'6 capitoli narrativi'},
              {ic:'💌',text:'6 lettere d\'amore'},
              {ic:'🌿',text:'Erbario completo'},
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
        ? 'Completa tutti i fiori per leggere'
        : season ? 'Completa ' + season.name + ' per leggere' : 'Si sblocca con la stagione';
      const preview = locked
        ? '🔓 Full Game per leggere'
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
            title: 'Lettera Bloccata',
            subtitle: 'Leggi tutte le lettere con il Full Game',
            features: [
              {ic:'🌸',text:'18 fiori in 4 stagioni'},
              {ic:'📕',text:'6 capitoli narrativi'},
              {ic:'💌',text:'6 lettere d\'amore'},
              {ic:'🌿',text:'Erbario completo'},
              {ic:'🌌',text:'7 costellazioni nel cielo'},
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
    return f.day + ' ' + MONTH_NAMES[f.month];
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
      head.textContent = MONTH_NAMES[parseInt(m)];
      const inner = el('div', 'serra-grid-inner', monthGroup);
      byMonth[m].forEach(f => {
        const lit = calendarFlowerLit(f);
        const unlocked = new Date(now.getFullYear(), f.month, f.day) <= now;
        const card = el('button', 'serra-card' + (lit ? ' lit' : unlocked ? ' ready' : ' locked'), inner);
        card.innerHTML = '<div class="serra-emoji">' + (lit ? f.emoji : '🌱') + '</div>' +
          '<div class="serra-name">' + esc(f.name) + '</div>' +
          '<div class="serra-date">' + (lit ? '🌸 in fiore' : unlocked ? '📥 da raccogliere' : '🔒 ' + esc(calendarDateStr(f))) + '</div>';
        if (!lit && !unlocked) {
          card.disabled = true;
        } else {
          card.addEventListener('click', () => openCalendarFlower(f));
        }
      });
    });
    const collected = CALENDAR_FLOWERS.filter(f => calendarFlowerLit(f)).length;
    $('serra-count').textContent = 'Fiori nella serra: ' + collected + ' / ' + CALENDAR_FLOWERS.length +
      ' — tocca un fiore pronto per raccoglierlo.';
    AudioSys.meow();
  }

  /* ---------- eventi globali ---------- */
  $('btn-garden').addEventListener('click', () => { AudioSys.purrStop(); openGarden(); });
  $('btn-home').addEventListener('click', () => { AudioSys.purrStop(); show('screen-menu'); renderMenu(); });
  $('concept-close').addEventListener('click', () => $('concept-overlay').classList.remove('on'));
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
  $('cal-flower-close').addEventListener('click', () => $('cal-flower-panel').classList.remove('on'));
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
        emoji: '🐾', from: 'La Gatta Filosofa',
        text: 'La passeggiata finisce qui, ma il giardino resta. Le lettere sono state lette, i fiori ricordano la tua voce.\n\nSe vuoi, torna a giocare: ogni fiore è una pagina che puoi rileggere. E se vuoi solo sederti, la panchina è sempre asciutta.'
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
      flowers: allFlowerStates(),
    }),
    pickFlower,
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

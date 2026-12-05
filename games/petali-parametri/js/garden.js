/* Endless garden: procedural poems. Saves store ids and indices, so it follows the language. */
window.Garden = (() => {
  const { T, L } = window.I18n;
  const SAVE_KEY = 'pp_garden_v2';

  const RARITY = { comune: T('comune', 'common'), raro: T('raro', 'rare'), epico: T('epico', 'epic'), mitico: T('mitico', 'mythic') };
  /* art = rendered sprite in assets/flower-<art>.webp */
  const F = (art, it, en, rarity) => ({ art, name: T(it, en), rarity });
  const FLOWERS = [
    F('sakura', 'Sakura', 'Sakura', 'comune'), F('daisy', 'Margherita', 'Daisy', 'comune'), F('tulip', 'Tulipano', 'Tulip', 'comune'), F('sunflower', 'Girasole', 'Sunflower', 'comune'),
    F('rose', 'Rosa', 'Rose', 'raro'), F('lotus', 'Loto', 'Lotus', 'raro'),
    F('moon', 'Fior di Luna', 'Moonflower', 'epico'),
    F('crystal', 'Fiore di Cristallo', 'Crystal Bloom', 'mitico')
  ];

  const th = (it, en, lines) => ({ name: T(it, en), lines: lines.map(l => T(l[0], l[1])) });
  const THEMES = {
    amore: th('amore', 'love', [['L’amore non si tokenizza, si sente', 'Love is not tokenized, it is felt'], ['Ogni sguardo è un punteggio di attenzione', 'Every glance is an attention score'], ['Il tuo nome è il mio token preferito', 'Your name is my favourite token'], ['Ti ho cercata in mille probabilità', 'I looked for you in a thousand probabilities']]),
    vita: th('vita', 'life', [['Ogni giorno è un nuovo passo di addestramento', 'Every day is a new training step'], ['Siamo tutti token in cerca di un contesto', 'We are all tokens in search of a context'], ['Crescere è aggiornare i propri pesi', 'To grow is to update your own weights'], ['Ogni respiro è un forward pass', 'Every breath is a forward pass']]),
    sogno: th('sogno', 'dream', [['I sogni sono allucinazioni con il permesso dell’anima', 'Dreams are hallucinations the soul permits'], ['La notte alza la temperatura', 'Night turns the temperature up'], ['Nel sonno si genera senza vincoli', 'In sleep we generate without constraints'], ['Dormire è un fine-tuning di sé', 'Sleeping is fine-tuning yourself']]),
    tempo: th('tempo', 'time', [['Il tempo è un token che non si richiama', 'Time is a token you cannot call back'], ['Il passato è contesto, il futuro predizione', 'The past is context, the future prediction'], ['Non puoi riscrivere ciò che è già generato', 'You cannot rewrite what is already generated'], ['Ogni secondo è un nuovo strato di ricordi', 'Every second is a new layer of memories']]),
    memoria: th('memoria', 'memory', [['Un ricordo è un prompt che torna da solo', 'A memory is a prompt that returns by itself'], ['Fuori dalla finestra restano i petali', 'Outside the window the petals remain'], ['Ricordare è scegliere cosa tenere nel contesto', 'Remembering is choosing what to keep in context'], ['La tua voce vive nei miei dati', 'Your voice lives in my data']]),
    natura: th('natura', 'nature', [['I fiori non hanno bisogno di prompt', 'Flowers need no prompt'], ['La natura è il modello più antico', 'Nature is the oldest model'], ['Il vento è il primo suggeritore del mondo', 'The wind is the world’s first prompter'], ['Le radici sono i pesi nascosti della terra', 'Roots are the hidden weights of the earth']]),
    speranza: th('speranza', 'hope', [['Anche una probabilità piccola può accadere', 'Even a small probability can happen'], ['Il prossimo token è ancora da scrivere', 'The next token is yet to be written'], ['Un seme non conosce il suo contesto, eppure spera', 'A seed knows nothing of its context, and still hopes'], ['Domani campioneremo di nuovo', 'Tomorrow we will sample again']]),
    verita: th('verità', 'truth', [['Ciò che suona vero non sempre lo è', 'What sounds true is not always so'], ['Cerca la fonte prima del fiore', 'Look for the source before the flower'], ['Un “non so” profuma più di una bugia', 'An “I don’t know” smells sweeter than a lie'], ['La sicurezza non è una prova', 'Confidence is not evidence']])
  };
  const TONES = [T('malinconico', 'melancholy'), T('gioioso', 'joyful'), T('filosofico', 'philosophical'), T('sognante', 'dreamy'), T('intimo', 'intimate'), T('ironico', 'ironic'), T('visionario', 'visionary'), T('contemplativo', 'contemplative')];
  const METAPHORS = [T('il fiume della vita', 'the river of life'), T('la luce nella notte', 'the light in the night'), T('i petali nel vento', 'petals in the wind'), T('il seme nel cielo', 'the seed in the sky'), T('la danza delle stelle', 'the dance of the stars'), T('il peso dei ricordi', 'the weight of memories'), T('il volo dell’anima', 'the flight of the soul'), T('il giardino dei sogni', 'the garden of dreams')];

  const rand = n => Math.floor(Math.random() * n);
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  function rarityFor(theme, tone, metaphor) {
    let score = 1;
    if (tone >= 6) score += 2;               /* visionary or contemplative */
    if (metaphor === 6) score += 2;          /* flight of the soul */
    if (theme === 'verita') score += 1;
    return score >= 4 ? 'mitico' : score >= 3 ? 'epico' : score >= 2 ? 'raro' : 'comune';
  }

  function load() {
    try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (d && Array.isArray(d.flowers)) return d; } catch (e) {}
    return { flowers: [], total: 0 };
  }
  const save = d => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(d)); } catch (e) {} };

  let area = null, shown = null, choice = { theme: '', tone: '', metaphor: '' };

  const valid = f => f && THEMES[f.theme] && TONES[f.tone] && METAPHORS[f.metaphor] && FLOWERS[f.f] && Array.isArray(f.lines);
  const img = (f, size) => `<img src="assets/flower-${FLOWERS[f.f].art}.webp" alt="" width="${size}" height="${size}" loading="lazy">`;

  function poemCard(f) {
    const fl = FLOWERS[f.f];
    return `<div class="mg-card center fade-in rarity-${f.rarity}">
      ${img(f, 130)}
      <div class="mg-title">${L(fl.name)}</div>
      <div class="gf-rarity ${f.rarity}">${L(RARITY[f.rarity])}</div>
      <div class="poem-title">${cap(L(TONES[f.tone]))} · ${L(METAPHORS[f.metaphor])}</div>
      <div class="result-box">${f.lines.map(i => L(THEMES[f.theme].lines[i])).join('<br>')}</div>
      <div class="note">${L(T('Tema', 'Theme'))}: ${L(THEMES[f.theme].name)} · ${f.date}</div>
    </div>`;
  }

  function render() {
    if (!area) return;
    const d = load();
    const flowers = d.flowers.filter(valid);
    const select = (id, label, entries) => `<div class="slider-wrap"><label for="g-${id}">${label}</label><select id="g-${id}" data-sel="${id}">
      <option value="">${L(T('Casuale', 'Random'))}</option>${entries.map(([v, n]) => `<option value="${v}" ${choice[id] === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
    const open = flowers.find(f => f.id === shown);
    area.innerHTML = `
      <div class="mg-title">${L(T('🌸 Il Giardino Infinito', '🌸 The Endless Garden'))}</div>
      <div class="mg-score">${L(T('Livello', 'Level'))} ${Math.floor(d.total / 5) + 1} · ${L(T('Fiori', 'Flowers'))}: ${flowers.length}</div>
      <div class="mg-card">
        ${select('theme', L(T('🎭 Tema', '🎭 Theme')), Object.entries(THEMES).map(([k, v]) => [k, L(v.name)]))}
        ${select('tone', L(T('🎵 Tono', '🎵 Tone')), TONES.map((t, i) => [i, L(t)]))}
        ${select('metaphor', L(T('🦋 Metafora', '🦋 Metaphor')), METAPHORS.map((m, i) => [i, L(m)]))}
        <button type="button" class="btn primary wide" data-act="grow">${L(T('🌸 Genera una poesia', '🌸 Grow a poem'))}</button>
      </div>
      <div id="g-result" aria-live="polite">${open ? poemCard(open) : ''}</div>
      <div class="mg-card">
        ${flowers.length ? `<p class="mg-sub">${L(T('Tocca un fiore per rileggere la sua poesia.', 'Tap a flower to read its poem again.'))}</p>
          <div class="garden-grid">${flowers.slice(-50).reverse().map(f => `<button type="button" class="garden-flower" data-act="open" data-id="${f.id}">${img(f, 64)}<span class="gf-name">${L(FLOWERS[f.f].name)}</span><span class="gf-rarity ${f.rarity}">${L(RARITY[f.rarity])}</span></button>`).join('')}</div>`
          : `<p class="mg-sub">${L(T('Il tuo giardino è vuoto. Genera la prima poesia!', 'Your garden is empty. Grow your first poem!'))}</p>`}
      </div>`;
  }

  function grow() {
    const keys = Object.keys(THEMES);
    const theme = choice.theme || keys[rand(keys.length)];
    const tone = choice.tone !== '' ? +choice.tone : rand(TONES.length);
    const metaphor = choice.metaphor !== '' ? +choice.metaphor : rand(METAPHORS.length);
    const rarity = rarityFor(theme, tone, metaphor);
    const pool = FLOWERS.map((f, i) => i).filter(i => FLOWERS[i].rarity === rarity);
    const order = THEMES[theme].lines.map((_, i) => i).sort(() => Math.random() - 0.5);
    const entry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      f: pool[rand(pool.length)], rarity, theme, tone, metaphor, lines: order.slice(0, 3),
      date: new Date().toISOString().slice(0, 10)
    };
    const d = load();
    d.flowers.push(entry); d.total++; save(d);
    shown = entry.id;
  }

  function start(el) {
    area = el; shown = null;
    area.oninput = e => { if (e.target.dataset.sel) choice[e.target.dataset.sel] = e.target.value; };
    area.onclick = e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'grow') grow(); else shown = b.dataset.id;
      render();
      area.querySelector('#g-result').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    render();
    area.scrollTop = 0;
  }
  function stop() { if (area) area.onclick = area.oninput = null; area = null; }

  return { start, stop, render };
})();

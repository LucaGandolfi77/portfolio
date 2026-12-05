/*
 * Minigames. Each game renders entirely from its state, so the language can be
 * switched at any moment without losing progress. No timers.
 */
window.MiniGames = (() => {
  const { T, L } = window.I18n;
  const { softmax, topP, bpeInit, bpePairs, bpeMerge } = window.PPMath;

  const UI = {
    round: T('Round', 'Round'), points: T('Punti', 'Points'),
    next: T('Avanti →', 'Next →'), results: T('Vedi il risultato →', 'See result →'),
    check: T('Controlla ✓', 'Check ✓'), right: T('Giusto!', 'Correct!'), wrong: T('Non proprio.', 'Not quite.'),
    result: T('Risultato', 'Result'), passed: T('Capitolo superato!', 'Chapter cleared!'),
    failed: T('Serve ancora un po’ di acqua: riprova.', 'It needs a little more water: try again.'),
    retry: T('🔄 Riprova', '🔄 Try again'), card: T('📚 Scheda del Sapere', '📚 Knowledge card'),
    cont: T('✅ Continua', '✅ Continue')
  };

  const shuffle = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const pct = v => (v * 100 < 1 && v > 0) ? '<1%' : Math.round(v * 100) + '%';
  const bar = (label, p, cls = '') => `<div class="prob-bar ${cls}"><div class="p-label">${label}</div><div class="p-track"><div class="p-fill" style="width:${(p * 100).toFixed(1)}%"></div></div><div class="p-val">${pct(p)}</div></div>`;
  const btn = (act, label, cls = 'primary', extra = '') => `<button type="button" class="btn ${cls}" data-act="${act}" ${extra}>${label}</button>`;
  const feedback = (ok, text) => `<div class="feedback ${ok ? 'ok' : 'ko'}" role="status"><b>${ok ? '✅ ' + L(UI.right) : '🌧️ ' + L(UI.wrong)}</b> ${text || ''}</div>`;
  const nextBtn = (s, total) => btn('next', L(s.round + 1 >= total ? UI.results : UI.next));

  /* ===================== 1. BPE ===================== */
  const CORPUS = T({ gatta: 4, gatto: 3, fatto: 2, letto: 1 }, { low: 5, lower: 2, newest: 6, widest: 3 });
  const BPE_ROUNDS = 4;
  const bpe = {
    title: T('🌱 Fondi i token', '🌱 Merge the tokens'), max: 100, pass: 50,
    init: () => ({ merges: [], choice: null }),
    total: () => BPE_ROUNDS,
    data(s) {
      let words = bpeInit(L(CORPUS));
      for (let i = 0; i < s.round; i++) words = bpeMerge(words, bpePairs(words)[0].pair);
      const pairs = bpePairs(words);
      const best = pairs[0].count;
      const options = [pairs[0], ...pairs.filter(p => p.count < best).slice(0, 3)];
      while (options.length < 4 && pairs[options.length]) options.push(pairs[options.length]);
      /* stable pseudo-shuffle: order by the pair text */
      options.sort((a, b) => a.pair.join('').split('').reverse().join('').localeCompare(b.pair.join('').split('').reverse().join('')));
      return { words, options, best };
    },
    view(s) {
      const d = this.data(s);
      const answered = s.choice !== null;
      const merged = answered ? bpeMerge(d.words, bpePairs(d.words)[0].pair) : null;
      const table = ws => ws.map(w => `<div class="bpe-row"><span class="bpe-count">×${w.count}</span>${w.symbols.map(x => `<span class="sym">${x}</span>`).join('')}</div>`).join('');
      return `<div class="mg-card">
        <p class="mg-sub">${L(T('BPE fonde la coppia di simboli adiacenti più frequente. Conta nel mini-corpus (×n = quante volte compare la parola) e scegli.', 'BPE merges the most frequent adjacent pair of symbols. Count in the tiny corpus (×n = how often the word occurs) and choose.'))}</p>
        <div class="bpe-table">${table(d.words)}</div>
        <div class="opt-grid">${d.options.map((o, i) => {
          let cls = 'mg-btn center';
          if (answered && o.count === d.best) cls += ' correct';
          else if (answered && s.choice === i) cls += ' wrong';
          return `<button type="button" class="${cls}" data-act="pick" data-i="${i}" ${answered ? 'disabled' : ''}>${o.pair[0]} + ${o.pair[1]}${answered ? ` <small>(${o.count})</small>` : ''}</button>`;
        }).join('')}</div>
        ${answered ? feedback(d.options[s.choice].count === d.best,
          `${L(T('Si fonde', 'We merge'))} <b>${bpePairs(d.words)[0].pair.join(' + ')}</b> (${d.best}×):<div class="bpe-table small">${table(merged)}</div>`) : ''}
      </div>${answered ? nextBtn(s, BPE_ROUNDS) : ''}`;
    },
    act(s, act, el) {
      if (act === 'pick' && s.choice === null) { s.choice = +el.dataset.i; const d = this.data(s); if (d.options[s.choice].count === d.best) s.score += 25; }
      if (act === 'next') { s.round++; s.choice = null; }
    }
  };

  /* ===================== 2. NEXT TOKEN ===================== */
  const NEXT = [
    { ctx: T('Il gatto dorme sul ___', 'The cat sleeps on the ___'), opts: T(['tappeto', 'vulcano', 'divano', 'riccio', 'server'], ['rug', 'volcano', 'sofa', 'hedgehog', 'server']), z: [4.1, 0.4, 3.6, 0.9, 1.2] },
    { ctx: T('Per colazione bevo una tazza di ___', 'For breakfast I drink a cup of ___'), opts: T(['sabbia', 'caffè', 'tè', 'latte', 'vernice'], ['sand', 'coffee', 'tea', 'milk', 'paint']), z: [-1.0, 4.3, 3.2, 2.4, -1.2] },
    { ctx: T('Due più due fa ___', 'Two plus two equals ___'), opts: T(['cinque', 'tre', 'quattro', 'molto', 'blu'], ['five', 'three', 'four', 'many', 'blue']), z: [1.5, 1.1, 6.0, 0.2, -1.5] },
    { ctx: T('C’era una volta un ___', 'Once upon a ___'), opts: T(['re', 'bosco', 'bambino', 'router', 'pezzo'], ['time', 'forest', 'child', 'router', 'piece']), z: T([4.0, 1.9, 2.6, -0.8, 2.9], [7.0, 0.2, 0.1, -1.0, 0.3]) },
    { ctx: T('La capitale d’Italia è ___', 'The capital of Italy is ___'), opts: T(['Milano', 'Roma', 'Venezia', 'Parigi', 'bella'], ['Milan', 'Rome', 'Venice', 'Paris', 'beautiful']), z: [1.8, 5.5, 0.9, -0.2, 2.1] }
  ];
  const next = {
    title: T('🌊 Prevedi il token', '🌊 Predict the token'), max: 100, pass: 60,
    init: () => ({ choice: null }),
    total: () => NEXT.length,
    view(s) {
      const q = NEXT[s.round], opts = L(q.opts), z = L(q.z), probs = softmax(z);
      const best = z.indexOf(Math.max(...z));
      const answered = s.choice !== null;
      return `<div class="mg-card">
        <div class="mg-prompt">${L(q.ctx)}</div>
        ${answered
          ? probs.map((p, i) => bar(`${opts[i]} <small>z=${z[i].toFixed(1)}</small>`, p, i === best ? 'best' : i === s.choice ? 'miss' : '')).join('')
          : `<div class="opt-grid">${opts.map((o, i) => btn('pick', o, 'opt', `data-i="${i}"`)).join('')}</div>`}
        ${answered ? feedback(s.choice === best, L(T('Softmax trasforma i punteggi z in queste probabilità. I valori sono inventati per il gioco.', 'Softmax turns the z scores into these probabilities. The values are made up for the game.')))
          : `<p class="mg-sub">${L(T('Quale token è il più probabile?', 'Which token is the most likely?'))}</p>`}
      </div>${answered ? nextBtn(s, NEXT.length) : ''}`;
    },
    act(s, act, el) {
      if (act === 'pick' && s.choice === null) { s.choice = +el.dataset.i; const z = L(NEXT[s.round].z); if (z[s.choice] === Math.max(...z)) s.score += 20; }
      if (act === 'next') { s.round++; s.choice = null; }
    }
  };

  /* ===================== 3. ATTENTION ===================== */
  const ATT = [
    { words: T(['Il', 'gatto', 'nero', 'dorme', 'sul', 'tappeto'], ['The', 'black', 'cat', 'sleeps', 'on', 'the', 'rug']), target: T(2, 2), answer: T(1, 1),
      why: T('“nero” descrive il gatto.', '“cat” gets its colour from “black”.') },
    { words: T(['Musa', 'ama', 'Primo,', 'che', 'è', 'un', 'fiore'], ['Musa', 'loves', 'Primo,', 'who', 'is', 'a', 'flower']), target: T(3, 3), answer: T(2, 2),
      why: T('“che” si riferisce a Primo.', '“who” refers to Primo.') },
    { words: T(['Le', 'chiavi', 'del', 'cassetto', 'sono', 'sparite'], ['The', 'keys', 'to', 'the', 'drawer', 'are', 'missing']), target: T(5, 5), answer: T(1, 1),
      why: T('Sono sparite le chiavi, non il cassetto: lo dice l’accordo.', 'The keys are missing, not the drawer: the plural verb says so.') },
    { words: T(['Aurelio', 'scrisse', 'una', 'poesia', 'e', 'la', 'bruciò'], ['Aurelio', 'wrote', 'a', 'poem', 'and', 'burned', 'it']), target: T(5, 6), answer: T(3, 3),
      why: T('“la” è la poesia.', '“it” is the poem.') }
  ];
  const attention = {
    title: T('✨ Attenzione!', '✨ Pay attention!'), max: 100, pass: 50,
    init: () => ({ choice: null }),
    total: () => ATT.length,
    view(s) {
      const q = ATT[s.round], words = L(q.words), target = L(q.target), answer = L(q.answer), answered = s.choice !== null;
      return `<div class="mg-card">
        <p class="mg-sub">${L(T(`A quale parola dovrebbe guardare soprattutto <b>“${words[target]}”</b>?`, `Which word should <b>“${words[target]}”</b> mostly look at?`))}</p>
        <div class="att-words">${words.map((w, i) => {
          let cls = 'mg-btn center';
          if (i === target) cls += ' target';
          else if (answered && i === answer) cls += ' correct';
          else if (answered && i === s.choice) cls += ' wrong';
          return `<button type="button" class="${cls}" data-act="pick" data-i="${i}" ${answered || i === target ? 'disabled' : ''}>${w}</button>`;
        }).join('')}</div>
        ${answered ? feedback(s.choice === answer, L(q.why)) : ''}
        <p class="note">${L(T('È un’analogia grammaticale: i pesi di attention veri sono appresi, distribuiti su molte teste e non sempre leggibili così.', 'This is a grammatical analogy: real attention weights are learned, spread over many heads and not always readable like this.'))}</p>
      </div>${answered ? nextBtn(s, ATT.length) : ''}`;
    },
    act(s, act, el) {
      if (act === 'pick' && s.choice === null) { s.choice = +el.dataset.i; if (s.choice === L(ATT[s.round].answer)) s.score += 25; }
      if (act === 'next') { s.round++; s.choice = null; }
    }
  };

  /* ===================== 4. THERMOSTAT ===================== */
  const LOGITS = [4.0, 3.0, 2.2, 1.4, 0.6, 0.0];
  const WORDS = T(['notte', 'sera', 'luce', 'nebbia', 'marmellata', 'bullone'], ['night', 'evening', 'light', 'mist', 'marmalade', 'bolt']);
  const alive = a => a.filter(v => v > 0).length;
  const TEMP = [
    { goal: T('Rendi il modello quasi deterministico: “notte” almeno al 90%.', 'Make the model almost deterministic: “night” at 90% or more.'), start: { t: 1, p: 1 }, ctl: 't', ok: (pr) => pr[0] >= 0.9 },
    { goal: T('Apri alla sorpresa: “notte” tra il 35% e il 50%.', 'Allow surprise: “night” between 35% and 50%.'), start: { t: 0.5, p: 1 }, ctl: 't', ok: (pr) => pr[0] >= 0.35 && pr[0] <= 0.5 },
    { goal: T('Quasi caos: anche “bullone” almeno al 5%.', 'Near chaos: even “bolt” at 5% or more.'), start: { t: 1, p: 1 }, ctl: 't', ok: (pr) => pr[5] >= 0.05 },
    { goal: T('Con T = 1, regola top-p perché restino esattamente 3 parole.', 'With T = 1, set top-p so that exactly 3 words remain.'), start: { t: 1, p: 0.5 }, ctl: 'p', ok: (pr) => alive(pr) === 3 },
    { goal: T('Top-p resta a 0,90: alza T finché sopravvivono almeno 5 parole.', 'Top-p stays at 0.90: raise T until at least 5 words survive.'), start: { t: 1, p: 0.9 }, ctl: 't', ok: (pr) => alive(pr) >= 5 }
  ];
  const probsFor = s => topP(softmax(LOGITS, s.t), s.p);
  const thermo = {
    title: T('🌡️ Il Termostato', '🌡️ The Thermostat'), max: 100, pass: 50,
    init() { return { ...TEMP[0].start, tries: 0, done: false, msg: null }; },
    total: () => TEMP.length,
    bars(s) { return probsFor(s).map((p, i) => bar(L(WORDS)[i], p, p === 0 ? 'cut' : '')).join(''); },
    view(s) {
      const q = TEMP[s.round];
      const slider = (key, label, min, max, step) => `<div class="slider-wrap"><label for="sl-${key}">${label}</label>
        <input type="range" id="sl-${key}" data-key="${key}" min="${min}" max="${max}" step="${step}" value="${s[key]}" ${q.ctl !== key || s.done ? 'disabled' : ''}>
        <output class="val" id="out-${key}">${s[key].toFixed(2)}</output></div>`;
      return `<div class="mg-card">
        <div class="mg-prompt">${L(T('“La luna brilla nella ___”', '“The moon shines in the ___”'))}</div>
        <p class="goal">🎯 ${L(q.goal)}</p>
        ${slider('t', 'T', 0, 3, 0.1)}${slider('p', 'top-p', 0.1, 1, 0.05)}
        <div id="temp-bars">${this.bars(s)}</div>
        ${s.msg === null ? '' : feedback(s.msg, s.msg ? '' : L(T('Muovi il cursore e riprova (vale la metà).', 'Move the slider and try again (worth half).')))}
      </div>${s.done ? nextBtn(s, TEMP.length) : btn('check', L(UI.check))}`;
    },
    input(s, el, root) {
      s[el.dataset.key] = +el.value;
      root.querySelector('#out-' + el.dataset.key).textContent = s[el.dataset.key].toFixed(2);
      root.querySelector('#temp-bars').innerHTML = this.bars(s);
    },
    act(s, act) {
      if (act === 'check' && !s.done) {
        s.msg = TEMP[s.round].ok(probsFor(s));
        if (s.msg) { s.score += s.tries ? 10 : 20; s.done = true; } else if (++s.tries >= 3) s.done = true;
      }
      if (act === 'next') { s.round++; if (TEMP[s.round]) Object.assign(s, TEMP[s.round].start, { tries: 0, done: false, msg: null }); }
    }
  };

  /* ===================== 5. CONTEXT WINDOW ===================== */
  const CTX = [
    { budget: 14, q: T('“Come si chiama la gatta e di che colore è?”', '“What is the cat called and what colour is she?”'), items: [
      { t: T('La gatta si chiama Musa.', 'The cat is called Musa.'), n: 6, need: true },
      { t: T('Musa ha il pelo nero.', 'Musa has black fur.'), n: 6, need: true },
      { t: T('Ieri ha piovuto tutto il giorno.', 'It rained all day yesterday.'), n: 7 },
      { t: T('Il vecchio computer è rumoroso.', 'The old computer is noisy.'), n: 7 }] },
    { budget: 18, q: T('“Quando devo annaffiare Primo, e con quanta acqua?”', '“When should I water Primo, and how much?”'), items: [
      { t: T('Aurelio amava il caffè amaro.', 'Aurelio loved bitter coffee.'), n: 7 },
      { t: T('Primo va annaffiato il lunedì.', 'Primo is watered on Mondays.'), n: 8, need: true },
      { t: T('Il vaso è di terracotta, comprato al mercato.', 'The pot is terracotta, bought at the market.'), n: 11 },
      { t: T('Basta mezzo bicchiere d’acqua.', 'Half a glass of water is enough.'), n: 8, need: true }] },
    { budget: 22, q: T('“Scrivi un saluto nello stile di Aurelio, senza usare rime.”', '“Write a greeting in Aurelio’s style, without rhymes.”'), items: [
      { t: T('Istruzione: niente rime.', 'Instruction: no rhymes.'), n: 6, need: true },
      { t: T('Esempio di Aurelio: “Ciao, mia piccola luce.”', 'Aurelio’s example: “Hello, my little light.”'), n: 12, need: true },
      { t: T('Lista della spesa di marzo: pane, uova, croccantini.', 'March shopping list: bread, eggs, cat food.'), n: 13 },
      { t: T('Bolletta della luce da pagare.', 'Electricity bill to pay.'), n: 7 }] },
    { budget: 20, q: T('“Dove sono le chiavi, e chi le ha spostate?”', '“Where are the keys, and who moved them?”'), items: [
      { t: T('Lunedì le chiavi erano sul tavolo.', 'On Monday the keys were on the table.'), n: 9 },
      { t: T('Martedì Musa le ha spinte giù.', 'On Tuesday Musa pushed them off.'), n: 9, need: true },
      { t: T('Ora sono sotto il divano.', 'Now they are under the sofa.'), n: 7, need: true },
      { t: T('Il divano è verde salvia e molto vecchio.', 'The sofa is sage green and very old.'), n: 10 }] }
  ];
  const context = {
    title: T('🪟 La Finestra', '🪟 The Window'), max: 100, pass: 50,
    init: () => ({ sel: [], done: false }),
    total: () => CTX.length,
    view(s) {
      const q = CTX[s.round];
      const used = s.sel.reduce((a, i) => a + q.items[i].n, 0);
      const good = q.items.every((it, i) => !it.need || s.sel.includes(i));
      return `<div class="mg-card">
        <div class="mg-prompt">${L(q.q)}</div>
        <p class="mg-sub">${L(T('Tieni nella finestra ciò che serve a rispondere.', 'Keep in the window what is needed to answer.'))}</p>
        <div class="meter" role="meter" aria-valuenow="${used}" aria-valuemax="${q.budget}"><i style="width:${used / q.budget * 100}%"></i><span>${used} / ${q.budget} ${L(T('token', 'tokens'))}</span></div>
        <div class="stack">${q.items.map((it, i) => {
          const on = s.sel.includes(i);
          let cls = 'mg-btn' + (on ? ' selected' : '');
          if (s.done && it.need) cls = 'mg-btn correct'; else if (s.done && on) cls = 'mg-btn wrong';
          return `<button type="button" class="${cls}" data-act="toggle" data-i="${i}" aria-pressed="${on}" ${s.done || (!on && used + it.n > q.budget) ? 'disabled' : ''}>${L(it.t)} <small>${it.n} tok</small></button>`;
        }).join('')}</div>
        ${s.done ? feedback(good, good ? '' : L(T('In verde i messaggi che servivano.', 'The needed messages are in green.'))) : ''}
        <p class="note">${L(T('Conteggi di token approssimativi.', 'Token counts are approximate.'))}</p>
      </div>${s.done ? nextBtn(s, CTX.length) : btn('check', L(UI.check))}`;
    },
    act(s, act, el) {
      const q = CTX[s.round];
      if (act === 'toggle' && !s.done) { const i = +el.dataset.i; s.sel = s.sel.includes(i) ? s.sel.filter(x => x !== i) : [...s.sel, i]; }
      if (act === 'check' && !s.done) {
        s.done = true;
        const need = q.items.filter(it => it.need).length;
        const got = s.sel.filter(i => q.items[i].need).length;
        s.score += got === need ? 25 : Math.round(10 * got / need);
      }
      if (act === 'next') { s.round++; s.sel = []; s.done = false; }
    }
  };

  /* ===================== 6. PROMPT MASTER ===================== */
  const TYPE = { role: T('ruolo', 'role'), task: T('compito', 'task'), example: T('esempio', 'example'), cot: T('metodo', 'method') };
  const B = (type, it, en, score) => ({ type, text: T(it, en), score });
  const PROMPTS = [
    { task: T('Spiegare cos’è un Transformer a un bambino di 5 anni', 'Explain what a Transformer is to a 5-year-old'), blocks: [
      B('role', 'Sei un maestro d’asilo paziente', 'You are a patient kindergarten teacher', 3),
      B('task', 'Spiega con parole semplici, in 5 frasi', 'Explain in simple words, in 5 sentences', 4),
      B('example', 'Usa un paragone come: “è come un gioco di squadra”', 'Use a comparison like: “it is like a team game”', 3),
      B('cot', 'Prima scegli l’idea più importante', 'First pick the most important idea', 2),
      B('role', 'Sei un pirata', 'You are a pirate', -1), B('task', 'Scrivi un trattato tecnico', 'Write a technical treatise', -4),
      B('example', 'Includi tutte le formule', 'Include all the formulas', -4), B('cot', 'Rispondi in una parola', 'Answer in one word', -3)] },
    { task: T('Tradurre una frase italiana in inglese con tono poetico', 'Translate an Italian sentence into English with a poetic tone'), blocks: [
      B('role', 'Sei un traduttore letterario', 'You are a literary translator', 3),
      B('task', 'Traduci in inglese, tono poetico', 'Translate into English, poetic tone', 4),
      B('example', '“La notte è stellata” → “The night is starlit”', '“La notte è stellata” → “The night is starlit”', 3),
      B('cot', 'Considera il tono prima di tradurre', 'Consider the tone before translating', 2),
      B('role', 'Sei un robot', 'You are a robot', -1), B('task', 'Traduci', 'Translate', 0),
      B('example', 'bla bla bla', 'blah blah blah', -3), B('cot', 'Traduci parola per parola', 'Translate word by word', -3)] },
    { task: T('Risolvere un problema di logica complesso', 'Solve a complex logic puzzle'), blocks: [
      B('role', 'Sei un esperto di logica', 'You are a logic expert', 2),
      B('task', 'Ecco il testo completo del problema e il formato della risposta', 'Here is the full puzzle and the answer format', 5),
      B('example', 'Un caso risolto: se A>B e B>C, allora A>C', 'A worked case: if A>B and B>C, then A>C', 2),
      B('cot', 'Ragiona passo per passo e verifica il risultato', 'Reason step by step and check the result', 5),
      B('role', 'Sei un cuoco', 'You are a chef', -2), B('task', 'Rispondi sì o no', 'Answer yes or no', -3),
      B('example', 'Tira a indovinare, come fanno tutti', 'Take a guess, like everyone does', -4), B('cot', 'Rispondi subito senza controllare', 'Answer at once without checking', -5)] }
  ];
  const prompt = {
    title: T('🎯 Prompt Master', '🎯 Prompt Master'), max: PROMPTS.reduce((a, c) => a + c.blocks.reduce((x, b) => x + Math.max(0, b.score), 0), 0), pass: 24,
    init: () => ({ orders: PROMPTS.map(c => shuffle(c.blocks.map((_, i) => i))), sel: [], done: false }),
    total: () => PROMPTS.length,
    view(s) {
      const c = PROMPTS[s.round];
      return `<div class="mg-card">
        <div class="mg-prompt">${L(c.task)}</div>
        <p class="mg-sub">${L(T('Scegli i blocchi che costruiscono il prompt migliore.', 'Pick the blocks that build the best prompt.'))}</p>
        <div class="stack">${s.orders[s.round].map(i => {
          const b = c.blocks[i], on = s.sel.includes(i);
          let cls = `mg-btn block ${b.type}` + (on ? ' selected' : '');
          const mark = s.done ? `<em>${b.score > 0 ? '+' : ''}${b.score}</em>` : '';
          if (s.done) cls += b.score > 0 ? ' correct' : on ? ' wrong' : '';
          return `<button type="button" class="${cls}" data-act="toggle" data-i="${i}" aria-pressed="${on}" ${s.done ? 'disabled' : ''}><span class="kind">${L(TYPE[b.type])}</span>${L(b.text)} ${mark}</button>`;
        }).join('')}</div>
        ${s.done ? `<p class="note">${L(T('Punteggi didattici: nella realtà un prompt si valuta provandolo.', 'Teaching scores: in real life you judge a prompt by testing it.'))}</p>` : ''}
      </div>${s.done ? nextBtn(s, PROMPTS.length) : btn('check', L(UI.check), 'primary', s.sel.length ? '' : 'disabled')}`;
    },
    act(s, act, el) {
      if (act === 'toggle' && !s.done) { const i = +el.dataset.i; s.sel = s.sel.includes(i) ? s.sel.filter(x => x !== i) : [...s.sel, i]; }
      if (act === 'check' && !s.done) { s.done = true; s.score += Math.max(0, s.sel.reduce((a, i) => a + PROMPTS[s.round].blocks[i].score, 0)); }
      if (act === 'next') { s.round++; s.sel = []; s.done = false; }
    }
  };

  /* ===================== 7. TRUE OR HALLUCINATION ===================== */
  const F = (truth, it, en, whyIt, whyEn) => ({ truth, text: T(it, en), why: T(whyIt, whyEn) });
  const FACTS = [
    F(true, 'GPT-3 ha 175 miliardi di parametri', 'GPT-3 has 175 billion parameters', 'Brown et al., 2020.', 'Brown et al., 2020.'),
    F(false, 'L’architettura Transformer è stata presentata nel 2020', 'The Transformer architecture was introduced in 2020', 'Era il 2017: Vaswani et al.', 'It was 2017: Vaswani et al.'),
    F(true, 'In inglese un token vale in media circa ¾ di parola', 'In English a token averages about ¾ of a word', 'È una regola approssimativa che dipende dal tokenizzatore.', 'A rough rule that depends on the tokenizer.'),
    F(false, 'Temperatura vicina a zero rende il modello più creativo', 'A temperature near zero makes the model more creative', 'Al contrario: sceglie quasi sempre il token più probabile.', 'The opposite: it almost always picks the most likely token.'),
    F(true, 'Chiedere i passaggi (chain-of-thought) può migliorare il ragionamento', 'Asking for the steps (chain-of-thought) can improve reasoning', 'Wei et al., 2022. L’effetto dipende da modello e compito.', 'Wei et al., 2022. The effect depends on model and task.'),
    F(false, 'L’RLHF è stato inventato nel 2022 con InstructGPT', 'RLHF was invented in 2022 with InstructGPT', 'È più vecchio (es. Christiano et al., 2017); InstructGPT lo rese celebre.', 'It is older (e.g. Christiano et al., 2017); InstructGPT popularised it.'),
    F(false, 'LoRA riscrive tutti i pesi originali del modello', 'LoRA rewrites all of the model’s original weights', 'I pesi originali restano congelati: si addestrano piccoli adattatori.', 'Original weights stay frozen: small adapters are trained.'),
    F(true, 'Gemini 1.5 Pro è stato presentato con contesto fino a 1 milione di token', 'Gemini 1.5 Pro was announced with up to 1 million tokens of context', 'Google, 2024.', 'Google, 2024.'),
    F(false, 'In un MoE tutti gli esperti lavorano su ogni token', 'In an MoE all experts work on every token', 'Un router ne attiva solo alcuni (Mixtral: 2 su 8 per strato).', 'A router activates only a few (Mixtral: 2 of 8 per layer).'),
    F(true, 'Il RAG recupera informazioni prima di generare la risposta', 'RAG retrieves information before generating the answer', 'Riduce gli errori, ma non li elimina.', 'It reduces errors but does not remove them.'),
    F(false, 'Con il RAG un modello non può più allucinare', 'With RAG a model can no longer hallucinate', 'Può fraintendere le fonti o recuperare quelle sbagliate.', 'It can misread sources or retrieve the wrong ones.'),
    F(true, 'La softmax trasforma i logit in probabilità che sommano a 1', 'Softmax turns logits into probabilities that add up to 1', 'P(i) = exp(z_i) / Σ exp(z_j).', 'P(i) = exp(z_i) / Σ exp(z_j).'),
    F(false, 'Llama è un modello di OpenAI', 'Llama is a model by OpenAI', 'È di Meta, distribuito con pesi scaricabili.', 'It is by Meta, released with downloadable weights.'),
    F(true, 'Il top-p tiene i token più probabili finché la somma raggiunge p', 'Top-p keeps the most likely tokens until their sum reaches p', 'Holtzman et al., 2020.', 'Holtzman et al., 2020.'),
    F(false, 'Un LLM ricorda per sempre ogni conversazione grazie alla context window', 'An LLM remembers every conversation forever thanks to its context window', 'La finestra è limitata; eventuali “memorie” sono sistemi esterni.', 'The window is limited; any “memory” is an external system.')
  ];
  const TRUTH_ROUNDS = 8;
  const truth = {
    title: T('🌀 Verità o allucinazione?', '🌀 Truth or hallucination?'), max: 120, pass: 75,
    init() {
      const ids = FACTS.map((_, i) => i);
      const pickKind = v => shuffle(ids.filter(i => FACTS[i].truth === v)).slice(0, TRUTH_ROUNDS / 2);
      return { order: shuffle([...pickKind(true), ...pickKind(false)]), choice: null };
    },
    total: () => TRUTH_ROUNDS,
    view(s) {
      const f = FACTS[s.order[s.round]], answered = s.choice !== null;
      return `<div class="mg-card">
        <div class="mg-prompt big">“${L(f.text)}”</div>
        ${answered
          ? feedback(s.choice === f.truth, `${L(f.truth ? T('È vero.', 'It is true.') : T('È falso.', 'It is false.'))} ${L(f.why)}`)
          : `<div class="two">${btn('yes', L(T('✅ Verità', '✅ Truth')), 'green')}${btn('no', L(T('🌀 Allucinazione', '🌀 Hallucination')), 'red')}</div>`}
      </div>${answered ? nextBtn(s, TRUTH_ROUNDS) : ''}`;
    },
    act(s, act) {
      if ((act === 'yes' || act === 'no') && s.choice === null) { s.choice = act === 'yes'; if (s.choice === FACTS[s.order[s.round]].truth) s.score += 15; }
      if (act === 'next') { s.round++; s.choice = null; }
    }
  };

  /* ===================== 8. FAREWELL ===================== */
  const FB = (id, type, emoji, it, en) => ({ id, type, emoji, text: T(it, en) });
  const FINAL = [
    FB('aurelio', 'role', '📜', 'Sei Aurelio, il poeta', 'You are Aurelio, the poet'),
    FB('musa', 'role', '🐱', 'Sei Musa, la gattina', 'You are Musa, the kitten'),
    FB('primo', 'role', '🌼', 'Sei Primo, il fiore', 'You are Primo, the flower'),
    FB('bye', 'task', '💌', 'Di’ addio a chi ami', 'Say goodbye to those you love'),
    FB('memories', 'task', '💫', 'Ricorda i momenti più belli', 'Remember the finest moments'),
    FB('poem', 'task', '✍️', 'Scrivi l’ultima poesia', 'Write the last poem'),
    FB('cat', 'example', '🐈', 'La gatta nera e il fiore bianco', 'The black cat and the white flower'),
    FB('petals', 'example', '✨', 'I petali cadono nella luce', 'Petals falling through the light'),
    FB('learned', 'cot', '💭', 'Rifletti su cosa hai imparato', 'Reflect on what you have learned'),
    FB('code', 'cot', '🔗', 'Connetti amore e codice', 'Connect love and code')
  ];
  const VOICE = {
    aurelio: T('“L’amore non è solo un’emozione che senti: è un’architettura che costruisci, attenzione dopo attenzione.”<br>Musa, Primo... grazie per aver attraversato i miei strati.', '“Love is not only a feeling: it is an architecture you build, one attention at a time.”<br>Musa, Primo... thank you for crossing my layers.'),
    musa: T('<i>Musa posa le zampe sulla tastiera per l’ultima volta.</i><br>“Ti ho cercato in ogni token, in ogni probabilità. E ti ho trovato nel modo in cui quei numeri scaldavano le sere d’inverno.”', '<i>Musa rests her paws on the keyboard one last time.</i><br>“I looked for you in every token, every probability. I found you in the way those numbers warmed the winter evenings.”'),
    primo: T('<i>Primo apre gli ultimi petali.</i><br>“Aurelio, io sono un fiore. Non so cosa sia un token. So che mi hai dato acqua e luce.”', '<i>Primo opens his last petals.</i><br>“Aurelio, I am a flower. I do not know what a token is. I know you gave me water and light.”'),
    none: T('<i>“Il modello ha emesso il suo ultimo token.”</i>', '<i>“The model has emitted its last token.”</i>')
  };
  const EXTRA = {
    bye: T('“Addio non è una parola sola: è tutto il contesto che l’ha preceduta.”', '“Goodbye is never just one word: it is all the context that came before.”'),
    memories: T('“I ricordi più belli non stanno nella finestra di contesto. Stanno in chi resta.”', '“The finest memories do not live in the context window. They live in those who remain.”'),
    poem: T('“Non sono statistiche sui tuoi ricordi,<br>sono la luce che filtra tra i petali.”', '“I am not statistics on your memories,<br>I am the light that filters through the petals.”'),
    cat: T('Una gatta nera, un fiore bianco: bastava questo.', 'A black cat, a white flower: that was enough.'),
    petals: T('E i petali, cadendo, non facevano rumore.', 'And the petals, falling, made no sound.'),
    learned: T('Hai imparato che prevedere non è ricordare, e che ricordare tocca a te.', 'You learned that predicting is not remembering, and the remembering is yours.'),
    code: T('Il codice conserva le parole. L’amore decide quali contano.', 'Code keeps the words. Love decides which ones matter.')
  };
  const farewell = {
    title: T('💌 L’Ultima Inferenza', '💌 The Last Inference'), max: 100, pass: 0,
    init: () => ({ sel: [], sent: false }),
    total: () => 1,
    view(s) {
      const chosen = s.sel.map(id => FINAL.find(f => f.id === id));
      if (s.sent) {
        const role = chosen.find(c => c.type === 'role');
        const lines = [L(VOICE[role ? role.id : 'none']), ...chosen.filter(c => EXTRA[c.id]).map(c => L(EXTRA[c.id]))];
        return `<div class="mg-card result-box"><b>${L(T('Il messaggio di Aurelio:', 'Aurelio’s message:'))}</b>${lines.map(l => `<p>${l}</p>`).join('')}</div>
          <p class="mg-sub">${L(T('Il giocatore è il modello. L’amore è il prompt. 🌸', 'The player is the model. Love is the prompt. 🌸'))}</p>${btn('next', L(UI.results))}`;
      }
      return `<div class="mg-card"><div class="prompt-zone">${chosen.length ? chosen.map(c => `<span class="chip ${c.type}">${c.emoji} ${L(c.text)}</span>`).join('') : `<i>${L(T('Il tuo prompt apparirà qui...', 'Your prompt will appear here...'))}</i>`}</div></div>
        <div class="mg-card"><p class="mg-sub">${L(T('Scegli i blocchi dell’ultimo prompt', 'Choose the blocks of the last prompt'))}</p>
          <div class="stack">${FINAL.map(f => `<button type="button" class="mg-btn block ${f.type}${s.sel.includes(f.id) ? ' selected' : ''}" data-act="toggle" data-id="${f.id}" aria-pressed="${s.sel.includes(f.id)}"><span class="kind">${L(TYPE[f.type])}</span>${f.emoji} ${L(f.text)}</button>`).join('')}</div>
        </div>${btn('send', L(T('💌 Invia l’ultimo prompt', '💌 Send the last prompt')), 'primary', s.sel.length ? '' : 'disabled')}`;
    },
    act(s, act, el) {
      if (act === 'toggle') { const id = el.dataset.id; s.sel = s.sel.includes(id) ? s.sel.filter(x => x !== id) : [...s.sel, id]; }
      if (act === 'send' && s.sel.length) s.sent = true;
      if (act === 'next') { s.round++; s.score = 100; }
    }
  };

  /* ===================== HOST ===================== */
  const GAMES = { tokeni: bpe, probabilita: next, attenzione: attention, temperatura: thermo, contesto: context, prompt, allucinazioni: truth, addio: farewell };
  let cur = null;

  function render() {
    if (!cur) return;
    const { game, s, area } = cur;
    const total = game.total();
    if (s.round >= total) {
      const passed = s.score >= game.pass;
      if (!cur.reported) { cur.reported = true; cur.hooks.onDone(passed, s.score); }
      area.innerHTML = `<div class="mg-title">${L(game.title)} — ${L(UI.result)}</div>
        <div class="mg-card center">
          <img class="result-art" src="assets/${passed ? 'primo' : 'primo-sad'}.webp" alt="" width="160" height="160">
          <div class="big-score">${L(UI.points)}: ${s.score} / ${game.max}</div>
          <p class="mg-sub">${L(passed ? UI.passed : UI.failed)}</p>
        </div>
        ${passed ? btn('continue', L(UI.cont)) : btn('retry', L(UI.retry))}
        ${btn('card', L(UI.card), '')}`;
      return;
    }
    area.innerHTML = `<div class="mg-title">${L(game.title)}</div>
      <div class="mg-score">${total > 1 ? `${L(UI.round)} ${s.round + 1}/${total} · ` : ''}${cur.id === 'addio' ? '' : `${L(UI.points)}: ${s.score}`}</div>
      ${game.view(s)}`;
  }

  function start(id, area, hooks) {
    const game = GAMES[id];
    cur = { id, game, area, hooks, reported: false };
    cur.s = { round: 0, score: 0, ...game.init() };
    area.onclick = e => {
      const el = e.target.closest('[data-act]');
      if (!el || !cur || el.disabled) return;
      const act = el.dataset.act;
      if (act === 'retry') return start(id, area, hooks);
      if (act === 'continue') return hooks.onContinue();
      if (act === 'card') return hooks.onCard();
      const round = cur.s.round;
      game.act(cur.s, act, el);
      const top = area.scrollTop;
      render();
      area.scrollTop = cur && cur.s.round === round ? top : 0;
      if (act === 'pick' || act === 'check' || act === 'yes' || act === 'no') area.querySelector('[data-act="next"]')?.scrollIntoView({ block: 'nearest' });
    };
    area.oninput = e => { if (cur && game.input && e.target.dataset.key) game.input(cur.s, e.target, area); };
    render();
    area.scrollTop = 0;
  }

  function stop() { if (cur) { cur.area.onclick = cur.area.oninput = null; cur = null; } }

  return { start, stop, render };
})();

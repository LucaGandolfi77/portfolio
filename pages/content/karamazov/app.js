/* I fratelli Karamazov: motore di lettura. Dati in story.js. */
(() => {
  'use strict';
  const D = window.KDATA;
  const KEY = 'karamazov.v2';
  const A = 'karamazov/assets/';
  const $ = (s) => document.querySelector(s);

  const fresh = () => ({ pos: null, trail: [], seen: {}, people: {}, items: {}, notes: [], log: [], opt: { speed: 2, size: 1, extra: true } });
  let st = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved) st = { ...st, ...saved, opt: { ...st.opt, ...saved.opt } };
  } catch { /* salvataggio illeggibile: si riparte */ }
  if (st.pos && !D.scenes[st.pos.s]) st.pos = null;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* memoria non disponibile */ } };

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let typing = null;
  let autoTimer = null;
  let auto = false;

  function el(tag, props = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    e.append(...kids.filter((k) => k !== null && k !== undefined));
    return e;
  }

  /* ───── scena ───── */

  const isText = (line) => typeof line === 'string' || Array.isArray(line);

  function setBg(name) {
    const url = `url("${A}bg/${name}.webp")`;
    const bg = $('#bg');
    if (bg.dataset.name === name) return;
    bg.dataset.name = name;
    bg.style.backgroundImage = url;
  }

  function setChar(id) {
    const img = $('#char');
    if (!id) { img.hidden = true; return; }
    img.hidden = false;
    img.src = `${A}chars/${id}.webp`;
    img.alt = D.people[id][0];
  }

  /* Sfondo e personaggio si ricavano dalle righe precedenti: così "indietro"
     e "continua" mostrano esattamente la stessa inquadratura. */
  function stage(scene, index) {
    let bg = scene.bg;
    let who = null;
    for (let i = 0; i <= index && i < scene.lines.length; i++) {
      const line = scene.lines[i];
      if (line.bg) { bg = line.bg; who = null; }
      if (Array.isArray(line)) who = line[0];
    }
    setBg(bg);
    setChar(who);
  }

  function go(sceneId, index = 0, push = true) {
    if (sceneId === 'fine') return finish();
    let scene = D.scenes[sceneId];
    while (scene.inv && !st.opt.extra) {
      sceneId = scene.next;
      if (sceneId === 'fine') return finish();
      scene = D.scenes[sceneId];
      index = 0;
    }
    // le righe non testuali (oggetti, cambi di sfondo) si applicano e si saltano
    while (index < scene.lines.length && !isText(scene.lines[index])) {
      const line = scene.lines[index];
      if (line.item) gain(line.item);
      index++;
    }
    if (index >= scene.lines.length) {
      if (scene.choice) return showChoice(sceneId);
      return go(scene.next, 0, push);
    }
    if (push && st.pos) {
      st.trail.push(st.pos);
      if (st.trail.length > 80) st.trail.shift();
    }
    st.pos = { s: sceneId, i: index };
    st.seen[sceneId] = 1;
    render(push);
    save();
  }

  function render(record) {
    const { s, i } = st.pos;
    const scene = D.scenes[s];
    const line = scene.lines[i];
    const who = Array.isArray(line) ? line[0] : null;
    const text = Array.isArray(line) ? line[1] : line;
    $('#choices').hidden = true;
    $('#box').hidden = false;
    stage(scene, i);
    const chapter = D.chapters[scene.ch];
    $('#where').textContent = `${chapter[3]} · ${chapter[0]}`;
    const badge = $('#badge');
    badge.textContent = scene.inv ? '✒️ Pagina inventata' : '📖 Dal romanzo (resa libera)';
    badge.classList.toggle('inv', !!scene.inv);
    $('#game').classList.toggle('invented', !!scene.inv);
    $('#progress').style.width = `${Math.round(((scene.ch + (i + 1) / (scene.lines.length + 1)) / D.chapters.length) * 100)}%`;

    const name = $('#name');
    name.textContent = who ? D.people[who][0] : '';
    name.style.color = who ? D.people[who][1] : '';
    $('#text').classList.toggle('narr', !who);
    if (who) st.people[who] = 1;
    if (record) {
      st.log.push([who, text, scene.inv ? 1 : 0]);
      if (st.log.length > 120) st.log.shift();
    }
    $('#back').disabled = !st.trail.length;
    type(text);
  }

  function type(text) {
    stopTyping();
    clearTimeout(autoTimer);
    const out = $('#text');
    $('#sr').textContent = `${$('#name').textContent} ${text}`;
        if (reduced || st.opt.speed === 0) { out.textContent = text; return scheduleAuto(text); }
    let n = 0;
    out.textContent = '';
    const step = () => {
      n += st.opt.speed === 3 ? 4 : 1;
      out.textContent = text.slice(0, n);
      if (n >= text.length) { stopTyping(); scheduleAuto(text); }
    };
    typing = { id: setInterval(step, st.opt.speed === 1 ? 38 : 18), text };
  }

  function stopTyping() {
    if (typing) { clearInterval(typing.id); typing = null; }
  }

  function scheduleAuto(text) {
    clearTimeout(autoTimer);
    if (auto && !$('#dlg').open) autoTimer = setTimeout(advance, 1600 + text.length * 45);
  }

  function advance() {
    if (!st.pos || !$('#choices').hidden || $('#game').hidden) return;
    if (typing) {
      $('#text').textContent = typing.text;
      const t = typing.text;
      stopTyping();
      return scheduleAuto(t);
    }
    go(st.pos.s, st.pos.i + 1);
  }

  function back() {
    const prev = st.trail.pop();
    if (!prev) return;
    setAuto(false);
    st.pos = prev;
    st.log.pop();
    render(false);
    save();
  }

  function showChoice(sceneId) {
    const { choice } = D.scenes[sceneId];
    stopTyping();
    clearTimeout(autoTimer);
    st.pos = { s: sceneId, i: D.scenes[sceneId].lines.length };
    st.seen[sceneId] = 1;
    save();
    stage(D.scenes[sceneId], D.scenes[sceneId].lines.length);
    const box = $('#choices');
    const opts = choice.o.filter(([, to]) => st.opt.extra || !D.scenes[to]?.inv);
    box.replaceChildren(
      el('p', { class: 'q' }, choice.q),
      ...opts.map(([label, to]) => el('button', {
        type: 'button',
        class: D.scenes[to]?.inv ? 'opt inv' : 'opt',
        onclick: () => {
          if (choice.note) st.notes.push([choice.q, label, choice.note]);
          st.trail.push({ s: sceneId, i: lastTextIndex(sceneId) });
          st.log.push([null, `▸ ${label}`, 0]);
          box.hidden = true;
          if (choice.note) toast(choice.note);
          go(to, 0, false);
        }
      }, label))
    );
    $('#box').hidden = true;
    box.hidden = false;
    box.querySelector('button')?.focus();
  }

  function lastTextIndex(sceneId) {
    const lines = D.scenes[sceneId].lines;
    for (let i = lines.length - 1; i >= 0; i--) if (isText(lines[i])) return i;
    return 0;
  }

  function gain(id) {
    if (st.items[id]) return;
    st.items[id] = 1;
    toast(`Nel dossier: ${D.items[id][0]}`, `${A}items/${id}.webp`);
  }

  let toastTimer;
  function toast(text, img) {
    const t = $('#toast');
    t.replaceChildren(...(img ? [el('img', { src: img, alt: '' })] : []), el('span', {}, text));
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), 4200);
  }

  function setAuto(on) {
    auto = on;
    $('#auto').setAttribute('aria-pressed', String(on));
    clearTimeout(autoTimer);
    if (on && !typing) scheduleAuto($('#text').textContent);
  }

  /* ───── titolo ───── */

  function title() {
    setAuto(false);
    stopTyping();
    $('#game').hidden = true;
    $('#title').hidden = false;
    $('#continue').hidden = !st.pos;
  }

  function play(sceneId, index = 0, fromSave = false) {
    $('#title').hidden = true;
    $('#game').hidden = false;
    if (!fromSave) {
      st.trail = [];
      st.pos = null;
      return go(sceneId, index);
    }
    const scene = D.scenes[st.pos.s];
    if (st.pos.i >= scene.lines.length && scene.choice) return showChoice(st.pos.s);
    render(false);
  }

  function finish() {
    st.pos = null;
    st.trail = [];
    save();
    title();
    openPanel('fine');
  }

  /* ───── pannelli ───── */

  const panels = {
    capitoli: ['Capitoli', () => el('ol', { class: 'chapters' }, ...D.chapters.map(([name, sub, first, book]) =>
      el('li', {}, el('button', { type: 'button', onclick: () => { closePanel(); play(first); } },
        el('small', {}, book + (st.seen[first] ? ' · letto' : '')), el('strong', {}, name), el('span', {}, sub)))))],

    personaggi: ['Personaggi', (all) => {
      const ids = Object.keys(D.people).filter((id) => all || st.people[id]);
      return el('div', {},
        el('div', { class: 'tree', role: 'img', 'aria-label': 'Albero della famiglia Karamazov' },
          el('div', { class: 'node' }, 'Fëdor Pavlovič'),
          el('div', { class: 'branches' },
            el('div', {}, el('small', {}, 'da Adelaida Ivanovna'), el('div', { class: 'node' }, 'Dmitrij')),
            el('div', {}, el('small', {}, 'da Sof’ja Ivanovna'), el('div', { class: 'node' }, 'Ivan'), el('div', { class: 'node' }, 'Aleksej')),
            el('div', {}, el('small', {}, 'da Lizaveta (voce di città)'), el('div', { class: 'node dashed' }, 'Smerdjakov')))),
        el('p', { class: 'hint' }, 'Dmitrij è fidanzato con Katerina, che Ivan ama. Dmitrij e il padre si contendono Grušen’ka. Alëša è legato a Lise.'),
        ids.length < Object.keys(D.people).length
          ? el('p', {}, el('button', { type: 'button', class: 'link', onclick: () => openPanel('personaggi', true) }, 'Mostra tutti (può anticipare la trama)'))
          : null,
        el('ul', { class: 'cards' }, ...ids.map((id) => el('li', {},
          el('img', { src: `${A}chars/${id}.webp`, alt: '', loading: 'lazy', width: '96', height: '120' }),
          el('div', {}, el('strong', { style: `color:${D.people[id][1]}` }, D.people[id][0]), el('p', {}, D.people[id][2]))))));
    }],

    dossier: ['Dossier e taccuino', () => {
      const ids = Object.keys(st.items);
      return el('div', {},
        el('h3', {}, `Oggetti e indizi (${ids.length}/${Object.keys(D.items).length})`),
        ids.length ? el('ul', { class: 'cards' }, ...ids.map((id) => {
          const [name, what, trial] = D.items[id];
          return el('li', {},
            el('img', { src: `${A}items/${id}.webp`, alt: '', loading: 'lazy', width: '96', height: '96' }),
            el('div', {}, el('strong', {}, name), el('p', {}, what),
              trial ? el('details', {}, el('summary', {}, 'Al processo (anticipazioni)'), el('p', {}, trial)) : null));
        })) : el('p', { class: 'hint' }, 'Il dossier si riempie leggendo.'),
        el('h3', {}, 'Il tuo taccuino'),
        st.notes.length ? el('ul', { class: 'plain' }, ...st.notes.map(([q, a, note]) => el('li', {}, el('em', {}, q), el('br'), `Hai scelto: ${a}`, el('br'), el('small', {}, note))))
          : el('p', { class: 'hint' }, 'Qui restano le tue risposte alle domande del libro.'));
    }],

    libro: ['Il libro', () => {
      const facts = [
        ['Autore', 'Fëdor Michajlovič Dostoevskij (1821–1881).'],
        ['Pubblicazione', 'A puntate su «Russkij vestnik» (Il messaggero russo) da gennaio 1879 a novembre 1880; poi in volume. È l’ultimo romanzo dell’autore, che morì pochi mesi dopo.'],
        ['Struttura', 'Quattro parti, dodici libri e un epilogo.'],
        ['Il seguito', 'Nella premessa il narratore annuncia un secondo romanzo su Alëša, ambientato tredici anni dopo. Non fu mai scritto.'],
        ['Biografia e romanzo', 'Nel 1878 Dostoevskij perse il figlio Alëša, di quasi tre anni, e visitò il monastero di Optina Pustyn’ con Vladimir Solov’ëv. Quel monastero e i suoi starcy sono considerati un modello per Zosima.'],
        ['«Tutto è permesso»', 'Nel romanzo l’idea è riferita e ripresa più volte (Miusov, Dmitrij, Rakitin, Smerdjakov). La formula «Se Dio non esiste, tutto è permesso» è la sintesi diventata proverbiale.'],
        ['Su questa pagina', 'Testi scritti per questa pagina: riassumono e rendono liberamente il romanzo, non citano traduzioni pubblicate. Sono inevitabilmente una scelta: mancano molti episodi. Le pagine «✒️ inventate» non sono di Dostoevskij.']
      ];
      return el('dl', {}, ...facts.flatMap(([t, d]) => [el('dt', {}, t), el('dd', {}, d)]));
    }],

    quiz: ['Quanto ricordi?', () => {
      let score = 0;
      let done = 0;
      const total = el('p', { class: 'score', role: 'status' });
      return el('div', {}, el('p', { class: 'hint' }, 'Contiene anticipazioni sul finale.'), ...D.quiz.map(([q, answers, right, why], n) => {
        const out = el('p', { class: 'why', role: 'status' });
        const buttons = answers.map((a, i) => el('button', { type: 'button', class: 'opt small' }, a));
        buttons.forEach((b, i) => b.addEventListener('click', () => {
          buttons.forEach((x, j) => { x.disabled = true; if (j === right) x.classList.add('right'); });
          if (i !== right) b.classList.add('wrong'); else score++;
          done++;
          out.textContent = (i === right ? 'Giusto. ' : 'No. ') + why;
          if (done === D.quiz.length) total.textContent = `Risultato: ${score} su ${D.quiz.length}.`;
        }));
        return el('fieldset', {}, el('legend', {}, `${n + 1}. ${q}`), ...buttons, out);
      }), total);
    }],

    registro: ['Registro', () => st.log.length
      ? el('ul', { class: 'plain log' }, ...st.log.map(([who, text, inv]) => el('li', { class: inv ? 'inv' : '' }, who ? el('strong', { style: `color:${D.people[who][1]}` }, `${D.people[who][0]}: `) : null, text)))
      : el('p', { class: 'hint' }, 'Ancora nulla.')],

    opzioni: ['Impostazioni', () => {
      const select = (label, key, choices) => {
        const s = el('select', { onchange: (e) => { st.opt[key] = Number(e.target.value); applyOpt(); save(); } },
          ...choices.map(([v, t]) => el('option', { value: String(v) }, t)));
        s.value = String(st.opt[key]);
        return el('label', { class: 'row' }, el('span', {}, label), s);
      };
      const extra = el('input', { type: 'checkbox', onchange: (e) => { st.opt.extra = e.target.checked; save(); } });
      extra.checked = st.opt.extra;
      return el('div', {},
        select('Velocità del testo', 'speed', [[0, 'Immediato'], [1, 'Lento'], [2, 'Normale'], [3, 'Veloce']]),
        select('Dimensione del testo', 'size', [[0, 'Piccolo'], [1, 'Medio'], [2, 'Grande']]),
        el('label', { class: 'row' }, el('span', {}, 'Mostra le pagine inventate ✒️'), extra),
        el('p', { class: 'hint' }, 'Tastiera: Spazio o Invio avanza, ← torna indietro, A lettura automatica, R registro.'),
        el('p', {}, el('button', { type: 'button', class: 'link', onclick: () => {
          if (!confirm('Cancellare segnalibro, dossier e taccuino?')) return;
          const opt = st.opt;
          st = { ...fresh(), opt };
          save();
          closePanel();
          title();
        } }, 'Cancella i progressi')));
    }],

    fine: ['Fine', () => el('div', {},
      el('p', {}, 'Hai chiuso il libro. Il romanzo vero è molto più grande di questa pagina: vale la pena leggerlo.'),
      el('p', {}, el('button', { type: 'button', class: 'opt', onclick: () => openPanel('quiz') }, 'Prova il quiz')),
      el('p', {}, el('button', { type: 'button', class: 'opt', onclick: () => openPanel('dossier') }, 'Rivedi dossier e taccuino')))]
  };

  function openPanel(name, arg) {
    const [heading, build] = panels[name];
    clearTimeout(autoTimer);
    $('#dlg-title').textContent = heading;
    $('#dlg-body').replaceChildren(build(arg));
    const dlg = $('#dlg');
    if (!dlg.open) dlg.showModal();
    $('#dlg-body').scrollTop = name === 'registro' ? 1e6 : 0;
  }
  const closePanel = () => $('#dlg').close();

  function applyOpt() {
    document.documentElement.style.setProperty('--ts', ['0.92rem', '1.04rem', '1.22rem'][st.opt.size]);
  }

  /* ───── eventi ───── */

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-panel]');
    if (b) openPanel(b.dataset.panel);
  });
  $('#start').addEventListener('click', () => { st.log = []; play('p1'); });
  $('#continue').addEventListener('click', () => play(st.pos.s, st.pos.i, true));
  $('#box').addEventListener('click', advance);
  $('#scene').addEventListener('click', advance);
  $('#back').addEventListener('click', back);
  $('#auto').addEventListener('click', () => setAuto(!auto));
  $('#home').addEventListener('click', title);
  $('#dlg-close').addEventListener('click', closePanel);
  $('#dlg').addEventListener('close', () => { if (auto && !typing) scheduleAuto($('#text').textContent); });
  document.addEventListener('keydown', (e) => {
    if ($('#dlg').open || $('#game').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    const onControl = e.target.closest('button, a, select, input');
    if ((e.key === ' ' || e.key === 'Enter') && !onControl) { e.preventDefault(); advance(); }
    else if (e.key === 'ArrowRight') advance();
    else if (e.key === 'ArrowLeft') back();
    else if (e.key.toLowerCase() === 'a') setAuto(!auto);
    else if (e.key.toLowerCase() === 'r') openPanel('registro');
  });

  applyOpt();
  title();
})();

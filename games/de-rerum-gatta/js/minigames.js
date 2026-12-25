/* De Rerum Gatta — minigiochi. Ognuno è un mini-gioco reale e giocabile.
   API: Minigames.run(id, container, onWin, onLose) */
'use strict';

const Minigames = (() => {
  let current = null;

  const DEFS = {
    petali, lira, forme, crescita, media, pendolo, mele, orbita, prisma, calamita,
    scatola, crivello, scommessa, stati, vasca, farfalla, collina, viaggio,
    incompletezza, macchina,
  };

  function run(id, el, onWin, onLose) {
    destroy();
    const def = DEFS[id];
    if (!def) return;
    current = def(el, () => { destroy(); onWin(); }, () => { destroy(); onLose(); });
  }

  function destroy() {
    if (current && current.destroy) { try { current.destroy(); } catch (e) {} }
    current = null;
  }

  /* ---------- utility ---------- */
  function mk(tag, cls, parent) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (parent) parent.appendChild(n);
    return n;
  }
  function shake(el) {
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
  }
  function fmt(x, digits = 0) {
    return x.toLocaleString(I18n.lang === 'en' ? 'en-GB' : 'it-IT', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
  }

  /* ================================================================
     1. I PETALI DI FIBONACCI — tocca i petali in ordine di sequenza
     ================================================================ */
  function petali(el, win, lose) {
    const seq = [1, 1, 2, 3, 5, 8, 13, 21];
    const shuffled = [...seq].sort(() => Math.random() - 0.5);
    let idx = 0;
    const box = mk('div', 'mg-box', el);
    mk('div', 'mg-hint', box).textContent = I18n.L('Tocca i petali uno dopo l\'altro, in ordine di sequenza.', 'Tap the petals one after another, in sequence order.');
    const need = mk('div', 'mg-need', box);
    const garden = mk('div', 'mg-petals', box);
    const tips = mk('div', 'mg-tips', box);
    const ref = mk('div', 'mg-ref', box);
    ref.textContent = I18n.L('Sequenza: 1 · 1 · 2 · 3 · 5 · 8 · 13 · 21', 'Sequence: 1 · 1 · 2 · 3 · 5 · 8 · 13 · 21');

    function renderNeed() {
      need.textContent = idx < seq.length
        ? I18n.L(`Ora tocca il petalo con il numero: ${seq[idx]}`, `Now tap the petal with the number: ${seq[idx]}`)
        : I18n.L('Completato!', 'Completed!');
    }
    renderNeed();

    shuffled.forEach((n, i) => {
      const p = mk('button', 'petal', garden);
      p.textContent = n;
      const angle = (i / shuffled.length) * 360;
      p.style.setProperty('--rot', angle + 'deg');
      p.addEventListener('click', () => {
        AudioSys.click();
        if (n === seq[idx]) {
          p.classList.add('ok');
          p.disabled = true;
          idx++;
          renderNeed();
          if (idx >= 3) {
            tips.textContent = seq[idx - 1] + ' = ' + seq[idx - 3] + ' + ' + seq[idx - 2] + I18n.L('. Ogni petalo ricorda i due che lo precedono.', '. Each petal remembers the two before it.');
          } else if (idx === 2) {
            tips.textContent = I18n.L('1 + 1 = 2. La sequenza è cominciata.', '1 + 1 = 2. The sequence has begun.');
          } else {
            tips.textContent = I18n.L('La sequenza comincia con due uno: 1, 1, 2, 3, 5…', 'The sequence starts with two ones: 1, 1, 2, 3, 5…');
          }
          if (idx === seq.length) {
            tips.textContent = I18n.L('21 = 13 + 8. Il girasole ha imparato a contare.', '21 = 13 + 8. The sunflower has learned to count.');
            AudioSys.chime();
            setTimeout(win, 450);
          }
        } else {
          AudioSys.wrong();
          shake(p);
          tips.textContent = I18n.L('No: il prossimo petalo è ', 'No: the next petal is ') + seq[idx] + I18n.L('. Riprova.', '. Try again.');
        }
      });
    });
    return { destroy() { box.remove(); } };
  }

  /* ================================================================
     2. LA LIRA DEL GATTO — rapporti musicali di Pitagora
     ================================================================ */
  function lira(el, win, lose) {
    // stringhe con rapporto di frequenza: base * ratio
    const strings = [
      { ratio: 2,   name: I18n.L('Ottava (2:1)', 'Octave (2:1)'),   label: I18n.L('corda corta', 'short string') },
      { ratio: 1.5, name: I18n.L('Quinta (3:2)', 'Fifth (3:2)'),   label: I18n.L('corda media', 'medium string') },
      { ratio: 4/3, name: I18n.L('Quarta (4:3)', 'Fourth (4:3)'),   label: I18n.L('corda lunga', 'long string') },
      { ratio: 1,   name: I18n.L('Fondamentale (1:1)', 'Fundamental (1:1)'), label: I18n.L('corda lunghissima', 'very long string') },
    ];
    const base = 220;
    let round = 0;
    const targets = [
      { text: I18n.L('Trova la corda che suona un\'OTTava (il doppio della nota base)', 'Find the string that sounds an OCTAVE (twice the base note)'), ratio: 2, hint: I18n.L('OTTava = 2:1', 'OCTAVE = 2:1') },
      { text: I18n.L('Trova la corda che suona una QUINTA (tre mezzi della base)', 'Find the string that sounds a FIFTH (three halves of the base)'), ratio: 1.5, hint: I18n.L('QUINTA = 3:2', 'FIFTH = 3:2') },
      { text: I18n.L('Trova la corda che suona una QUARTA (quattro terzi della base)', 'Find the string that sounds a FOURTH (four thirds of the base)'), ratio: 4/3, hint: I18n.L('QUARTA = 4:3', 'FOURTH = 4:3') },
    ];

    const box = mk('div', 'mg-box', el);
    const task = mk('div', 'mg-hint', box); task.textContent = targets[0].text;
    const hint = mk('div', 'mg-sub2', box); hint.textContent = targets[0].hint;
    mk('div', 'mg-sub2', box).textContent = I18n.L('Tocca una corda per ascoltarla: poi scegli quella giusta.', 'Tap a string to hear it, then choose the right one.');
    const stage = mk('div', 'mg-stage', box);
    const prog = mk('div', 'mg-tips', box);

    function nextRound() {
      round++;
      if (round >= targets.length) { AudioSys.chime(); setTimeout(win, 300); return; }
      task.textContent = targets[round].text;
      hint.textContent = targets[round].hint;
      prog.textContent = I18n.L('Rapporti trovati: ', 'Ratios found: ') + round + ' / 3';
    }

    strings.forEach((s, i) => {
      const st = mk('button', 'mg-string', stage);
      st.style.height = (30 + i * 22) + 'px';
      st.innerHTML = '<span class="str-note">♪</span><span class="str-name">' + s.label + '</span>';
      st.addEventListener('click', () => {
        AudioSys.tone(base * s.ratio, 0.9, 'triangle', 0.14);
        if (s.ratio === targets[round].ratio) {
          st.classList.add('ok'); st.disabled = true;
          AudioSys.meow();
          setTimeout(nextRound, 600);
        } else {
          st.classList.add('try');
          setTimeout(() => st.classList.remove('try'), 300);
        }
      });
    });
    prog.textContent = I18n.L('Rapporti trovati: 0 / 3', 'Ratios found: 0 / 3');
    return { destroy() { box.remove(); } };
  }

  /* ================================================================
     3. IL GIARDINO GEOMETRICO (Euclide) — riconosci le figure
     ================================================================ */
  function forme(el, win, lose) {
    const rounds = [
      {
        q: I18n.L('Quale figura è un triangolo EQUILATERO (tutti i lati uguali)?', 'Which shape is an EQUILATERAL triangle (all sides equal)?'),
        shapes: ['scaleno', 'equilatero', 'isoscele'], correct: 'equilatero',
      },
      {
        q: I18n.L('Quale triangolo è RETTANGOLO (ha un angolo di 90°)?', 'Which triangle is RIGHT-ANGLED (has a 90° angle)?'),
        shapes: ['acutangolo', 'rettangolo', 'ottusangolo'], correct: 'rettangolo',
      },
      {
        q: I18n.L('Quale figura ha tutti i punti a uguale distanza dal centro?', 'Which shape has all points the same distance from the centre?'),
        shapes: ['quadrato', 'cerchio', 'triangolo'], correct: 'cerchio',
      },
    ];
    let round = 0;
    let done = false;
    // Fisher–Yates: la figura corretta può finire in qualunque posizione.
    function shuffle(a) {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }
    rounds.forEach(r => { r.shapes = shuffle([...r.shapes]); });

    const box = mk('div', 'mg-box', el);
    const qEl = mk('div', 'mg-hint', box); qEl.textContent = rounds[0].q;
    const canvas = mk('canvas', 'mg-canvas', box);
    canvas.width = 300; canvas.height = 130;
    const ctx = canvas.getContext('2d');
    const opts = mk('div', 'mg-grid three', box);
    const prog = mk('div', 'mg-tips', box);

    function finish() {
      if (done) return;
      done = true;
      AudioSys.chime();
      setTimeout(win, 450);
    }

    function drawShape(kind, x, y, label) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#eef4ec';
      ctx.strokeStyle = '#5f7d5c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      if (kind === 'equilatero') {
        ctx.moveTo(0, -34); ctx.lineTo(30, 26); ctx.lineTo(-30, 26); ctx.closePath();
      } else if (kind === 'isoscele') {
        ctx.moveTo(0, -38); ctx.lineTo(26, 28); ctx.lineTo(-26, 28); ctx.closePath();
      } else if (kind === 'scaleno') {
        ctx.moveTo(-30, 24); ctx.lineTo(24, -28); ctx.lineTo(32, 24); ctx.closePath();
      } else if (kind === 'rettangolo') {
        ctx.moveTo(-28, 26); ctx.lineTo(20, -30); ctx.lineTo(34, 22); ctx.closePath();
        // segno dell'angolo retto
        ctx.strokeStyle = '#b05268';
        ctx.beginPath(); ctx.moveTo(18, -18); ctx.lineTo(32, -6); ctx.lineTo(20, 10); ctx.stroke();
      } else if (kind === 'acutangolo') {
        ctx.moveTo(-26, 26); ctx.lineTo(0, -34); ctx.lineTo(30, 26); ctx.closePath();
      } else if (kind === 'ottusangolo') {
        ctx.moveTo(-32, 26); ctx.lineTo(-2, -20); ctx.lineTo(26, 26); ctx.closePath();
      } else if (kind === 'quadrato') {
        ctx.rect(-26, -26, 52, 52);
      } else if (kind === 'cerchio') {
        ctx.arc(0, 0, 32, 0, Math.PI * 2);
      } else if (kind === 'triangolo') {
        ctx.moveTo(0, -32); ctx.lineTo(28, 26); ctx.lineTo(-28, 26); ctx.closePath();
      }
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b05268'; ctx.font = 'bold 13px Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(label, 0, 40);
      ctx.restore();
    }

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const labels = ['A', 'B', 'C'];
      rounds[round].shapes.forEach((k, i) => drawShape(k, 50 + i * 100, 55, labels[i]));
    }

    function renderOpts() {
      draw();
      opts.innerHTML = '';
      rounds[round].shapes.forEach((k, i) => {
        const b = mk('button', 'mg-btn', opts);
        b.textContent = ['A', 'B', 'C'][i];
        b.addEventListener('click', () => {
          if (done) return;
          if (k === rounds[round].correct) {
            b.classList.add('correct');
            AudioSys.meow();
            round++;
            prog.textContent = I18n.L('Figure riconosciute: ', 'Shapes recognised: ') + round + ' / 3';
            if (round >= rounds.length) { finish(); return; }
            qEl.textContent = rounds[round].q;
            renderOpts();
          } else {
            AudioSys.wrong(); shake(b);
            prog.textContent = I18n.L('No: osserva bene le proprietà. Riprova.', 'No: look closely at the properties. Try again.');
          }
        });
      });
    }
    renderOpts();
    prog.textContent = I18n.L('Figure riconosciute: 0 / 3', 'Shapes recognised: 0 / 3');
    return { destroy() { box.remove(); } };
  }

  /* ================================================================
     4. LA CRESCITA DELLA VIOLETTA (Leibniz) — derivate e integrali
     ================================================================ */
  function crescita(el, win, lose) {
    const rounds = [
      {
        q: I18n.L('🌱 Una violetta cresce 3 cm al giorno per 5 giorni. Quanto è alta in totale?', '🌱 A violet grows 3 cm a day for 5 days. How tall is it in total?'),
        opts: ['8 cm', '15 cm', '35 cm'], correct: 1,
        expl: I18n.L('Integrale = somma delle crescite: 3×5 = 15 cm.', 'Integral = sum of the growths: 3×5 = 15 cm.'),
      },
      {
        q: I18n.L('🌱 Cresce 2 cm/giorno per 3 giorni, poi 4 cm per 1 giorno. Totale?', '🌱 It grows 2 cm/day for 3 days, then 4 cm for 1 day. Total?'),
        opts: ['9 cm', '10 cm', '24 cm'], correct: 1,
        expl: I18n.L('Somma: 2×3 + 4×1 = 10 cm.', 'Sum: 2×3 + 4×1 = 10 cm.'),
      },
      {
        q: I18n.L('🌱 Velocità di crescita: 1, 2, 4, 8 cm/giorno nei quattro giorni. Totale?', '🌱 Growth speeds: 1, 2, 4, 8 cm/day over the four days. Total?'),
        opts: ['15 cm', '8 cm', '24 cm'], correct: 0,
        expl: I18n.L('Somma delle velocità (integrale): 1+2+4+8 = 15 cm.', 'Sum of the speeds (integral): 1+2+4+8 = 15 cm.'),
      },
    ];
    let round = 0;
    let done = false;
    const box = mk('div', 'mg-box', el);
    const qEl = mk('div', 'mg-hint', box); qEl.textContent = rounds[0].q;
    const opts = mk('div', 'mg-grid three', box);
    const prog = mk('div', 'mg-tips', box);
    const expl = mk('div', 'mg-sub2', box);

    function finish() {
      if (done) return;
      done = true;
      AudioSys.chime();
      setTimeout(win, 500);
    }

    function render() {
      opts.innerHTML = '';
      rounds[round].opts.forEach((o, i) => {
        const b = mk('button', 'mg-btn', opts);
        b.textContent = o;
        b.addEventListener('click', () => {
          if (done) return;
          if (i === rounds[round].correct) {
            b.classList.add('correct');
            AudioSys.meow();
            expl.textContent = rounds[round].expl;
            round++;
            prog.textContent = I18n.L('Crescite sommate: ', 'Growths added: ') + round + ' / 3';
            if (round >= rounds.length) { finish(); return; }
            qEl.textContent = rounds[round].q;
            render();
          } else {
            AudioSys.wrong(); shake(b);
            expl.textContent = I18n.L('Suggerimento: somma le crescite di ogni giorno (è l\'integrale!).', 'Hint: add up each day\'s growth (that\'s the integral!).');
          }
        });
      });
    }
    render();
    prog.textContent = I18n.L('Crescite sommate: 0 / 3', 'Growths added: 0 / 3');
    return { destroy() { box.remove(); } };
  }

  /* ================================================================
     5. L'ORBITA DI KEPLERO — lancia la palla di lana in orbita
     ================================================================ */
  function orbita(el, win, lose) {
    const W = 320, H = 320;
    const cx = W / 2, cy = H / 2;
    const GM = 62000;              // px³/s²
    const R_STAR = 16;
    const START_X = cx + 130, START_Y = cy;
    const vCirc = Math.sqrt(GM / 130); // ≈ 21.8 px/s
    const box = mk('div', 'mg-box', el);
    mk('div', 'mg-hint', box).textContent = I18n.L('Trascina dal cerchietto per dare la spinta alla palla di lana: la velocità per un\'orbita circolare è ≈ ', 'Drag from the little circle to give the ball of yarn a push: the speed for a circular orbit is ≈ ') + vCirc.toFixed(1) + I18n.L(' px/s. Completa un giro!', ' px/s. Complete one lap!');
    const canvas = mk('canvas', 'mg-canvas', box);
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const prog = mk('div', 'mg-tips', box);

    let state = 'aim'; // aim | fly | win | lost
    let ball = { x: START_X, y: START_Y, vx: 0, vy: 0 };
    let drag = null;    // {sx, sy, ex, ey}
    let trail = [];
    let angleAcc = 0, prevAngle = null;
    let raf = null, alive = true;
    let lastT = performance.now();

    function draw() {
      ctx.clearRect(0, 0, W, H);
      // stella
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, R_STAR * 2.2);
      grad.addColorStop(0, '#ffe9a8'); grad.addColorStop(1, '#d4a853');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(cx, cy, R_STAR * 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a87d2c';
      ctx.beginPath(); ctx.arc(cx, cy, R_STAR, 0, Math.PI * 2); ctx.fill();
      // orbita circolare di riferimento (traiettoria ideale)
      ctx.strokeStyle = 'rgba(212,168,83,.35)'; ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.arc(cx, cy, 130, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      // trail
      trail.forEach((p, i) => {
        ctx.fillStyle = 'rgba(157,184,155,' + (i / trail.length * 0.5 + 0.1) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2); ctx.fill();
      });
      // palla di lana
      ctx.fillStyle = '#b8a7d8';
      ctx.beginPath(); ctx.arc(ball.x, ball.y, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7b5ea7'; ctx.lineWidth = 2;
      ctx.stroke();
      // freccia di lancio
      if (state === 'aim' && drag) {
        const dx = drag.ex - drag.sx, dy = drag.ey - drag.sy;
        ctx.strokeStyle = '#b05268'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(ball.x + dx, ball.y + dy); ctx.stroke();
        const sp = Math.hypot(dx, dy) * 1.6;
        ctx.fillStyle = '#b05268'; ctx.font = 'bold 12px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(sp.toFixed(0) + ' px/s', ball.x + dx / 2, ball.y + dy / 2 - 10);
      }
    }

    function physics(dt) {
      const dx = cx - ball.x, dy = cy - ball.y;
      const r = Math.hypot(dx, dy);
      if (r < R_STAR + 6) { endGame(false, I18n.L('💥 La palla è caduta nella stella!', '💥 The ball fell into the star!')); return; }
      if (r > W) { endGame(false, I18n.L('🚀 La palla è fuggita nello spazio! Troppo veloce.', '🚀 The ball escaped into space! Too fast.')); return; }
      const a = GM / (r * r);
      ball.vx += (dx / r) * a * dt;
      ball.vy += (dy / r) * a * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      trail.push({ x: ball.x, y: ball.y });
      if (trail.length > 400) trail.shift();
      // accumula l'angolo percorso
      const ang = Math.atan2(ball.y - cy, ball.x - cx);
      if (prevAngle !== null) {
        let d = ang - prevAngle;
        if (d > Math.PI) d -= 2 * Math.PI;
        if (d < -Math.PI) d += 2 * Math.PI;
        angleAcc += Math.abs(d);
      }
      prevAngle = ang;
      const sp = Math.hypot(ball.vx, ball.vy);
      if (angleAcc >= Math.PI * 2) { endGame(true, I18n.L('🪐 ORBITA COMPLETATA! La gravità è un abbraccio.', '🪐 ORBIT COMPLETE! Gravity is a hug.')); return; }
      prog.textContent = I18n.L('Velocità: ', 'Speed: ') + sp.toFixed(0) + I18n.L(' px/s · giro: ', ' px/s · lap: ') + Math.min(100, (angleAcc / (Math.PI * 2) * 100)).toFixed(0) + '%' +
        (sp < vCirc * 0.7 ? I18n.L(' — troppo lenta: cadrà!', ' — too slow: it will fall!') : sp > vCirc * 1.7 ? I18n.L(' — troppo veloce: fuggirà!', ' — too fast: it will escape!') : I18n.L(' — ben calibrata', ' — well calibrated'));
    }

    function endGame(ok, msg) {
      if (state !== 'fly') return;
      state = ok ? 'win' : 'lost';
      cancelAnimationFrame(raf);
      prog.textContent = msg;
      if (ok) { AudioSys.chime(); setTimeout(win, 500); }
      else {
        AudioSys.wrong();
        const retry = mk('button', 'btn primary small', box);
        retry.textContent = I18n.L('🔄 Riprova il lancio', '🔄 Try the launch again');
        retry.addEventListener('click', () => { box.remove(); orbita(el, win, lose); });
      }
    }

    function loop(t) {
      if (!alive) return;
      const dt = Math.min(0.05, (t - lastT) / 1000);
      lastT = t;
      if (state === 'fly') physics(dt);
      draw();
      raf = requestAnimationFrame(loop);
    }

    function pt(e) {
      const r = canvas.getBoundingClientRect();
      return { x: (e.touches ? e.touches[0].clientX : e.clientX) - r.left, y: (e.touches ? e.touches[0].clientY : e.clientY) - r.top };
    }
    function down(e) {
      e.preventDefault();
      if (state !== 'aim') return;
      drag = { sx: pt(e).x, sy: pt(e).y, ex: pt(e).x, ey: pt(e).y };
    }
    function move(e) {
      e.preventDefault();
      if (state !== 'aim' || !drag) return;
      drag.ex = pt(e).x; drag.ey = pt(e).y;
    }
    function up(e) {
      e.preventDefault();
      if (state !== 'aim' || !drag) return;
      const dx = drag.ex - drag.sx, dy = drag.ey - drag.sy;
      ball.vx = dx * 1.6; ball.vy = dy * 1.6;
      state = 'fly';
      drag = null;
      AudioSys.click();
    }
    canvas.addEventListener('touchstart', down, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    canvas.addEventListener('touchend', up, { passive: false });
    canvas.addEventListener('mousedown', down);
    canvas.addEventListener('mousemove', move);
    canvas.addEventListener('mouseup', up);

    prog.textContent = I18n.L('Trascina per lanciare. Velocità circolare: ', 'Drag to launch. Circular speed: ') + vCirc.toFixed(1) + ' px/s';
    lastT = performance.now();
    raf = requestAnimationFrame(loop);
    return { destroy() { alive = false; cancelAnimationFrame(raf); box.remove(); } };
  }

  /* ================================================================
     6. IL PRISMA ARCOBALENO (Maxwell) — ordina i colori
     ================================================================ */
  function prisma(el, win, lose) {
    const order = ['rosso', 'arancione', 'giallo', 'verde', 'azzurro', 'indaco', 'violetto'];
    const colors = {
      rosso: '#e05b4d', arancione: '#f0913c', giallo: '#ecc53b', verde: '#6b9e5e',
      azzurro: '#5aa7c9', indaco: '#5b6bb5', violetto: '#8b5aa8',
    };
    const colorLabels = {
      rosso: I18n.L('rosso', 'red'), arancione: I18n.L('arancione', 'orange'),
      giallo: I18n.L('giallo', 'yellow'), verde: I18n.L('verde', 'green'),
      azzurro: I18n.L('azzurro', 'light blue'), indaco: I18n.L('indaco', 'indigo'),
      violetto: I18n.L('violetto', 'violet'),
    };
    const shuffled = [...order].sort(() => Math.random() - 0.5);
    let idx = 0;

    const box = mk('div', 'mg-box', el);
    mk('div', 'mg-hint', box).textContent = I18n.L('La luce bianca si scompone nel prisma. Tocca i colori dal ROSSO (lunghezza d\'onda più lunga) al VIOLETTO (la più corta).', 'White light splits in the prism. Tap the colours from RED (longest wavelength) to VIOLET (the shortest).');
    const chips = mk('div', 'mg-chips', box);
    const prog = mk('div', 'mg-tips', box);

    shuffled.forEach(c => {
      const b = mk('button', 'chip', chips);
      b.textContent = colorLabels[c];
      b.style.background = colors[c];
      b.addEventListener('click', () => {
        if (b.classList.contains('ok')) return;
        if (c === order[idx]) {
          b.classList.add('ok');
          AudioSys.tone(440 + idx * 60, 0.15, 'sine', 0.08);
          idx++;
          prog.textContent = I18n.L('Colori ordinati: ', 'Colours sorted: ') + idx + ' / 7';
          if (idx >= order.length) { AudioSys.chime(); setTimeout(win, 450); }
        } else {
          AudioSys.wrong(); shake(b);
          prog.textContent = I18n.L('Non è il prossimo colore. Riprova: dal più "lento" (rosso) al più "veloce" (violetto).', 'That is not the next colour. Try again: from the "slowest" (red) to the "fastest" (violet).');
        }
      });
    });
    prog.textContent = I18n.L('Colori ordinati: 0 / 7', 'Colours sorted: 0 / 7');
    return { destroy() { box.remove(); } };
  }

  /* ================================================================
     7. LA SCOMMESSA DI PASCAL — probabilità
     ================================================================ */
  function scommessa(el, win, lose) {
    const rounds = [
      {
        q: I18n.L('🪙 Lanci una moneta. Qual è la probabilità di TESTA?', '🪙 You flip a coin. What is the probability of HEADS?'),
        opts: ['1/3', '1/2', '2/3'], correct: 1,
        expl: I18n.L('Casi favorevoli: 1 (testa). Casi possibili: 2. P = 1/2.', 'Favourable outcomes: 1 (heads). Possible outcomes: 2. P = 1/2.'),
      },
      {
        q: I18n.L('🎲 Lanci un dado. Qual è la probabilità di ottenere 6?', '🎲 You roll a die. What is the probability of getting 6?'),
        opts: ['1/6', '1/2', '1/3'], correct: 0,
        expl: I18n.L('Casi favorevoli: 1. Casi possibili: 6. P = 1/6.', 'Favourable outcomes: 1. Possible outcomes: 6. P = 1/6.'),
      },
      {
        q: I18n.L('🃏 Da un mazzo di 52 carte estrai un asso. Probabilità?', '🃏 You draw a card from a 52-card deck. Probability of an ace?'),
        opts: ['4/52 = 1/13', '1/52', '4/13'], correct: 0,
        expl: I18n.L('Ci sono 4 assi su 52 carte: P = 4/52 = 1/13.', 'There are 4 aces in 52 cards: P = 4/52 = 1/13.'),
      },
    ];
    let round = 0;
    let done = false;
    const box = mk('div', 'mg-box', el);
    const qEl = mk('div', 'mg-hint', box); qEl.textContent = rounds[0].q;
    const opts = mk('div', 'mg-grid three', box);
    const prog = mk('div', 'mg-tips', box);
    const expl = mk('div', 'mg-sub2', box);

    function finish() {
      if (done) return;
      done = true;
      AudioSys.chime();
      setTimeout(win, 500);
    }

    function render() {
      opts.innerHTML = '';
      rounds[round].opts.forEach((o, i) => {
        const b = mk('button', 'mg-btn', opts);
        b.textContent = o;
        b.addEventListener('click', () => {
          if (done) return;
          if (i === rounds[round].correct) {
            b.classList.add('correct');
            AudioSys.meow();
            expl.textContent = rounds[round].expl;
            round++;
            prog.textContent = I18n.L('Probabilità azzeccate: ', 'Probabilities right: ') + round + ' / 3';
            if (round >= rounds.length) { finish(); return; }
            qEl.textContent = rounds[round].q;
            render();
          } else {
            AudioSys.wrong(); shake(b);
            expl.textContent = I18n.L('Suggerimento: conta i casi favorevoli e dividi per i casi possibili.', 'Hint: count the favourable outcomes and divide by the possible outcomes.');
          }
        });
      });
    }
    render();
    prog.textContent = I18n.L('Probabilità azzeccate: 0 / 3', 'Probabilities right: 0 / 3');
    return { destroy() { box.remove(); } };
  }

  /* ================================================================
     8. IL GHIACCIOLO DI CLAUSIUS — entropia e freccia del tempo
     ================================================================ */
  function stati(el, win, lose) {
    const rounds = [
      {
        type: 'order',
        q: I18n.L('❄️ Ordina gli stati della materia per ENERGIA crescente: solido, liquido, gas.', '❄️ Order the states of matter by INCREASING energy: solid, liquid, gas.'),
        order: [I18n.L('🧊 solido', '🧊 solid'), I18n.L('💧 liquido', '💧 liquid'), I18n.L('♨️ gas', '♨️ gas')],
        correct: [I18n.L('🧊 solido', '🧊 solid'), I18n.L('💧 liquido', '💧 liquid'), I18n.L('♨️ gas', '♨️ gas')],
      },
      {
        type: 'pick',
        q: I18n.L('🔥 Quale trasformazione richiede PIÙ energia?', '🔥 Which transformation requires MORE energy?'),
        opts: [I18n.L('Fusione (ghiaccio → acqua)', 'Melting (ice → water)'), I18n.L('Evaporazione (acqua → vapore)', 'Evaporation (water → vapour)')], correct: 1,
        expl: I18n.L('L\'evaporazione richiede il calore latente maggiore: rompe del tutto i legami molecolari.', 'Evaporation requires the greater latent heat: it fully breaks the molecular bonds.'),
      },
      {
        type: 'pick',
        q: I18n.L('🍳 Quale processo è IRREVERSIBILE (l\'entropia cresce)?', '🍳 Which process is IRREVERSIBLE (entropy increases)?'),
        opts: [I18n.L('Sciogliere un cubetto di ghiaccio', 'Melting an ice cube'), I18n.L('Sbriciolare una frittata', 'Crumbling an omelette')], correct: 1,
        expl: I18n.L('Puoi ricongelare l\'acqua, ma non ricomporre la frittata: la freccia del tempo è una sola.', 'You can refreeze the water, but not un-crumble the omelette: the arrow of time points one way only.'),
      },
    ];
    let round = 0;
    let done = false;
    const box = mk('div', 'mg-box', el);
    const qEl = mk('div', 'mg-hint', box); qEl.textContent = rounds[0].q;
    const area = mk('div', 'mg-opt-area', box);
    const prog = mk('div', 'mg-tips', box);
    const expl = mk('div', 'mg-sub2', box);

    function finish() {
      if (done) return;
      done = true;
      AudioSys.chime();
      setTimeout(win, 500);
    }

    function render() {
      area.innerHTML = '';
      expl.textContent = '';
      const r = rounds[round];
      if (r.type === 'order') {
        const order = [...r.order].sort(() => Math.random() - 0.5);
        let idx = 0;
        order.forEach(o => {
          const b = mk('button', 'mg-btn', area);
          b.textContent = o;
          b.addEventListener('click', () => {
            if (done) return;
            if (o === r.correct[idx]) {
              b.classList.add('correct');
              AudioSys.tone(500 + idx * 100, 0.15, 'sine', 0.08);
              idx++;
              prog.textContent = I18n.L('Ordine: ', 'Order: ') + idx + ' / 3';
              if (idx >= 3) {
                expl.textContent = I18n.L('Solido < liquido < gas: l\'energia interna cresce, l\'ordine diminuisce.', 'Solid < liquid < gas: internal energy increases, order decreases.');
                AudioSys.meow();
                round++;
                prog.textContent = I18n.L('Sfide superate: ', 'Challenges completed: ') + round + ' / 3';
                if (round >= rounds.length) { finish(); return; }
                qEl.textContent = rounds[round].q;
                render();
              }
            } else {
              AudioSys.wrong(); shake(b);
              prog.textContent = I18n.L('No: da meno energia a più energia. Riprova.', 'No: from less energy to more energy. Try again.');
            }
          });
        });
      } else {
        r.opts.forEach((o, i) => {
          const b = mk('button', 'mg-btn', area);
          b.textContent = o;
          b.addEventListener('click', () => {
            if (done) return;
            if (i === r.correct) {
              b.classList.add('correct');
              AudioSys.meow();
              expl.textContent = r.expl;
              round++;
              prog.textContent = I18n.L('Sfide superate: ', 'Challenges completed: ') + round + ' / 3';
              if (round >= rounds.length) { finish(); return; }
              qEl.textContent = rounds[round].q;
              render();
            } else {
              AudioSys.wrong(); shake(b);
              expl.textContent = I18n.L('Suggerimento: pensa a ciò che non puoi disfare.', 'Hint: think of what you cannot undo.');
            }
          });
        });
      }
    }
    render();
    prog.textContent = I18n.L('Sfide superate: 0 / 3', 'Challenges completed: 0 / 3');
    return { destroy() { box.remove(); } };
  }

  /* ================================================================
     8b. LA MARGHERITA DEI DATI (Gauss) — la media aritmetica
     ================================================================ */
  function media(el, win, lose) {
    const rounds = [
      { q: I18n.L('🌼 3 margherite, 5 girasoli e 4 rose: quanti fiori in MEDIA per tipo?', '🌼 3 daisies, 5 sunflowers and 4 roses: how many flowers on AVERAGE per type?'), opts: ['3', '4', '12'], correct: 1, expl: I18n.L('Media = (3+5+4)/3 = 12/3 = 4.', 'Average = (3+5+4)/3 = 12/3 = 4.') },
      { q: I18n.L('🌼 Petali raccolti: 2, 6, 8, 4. Quanti petali in media?', '🌼 Petals collected: 2, 6, 8, 4. How many petals on average?'), opts: ['5', '20', '4'], correct: 0, expl: I18n.L('Media = (2+6+8+4)/4 = 20/4 = 5.', 'Average = (2+6+8+4)/4 = 20/4 = 5.') },
      { q: I18n.L('🌼 Gattini in 5 case: 1, 2, 2, 3, 2. Media?', '🌼 Kittens in 5 houses: 1, 2, 2, 3, 2. Average?'), opts: ['1', '2', '3'], correct: 1, expl: I18n.L('Media = (1+2+2+3+2)/5 = 10/5 = 2. (La moda è anch\'essa 2!)', 'Average = (1+2+2+3+2)/5 = 10/5 = 2. (The mode is also 2!)') },
    ];
    let round = 0, done = false;
    const box = mk('div', 'mg-box', el);
    const qEl = mk('div', 'mg-hint', box); qEl.textContent = rounds[0].q;
    const opts = mk('div', 'mg-grid three', box);
    const prog = mk('div', 'mg-tips', box);
    const expl = mk('div', 'mg-sub2', box);

    function finish() { if (done) return; done = true; AudioSys.chime(); setTimeout(win, 500); }
    function render() {
      opts.innerHTML = '';
      rounds[round].opts.forEach((o, i) => {
        const b = mk('button', 'mg-btn', opts);
        b.textContent = o;
        b.addEventListener('click', () => {
          if (done) return;
          if (i === rounds[round].correct) {
            b.classList.add('correct'); AudioSys.meow();
            expl.textContent = rounds[round].expl;
            round++;
            prog.textContent = I18n.L('Medie calcolate: ', 'Averages calculated: ') + round + ' / 3';
            if (round >= rounds.length) { finish(); return; }
            qEl.textContent = rounds[round].q;
            render();
          } else {
            AudioSys.wrong(); shake(b);
            expl.textContent = I18n.L('Suggerimento: somma tutti i valori, poi dividi per quanti sono.', 'Hint: add up all the values, then divide by how many there are.');
          }
        });
      });
    }
    render();
    prog.textContent = I18n.L('Medie calcolate: 0 / 3', 'Averages calculated: 0 / 3');
    return { destroy() { box.remove(); } };
  }

  /* ================================================================
     8c. LA CALAMITA DI FARADAY — materiali ferromagnetici
     ================================================================ */
  function calamita(el, win, lose) {
    const rounds = [
      { q: I18n.L('🧲 Quale oggetto è attratto dalla calamita?', '🧲 Which object is attracted by the magnet?'), opts: [I18n.L('🍴 Forchetta d\'acciaio', '🍴 Steel fork'), I18n.L('✏️ Matita', '✏️ Pencil'), I18n.L('🍞 Pane', '🍞 Bread')], correct: 0, expl: I18n.L('L\'acciaio contiene ferro (Fe), materiale ferromagnetico: la calamita lo attrae.', 'Steel contains iron (Fe), a ferromagnetic material: the magnet attracts it.') },
      { q: I18n.L('🧲 Quale oggetto è attratto dalla calamita?', '🧲 Which object is attracted by the magnet?'), opts: [I18n.L('🪶 Piuma', '🪶 Feather'), I18n.L('🧷 Graffetta', '🧷 Paper clip'), I18n.L('🧻 Fazzoletto', '🧻 Tissue')], correct: 1, expl: I18n.L('La graffetta è d\'acciaio: il ferro si allinea ai domini magnetici.', 'The paper clip is steel: the iron aligns with the magnetic domains.') },
      { q: I18n.L('🧲 Quale oggetto è attratto dalla calamita?', '🧲 Which object is attracted by the magnet?'), opts: [I18n.L('🍊 Arancia', '🍊 Orange'), I18n.L('🧦 Calzino', '🧦 Sock'), I18n.L('🔩 Vite', '🔩 Screw')], correct: 2, expl: I18n.L('La vite è di ferro o acciaio: i materiali ferromagnetici (Fe, Co, Ni) rispondono al campo.', 'The screw is iron or steel: ferromagnetic materials (Fe, Co, Ni) respond to the field.') },
    ];
    let round = 0, done = false;
    const box = mk('div', 'mg-box', el);
    const qEl = mk('div', 'mg-hint', box); qEl.textContent = rounds[0].q;
    const opts = mk('div', 'mg-grid three', box);
    const prog = mk('div', 'mg-tips', box);
    const expl = mk('div', 'mg-sub2', box);

    function finish() { if (done) return; done = true; AudioSys.chime(); setTimeout(win, 500); }
    function render() {
      opts.innerHTML = '';
      rounds[round].opts.forEach((o, i) => {
        const b = mk('button', 'mg-btn', opts);
        b.textContent = o;
        b.addEventListener('click', () => {
          if (done) return;
          if (i === rounds[round].correct) {
            b.classList.add('correct'); AudioSys.meow();
            expl.textContent = rounds[round].expl;
            round++;
            prog.textContent = I18n.L('Oggetti trovati: ', 'Objects found: ') + round + ' / 3';
            if (round >= rounds.length) { finish(); return; }
            qEl.textContent = rounds[round].q;
            render();
          } else {
            AudioSys.wrong(); shake(b);
            expl.textContent = I18n.L('Suggerimento: solo i materiali ferromagnetici (ferro, acciaio, cobalto, nichel) sono attratti.', 'Hint: only ferromagnetic materials (iron, steel, cobalt, nickel) are attracted.');
          }
        });
      });
    }
    render();
    prog.textContent = I18n.L('Oggetti trovati: 0 / 3', 'Objects found: 0 / 3');
    return { destroy() { box.remove(); } };
  }

  /* ================================================================
     8d. LA VASCA DI ARCHIMEDE — galleggiamento e densità
     ================================================================ */
  function vasca(el, win, lose) {
    const rounds = [
      { q: I18n.L('🛁 Un tronco di legno nell\'acqua: galleggia o affonda?', '🛁 A wooden log in the water: does it float or sink?'), opts: [I18n.L('Galleggia', 'Floats'), I18n.L('Affonda', 'Sinks')], correct: 0, expl: I18n.L('Il legno ha densità < 1 g/cm³: la spinta di Archimede lo sostiene.', 'Wood has density < 1 g/cm³: Archimedes\' buoyancy holds it up.') },
      { q: I18n.L('🛁 Una pietra nell\'acqua: galleggia o affonda?', '🛁 A stone in the water: does it float or sink?'), opts: [I18n.L('Galleggia', 'Floats'), I18n.L('Affonda', 'Sinks')], correct: 1, expl: I18n.L('La pietra ha densità maggiore dell\'acqua: il suo peso vince la spinta.', 'The stone is denser than water: its weight overcomes the buoyancy.') },
      { q: I18n.L('🛁 Una nave d\'acciaio piena d\'aria: galleggia o affonda?', '🛁 A steel ship full of air: does it float or sink?'), opts: [I18n.L('Galleggia', 'Floats'), I18n.L('Affonda', 'Sinks')], correct: 0, expl: I18n.L('La densità media (acciaio + aria) è minore di quella dell\'acqua: Eureka!', 'The average density (steel + air) is less than that of water: Eureka!') },
    ];
    let round = 0, done = false;
    const box = mk('div', 'mg-box', el);
    const qEl = mk('div', 'mg-hint', box); qEl.textContent = rounds[0].q;
    const opts = mk('div', 'mg-grid two', box);
    const prog = mk('div', 'mg-tips', box);
    const expl = mk('div', 'mg-sub2', box);

    function finish() { if (done) return; done = true; AudioSys.chime(); setTimeout(win, 500); }
    function render() {
      opts.innerHTML = '';
      rounds[round].opts.forEach((o, i) => {
        const b = mk('button', 'mg-btn', opts);
        b.textContent = o;
        b.addEventListener('click', () => {
          if (done) return;
          if (i === rounds[round].correct) {
            b.classList.add('correct'); AudioSys.meow();
            expl.textContent = rounds[round].expl;
            round++;
            prog.textContent = I18n.L('Previsioni giuste: ', 'Predictions right: ') + round + ' / 3';
            if (round >= rounds.length) { finish(); return; }
            qEl.textContent = rounds[round].q;
            render();
          } else {
            AudioSys.wrong(); shake(b);
            expl.textContent = I18n.L('Suggerimento: confronta la densità dell\'oggetto con quella dell\'acqua (1 g/cm³).', 'Hint: compare the object\'s density with that of water (1 g/cm³).');
          }
        });
      });
    }
    render();
    prog.textContent = I18n.L('Previsioni giuste: 0 / 3', 'Predictions right: 0 / 3');
    return { destroy() { box.remove(); } };
  }

  /* ================================================================
     8e. LA FARFALLA DI LORENZ — caos deterministico
     ================================================================ */
  function farfalla(el, win, lose) {
    const rounds = [
      {
        q: I18n.L('🦋 Un battito d\'ali in Brasile può cambiare il tempo a migliaia di km? L\'atmosfera è un sistema…', '🦋 Can a flap of wings in Brazil change the weather thousands of km away? The atmosphere is a system…'),
        opts: [I18n.L('Caotico: sensibile alle condizioni iniziali', 'Chaotic: sensitive to initial conditions'), I18n.L('Del tutto casuale', 'Completely random'), I18n.L('Prevedibile per sempre', 'Forever predictable')], correct: 0,
        expl: I18n.L('È l\'effetto farfalla di Lorenz (1963): dipendenza sensibile dalle condizioni iniziali.', 'It is Lorenz\'s butterfly effect (1963): sensitive dependence on initial conditions.'),
      },
      {
        q: I18n.L('🦋 Nel caos deterministico, la differenza tra due previsioni molto vicine…', '🦋 In deterministic chaos, the difference between two very close forecasts…'),
        opts: [I18n.L('Resta piccola per sempre', 'Stays small forever'), I18n.L('Cresce esponenzialmente nel tempo', 'Grows exponentially over time'), I18n.L('Scompare da sola', 'Disappears on its own')], correct: 1,
        expl: I18n.L('Piccole differenze iniziali si amplificano: ecco perché il tempo a lungo termine è imprevedibile.', 'Small initial differences amplify: that is why long-term weather is unpredictable.'),
      },
      {
        q: I18n.L('🦋 Per prevedere a lungo termine un sistema caotico servirebbe…', '🦋 To predict a chaotic system long-term, you would need…'),
        opts: [I18n.L('Un supercomputer qualunque', 'Any supercomputer'), I18n.L('Conoscere le condizioni iniziali con precisione infinita', 'To know the initial conditions with infinite precision'), I18n.L('Non serve nulla', 'Nothing is needed')], correct: 1,
        expl: I18n.L('La precisione infinita è impossibile per principio: il caos pone un limite fondamentale alla previsione.', 'Infinite precision is impossible in principle: chaos sets a fundamental limit on prediction.'),
      },
    ];
    let round = 0, done = false;
    const box = mk('div', 'mg-box', el);
    const qEl = mk('div', 'mg-hint', box); qEl.textContent = rounds[0].q;
    const opts = mk('div', 'mg-grid three', box);
    const prog = mk('div', 'mg-tips', box);
    const expl = mk('div', 'mg-sub2', box);

    function finish() { if (done) return; done = true; AudioSys.chime(); setTimeout(win, 500); }
    function render() {
      opts.innerHTML = '';
      rounds[round].opts.forEach((o, i) => {
        const b = mk('button', 'mg-btn', opts);
        b.textContent = o;
        b.addEventListener('click', () => {
          if (done) return;
          if (i === rounds[round].correct) {
            b.classList.add('correct'); AudioSys.meow();
            expl.textContent = rounds[round].expl;
            round++;
            prog.textContent = I18n.L('Battiti compresi: ', 'Wingbeats understood: ') + round + ' / 3';
            if (round >= rounds.length) { finish(); return; }
            qEl.textContent = rounds[round].q;
            render();
          } else {
            AudioSys.wrong(); shake(b);
            expl.textContent = I18n.L('Suggerimento: pensa a come una minima differenza iniziale possa cambiare tutto.', 'Hint: think about how a tiny initial difference can change everything.');
          }
        });
      });
    }
    render();
    prog.textContent = I18n.L('Battiti compresi: 0 / 3', 'Wingbeats understood: 0 / 3');
    return { destroy() { box.remove(); } };
  }

  /* ================================================================
     9. L'ALTALENA DI GALILEA — pendolo: tocca quando è al centro
     ================================================================ */
  function pendolo(el, win, lose) {
    const box = mk('div', 'mg-box', el);
    mk('div', 'mg-hint', box).textContent = I18n.L('Tocca quando il gattino passa dal CENTRO. 8 colpi giusti e il pendolo si sblocca.', 'Tap when the kitten passes through the CENTRE. 8 good taps and the pendulum unlocks.');
    const canvas = mk('canvas', 'mg-canvas', box);
    canvas.width = 300; canvas.height = 220;
    const ctx = canvas.getContext('2d');
    const prog = mk('div', 'mg-tips', box);

    const L = 120, cx = 150, cy = 40;
    let theta = 0.9, omega = 0, hits = 0, wrongs = 0, raf = null, alive = true;
    const g = 980;
    const zone = 0.14; // rad entro cui vale "centro"

    function tick() {
      if (!alive) return;
      const dt = 0.016;
      const alpha = -(g / L) * Math.sin(theta);
      omega += alpha * dt;
      theta += omega * dt;
      omega *= 0.9995; // appena un soffio di attrito: il pendolo resta paziente
      draw();
      raf = requestAnimationFrame(tick);
    }

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // zona centrale
      ctx.fillStyle = 'rgba(232,160,180,.25)';
      ctx.fillRect(0, cy + 6, canvas.width, 16);
      ctx.fillStyle = 'rgba(232,160,180,.5)';
      ctx.fillRect(cx - 3, cy, 6, 12);
      // filo
      const x = cx + L * Math.sin(theta), y = cy + L * Math.cos(theta);
      ctx.strokeStyle = '#a8b5a0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
      // gattino
      ctx.font = '26px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(Math.abs(theta) < zone ? '😺' : '🐱', x, y);
    }

    function tap(e) {
      e.preventDefault();
      if (!alive) return;
      if (Math.abs(theta) < zone) {
        hits++;
        AudioSys.tone(600 + hits * 20, 0.12, 'sine', 0.08);
        prog.textContent = I18n.L('Colpi al centro: ', 'Centre hits: ') + hits + ' / 8' + (hits >= 4 ? I18n.L(' — il ritmo si sente!', ' — you can feel the rhythm!') : '');
        if (hits >= 8) { alive = false; AudioSys.chime(); setTimeout(win, 400); }
      } else {
        wrongs++;
        AudioSys.wrong();
        prog.textContent = I18n.L('Troppo presto o troppo tardi (', 'Too early or too late (') + wrongs + I18n.L('). Il periodo non dipende dall\'ampiezza: aspetta il centro!', '). The period does not depend on amplitude: wait for the centre!');
      }
    }
    canvas.addEventListener('pointerdown', tap);
    tick();
    return { destroy() { alive = false; cancelAnimationFrame(raf); box.remove(); } };
  }

  /* ================================================================
     4. LE MELE DI NEWTON — cattura le mele: la parabola
     ================================================================ */
  function mele(el, win, lose) {
    const box = mk('div', 'mg-box', el);
    mk('div', 'mg-hint', box).textContent = I18n.L('Trascina il cesto e cattura 8 mele. Ogni mela segue una parabola.', 'Drag the basket and catch 8 apples. Each apple follows a parabola.');
    const wrap = mk('div', 'mg-mele-wrap', box);
    const canvas = mk('canvas', 'mg-canvas', wrap);
    const W = 300, H = 320;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const prog = mk('div', 'mg-tips', box);

    let caught = 0, missed = 0, raf = null, alive = true;
    const apples = [];
    let basketX = W / 2;
    let spawnTimer = 0;
    const basketW = 54, basketY = H - 30;

    function spawn() {
      apples.push({
        x: 20 + Math.random() * (W - 60),
        y: -20,
        vx: (Math.random() - 0.5) * 90,   // spinta orizzontale: la parabola!
        vy: 40 + Math.random() * 60,
        r: 10,
      });
    }

    function tick(dt) {
      if (!alive) return;
      spawnTimer -= dt;
      if (spawnTimer <= 0 && apples.length < 4) { spawn(); spawnTimer = 0.7 + Math.random() * 0.9; }
      for (let i = apples.length - 1; i >= 0; i--) {
        const a = apples[i];
        a.vy += 320 * dt;
        a.x += a.vx * dt; a.y += a.vy * dt;
        if (a.y > basketY - 12 && Math.abs(a.x - basketX) < basketW / 2 + a.r) {
          apples.splice(i, 1); caught++;
          AudioSys.tone(700 + caught * 30, 0.15, 'sine', 0.1);
          prog.textContent = I18n.L('Mele catturate: ', 'Apples caught: ') + caught + ' / 8';
          if (caught >= 8) { alive = false; AudioSys.chime(); setTimeout(win, 400); }
        } else if (a.y > H + 20) {
          apples.splice(i, 1); missed++;
          AudioSys.wrong();
          prog.textContent = I18n.L('Persa una mela! (', 'Lost an apple! (') + missed + I18n.L(' su 3)', ' of 3)');
          if (missed >= 3) { alive = false; lose(); }
        }
      }
      draw();
      raf = requestAnimationFrame(() => tick(1 / 60));
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      // albero
      ctx.fillStyle = '#8d6e63'; ctx.fillRect(30, 60, 16, 120);
      ctx.fillStyle = '#6b8e5a';
      ctx.beginPath(); ctx.arc(38, 40, 34, 0, Math.PI * 2); ctx.fill();
      // mele
      apples.forEach(a => {
        ctx.font = '20px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🍎', a.x, a.y);
        // parabola tratteggiata (didattica)
        ctx.strokeStyle = 'rgba(212,168,83,.35)'; ctx.setLineDash([3, 5]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y);
        ctx.lineTo(a.x + a.vx * 0.4, a.y + 30); ctx.stroke();
        ctx.setLineDash([]);
      });
      // cesto
      ctx.fillStyle = '#b8895b';
      ctx.fillRect(basketX - basketW / 2, basketY, basketW, 18);
      ctx.strokeStyle = '#7c5a3a'; ctx.strokeRect(basketX - basketW / 2, basketY, basketW, 18);
    }

    function move(e) {
      const r = canvas.getBoundingClientRect();
      const px = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
      basketX = Math.max(basketW / 2, Math.min(W - basketW / 2, px));
      e.preventDefault();
    }
    canvas.addEventListener('touchstart', move, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    canvas.addEventListener('mousemove', move);
    prog.textContent = I18n.L('Mele catturate: 0 / 8', 'Apples caught: 0 / 8');
    tick(1 / 60);
    return { destroy() { alive = false; cancelAnimationFrame(raf); box.remove(); } };
  }

  /* ================================================================
     5. LA SCATOLA DI SCHRÖDINGER — ricorda i gattini svegli
     ================================================================ */
  function scatola(el, win, lose) {
    const N = 6, AWAKE = 3, TRIES = 5;
    const states = [];
    for (let i = 0; i < N; i++) states.push(i < AWAKE);
    for (let i = N - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [states[i], states[j]] = [states[j], states[i]]; }

    const box = mk('div', 'mg-box', el);
    mk('div', 'mg-hint', box).textContent = I18n.L('Guarda: tutti i gattini sono addormentati E svegli insieme (sovrapposizione!).', 'Watch: all the kittens are asleep AND awake at once (superposition!).');
    const preview = mk('div', 'mg-preview', box);
    for (let i = 0; i < N; i++) {
      const c = mk('div', 'preview-card', preview);
      c.textContent = states[i] ? '😺' : '😴';
    }
    const after = mk('div', 'mg-hint', box);
    after.textContent = I18n.L('Ora si sono addormentati davvero… o no? Trova i 3 gattini SVEGLI in ', 'Now they are really asleep… or are they? Find the 3 AWAKE kittens in ') + TRIES + I18n.L(' osservazioni.', ' observations.');
    const grid = mk('div', 'mg-grid cards', box);
    const prog = mk('div', 'mg-tips', box);
    let found = 0, tries = 0, locked = false;

    for (let i = 0; i < N; i++) {
      const card = mk('button', 'mg-card-box', grid);
      card.textContent = '🎁';
      card.addEventListener('click', () => {
        if (locked || card.classList.contains('open')) return;
        tries++;
        card.classList.add('open');
        card.textContent = states[i] ? '😺' : '😴';
        if (states[i]) {
          found++;
          AudioSys.tone(700 + found * 40, 0.15, 'sine', 0.1);
          prog.textContent = I18n.L('Svegli trovati: ', 'Awake found: ') + found + ' / 3 (' + I18n.L('osservazioni: ', 'observations: ') + tries + ')';
          if (found >= AWAKE) { locked = true; AudioSys.chime(); setTimeout(win, 400); }
        } else {
          AudioSys.wrong();
          prog.textContent = I18n.L('Addormentato! L\'osservazione ha deciso. Svegli trovati: ', 'Asleep! The observation has decided. Awake found: ') + found + ' / 3 (' + I18n.L('osservazioni: ', 'observations: ') + tries + ')';
          if (tries >= TRIES) { locked = true; setTimeout(lose, 400); }
        }
      });
    }
    return { destroy() { box.remove(); } };
  }

  /* ================================================================
     6. IL CRIVELLO DI ERATOSTENE — numeri primi
     ================================================================ */
  function crivello(el, win, lose) {
    const MAX = 40;
    const nums = [];
    for (let n = 2; n <= MAX; n++) nums.push(n);
    const isPrime = n => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
    const primes = nums.filter(isPrime);
    let sieveIdx = 0; // prossimo primo da crivellare
    let crossed = 0;
    const total = nums.length - primes.length;
    const m_el = {};

    const box = mk('div', 'mg-box', el);
    mk('div', 'mg-hint', box).textContent = I18n.L('Tocca il prossimo numero primo: i suoi multipli cadranno da soli. È il crivello!', 'Tap the next prime number: its multiples will fall away on their own. It\'s the sieve!');
    const need = mk('div', 'mg-need', box);
    const grid = mk('div', 'mg-grid sieve', box);
    const prog = mk('div', 'mg-tips', box);

    function updateNeed() {
      if (sieveIdx < primes.length) need.textContent = I18n.L('Tocca il prossimo primo: ', 'Tap the next prime: ') + primes[sieveIdx];
      else need.textContent = I18n.L('Hai crivellato tutto!', 'You have sieved everything!');
    }
    updateNeed();

    nums.forEach(n => {
      const b = mk('button', 'sieve-num', grid);
      b.textContent = n;
      m_el[n] = b;
      b.addEventListener('click', () => {
        if (b.classList.contains('crossed')) { shake(b); return; }
        if (n === primes[sieveIdx]) {
          // crivella i multipli
          nums.forEach(m => {
            if (m % n === 0 && !m_el[m].classList.contains('crossed')) {
              m_el[m].classList.add('crossed');
              crossed++;
            }
          });
          b.classList.add('prime-glow');
          AudioSys.meow();
          sieveIdx++;
          updateNeed();
          prog.textContent = I18n.L('Composti eliminati: ', 'Composites eliminated: ') + crossed + ' / ' + total;
          if (crossed >= total) { AudioSys.chime(); setTimeout(win, 400); }
        } else if (!isPrime(n)) {
          b.classList.add('crossed');
          crossed++;
          AudioSys.click();
          prog.textContent = I18n.L('Composto! Anche questo cade. Composti eliminati: ', 'Composite! This one falls too. Composites eliminated: ') + crossed + ' / ' + total;
          if (crossed >= total) { AudioSys.chime(); setTimeout(win, 400); }
        } else {
          AudioSys.wrong(); shake(b);
          prog.textContent = I18n.L('Quello è un primo, ma non è il prossimo da crivellare. Riprova.', 'That is a prime, but it is not the next one to sieve. Try again.');
        }
      });
    });

    return { destroy() { box.remove(); } };
  }

  /* ================================================================
     7. LA COLLINA DI LEOPARDI — serie convergenti e limiti
     ================================================================ */
  function collina(el, win, lose) {
    let total = 0, remaining = 1, steps = 0;
    const box = mk('div', 'mg-box', el);
    mk('div', 'mg-hint', box).textContent = I18n.L('La farfalla è a 100 passi. Ogni passo del gatto copre METÀ della distanza che resta. Tocca per avanzare.', 'The butterfly is 100 steps away. Each step of the cat covers HALF the remaining distance. Tap to advance.');
    const barWrap = mk('div', 'mg-bar', box);
    const bar = mk('div', 'mg-bar-fill', barWrap);
    const dist = mk('div', 'mg-need', box);
    const sumFrac = mk('div', 'mg-tips', box);
    const questionBox = mk('div', 'mg-question', box);

    function update() {
      const pct = total * 100;
      bar.style.width = Math.min(100, pct) + '%';
      dist.textContent = I18n.L('Distanza percorsa: ', 'Distance covered: ') + (total * 100).toFixed(1) + I18n.L(' su 100 · passi: ', ' of 100 · steps: ') + steps;
      const parts = [];
      let acc = 0;
      for (let i = 1; i <= steps; i++) { const p = 1 / Math.pow(2, i); acc += p; parts.push(pctFrac(p)); }
      sumFrac.textContent = I18n.L('Somma: ', 'Sum: ') + parts.join(' + ') + (steps ? ' = ' + (acc * 100).toFixed(1) + ' %' : '');
    }
    function pctFrac(p) {
      if (p === 0.5) return '½';
      if (p === 0.25) return '¼';
      if (p === 0.125) return '⅛';
      if (p === 0.0625) return '1/16';
      return '1/' + Math.round(1 / p);
    }

    const stepBtn = mk('button', 'btn primary small', box);
    stepBtn.textContent = I18n.L('🐾 Fai un passo (metà della strada che resta)', '🐾 Take a step (half the remaining distance)');
    stepBtn.addEventListener('click', () => {
      if (steps >= 10) return;
      AudioSys.tone(440 + steps * 60, 0.12, 'sine', 0.07);
      const step = remaining / 2;
      total += step; remaining -= step; steps++;
      update();
      if (steps === 10) {
        stepBtn.disabled = true;
        const qNo = mk('button', 'btn', questionBox);
        qNo.textContent = I18n.L('Non arriva mai', 'Never gets there');
        const qSi = mk('button', 'btn primary', questionBox);
        qSi.textContent = I18n.L('Arriva: la somma tende a 1', 'It gets there: the sum tends to 1');
        qNo.addEventListener('click', () => {
          AudioSys.wrong();
          questionBox.innerHTML = '';
          mk('div', 'mg-hint', questionBox).textContent = I18n.L('Hmm… pensaci: ogni passo copre metà di quel che resta. La somma ½+¼+⅛+… continua ad avvicinarsi a 1. Il limite esiste!', 'Hmm… think about it: each step covers half of what remains. The sum ½+¼+⅛+… keeps getting closer to 1. The limit exists!');
          const retry = mk('button', 'btn primary', questionBox);
          retry.textContent = I18n.L('Riprova', 'Try again');
          retry.addEventListener('click', () => {
            steps = 0; total = 0; remaining = 1;
            questionBox.innerHTML = '';
            stepBtn.disabled = false;
            update();
          });
        });
        qSi.addEventListener('click', () => {
          AudioSys.chime();
          questionBox.innerHTML = '';
          mk('div', 'mg-hint', questionBox).textContent = I18n.L('Esatto! La somma infinita ½+¼+⅛+… converge a 1: infinite tappe, ma una distanza finita. Il paradosso di Zenone si scioglie nel limite. 🐱✨', 'Exactly! The infinite sum ½+¼+⅛+… converges to 1: infinitely many steps, yet a finite distance. Zeno\'s paradox dissolves in the limit. 🐱✨');
          const doneBtn = mk('button', 'btn primary', questionBox);
          doneBtn.textContent = I18n.L('Meraviglioso!', 'Wonderful!');
          doneBtn.addEventListener('click', win);
        });
      }
    });
    update();
    return { destroy() { box.remove(); } };
  }

  /* ================================================================
     8. IL VIAGGIO DI EINSTEIN — dilatazione del tempo
     ================================================================ */
  function viaggio(el, win, lose) {
    const box = mk('div', 'mg-box', el);
    mk('div', 'mg-hint', box).textContent = I18n.L('Regola la velocità della navicella (in frazione di c) finché un anno a bordo vale 10 anni sulla Terra.', 'Adjust the spaceship\'s speed (as a fraction of c) until one year on board equals 10 years on Earth.');
    const sliderWrap = mk('div', 'slider-wrap', box);
    const label = mk('label', '', sliderWrap); label.textContent = I18n.L('Velocità', 'Speed');
    const slider = mk('input', '', sliderWrap);
    slider.type = 'range'; slider.min = 0; slider.max = 0.9995; slider.step = 0.0005; slider.value = 0;
    const val = mk('div', 'val', sliderWrap);
    const readout = mk('div', 'mg-tips', box);
    const status = mk('div', 'mg-need', box);
    let done = false;

    function gamma(beta) { return 1 / Math.sqrt(1 - beta * beta); }

    function update() {
      const beta = parseFloat(slider.value);
      const g = gamma(beta);
      const earthYears = g * 1;
      val.textContent = (beta * 100).toFixed(1) + '% c';
      readout.textContent = 'γ = ' + g.toFixed(2) + I18n.L(' → 1 anno a bordo = ', ' → 1 year on board = ') + earthYears.toFixed(2) + I18n.L(' anni sulla Terra', ' years on Earth');
      if (Math.abs(g - 10) < 0.35 && !done) {
        done = true;
        status.textContent = I18n.L('✨ Perfetto: γ ≈ 10! Il tempo a bordo scorre 10 volte più lento.', '✨ Perfect: γ ≈ 10! Time on board runs 10 times slower.');
        AudioSys.chime();
        const ok = mk('button', 'btn primary', box);
        ok.textContent = I18n.L('Capito! Il tempo è relativo', 'Got it! Time is relative');
        ok.addEventListener('click', win);
      } else if (!done) {
        status.textContent = Math.abs(g - 10) < 1.5
          ? I18n.L('Vicino! Ancora un filo di velocità in più.', 'Close! Just a little more speed.')
          : I18n.L('Cerca γ = 10: spingi la navicella più vicina a c.', 'Aim for γ = 10: push the spaceship closer to c.');
      }
    }
    slider.addEventListener('input', () => { AudioSys.click(); update(); });
    update();
    return { destroy() { box.remove(); } };
  }

  /* ================================================================
     19. LA FRASE DI GÖDEL — teoremi di incompletezza
     ================================================================ */
  function incompletezza(el, win, lose) {
    const rounds = [
      {
        q: I18n.L(
          'In un sistema coerente e abbastanza potente da parlare di aritmetica, il primo teorema di Gödel garantisce che esiste…',
          'In a consistent system strong enough to talk about arithmetic, Gödel\'s first theorem guarantees that there exists…'
        ),
        opts: [
          I18n.L('un enunciato vero ma non dimostrabile nel sistema', 'a true statement that cannot be proved in the system'),
          I18n.L('un enunciato falso che il sistema dimostra', 'a false statement the system can prove'),
          I18n.L('nessun enunciato vero', 'no true statement at all'),
        ],
        correct: 0,
        expl: I18n.L(
          'Giusto: il sistema è coerente, quindi dimostra solo verità, ma non tutte. G resta vero e indimostrabile.',
          'Right: the system is consistent, so it proves only truths — but not all of them. G stays true and unprovable.'
        ),
      },
      {
        q: I18n.L(
          'La frase G dice: «G non è dimostrabile». Se G fosse dimostrabile in un sistema coerente, allora…',
          'The sentence G says: "G is not provable". If G were provable in a consistent system, then…'
        ),
        opts: [
          I18n.L('G sarebbe falsa, ma un sistema coerente non dimostra il falso', 'G would be false, but a consistent system cannot prove falsehoods'),
          I18n.L('G sarebbe vera e dimostrata', 'G would be true and proved'),
          I18n.L('il sistema diventerebbe completo', 'the system would become complete'),
        ],
        correct: 0,
        expl: I18n.L(
          'Esatto: se il sistema dimostrasse G, G sarebbe falsa. Non può, dunque G è vera e indimostrabile.',
          'Exactly: if the system proved G, then G would be false. It cannot, so G is true and unprovable.'
        ),
      },
      {
        q: I18n.L('Che cosa afferma il secondo teorema di incompletezza?', 'What does the second incompleteness theorem state?'),
        opts: [
          I18n.L('Un sistema coerente non può dimostrare la propria coerenza', 'A consistent system cannot prove its own consistency'),
          I18n.L('Ogni sistema è incoerente', 'Every system is inconsistent'),
          I18n.L('Ogni verità è dimostrabile', 'Every truth is provable'),
        ],
        correct: 0,
        expl: I18n.L(
          'Sì: la coerenza di una teoria coerente e potente non si dimostra al suo interno. Il bordo della mappa resta visibile.',
          'Yes: the consistency of a consistent, strong theory cannot be proved inside it. The edge of the map stays visible.'
        ),
      },
    ];
    let round = 0, done = false;
    const box = mk('div', 'mg-box', el);
    const qEl = mk('div', 'mg-hint', box); qEl.textContent = rounds[0].q;
    const opts = mk('div', 'mg-opt-area', box);
    const prog = mk('div', 'mg-tips', box);
    const expl = mk('div', 'mg-sub2', box);

    function finish() {
      if (done) return;
      done = true;
      expl.textContent = I18n.L(
        'Hai visto il bordo della mappa: ogni sistema coerente ha verità che gli sfuggono.',
        'You have seen the edge of the map: every consistent system has truths that escape it.'
      );
      AudioSys.chime();
      setTimeout(win, 600);
    }

    function render() {
      opts.innerHTML = '';
      rounds[round].opts.forEach((o, i) => {
        const b = mk('button', 'mg-btn', opts);
        b.textContent = o;
        b.addEventListener('click', () => {
          if (done) return;
          if (i === rounds[round].correct) {
            b.classList.add('correct');
            AudioSys.meow();
            expl.textContent = rounds[round].expl;
            round++;
            prog.textContent = I18n.L('Frasi comprese: ', 'Statements understood: ') + round + ' / ' + rounds.length;
            if (round >= rounds.length) { finish(); return; }
            qEl.textContent = rounds[round].q;
            render();
          } else {
            AudioSys.wrong(); shake(b);
            expl.textContent = I18n.L(
              'Suggerimento: segui la frase che parla di sé stessa. Un sistema coerente non può dimostrare il falso.',
              'Hint: follow the sentence that speaks about itself. A consistent system cannot prove falsehoods.'
            );
          }
        });
      });
    }
    render();
    prog.textContent = I18n.L('Frasi comprese: 0 / 3', 'Statements understood: 0 / 3');
    return { destroy() { box.remove(); } };
  }

  /* ================================================================
     20. IL NASTRO DI TURING — leggere, scrivere, muoversi
     ================================================================ */
  function macchina(el, win, lose) {
    const tape = [0, 0, 0, 0, 0];
    let head = 0, steps = 0, done = false, won = false;
    const box = mk('div', 'mg-box', el);
    mk('div', 'mg-hint', box).textContent = I18n.L(
      'La testina legge la cella illuminata. Segui la tabella: stato q0, leggi 0 → scrivi 1, muoviti a DESTRA, resta q0. Porta il nastro da 00000 a 11111.',
      'The head reads the highlighted cell. Follow the table: state q0, read 0 → write 1, move RIGHT, stay q0. Take the tape from 00000 to 11111.'
    );
    const rule = mk('div', 'mg-sub2', box);
    rule.textContent = I18n.L(
      'Tabella q0:  0 → scrivi 1, vai a destra, q0  ·  1 → fermati',
      'Table q0:  0 → write 1, go right, q0  ·  1 → halt'
    );
    const strip = mk('div', 'mg-tape', box);
    const cells = tape.map(() => {
      const c = mk('div', 'tape-cell', strip);
      c.textContent = '0';
      return c;
    });
    const readout = mk('div', 'mg-need', box);
    const acts = mk('div', 'mg-opt-area', box);
    const prog = mk('div', 'mg-tips', box);

    function draw() {
      cells.forEach((c, i) => {
        c.textContent = String(tape[i]);
        c.classList.toggle('on', tape[i] === 1);
        c.classList.toggle('read', i === head);
      });
    }

    function render() {
      draw();
      acts.innerHTML = '';
      const written = tape.filter(v => v === 1).length;
      prog.textContent = I18n.L('Celle scritte: ', 'Cells written: ') + written + ' / ' + tape.length +
        ' · ' + I18n.L('passi: ', 'steps: ') + steps;
      if (done) {
        readout.textContent = I18n.L(
          'La testina esce dal nastro: la macchina si ferma. Nastro finale: 11111.',
          'The head runs off the tape: the machine halts. Final tape: 11111.'
        );
        const ok = mk('button', 'btn primary', acts);
        ok.textContent = I18n.L('✨ Calcolato! Il nastro è 11111', '✨ Computed! The tape is 11111');
        ok.addEventListener('click', () => {
          if (won) return;
          won = true;
          AudioSys.chime();
          win();
        });
        return;
      }
      readout.textContent = I18n.L('Testina sulla cella ', 'Head on cell ') + (head + 1) +
        I18n.L(' · stato q0 · legge ', ' · state q0 · reads ') + tape[head];
      const choices = [
        { label: I18n.L('✍️ Scrivi 1 e muoviti a DESTRA', '✍️ Write 1 and move RIGHT'), kind: 'right' },
        { label: I18n.L('↩️ Scrivi 1 e muoviti a SINISTRA', '↩️ Write 1 and move LEFT'), kind: 'left' },
        { label: I18n.L('⏹️ Scrivi 0 e FERMATI', '⏹️ Write 0 and HALT'), kind: 'stop' },
      ];
      choices.forEach(choice => {
        const b = mk('button', 'mg-btn', acts);
        b.textContent = choice.label;
        b.addEventListener('click', () => {
          if (done) return;
          if (choice.kind === 'right') {
            AudioSys.click();
            tape[head] = 1;
            steps++;
            head++;
            if (head >= tape.length) done = true;
            render();
          } else {
            AudioSys.wrong(); shake(b);
            readout.textContent = I18n.L(
              'La tabella dice: leggi 0 → scrivi 1 e vai a destra.',
              'The table says: read 0 → write 1 and go right.'
            );
          }
        });
      });
    }
    render();
    return { destroy() { box.remove(); } };
  }

  return { run, destroy, ids: Object.keys(DEFS) };
})();

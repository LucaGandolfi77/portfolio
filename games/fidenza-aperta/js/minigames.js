/**
 * Two little games drawn in the page: the dance-off on the stage of the
 * Notte Bianca, and table football at the bar. Both resolve with a score.
 */
const $ = (s) => document.querySelector(s);

/** Dance-off: arrows fall in four lanes; hit them on the line. */
export function danceOff(audio) {
  return new Promise((done) => {
    const box = $('#mini-game');
    box.hidden = false;
    box.innerHTML = `<div class="dance"><h3>Sfida di ballo</h3><p>Premi la freccia (o tocca la corsia) quando arriva sulla linea.</p>
      <div class="lanes">${['←', '↓', '↑', '→'].map((a, i) => `<div class="lane" data-l="${i}"><span class="target">${a}</span></div>`).join('')}</div>
      <div class="score">0</div></div>`;
    const lanes = [...box.querySelectorAll('.lane')];
    const notes = [];
    const N = 24, beat = 0.42;
    for (let i = 0; i < N; i++) notes.push({ lane: (i * 7 + Math.floor(i / 3)) % 4, t: 1.4 + i * beat * (i % 5 === 4 ? 2 : 1), hit: false, el: null });
    let t = 0, last = performance.now(), score = 0, hits = 0;
    const H = 260, speed = 220;
    const press = (l) => {
      let best = null;
      for (const n of notes) if (!n.hit && n.lane === l && Math.abs(n.t - t) < 0.22) { if (!best || Math.abs(n.t - t) < Math.abs(best.t - t)) best = n; }
      lanes[l].classList.add('hit');
      setTimeout(() => lanes[l].classList.remove('hit'), 90);
      if (best) {
        best.hit = true;
        best.el?.remove();
        const good = Math.abs(best.t - t) < 0.09;
        score += good ? 100 : 50;
        hits++;
        audio?.tone([523, 587, 659, 784][l], 0.12, 'square', 0.06);
        box.querySelector('.score').textContent = `${score}${good ? ' · Perfetto!' : ''}`;
      } else audio?.tone(150, 0.1, 'sawtooth', 0.04);
    };
    const keys = { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
    const key = (e) => { if (keys[e.code] !== undefined) { e.preventDefault(); press(keys[e.code]); } };
    addEventListener('keydown', key);
    lanes.forEach((el, i) => el.addEventListener('pointerdown', (e) => { e.preventDefault(); press(i); }));
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      if (Math.floor((t - dt) / beat) !== Math.floor(t / beat)) audio?.tone(80, 0.08, 'sine', 0.2);
      for (const n of notes) {
        if (n.hit) continue;
        const y = H - (n.t - t) * speed;
        if (y > -30 && !n.el) {
          n.el = document.createElement('i');
          n.el.textContent = ['←', '↓', '↑', '→'][n.lane];
          lanes[n.lane].append(n.el);
        }
        if (n.el) n.el.style.transform = `translateY(${y}px)`;
        if (t - n.t > 0.25) { n.hit = true; n.el?.remove(); }
      }
      if (t < notes[N - 1].t + 0.8) requestAnimationFrame(frame);
      else {
        removeEventListener('keydown', key);
        box.querySelector('.dance').innerHTML = `<h3>${hits >= N * 0.8 ? 'Re della pista!' : hits >= N / 2 ? 'Bel ballo!' : 'Si può migliorare'}</h3><p>${hits} passi su ${N} · ${score} punti</p><button>Avanti</button>`;
        box.querySelector('button').addEventListener('click', () => { box.hidden = true; done(hits / N); });
      }
    };
    requestAnimationFrame(frame);
  });
}

/** Table football: shoot when the ball crosses the open part of the goal. */
export function biliardino(audio) {
  return new Promise((done) => {
    const box = $('#mini-game');
    box.hidden = false;
    box.innerHTML = `<div class="fooz"><h3>Biliardino</h3><p>Tira (AZIONE, spazio o tocca) quando la pallina è davanti alla porta libera. Cinque tiri.</p>
      <div class="pitch"><div class="goal"><b></b></div><div class="ball"></div></div><div class="score">0 – 0</div><button class="shoot">Tira!</button></div>`;
    const ball = box.querySelector('.ball'), keeper = box.querySelector('.goal b');
    let t = 0, shots = 0, goals = 0, last = performance.now(), busy = false;
    const pitchW = 260;
    const shoot = () => {
      if (busy) return;
      busy = true;
      const bx = (Math.sin(t * 2.4) * 0.5 + 0.5) * pitchW;
      const kx = (Math.sin(t * 1.7 + 1) * 0.5 + 0.5) * (pitchW - 60) + 30;
      const goalOk = bx > 60 && bx < pitchW - 60 && Math.abs(bx - kx) > 34;
      shots++;
      if (goalOk) { goals++; audio?.ok(); } else audio?.fail();
      box.querySelector('.score').textContent = `${goals} – ${shots - goals}${goalOk ? ' · Gol!' : ' · Parata!'}`;
      ball.classList.add('shot');
      setTimeout(() => { ball.classList.remove('shot'); busy = false; if (shots >= 5) end(); }, 600);
    };
    const key = (e) => { if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); shoot(); } };
    addEventListener('keydown', key);
    box.querySelector('.shoot').addEventListener('click', shoot);
    let running = true;
    const end = () => {
      running = false;
      removeEventListener('keydown', key);
      box.querySelector('.fooz').innerHTML = `<h3>${goals >= 3 ? 'Hai vinto!' : 'Ha vinto il bar'}</h3><p>${goals} gol su 5</p><button>Avanti</button>`;
      box.querySelector('button').addEventListener('click', () => { box.hidden = true; done(goals); });
    };
    const frame = (now) => {
      if (!running) return;
      t += Math.min(0.05, (now - last) / 1000) * (1 + shots * 0.18);
      last = now;
      ball.style.transform = `translateX(${(Math.sin(t * 2.4) * 0.5 + 0.5) * pitchW}px)`;
      keeper.style.transform = `translateX(${(Math.sin(t * 1.7 + 1) * 0.5 + 0.5) * (pitchW - 60) + 30}px)`;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

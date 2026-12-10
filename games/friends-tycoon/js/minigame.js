/* MINIGAME — motore dei minigiochi per attività.
   Tipi: dice, catch, double, scratch, sequence, pour, rhythm.
   Ogni tipo ha render(conf) → html, bind(conf, mod, done) → interazioni, resolve(conf, outcome) → risultato. */
'use strict';

const DICE_FACES = ['⚀','⚁','⚂','⚃','⚄','⚅'];

const MINIGAME = {
  has(activityId){ return !!MINIGAMES[activityId]; },
  conf(activityId){ return MINIGAMES[activityId]; },

  resolve(activityId, outcome){
    const conf = this.conf(activityId);
    return this._engine[conf.type].resolve(conf, outcome);
  },

  play(activityId, onDone, ui){
    const conf = this.conf(activityId);
    const eng = this._engine[conf.type];
    let finished = false;
    let cleanup = null;
    const finishOnce = (outcome, skipped) => {
      if (finished) return;
      finished = true;
      if (cleanup) try { cleanup(); } catch (_) {}
      const mods = skipped ? { happyMul: 1, repMul: 1, moneyDelta: 0, messages: [], mini: null } : this._finish(conf, outcome);
      ui.closeModal();
      onDone(mods);
    };

    const sheet = `
      <button class="close" data-mg-close>✕</button>
      <div class="result-hero">
        <div class="emoji">${conf.emoji}</div>
        <h2>🎮 ${esc(conf.name)}</h2>
        <p>${esc(conf.blurb)}</p>
      </div>
      <div id="mg-zone">${eng.render(conf)}</div>
      ${conf.gamble ? '<p class="sub mt">🎲 Gioco d\'azzardo: la posta è il divertimento (e i soldi).</p>' : ''}
      <div class="center mt"><button class="btn ghost small" data-mg-skip>Salta minigioco (×1.0)</button></div>`;
    ui.openModal(sheet);
    const mod = $id('modal');
    mod.querySelector('[data-mg-close]').addEventListener('click', () => {
      if (cleanup) try { cleanup(); } catch (_) {}
      ui.closeModal();
    });
    mod.querySelector('[data-mg-skip]').addEventListener('click', () => finishOnce(null, true));
    cleanup = eng.bind(conf, mod, (outcome) => finishOnce(outcome, false)) || null;
  },

  _finish(conf, outcome){
    const r = this._engine[conf.type].resolve(conf, outcome);
    let moneyDelta = r.moneyDelta || 0;
    if (moneyDelta < 0) moneyDelta = Math.max(-G.money, moneyDelta);
    return {
      happyMul: r.happyMul != null ? r.happyMul : 1,
      repMul: r.repMul != null ? r.repMul : 1,
      moneyDelta,
      messages: r.messages || [],
      mini: { emoji: r.emoji || conf.emoji, label: r.label, moneyDelta }
    };
  },

  _tier(conf, value){
    let t = conf.tiers[conf.tiers.length - 1];
    for (const x of conf.tiers) if (value >= x.at){ t = x; break; }
    return t;
  },

  _engine: {
    /* 🎲 dadi animati */
    dice: {
      render(conf){
        const rolls = Array.from({ length: conf.dice }, () => (conf.sides <= 6 ? DICE_FACES[0] : '🎲'));
        return `<div class="mg-dice" id="mg-dice-box">${rolls.join(' ')}</div>
          <p class="sub">${conf.dice}× dado da ${conf.sides} facce. La sorte decide.</p>
          <button class="btn gold" data-roll>🎲 Lancia!</button>`;
      },
      bind(conf, mod, done){
        let iv = null;
        const btn = mod.querySelector('[data-roll]');
        btn.addEventListener('click', () => {
          btn.disabled = true;
          const box = mod.querySelector('#mg-dice-box');
          let ticks = 0;
          iv = setInterval(() => {
            ticks++;
            const tmp = Array.from({ length: conf.dice }, () => 1 + Math.floor(rnd() * conf.sides));
            box.innerHTML = tmp.map(v => (conf.sides <= 6 ? DICE_FACES[v - 1] : '<b>' + v + '</b>')).join(' ');
            box.classList.add('rolling');
            audio.tick();
            if (ticks >= 9){
              clearInterval(iv); iv = null;
              const roll = Array.from({ length: conf.dice }, () => 1 + Math.floor(rnd() * conf.sides));
              const faces = roll.map(v => (conf.sides <= 6 ? DICE_FACES[v - 1] : '<b>' + v + '</b>'));
              const sum = roll.reduce((a, b) => a + b, 0);
              mod.querySelector('#mg-zone').innerHTML = `<div class="mg-dice big">${faces.join(' ')}</div>
                <p class="sub">Totale: <b>${sum}</b></p>`;
              audio.combo ? audio.combo() : audio.click();
              setTimeout(() => done({ roll, sum }), 600);
            }
          }, 55);
        });
        return () => { if (iv) clearInterval(iv); };
      },
      resolve(conf, o){
        const sum = o.sum != null ? o.sum : (o.roll || []).reduce((a, b) => a + b, 0);
        const t = MINIGAME._tier(conf, sum);
        return {
          label: t.label, emoji: t.emoji,
          happyMul: t.mul, repMul: t.mul,
          messages: ['🎲 Dado' + (conf.dice > 1 ? 'i' : '') + ': ' + (o.roll ? o.roll.join(' + ') : sum) + ' = ' + sum + ' → ' + t.label + '!']
        };
      }
    },

    /* 🎯 reazione fluida con rAF */
    catch: {
      render(conf){
        return `<div class="mg-track">
            <div class="mg-sweet-zone" style="left:${Math.max(0, conf.target - 9)}%;width:18%"></div>
            <div class="mg-sweet" style="left:${conf.target}%"></div>
            <div class="mg-marker" id="mg-mark" style="left:0%"></div>
          </div>
          <p class="sub">Ferma il cursore nella zona dorata!</p>
          <button class="btn gold" data-stop>✋ FERMA!</button>`;
      },
      bind(conf, mod, done){
        const mark = mod.querySelector('#mg-mark');
        let pos = 0, dir = 1, raf = 0, last = performance.now();
        const speed = 115; // % per second
        const step = (now) => {
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          pos += dir * speed * dt;
          if (pos >= 100){ pos = 100; dir = -1; }
          if (pos <= 0){ pos = 0; dir = 1; }
          mark.style.left = pos + '%';
          raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
        mod.querySelector('[data-stop]').addEventListener('click', () => {
          cancelAnimationFrame(raf);
          audio.pop ? audio.pop() : audio.click();
          done({ pos: Math.round(pos) });
        });
        return () => cancelAnimationFrame(raf);
      },
      resolve(conf, o){
        const score = Math.max(0, 100 - Math.round(Math.abs(o.pos - conf.target) * 1.6));
        const t = MINIGAME._tier(conf, score);
        return {
          label: t.label, emoji: t.emoji,
          happyMul: t.mul, repMul: t.mul,
          messages: ['🎯 Precisione ' + score + '/100 → ' + t.label + '!']
        };
      }
    },

    /* 🍺 NUOVO: Carica & Rilascia (tieni premuto fino alla zona d'oro!) */
    pour: {
      render(conf){
        const target = conf.target || 74;
        return `<div class="mg-pour-wrap">
            <div class="mg-pour-bar">
              <div class="mg-pour-zone" style="bottom:${target - 9}%;height:18%"></div>
              <div class="mg-pour-fill" id="mg-pour-fill" style="height:0%"></div>
            </div>
            <div class="mg-pour-info">
              <div class="mg-pour-pct" id="mg-pour-pct">0%</div>
              <p class="sub">Tieni premuto per caricare, rilascia nella zona dorata!</p>
              <button class="btn gold" data-hold>⚡ TIENI PREMUTO!</button>
            </div>
          </div>`;
      },
      bind(conf, mod, done){
        const fill = mod.querySelector('#mg-pour-fill');
        const pct = mod.querySelector('#mg-pour-pct');
        const btn = mod.querySelector('[data-hold]');
        let holding = false, val = 0, raf = 0, last = 0, released = false;
        const step = (now) => {
          if (!holding || released) return;
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          val = Math.min(100, val + 68 * dt);
          fill.style.height = val + '%';
          pct.textContent = Math.round(val) + '%';
          if (val >= 100){
            release();
            return;
          }
          raf = requestAnimationFrame(step);
        };
        const start = (e) => {
          e.preventDefault();
          if (released || holding) return;
          holding = true;
          last = performance.now();
          btn.textContent = '🔥 RILASCIA AL MOMENTO GIUSTO!';
          audio.tick();
          raf = requestAnimationFrame(step);
        };
        const release = () => {
          if (!holding || released) return;
          holding = false; released = true;
          cancelAnimationFrame(raf);
          audio.combo ? audio.combo() : audio.click();
          setTimeout(() => done({ pos: Math.round(val) }), 280);
        };
        btn.addEventListener('pointerdown', start);
        window.addEventListener('pointerup', release);
        return () => {
          cancelAnimationFrame(raf);
          window.removeEventListener('pointerup', release);
        };
      },
      resolve(conf, o){
        const target = conf.target || 74;
        const score = Math.max(0, 100 - Math.round(Math.abs(o.pos - target) * 2.1));
        const t = MINIGAME._tier(conf, score);
        return {
          label: t.label, emoji: t.emoji,
          happyMul: t.mul, repMul: t.mul,
          messages: ['⚡ Carica ' + o.pos + '% (obiettivo ' + target + '%) → ' + t.label + '!']
        };
      }
    },

    /* 🎵 NUOVO: Beat Tap (colpisci 4 note accese a ritmo!) */
    rhythm: {
      render(conf){
        const pads = conf.pads || ['🎵','🎶','🎸','🥁'];
        return `<div class="mg-rhythm-score" id="mg-r-stat">Colpisci le note accese! (0 / 5)</div>
          <div class="mg-pads">${pads.map((p, i) => `<button class="mg-pad" data-pad="${i}">${p}</button>`).join('')}</div>`;
      },
      bind(conf, mod, done){
        const pads = [...mod.querySelectorAll('[data-pad]')];
        const stat = mod.querySelector('#mg-r-stat');
        const totalBeats = 5;
        let beat = 0, hits = 0, activeIdx = -1, hitThisBeat = false;
        let timer = null;

        const nextBeat = () => {
          pads.forEach(p => p.classList.remove('lit', 'hit'));
          if (beat >= totalBeats){
            done({ hits, total: totalBeats });
            return;
          }
          beat++;
          hitThisBeat = false;
          activeIdx = Math.floor(rnd() * pads.length);
          pads[activeIdx].classList.add('lit');
          stat.textContent = `Nota ${beat}/${totalBeats} · Presi: ${hits}`;
          timer = setTimeout(nextBeat, 760);
        };

        pads.forEach((p, idx) => p.addEventListener('pointerdown', () => {
          if (idx === activeIdx && !hitThisBeat){
            hitThisBeat = true;
            hits++;
            p.classList.remove('lit');
            p.classList.add('hit');
            audio.pop ? audio.pop() : audio.tick();
            stat.textContent = `Nota ${beat}/${totalBeats} · Presi: ${hits} ✨`;
          } else if (!hitThisBeat) {
            audio.sad();
          }
        }));

        timer = setTimeout(nextBeat, 350);
        return () => { if (timer) clearTimeout(timer); };
      },
      resolve(conf, o){
        const ratio = (o.hits || 0) / Math.max(1, o.total || 5);
        const score = Math.round(ratio * 100);
        const t = MINIGAME._tier(conf, score);
        return {
          label: t.label, emoji: t.emoji,
          happyMul: t.mul, repMul: t.mul,
          messages: [`🎵 Ritmo ${o.hits}/${o.total} note prese → ${t.label}!`]
        };
      }
    },

    /* 💰 raddoppia o niente (BUGFIX: data-pot aggiunto!) */
    double: {
      render(conf){
        return `<div class="mg-pot" data-pot>Pot: <b>€${conf.stake}</b></div>
          <div class="row mt" style="gap:8px;justify-content:center">
            <button class="btn gold" data-double>🎲 Raddoppia!</button>
            <button class="btn green" data-cash>💰 Fermo, incasso!</button>
          </div>
          <p class="sub mt">Raddoppi: vinci al ${Math.round(conf.winOdds * 100)}%. Se perdi, perdi la posta.</p>`;
      },
      bind(conf, mod, done){
        const potEl = mod.querySelector('[data-pot]');
        let pot = conf.stake;
        const show = () => { if (potEl) potEl.innerHTML = 'Pot: <b>€' + pot + '</b>'; };
        mod.querySelector('[data-double]').addEventListener('click', () => {
          const win = rnd() < conf.winOdds;
          if (win){ pot *= 2; show(); audio.buy(); }
          else { audio.sad(); done({ finalPot: 0 }); }
        });
        mod.querySelector('[data-cash]').addEventListener('click', () => {
          audio.success();
          done({ finalPot: pot });
        });
      },
      resolve(conf, o){
        if (o.finalPot <= 0){
          return { label: 'AZZARDO FALLITO', emoji: '💸', happyMul: 0.75, repMul: 0.9, moneyDelta: -conf.stake,
            messages: ['💸 Il dado era contro: la posta è andata in fumo.'] };
        }
        return { label: 'BANCO INCASSATO', emoji: '💰', happyMul: 1.35, repMul: 1.15, moneyDelta: o.finalPot - conf.stake,
          messages: ['💰 Banco! Incassati €' + o.finalPot + ' (netto +€' + (o.finalPot - conf.stake) + ').'] };
      }
    },

    /* 🎟️ gratta e vinci */
    scratch: {
      render(conf){
        return `<div class="mg-grid">${conf.symbols.map((s, i) => `<button class="mg-cell" data-cell="${i}">🎴</button>`).join('')}</div>
          <p class="sub mt">Gratta 3 caselle: tre simboli uguali = vincita!</p>`;
      },
      bind(conf, mod, done){
        const win = rnd() < (conf.winOdds || 0.36);
        const base = conf.symbols[Math.floor(rnd() * conf.symbols.length)];
        let hidden;
        if (win){
          hidden = [base, base, base];
        }else{
          const other = conf.symbols.filter(s => s !== base);
          hidden = [base, other[Math.floor(rnd() * other.length)], other[Math.floor(rnd() * other.length)]];
        }
        const cells = mod.querySelectorAll('[data-cell]');
        let revealed = 0;
        cells.forEach((b, i) => b.addEventListener('click', () => {
          if (b.textContent !== '🎴') return;
          b.textContent = hidden[i];
          b.classList.add('revealed');
          revealed++;
          audio.pop ? audio.pop() : audio.click();
          if (revealed === 3) setTimeout(() => done({ win }), 500);
        }));
      },
      resolve(conf, o){
        if (o.win){
          return { label: 'JACKPOT!', emoji: '🤑', happyMul: 1.5, repMul: 1.15, moneyDelta: conf.prize - conf.stake,
            messages: ['🤑 Tre simboli uguali: la schedina ha ripagato tutto! +€' + (conf.prize - conf.stake) + '.'] };
        }
        return { label: 'RASOIO', emoji: '🍋', happyMul: 0.85, repMul: 0.95, moneyDelta: -conf.stake,
          messages: ['🍋 Niente tripletta: la schedina era truccata.'] };
      }
    },

    /* 🧠 memoria: sequenza */
    sequence: {
      render(conf){
        const seq = conf.items.slice(0, conf.length).map(s => `<span>${s}</span>`).join('');
        return `<div class="mg-seq">${seq}</div>
          <button class="btn mt" data-shuffle>🃏 Mischia! (ricorda l'ordine)</button>
          <div class="mg-choices" hidden></div>`;
      },
      bind(conf, mod, done){
        const seq = conf.items.slice(0, conf.length);
        const shuffle = [...conf.items];
        for (let i = shuffle.length - 1; i > 0; i--){
          const j = Math.floor(rnd() * (i + 1));
          const tmp = shuffle[i]; shuffle[i] = shuffle[j]; shuffle[j] = tmp;
        }
        const shBtn = mod.querySelector('[data-shuffle]');
        shBtn.addEventListener('click', () => {
          shBtn.hidden = true;
          mod.querySelector('.mg-seq').classList.add('blur');
          const box = mod.querySelector('.mg-choices');
          box.hidden = false;
          box.innerHTML = shuffle.map((s, i) => `<button class="mg-choice" data-i="${i}">${s}</button>`).join('');
          let correct = 0, over = false;
          mod.querySelectorAll('.mg-choice').forEach(b => b.addEventListener('click', () => {
            if (over) return;
            if (b.textContent === seq[correct]){
              correct++;
              b.classList.add('good');
              b.disabled = true;
              audio.pop ? audio.pop() : audio.tick();
              if (correct === seq.length){ over = true; setTimeout(() => done({ correct, total: seq.length }), 420); }
            }else{
              over = true;
              b.classList.add('bad');
              audio.sad();
              setTimeout(() => done({ correct, total: seq.length }), 420);
            }
          }));
        });
      },
      resolve(conf, o){
        const ratio = o.correct / o.total;
        if (ratio >= 1) return { label: 'PERFETTO!', emoji: '👨‍🍳', happyMul: 1.5, repMul: 1.15, messages: ['👨‍🍳 Ordine perfetto: nessun ingrediente fuori posto!'] };
        if (ratio >= 0.6) return { label: 'CI SIAMO QUASI', emoji: '😋', happyMul: 1.15, repMul: 1.0, messages: ['😋 Quasi: qualcuno ha messo il sale nel caffè.'] };
        return { label: 'CAOS!', emoji: '🔥', happyMul: 0.78, repMul: 0.9, messages: ['🔥 Ordine sbagliato: le costolette finiscono nel frullatore.'] };
      }
    }
  }
};

/* Playable tutorial with Maestro Ovidio: each step waits for the player to do the thing once.
   The teacher is a scripted input source; nobody can be knocked out. */
const L = (it, en) => ({ it, en });

export const STEPS = [
  { id: 'jab', hint: L('Tocca RAPIDO 👊 (o tocca l’arena) per colpire Ovidio.', 'Tap JAB 👊 (or tap the ring) to hit Ovidio.'), teacher: 'idle',
    done: (e) => e.type === 'hit' && e.side === 0 },
  { id: 'guard', hint: L('Cerchio GIALLO = colpo rapido. TIENI PREMUTO GUARDIA 🛡 per pararlo (2 volte).', 'YELLOW ring = jab. HOLD GUARD 🛡 to block it (twice).'), teacher: 'jab', need: 2,
    done: (e) => e.type === 'block' && e.side === 0 },
  { id: 'dodge', hint: L('Cerchio ROSSO = colpo potente: la guardia non basta. Premi SCHIVA 💨 quando il cerchio si chiude e diventa bianco.', 'RED ring = heavy: guard will not hold. Press DODGE 💨 as the ring closes and turns white.'), teacher: 'heavy',
    done: (e) => e.type === 'counter' && e.side === 0 },
  { id: 'punish', hint: L('Contro! Ovidio è scoperto: colpiscilo con POTENTE 💥 adesso (vale ×1,6).', 'Counter! Ovidio is open: hit him with HEAVY 💥 now (worth ×1.6).'), teacher: 'heavy',
    done: (e) => e.type === 'hit' && e.side === 0 && e.counterHit },
  { id: 'interrupt', hint: L('Un RAPIDO 👊 ferma un potente mentre si carica. Prova quando vedi il cerchio rosso!', 'A JAB 👊 stops a heavy while it winds up. Try it when you see the red ring!'), teacher: 'heavy',
    done: (e) => e.type === 'interrupt' && e.side === 0 },
  { id: 'special', hint: L('La barra viola è piena: premi SPECIALE ✨! (La POSA 🕺 la riempie, ma ti lascia scoperto.)', 'The purple bar is full: press SPECIAL ✨! (POSE 🕺 fills it, but leaves you open.)'), teacher: 'idle', meter: true,
    done: (e) => e.type === 'windup' && e.side === 0 && e.move === 'special' },
];

export function createTutorial() {
  const st = { i: 0, count: 0, finished: false, t: 0 };
  const teacher = (f, side) => {
    const step = STEPS[st.i]; if (!step || f.phase !== 'fight') return {};
    const me = f.fighters[side];
    st.t++;
    if (me.state !== 'idle') return {};
    if (step.teacher === 'jab' && st.t % 80 === 0) return { jab: true };
    if (step.teacher === 'heavy' && st.t % 95 === 0) return { heavy: true };
    return {};
  };
  return {
    state: st, teacher,
    current: () => STEPS[st.i],
    /** Feed sim events; returns true when the step advanced. */
    onEvent(e) {
      const step = STEPS[st.i]; if (!step || st.finished) return false;
      if (!step.done(e)) return false;
      st.count++;
      if (st.count < (step.need || 1)) return false;
      st.i++; st.count = 0; st.t = 0;
      if (st.i >= STEPS.length) st.finished = true;
      return true;
    },
    /** Keep both fighters standing and set the meter for the special step. */
    onTick(f) {
      for (const F of f.fighters) { if (F.hp < F.hpMax * 0.5) F.hp = F.hpMax; F.st = Math.max(F.st, F.stMax * 0.4); }
      if (STEPS[st.i]?.meter) f.fighters[0].meter = 100;
      f.roundTick = Math.min(f.roundTick, 60);
    },
  };
}

/** A bot that completes the tutorial (used by the automated playthrough). */
export function tutorialBot(tut) {
  return (f, side) => {
    const step = tut.current(); if (!step || f.phase !== 'fight') return {};
    const me = f.fighters[side], op = f.fighters[1 - side];
    const left = op.state === 'windup' ? op.windupLen - op.t : 99;
    switch (step.id) {
      case 'jab': return { jab: true };
      case 'guard': return { guard: true };
      case 'dodge': return left === 4 ? { dodge: 1 } : {};
      case 'punish': return op.state === 'exposed' ? { heavy: true } : left === 4 ? { dodge: 1 } : {};
      case 'interrupt': return op.state === 'windup' && op.t === 3 ? { jab: true } : {};
      case 'special': return me.meter >= 100 ? { special: true } : {};
    }
    return {};
  };
}

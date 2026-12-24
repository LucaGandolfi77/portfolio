/* Maps a fighter's simulation state to an animation name and a 0..1 progress.
   Attack clips are authored with the impact at IMPACT of their length, so wind-ups line up exactly. */
export const IMPACT = 0.6;

export function viewPose(F, f) {
  const winner = f.winner ?? (f.phase === 'ko' || f.phase === 'timeup' ? f.roundWinners[f.roundWinners.length - 1] : null);
  if ((f.phase === 'ko' || f.phase === 'timeup' || f.phase === 'over') && winner != null) {
    if (F.side === winner) return { anim: 'victory', p: 0, loop: true };
    return f.phase === 'timeup' && F.hp > 0 ? { anim: 'dizzy', p: 0, loop: true } : { anim: 'ko', p: Math.min(1, F.t / 70), loop: false };
  }
  if (f.phase === 'intro') return { anim: f.phaseT < 45 && f.round === 1 ? 'walk' : 'idle', p: 0, loop: true };
  const mv = F.move;
  switch (F.state) {
    case 'guard': return { anim: 'block', p: 0, loop: true };
    case 'windup':
      if (mv.kind === 'taunt') return { anim: 'taunt', p: F.t / F.windupLen, loop: false };
      return { anim: mv.id, p: (F.t / Math.max(1, F.windupLen)) * IMPACT, loop: false };
    case 'active': case 'recovery': {
      if (!mv || !mv.id) return { anim: 'idle', p: 0, loop: true };
      if (mv.kind === 'taunt') return { anim: 'taunt', p: 1, loop: false };
      const len = (F.state === 'active' ? 0 : mv.active || 0) + F.t;
      const total = (mv.active || 0) + (mv.recovery || 10);
      return { anim: mv.id, p: IMPACT + (1 - IMPACT) * Math.min(1, len / total), loop: false };
    }
    case 'dodge': return { anim: 'dodge', p: Math.min(1, F.t / (mv.invulnTo + mv.recovery)), loop: false };
    case 'stance': return { anim: 'block', p: 0, loop: true, glow: true };
    case 'hitstun': return { anim: 'hit', p: Math.min(1, F.t / (F.stunLen || 15)), loop: false };
    case 'exposed': return { anim: 'dizzy', p: 0, loop: true };
    case 'ko': return { anim: 'ko', p: Math.min(1, F.t / 70), loop: false };
    default: return { anim: 'idle', p: 0, loop: true };
  }
}

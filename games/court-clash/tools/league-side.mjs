import { LEAGUE_TEAMS } from '../js/data/bots.js';
import { coachSide } from '../js/sim/headless.js';
export function teamSideRaw(id) { const t = LEAGUE_TEAMS.find(x => x.id === id); return { ...coachSide(t.coach, t.level), difficulty: 'normale' }; }

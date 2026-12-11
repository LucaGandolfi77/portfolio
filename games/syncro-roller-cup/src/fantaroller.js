/**
 * FantaRoller — Fantasy Synchronized Roller Skating Engine
 * Fantacalcio-style 500-credit squad builder (2 Senior Teams + 6 Real Athletes + Captain x1.5),
 * official 2024–2026 RollArt matchday scoring with Bonus/Malus, auto-sub bench team,
 * League Standings vs Rival Managers, and zero-backend URL Friend Share / Import!
 */

import {
  FANTA_ATHLETES,
  FANTA_ATHLETE_SLOTS,
  FANTA_BONUS_TABLE,
  FANTA_BOT_LEAGUE,
  FANTA_BUDGET,
  FANTA_MATCHDAYS,
  FANTA_TEAMS,
  FANTA_TEAM_SLOTS,
  MAX_PER_CLUB,
} from './fantaroller-data.js';

export const FANTA_SAVE_KEY = 'syncro-fantaroller-v1';

const BONUS_MAP = new Map(FANTA_BONUS_TABLE.map((b) => [b.id, b]));
const TEAM_MAP = new Map(FANTA_TEAMS.map((t) => [t.id, t]));
const ATHLETE_MAP = new Map(FANTA_ATHLETES.map((a) => [a.id, a]));

export function computeBonusTotal(eventIds = []) {
  let sum = 0;
  for (const id of eventIds) {
    const b = BONUS_MAP.get(id);
    if (b) sum += b.pts;
  }
  return sum;
}

/**
 * Compute detailed RollArt + Bonus/Malus Fantasy score for a roster on a given matchday.
 * - Starter Club gets 100% of RollArt score + Bonus/Malus. If absent in that event,
 *   the Bench Club automatically substitutes at 100% (just like Fantacalcio panchina!).
 *   If both participate, Bench Club contributes a 25% bench synergy bonus!
 * - Each of the 6 Athletes scores based on her real club's RollArt performance (scaled ~18%)
 *   + Bonus/Malus contribution, OR her individual Solo/Free event score if she is a Jolly star.
 * - Designated Captain gets ×1.5 multiplier!
 */
export function scoreRosterForMatchday(roster, matchday) {
  if (!roster || !matchday) {
    return { total: 0, starterTeam: null, benchTeam: null, athleteRows: [], autoSubUsed: false };
  }

  const starterId = roster.teams[0] || null;
  const benchId = roster.teams[1] || null;

  const starterRes = starterId ? matchday.teamResults[starterId] : null;
  const benchRes = benchId ? matchday.teamResults[benchId] : null;

  let activeTeamId = starterId;
  let activeTeamRes = starterRes;
  let autoSubUsed = false;

  if (!activeTeamRes && benchRes) {
    activeTeamId = benchId;
    activeTeamRes = benchRes;
    autoSubUsed = true;
  }

  let teamPts = 0;
  let starterBreakdown = null;
  if (activeTeamRes && activeTeamId) {
    const tMeta = TEAM_MAP.get(activeTeamId);
    const bonus = computeBonusTotal(activeTeamRes.events);
    const pts = Number((activeTeamRes.score + bonus).toFixed(2));
    teamPts += pts;
    starterBreakdown = {
      teamId: activeTeamId,
      name: tMeta ? tMeta.name : activeTeamId,
      rank: activeTeamRes.rank,
      base: activeTeamRes.score,
      bonus,
      events: activeTeamRes.events,
      pts,
      autoSubUsed,
    };
  }

  let benchBreakdown = null;
  if (!autoSubUsed && benchRes && benchId) {
    const bMeta = TEAM_MAP.get(benchId);
    const bonus = computeBonusTotal(benchRes.events);
    const pts = Number(((benchRes.score + bonus) * 0.25).toFixed(2));
    teamPts += pts;
    benchBreakdown = {
      teamId: benchId,
      name: bMeta ? bMeta.name : benchId,
      rank: benchRes.rank,
      base: benchRes.score,
      bonus,
      pts,
    };
  }

  // Score 6 Real Athletes
  const athleteRows = [];
  let athletePts = 0;

  for (const aid of roster.athletes || []) {
    const a = ATHLETE_MAP.get(aid);
    if (!a) continue;
    const isCap = roster.captainId === a.id;
    let raw = 0;
    let events = [];
    let played = false;

    if (a.role === 'jolly') {
      const jr = matchday.jollyScores[a.id];
      if (jr) {
        played = true;
        events = jr.events || [];
        raw = jr.score + computeBonusTotal(events) * 0.45;
      }
    } else {
      const tr = matchday.teamResults[a.clubId];
      if (tr) {
        played = true;
        events = tr.events || [];
        // Athlete contribution derived from real club RollArt score + role/talent factor + bonus/malus
        raw = (tr.score * 0.19) * a.bonusBias + computeBonusTotal(events) * 0.35;
      } else {
        // Club didn't attend this specific international leg -> minimal training appearance
        raw = 6.0;
      }
    }

    const mult = isCap ? 1.5 : 1.0;
    const pts = Number((raw * mult).toFixed(2));
    athletePts += pts;
    athleteRows.push({
      id: a.id,
      name: a.name,
      shortName: a.shortName,
      role: a.role,
      flag: a.flag,
      isCaptain: isCap,
      played,
      events,
      pts,
    });
  }

  return {
    total: Number((teamPts + athletePts).toFixed(2)),
    starterTeam: starterBreakdown,
    benchTeam: benchBreakdown,
    athleteRows,
    autoSubUsed,
  };
}

export function scoreRosterSeason(roster) {
  let grandTotal = 0;
  const byMatchday = [];
  for (const md of FANTA_MATCHDAYS) {
    const res = scoreRosterForMatchday(roster, md);
    grandTotal += res.total;
    byMatchday.push({ matchday: md, result: res });
  }
  return {
    grandTotal: Number(grandTotal.toFixed(2)),
    byMatchday,
  };
}

export class FantaRollerEngine {
  constructor(opts = {}) {
    this.storage = opts.storage !== undefined
      ? opts.storage
      : (typeof localStorage !== 'undefined' ? localStorage : null);
    this.reset(false);
    if (!opts.skipLoad) this.load();
  }

  reset(persist = true) {
    this.managerName = 'Mia FantaSquadra';
    this.teams = [];      // up to 2 club IDs [starter, bench]
    this.athletes = [];   // up to 6 athlete IDs
    this.captainId = null;
    this.selectedMatchdayId = FANTA_MATCHDAYS[FANTA_MATCHDAYS.length - 1].id;
    this.friends = [];    // imported friend rosters [{ id, manager, teams, athletes, captainId }]
    if (persist) this.save();
  }

  getSpent() {
    let sum = 0;
    for (const tid of this.teams) {
      const t = TEAM_MAP.get(tid);
      if (t) sum += t.price;
    }
    for (const aid of this.athletes) {
      const a = ATHLETE_MAP.get(aid);
      if (a) sum += a.price;
    }
    return sum;
  }

  getCreditsLeft() {
    return FANTA_BUDGET - this.getSpent();
  }

  isComplete() {
    return this.teams.length === FANTA_TEAM_SLOTS
      && this.athletes.length === FANTA_ATHLETE_SLOTS
      && Boolean(this.captainId);
  }

  setManagerName(name) {
    const clean = String(name || '').trim().slice(0, 22);
    if (clean) {
      this.managerName = clean;
      this.save();
    }
  }

  toggleTeam(teamId) {
    const t = TEAM_MAP.get(teamId);
    if (!t) return { ok: false, reason: 'Squadra non trovata' };
    const idx = this.teams.indexOf(teamId);
    if (idx >= 0) {
      this.teams.splice(idx, 1);
      this.save();
      return { ok: true, action: 'removed' };
    }
    if (this.teams.length >= FANTA_TEAM_SLOTS) {
      return { ok: false, reason: `Puoi scegliere max ${FANTA_TEAM_SLOTS} squadre (1 Titolare + 1 Riserva)` };
    }
    if (this.getCreditsLeft() < t.price) {
      return { ok: false, reason: `Crediti insufficienti (servono ${t.price} cr)` };
    }
    this.teams.push(teamId);
    this.save();
    return { ok: true, action: 'added' };
  }

  swapStarterBench() {
    if (this.teams.length < 2) return false;
    [this.teams[0], this.teams[1]] = [this.teams[1], this.teams[0]];
    this.save();
    return true;
  }

  toggleAthlete(athleteId) {
    const a = ATHLETE_MAP.get(athleteId);
    if (!a) return { ok: false, reason: 'Atleta non trovata' };
    const idx = this.athletes.indexOf(athleteId);
    if (idx >= 0) {
      this.athletes.splice(idx, 1);
      if (this.captainId === athleteId) {
        this.captainId = this.athletes[0] || null;
      }
      this.save();
      return { ok: true, action: 'removed' };
    }
    if (this.athletes.length >= FANTA_ATHLETE_SLOTS) {
      return { ok: false, reason: `Hai già ${FANTA_ATHLETE_SLOTS} atlete in rosa` };
    }
    // Check max per real club rule
    const sameClub = this.athletes.filter((id) => {
      const other = ATHLETE_MAP.get(id);
      return other && other.clubId === a.clubId;
    }).length;
    if (sameClub >= MAX_PER_CLUB) {
      return { ok: false, reason: `Max ${MAX_PER_CLUB} atlete dello stesso club` };
    }
    if (this.getCreditsLeft() < a.price) {
      return { ok: false, reason: `Crediti insufficienti (servono ${a.price} cr)` };
    }
    this.athletes.push(athleteId);
    if (!this.captainId) this.captainId = a.id;
    this.save();
    return { ok: true, action: 'added' };
  }

  setCaptain(athleteId) {
    if (!this.athletes.includes(athleteId)) return false;
    this.captainId = athleteId;
    this.save();
    return true;
  }

  /** Instant balanced Auto-Draft within 500 credits so new players can jump straight in! */
  autoDraft() {
    this.teams = ['sincro_roller', 'roller_dreams']; // 135 + 104 = 239 cr
    this.athletes = [
      'sr_mandala',    // 52
      'mz_russo',      // 54
      'pb_lamalfa',    // 44
      'sr_sarti',      // 41
      'mz_tambe',      // 41
      'star_sousa',    // 43 -> athletes = 275? Wait 239+275=514 -> adjust!
    ];
    // Exact 496 cr balanced Championship Auto-Draft:
    this.teams = ['sincro_roller', 'quimera']; // 135 + 72 = 207 cr
    this.athletes = [
      'sr_mandala',    // 52
      'mz_russo',      // 54
      'pb_lamalfa',    // 44
      'star_artoni',   // 51
      'sr_gatti',      // 42
      'mz_magistrati', // 41 -> athletes = 284 -> Total = 491 cr <= 500!
    ];
    this.captainId = 'sr_mandala';
    this.save();
    return { ok: true, spent: this.getSpent(), left: this.getCreditsLeft() };
  }

  getMyRoster() {
    return {
      id: 'me',
      manager: this.managerName,
      teams: [...this.teams],
      athletes: [...this.athletes],
      captainId: this.captainId,
      isMe: true,
    };
  }

  getLeagueStandings() {
    const entries = [
      this.getMyRoster(),
      ...this.friends.map((f) => ({ ...f, isFriend: true })),
      ...FANTA_BOT_LEAGUE.map((b) => ({ ...b, isBot: true })),
    ];

    const table = entries.map((entry) => {
      const season = scoreRosterSeason(entry);
      const lastMd = season.byMatchday[season.byMatchday.length - 1];
      return {
        ...entry,
        grandTotal: season.grandTotal,
        lastRoundPts: lastMd ? lastMd.result.total : 0,
        complete: entry.teams.length === FANTA_TEAM_SLOTS && entry.athletes.length === FANTA_ATHLETE_SLOTS,
      };
    });

    table.sort((a, b) => b.grandTotal - a.grandTotal);
    return table;
  }

  // -------------------------------------------------------------------------
  // Zero-Backend Friend Sharing via Compact URL Code (?fanta=...)
  // -------------------------------------------------------------------------

  encodeShareCode() {
    const payload = {
      m: this.managerName,
      t: this.teams,
      a: this.athletes,
      c: this.captainId,
    };
    const json = JSON.stringify(payload);
    if (typeof btoa === 'function') {
      return btoa(unescape(encodeURIComponent(json)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    }
    return Buffer.from(json, 'utf8').toString('base64url');
  }

  static decodeShareCode(code) {
    try {
      const clean = String(code || '').trim();
      if (!clean) return null;
      let json;
      if (typeof atob === 'function') {
        const b64 = clean.replace(/-/g, '+').replace(/_/g, '/');
        json = decodeURIComponent(escape(atob(b64)));
      } else {
        json = Buffer.from(clean, 'base64url').toString('utf8');
      }
      const p = JSON.parse(json);
      if (!p || !Array.isArray(p.t) || !Array.isArray(p.a)) return null;
      const validTeams = p.t.filter((id) => TEAM_MAP.has(id)).slice(0, FANTA_TEAM_SLOTS);
      const validAthletes = p.a.filter((id) => ATHLETE_MAP.has(id)).slice(0, FANTA_ATHLETE_SLOTS);
      if (!validTeams.length && !validAthletes.length) return null;
      // Verify legal budget!
      let cost = 0;
      for (const id of validTeams) cost += TEAM_MAP.get(id).price;
      for (const id of validAthletes) cost += ATHLETE_MAP.get(id).price;
      if (cost > FANTA_BUDGET) return null;

      return {
        id: 'friend_' + clean.slice(0, 8),
        manager: String(p.m || 'Amico FantaRoller').slice(0, 22),
        teams: validTeams,
        athletes: validAthletes,
        captainId: validAthletes.includes(p.c) ? p.c : (validAthletes[0] || null),
      };
    } catch (_e) {
      return null;
    }
  }

  importFriendCode(codeOrUrl) {
    let raw = String(codeOrUrl || '').trim();
    const match = raw.match(/[?&]fanta=([A-Za-z0-9_-]+)/);
    if (match) raw = match[1];
    const decoded = FantaRollerEngine.decodeShareCode(raw);
    if (!decoded) return { ok: false, reason: 'Codice FantaRoller non valido' };
    // Avoid duplicates
    const existingIdx = this.friends.findIndex((f) => f.id === decoded.id || f.manager === decoded.manager);
    if (existingIdx >= 0) this.friends[existingIdx] = decoded;
    else this.friends.push(decoded);
    this.save();
    return { ok: true, friend: decoded };
  }

  // -------------------------------------------------------------------------
  // Persistence
  // -------------------------------------------------------------------------

  save() {
    if (!this.storage) return;
    try {
      this.storage.setItem(FANTA_SAVE_KEY, JSON.stringify({
        managerName: this.managerName,
        teams: this.teams,
        athletes: this.athletes,
        captainId: this.captainId,
        selectedMatchdayId: this.selectedMatchdayId,
        friends: this.friends,
      }));
    } catch (_e) {
      // ignore storage quota errors
    }
  }

  load() {
    if (!this.storage) return false;
    try {
      const raw = this.storage.getItem(FANTA_SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d || typeof d !== 'object') return false;
      if (typeof d.managerName === 'string' && d.managerName.trim()) this.managerName = d.managerName.trim();
      if (Array.isArray(d.teams)) this.teams = d.teams.filter((id) => TEAM_MAP.has(id)).slice(0, FANTA_TEAM_SLOTS);
      if (Array.isArray(d.athletes)) this.athletes = d.athletes.filter((id) => ATHLETE_MAP.has(id)).slice(0, FANTA_ATHLETE_SLOTS);
      if (this.athletes.includes(d.captainId)) this.captainId = d.captainId;
      if (typeof d.selectedMatchdayId === 'string') this.selectedMatchdayId = d.selectedMatchdayId;
      if (Array.isArray(d.friends)) this.friends = d.friends.slice(0, 12);
      return true;
    } catch (_e) {
      return false;
    }
  }
}

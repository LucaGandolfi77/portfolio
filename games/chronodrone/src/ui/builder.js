/* The Track Builder: a top-down map you can edit with a finger, share codes, your saved
 * tracks, this week's contest and today's anomaly. */
import { LEVELS } from '../worlds/index.js';
import { cleanTrack, decode, encode, LIMITS, trackId, WORLD_IDS } from '../builder/codes.js';
import { dailyAnomaly, trackMission, weeklyTrack } from '../builder/tracks.js';
import { WORLDS } from '../worlds/map.js';
import { load, store } from '../../../_kit/storage.js';

const KEY = 'chronodrone.tracks.v1';
const SPAN = 70;        // metres shown across the map
const $ = id => document.getElementById(id);

export function createBuilder({ i18n, onFly, onClose }) {
  const t = (key, vars) => i18n.t(`build.${key}`, vars);
  const canvas = $('map');
  const ink = canvas.getContext('2d');
  const saved = load(KEY, { tracks: [] });
  let track = fresh(), picked = 0, drag = false, active = false;

  function fresh() {
    return { name: '', world: 'hangar', laps: 2, gates: [{ x: 0, y: 3, z: 4, yaw: 0 }, { x: 0, y: 4, z: -8, yaw: 0 }] };
  }

  const toMap = (x, z) => [(x / SPAN + 0.5) * canvas.width, ((z - 2) / SPAN + 0.5) * canvas.height];
  const fromMap = e => {
    const box = canvas.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width - 0.5) * SPAN, z: ((e.clientY - box.top) / box.height - 0.5) * SPAN + 2 };
  };

  function draw() {
    const level = LEVELS[track.world];
    const scale = canvas.width / SPAN;
    ink.fillStyle = '#0b1228';
    ink.fillRect(0, 0, canvas.width, canvas.height);
    ink.fillStyle = '#34406a';
    for (const b of [...(level.boxes ?? []), ...level.solids, ...level.crates.map(c => ({ x: c.x, z: c.z, w: c.s, d: c.s }))]) {
      const [x, y] = toMap(b.x - b.w / 2, b.z - b.d / 2);
      ink.fillRect(x, y, b.w * scale, b.d * scale);
    }
    const [sx, sy] = toMap(level.spawn.x, level.spawn.z);
    ink.strokeStyle = '#ffd166';
    ink.lineWidth = 3;
    ink.beginPath(); ink.arc(sx, sy, 8, 0, 7); ink.stroke();
    ink.strokeStyle = '#4de8ff55';
    ink.beginPath();
    track.gates.forEach((g, i) => ink[i ? 'lineTo' : 'moveTo'](...toMap(g.x, g.z)));
    ink.closePath(); ink.stroke();
    track.gates.forEach((g, i) => {
      const [x, y] = toMap(g.x, g.z);
      const ax = Math.cos(g.yaw) * 1.8 * scale, ay = -Math.sin(g.yaw) * 1.8 * scale;
      ink.strokeStyle = i === picked ? '#ff6bb0' : '#4de8ff';
      ink.lineWidth = i === picked ? 8 : 5;
      ink.beginPath(); ink.moveTo(x - ax, y - ay); ink.lineTo(x + ax, y + ay); ink.stroke();
      ink.fillStyle = '#fff';
      ink.font = 'bold 18px system-ui';
      ink.fillText(String(i + 1), x + 6, y - 8);
    });
    const g = track.gates[picked];
    $('build-info').textContent = t('info', { n: picked + 1, of: track.gates.length, h: g.y.toFixed(1), laps: track.laps });
  }

  function sync() {
    $('build-world').replaceChildren(...WORLD_IDS.map(id => new Option(WORLDS.find(w => w.id === id).name[i18n.getLang()], id)));
    $('build-world').value = track.world;
    $('build-name').value = track.name;
    $('build-laps').value = String(track.laps);
    $('build-saved').replaceChildren(...saved.tracks.map((one, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'chip';
      button.dataset.saved = i;
      button.textContent = one.name || `${t('track')} ${i + 1}`;
      button.addEventListener('click', () => { track = structuredClone(one); picked = 0; sync(); });
      return button;
    }));
    draw();
  }

  const say = text => { $('build-msg').textContent = text; };
  const change = fn => () => { fn(track.gates[picked]); draw(); };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  const ghostOf = one => {
    const ghost = load(`chronodrone.ghost.track-${trackId(one)}`);
    return ghost.line ? ghost : null;
  };

  function keep() {
    const one = cleanTrack(track);
    const id = trackId(one);
    saved.tracks = [one, ...saved.tracks.filter(x => trackId(x) !== id)].slice(0, 20);
    store(KEY, saved);
    sync();
    return one;
  }

  const actions = {
    add() {
      if (track.gates.length >= LIMITS.gates) return say(t('full'));
      const g = track.gates[picked];
      track.gates.splice(++picked, 0, { ...g, x: Math.min(30, g.x + 5) });
      draw();
    },
    remove() {
      if (track.gates.length <= LIMITS.minGates) return say(t('few'));
      track.gates.splice(picked, 1);
      picked = Math.max(0, picked - 1);
      draw();
    },
    next() { picked = (picked + 1) % track.gates.length; draw(); },
    up: change(g => { g.y = Math.min(30, g.y + 0.5); }),
    down: change(g => { g.y = Math.max(1.5, g.y - 0.5); }),
    left: change(g => { g.yaw = wrap(g.yaw + Math.PI / 12); }),
    right: change(g => { g.yaw = wrap(g.yaw - Math.PI / 12); }),
    clear() { track = fresh(); picked = 0; sync(); },
    save() { keep(); say(t('saved')); },
    fly() { onFly(trackMission(keep()), false); },
    async share() {
      const one = keep();
      const code = encode(one, ghostOf(one));
      $('build-code').value = code;
      try {
        await navigator.clipboard.writeText(code);
        say(t(ghostOf(one) ? 'copiedGhost' : 'copied'));
      } catch {
        $('build-code').select();
        say(t('copyByHand'));
      }
    },
    import() {
      try {
        const { track: one, ghost } = decode($('build-code').value);
        track = one;
        picked = 0;
        keep();
        // a friend's ghost is the one to beat on this track
        if (ghost) store(`chronodrone.ghost.track-${trackId(one)}`, ghost);
        say(t(ghost ? 'importedGhost' : 'imported'));
      } catch {
        say(t('badCode'));
      }
    },
    weekly() {
      const week = weeklyTrack(new Date());
      const best = ghostOf(cleanTrack(week));
      onFly(trackMission(cleanTrack(week), best ? { brief: { en: `This week’s track. Time to beat: ${best.time.toFixed(2)} s.`, it: `La pista della settimana. Tempo da battere: ${best.time.toFixed(2)} s.` } } : {}), false);
    },
    daily() { onFly(dailyAnomaly(new Date()), false); }
  };

  for (const button of document.querySelectorAll('[data-build]')) button.addEventListener('click', () => { say(''); actions[button.dataset.build](); });
  $('build-world').addEventListener('change', e => { track.world = e.target.value; draw(); });
  $('build-name').addEventListener('input', e => { track.name = e.target.value.slice(0, LIMITS.name); });
  $('build-laps').addEventListener('change', e => { track.laps = Number(e.target.value); draw(); });
  canvas.addEventListener('pointerdown', e => {
    const p = fromMap(e);
    const near = track.gates.map((g, i) => [Math.hypot(g.x - p.x, g.z - p.z), i]).sort((a, b) => a[0] - b[0])[0];
    if (near[0] < 4) picked = near[1];
    else Object.assign(track.gates[picked], { x: Math.round(p.x * 2) / 2, z: Math.round(p.z * 2) / 2 });
    drag = true;
    canvas.setPointerCapture(e.pointerId);
    draw();
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    const p = fromMap(e);
    Object.assign(track.gates[picked], { x: Math.round(p.x * 2) / 2, z: Math.round(p.z * 2) / 2 });
    draw();
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { drag = false; });
  $('build-back').addEventListener('click', () => { api.close(); active = false; onClose(); });
  i18n.onChange(() => { if (active) sync(); });

  const api = {
    open() { active = true; $('builder').hidden = false; say(''); sync(); $('build-back').focus(); },
    close() { $('builder').hidden = true; },
    get active() { return active; }
  };
  return api;
}

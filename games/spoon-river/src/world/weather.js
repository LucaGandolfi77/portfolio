/* Weather logic for Oak Hill (pure: no Three.js, no DOM).
 * `strength` channels glide towards the chosen weather, so rain starts and stops softly and the
 * ground dries, or the snow melts, long after the sky has cleared.
 */
export const WEATHER_MODES = ['auto', 'clear', 'wind', 'rain', 'snow'];

const TARGETS = {
  clear: { rain: 0, snow: 0, wind: 1, cloud: 0 },
  wind: { rain: 0, snow: 0, wind: 2.5, cloud: 0.25 },
  rain: { rain: 1, snow: 0, wind: 1.5, cloud: 0.85 },
  snow: { rain: 0, snow: 1, wind: 0.7, cloud: 0.6 },
};

export const isWinter = date => [11, 0, 1].includes(date.getMonth());

/** The next kind of weather in "auto": never the same twice, snow only in the winter months. */
export function nextWeather(current, winter, rnd = Math.random) {
  const pool = [['clear', 5], ['wind', 3], [winter ? 'snow' : 'rain', 3], [winter ? 'rain' : 'wind', 1]]
    .filter(([k]) => k !== current);
  let r = rnd() * pool.reduce((s, [, w]) => s + w, 0);
  for (const [k, w] of pool) {
    r -= w;
    if (r <= 0) return k;
  }
  return pool[0][0];
}

export function createWeather(mode = 'auto', { date = new Date(), rnd = Math.random } = {}) {
  const winter = isWinter(date);
  const w = { mode, kind: TARGETS[mode] ? mode : 'clear', rain: 0, snow: 0, wind: 1, cloud: 0, wet: 0, cover: 0 };
  let timer = 100;
  // A chosen weather is already there when the hill opens
  Object.assign(w, TARGETS[w.kind]);
  w.wet = w.rain;
  w.cover = w.snow;

  return {
    now: w,
    setMode(next) {
      if (!WEATHER_MODES.includes(next) || next === w.mode) return;
      w.mode = next;
      if (next !== 'auto') w.kind = next;
      else timer = 60;
    },
    step(dt) {
      if (w.mode === 'auto') {
        timer -= dt;
        if (timer <= 0) {
          w.kind = nextWeather(w.kind, winter, rnd);
          timer = 110 + rnd() * 120;
        }
      }
      const target = TARGETS[w.kind];
      const a = Math.min(1, dt * 0.28);
      for (const k of ['rain', 'snow', 'wind', 'cloud']) w[k] += (target[k] - w[k]) * a;
      const approach = (v, goal, up, down) => (goal > v ? Math.min(goal, v + dt * up) : Math.max(goal, v - dt * down));
      w.wet = approach(w.wet, w.rain > 0.15 ? w.rain : w.cover * 0.25, 0.06, 0.012);
      w.cover = approach(w.cover, w.snow > 0.15 ? w.snow : 0, 0.03, w.rain > 0.3 ? 0.05 : 0.015);
    },
  };
}

import { fogDensity, weatherAt, type Weather } from './WeatherSystem';
// One game minute per second of active play. Begin in golden light.
export function calendar(elapsed: number, offset = 0, override?: Weather) {
  const total = Math.floor(17 * 60 + elapsed + offset);
  const day = Math.floor(total / 1440),
    minute = total % 1440,
    hour = minute / 60;
  const season = Math.floor(day / 3) % 4;
  const weather = weatherAt(day, minute, season, override);
  const dusk = Math.min(1, Math.max(0, (hour - 18) / 2, (7 - hour) / 2));
  return {
    day,
    minute,
    hour,
    season,
    dusk,
    weather,
    rain: weather === 'rain',
    snow: weather === 'snow',
    fog: weather === 'fog',
    /** 1 in the thick fog of the Bassa (60–80 m), 0.45 in a light fog, 0 otherwise. */
    mist: fogDensity(weather, day, minute, season),
    time: String(Math.floor(hour)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0')
  };
}

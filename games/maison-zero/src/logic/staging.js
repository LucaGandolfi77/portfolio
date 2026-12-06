/* Venues, lights and soundtracks, with the moods each one flatters. Rendering reads the same ids. */

export const VENUES = [
  { id: 'warehouse', name: 'Brutalist Concrete Warehouse', moods: ['streetwear', 'dystopian', 'gothic', 'tailoring'], cost: 28000, indoor: true },
  { id: 'nave', name: 'Parisian Glass Nave', moods: ['couture', 'heritage', 'tailoring', 'tweed'], cost: 52000, indoor: true },
  { id: 'flooded', name: 'Flooded Mirror Runway', moods: ['sculptural', 'surreal', 'gothic', 'minimal'], cost: 61000, indoor: true },
  { id: 'metro', name: 'Abandoned Metro Station', moods: ['streetwear', 'nocturnal', 'deconstructed', 'dystopian'], cost: 34000, indoor: true },
  { id: 'brutvilla', name: 'Sunlit Brutalist Villa', moods: ['quiet', 'minimal', 'resort', 'geometric'], cost: 45000, indoor: false }
];
/* Cruise only: the destination is fixed by the year. */
export const DESTINATION_VENUES = [
  { id: 'villa', name: 'Cliffside Lemon-Grove Villa', moods: ['resort', 'heritage', 'quiet', 'draped'], cost: 90000, indoor: false, destination: true },
  { id: 'desert', name: 'Desert Monolith', moods: ['sculptural', 'minimal', 'dystopian', 'gothic'], cost: 110000, indoor: false, destination: true },
  { id: 'temple', name: 'Temple Garden Pavilion', moods: ['minimal', 'draped', 'quiet', 'couture'], cost: 100000, indoor: false, destination: true }
];
export const ALL_VENUES = [...VENUES, ...DESTINATION_VENUES];
export const VENUE = Object.fromEntries(ALL_VENUES.map(v => [v.id, v]));

export const LIGHTS = [
  { id: 'strobe', name: 'Harsh Strobe', moods: ['streetwear', 'nocturnal', 'dystopian', 'deconstructed'] },
  { id: 'golden', name: 'Golden Hour', moods: ['resort', 'quiet', 'heritage', 'couture', 'draped'] },
  { id: 'cold', name: 'Cold Industrial', moods: ['minimal', 'geometric', 'ugly-chic', 'deconstructed', 'tailoring'] },
  { id: 'noir', name: 'Spotlight Noir', moods: ['nocturnal', 'gothic', 'tailoring', 'surreal', 'sculptural'] }
];
export const LIGHT = Object.fromEntries(LIGHTS.map(l => [l.id, l]));

export const TRACKS = [
  { id: 'techno', name: '128 BPM Techno', phrase: '128 BPM techno', bpm: 128, moods: ['streetwear', 'nocturnal', 'dystopian'] },
  { id: 'strings', name: 'Minimalist Strings', phrase: 'minimalist strings', bpm: 72, moods: ['couture', 'heritage', 'quiet', 'tailoring', 'draped'] },
  { id: 'drone', name: 'Industrial Drone', phrase: 'industrial drone', bpm: 40, moods: ['gothic', 'deconstructed', 'minimal', 'sculptural', 'surreal'] },
  { id: 'silent', name: 'Silent Runway', phrase: 'silence', bpm: 0, moods: ['couture', 'minimal', 'quiet'] }
];
export const TRACK = Object.fromEntries(TRACKS.map(t => [t.id, t]));

export function defaultSetup(season, destination) {
  return { venue: destination && season === 'CR' ? destination : 'warehouse', lights: 'cold', track: 'techno', fog: false, rain: false };
}

/* How well the staging fits the collection's tags (0..1), with per-element fits for the critic. */
export function stagingFit(setup, tags) {
  const tagCount = {};
  for (const t of tags) tagCount[t] = (tagCount[t] || 0) + 1;
  const total = tags.length || 1;
  const fit = moods => Math.min(1, moods.reduce((n, m) => n + (tagCount[m] || 0), 0) / total * 1.8);
  const venue = fit(VENUE[setup.venue]?.moods || []);
  const lights = fit(LIGHT[setup.lights]?.moods || []);
  const track = fit(TRACK[setup.track]?.moods || []);
  let atmosphere = 0;
  const dark = ['gothic', 'nocturnal', 'dystopian', 'surreal'].some(m => tagCount[m]);
  if (setup.fog) atmosphere += dark ? 0.08 : -0.03;
  if (setup.rain) atmosphere += VENUE[setup.venue]?.indoor ? 0.06 : -0.04;
  const score = Math.max(0, Math.min(1, venue * 0.38 + lights * 0.32 + track * 0.3 + atmosphere));
  return { score: Math.round(score * 100) / 100, venue, lights, track };
}

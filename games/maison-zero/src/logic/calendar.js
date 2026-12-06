/* The fashion year: what is shown when, and what the critics expect of each season. */

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/* targetWeight: the fabric weight the season wants (1 sheer … 5 shearling).
 * moods: palette moods that read as right. costX/ordersX/prestigeX scale the economy. */
export const SEASONS = {
  FW: {
    id: 'FW', name: 'Fall/Winter Ready-to-Wear', short: 'FW', targetWeight: 3.8, tolerance: 1.1,
    moods: ['dark', 'earthy', 'neutral'], offMoods: ['bleached'], layering: true,
    costX: 1, ordersX: 1, prestigeX: 1, weather: ['February blizzard', 'sleet-grey morning', 'frozen drizzle'],
    brief: 'Heavy wool, shearling and leather, dark earthy tones, layering. Sheer summer fabrics need an avant-garde reason.'
  },
  SS: {
    id: 'SS', name: 'Spring/Summer Ready-to-Wear', short: 'SS', targetWeight: 1.9, tolerance: 1.1,
    moods: ['vivid', 'bleached', 'neutral'], offMoods: ['dark'], layering: false,
    costX: 1, ordersX: 1, prestigeX: 1, weather: ['late-September heat', 'sticky Indian summer', 'bright October glare'],
    brief: 'Silk organza, raw linen, fluid draping, vivid or sun-bleached palettes, architectural cut-outs.'
  },
  HC: {
    id: 'HC', name: 'Haute Couture', short: 'HC', targetWeight: 2.8, tolerance: 2.2,
    moods: ['bridal', 'metal', 'dark', 'neutral', 'vivid'], offMoods: [], couture: true,
    costX: 2.2, ordersX: 0.25, prestigeX: 1.4, weather: ['hushed salon light', 'gilded afternoon', 'candle-warm evening'],
    brief: 'By invitation only. No commercial constraints: maximum craft, hand-beading, sculptural silhouettes. Enormous cost, large prestige.'
  },
  CR: {
    id: 'CR', name: 'Cruise / Resort', short: 'RESORT', targetWeight: 2.6, tolerance: 1.3,
    moods: ['bleached', 'neutral', 'earthy', 'vivid'], offMoods: [], destination: true,
    costX: 1.25, ordersX: 1.6, prestigeX: 0.8, weather: ['May sea breeze', 'desert dusk', 'temple-garden drizzle'],
    brief: 'A destination show. Relaxed luxury, transitional weights, strong buyer orders.'
  }
};

export const COUTURE_INVITE = 55;

/* The year's fixed events. Month is 0-based. */
const YEAR = [
  { month: 0, season: 'HC', code: yy => `HC SS${yy}` },
  { month: 1, season: 'FW', code: yy => `FW${yy}` },
  { month: 4, season: 'CR', code: yy => `RESORT ${yy + 1}` },
  { month: 6, season: 'HC', code: yy => `HC FW${yy}` },
  { month: 8, season: 'SS', code: yy => `SS${yy + 1}` }
];
export const EVENTS_PER_YEAR = YEAR.length;
export const START_YEAR = 2027;
export const START_INDEX = 1;   // the first playable event: FW27, February 2027

/* Event number n (0-based from January 2027) → a concrete event. */
export function eventAt(n) {
  const year = START_YEAR + Math.floor(n / YEAR.length);
  const slot = YEAR[((n % YEAR.length) + YEAR.length) % YEAR.length];
  const yy = year % 100;
  return {
    n, year, month: slot.month, monthName: MONTHS[slot.month], season: slot.season,
    code: slot.code(yy), invitation: slot.season === 'HC'
  };
}

/* Haute Couture is by invitation: below the prestige bar the slot is skipped. */
export function invited(event, prestige) {
  return !event.invitation || prestige >= COUTURE_INVITE;
}

/* The next event the house can actually show at, from n onwards. */
export function nextShow(n, prestige) {
  for (let i = n; i < n + YEAR.length + 1; i++) {
    const e = eventAt(i);
    if (invited(e, prestige)) return e;
  }
  return eventAt(n);
}

export function yearEvents(year) {
  const first = (year - START_YEAR) * YEAR.length;
  return YEAR.map((_, i) => eventAt(first + i));
}

export const DESTINATIONS = ['villa', 'desert', 'temple'];
/* Cruise rotates destinations by year. */
export function destinationFor(year) {
  return DESTINATIONS[((year - START_YEAR) % DESTINATIONS.length + DESTINATIONS.length) % DESTINATIONS.length];
}

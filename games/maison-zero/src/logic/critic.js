/* The critic engine: turns what actually happened into a short, sharp review for KERF.
 * Every sentence is built from facts in `facts`; nothing is random except word choice. */
import { COLOUR, FABRIC, GARMENT, FIT } from './data.js';
import { VENUE, LIGHT, TRACK } from './staging.js';
import { SEASONS } from './calendar.js';

export const MAGAZINE = 'KERF';
export const MAGAZINE_TAGLINE = 'The Quarterly of the Cut';

const OPENERS = [
  [9, ['A triumphant', 'A ferocious', 'An instant-archive']],
  [7.5, ['An assured', 'A razor-clean', 'A quietly thrilling']],
  [6, ['A promising', 'A handsome', 'A mostly persuasive']],
  [4.5, ['An uneven', 'A half-finished', 'A nervy']],
  [0, ['A bewildering', 'A muddled', 'An airless']]
];

const SUBJECTS = {
  tailoring: ['study in brutalist tailoring', 'lesson in razor tailoring'],
  oversized: ['exercise in architectural volume', 'argument for taking up space'],
  streetwear: ['dispatch from the end of the weather', 'riot of technical outerwear'],
  dystopian: ['dispatch from the end of the weather', 'survival manual in olive and black'],
  deconstructed: ['anatomy lesson in undone seams', 'collection worn inside out on purpose'],
  gothic: ['sermon in dust and black', 'procession of elongated shadows'],
  couture: ['hymn to the human hand', 'devotional in hand-finished craft'],
  quiet: ['lesson in saying nothing, expensively', 'murmur of heavy wool'],
  tweed: ['love letter to bouclé', 'portrait of braided proportion'],
  heritage: ['salute to old proportions', 'polished family album'],
  resort: ['postcard in loose linen', 'long lunch in liquid silk'],
  surreal: ['fever dream in brass', 'anatomy of a dream'],
  nocturnal: ['after-hours study in black', 'four-a.m. portrait of the city'],
  minimal: ['exercise in restraint', 'essay in subtraction'],
  sculptural: ['essay in sculpture', 'gallery of wearable architecture'],
  geometric: ['geometry problem solved in nylon', 'proof in pleats'],
  'ugly-chic': ['defence of difficult taste', 'beautiful argument with good taste'],
  draped: ['study in liquid drape', 'slow pour of fabric'],
  bridal: ['vigil for the bride', 'procession towards white']
};

const pick = (list, random) => list[Math.floor(random() * list.length) % list.length];
const lower = s => s.toLowerCase();

export function describeLook(look) {
  const g = GARMENT[look.outerwear]?.shape ? GARMENT[look.outerwear] : GARMENT[look.base];
  const fit = FIT[look.fit];
  const fitWord = fit.id === 'tailored' ? '' : `${lower(fit.name)} `;
  return `${fitWord}${lower(g.name)} in ${lower(COLOUR[look.colour].name)} ${lower(FABRIC[look.fabric].name)}`;
}

/* facts: { score, editorScore, season, event, looks, stats, coherence, setup, staging, seating,
 *          seatEval, drama, crisis, crisisFx, eggs: {pureCraft, coty, upcycled, editorTen}, dominant, bestLook, rivalEcho } */
export function writeReview(facts, random) {
  const { score, season, event, looks, coherence: coh, setup, staging } = facts;
  const S = SEASONS[season];
  const opener = pick(OPENERS.find(([min]) => score >= min)[1], random);
  const subject = pick(SUBJECTS[facts.dominant] || SUBJECTS.minimal, random);
  const weather = S.weather[(event.year + event.month) % S.weather.length];

  // the "though…" clause: the most specific failure we can name
  let though = '';
  const issue = coh.seasonal.issues[0];
  if (issue?.kind === 'sheer-in-winter') {
    though = `, though Look ${issue.look + 1}'s ${lower(FABRIC[issue.fabric].name)} felt confused in a ${weather}`;
  } else if (issue?.kind === 'fur-in-summer') {
    though = `, though Look ${issue.look + 1}'s ${lower(FABRIC[issue.fabric].name)} was cruel in the ${weather}`;
  } else if (issue?.kind === 'thin-craft') {
    though = `, though Look ${issue.look + 1} looked machine-finished in a room built for hands`;
  } else if (coh.colour.tones > 4) {
    though = `, though ${coh.colour.tones} tones in ${looks.length} looks blurred the story`;
  } else if (coh.silhouette.score < 55) {
    though = ', though the running order never found its peak';
  } else if (staging.score < 0.25) {
    though = `, though the ${lower(VENUE[setup.venue].name)} fought the clothes all the way`;
  }
  const headline = `${opener} ${subject}${though}.`;

  const lines = [headline];
  const best = facts.bestLook;
  if (best != null) lines.push(`Look ${best + 1}, a ${describeLook(looks[best])}, is the image of the season.`);

  const goodVenue = staging.venue >= 0.5, goodLight = staging.lights >= 0.5, goodTrack = staging.track >= 0.5;
  const lightName = LIGHT[setup.lights].name, trackName = TRACK[setup.track].phrase;
  if (goodVenue && goodLight) lines.push(`${lightName} in the ${lower(VENUE[setup.venue].name)} did half the styling.`);
  else if (!goodLight && goodTrack) lines.push(`${lightName} flattened the textures; the ${trackName} rescued the mood.`);
  else if (goodLight && !goodTrack && setup.track !== 'silent') lines.push(`${lightName} flattered the cloth; the ${trackName} did not.`);
  else if (!goodVenue && !goodLight) lines.push(`Nobody asked why the ${lower(VENUE[setup.venue].name)}, or why ${lower(lightName)}.`);

  if (facts.eggs?.pureCraft) lines.push('There was no music at all. You could hear the beading move, and the room held its breath for every seam.');
  if (setup.fog && setup.rain) lines.push('Fog and indoor rain gave the whole thing the feel of a weather report from a better planet.');
  if (facts.drama?.happened) lines.push(`The front row upstaged the runway: ${facts.drama.line}.`);
  else if (facts.seatEval?.pairs?.some(p => p.kind === 'rivals')) lines.push(`The seating plan did its job: ${facts.seatEval.pairs.find(p => p.kind === 'rivals').line}.`);
  if (facts.crisisFx) lines.push(`Backstage nearly won: ${facts.crisisFx.line}.`);
  if (facts.eggs?.upcycled) lines.push('Some of the cloth came back from last season’s cutting room, and it showed in the best way.');
  if (facts.rivalEcho) lines.push(`At moments it was a little too fond of ${facts.rivalEcho}.`);

  const editorLine = facts.editorScore >= 10
    ? 'The Editor in 1A removed her sunglasses. Briefly.'
    : facts.editorScore >= 8 ? 'The Editor in 1A did not check her phone once.'
    : facts.editorScore >= 6 ? 'The Editor in 1A left before the finale bow, which is normal.'
    : 'The Editor in 1A was seen yawning behind her sunglasses.';

  const viral = facts.eggs?.coty
    ? `GOING VIRAL: the finale in ${COLOUR[looks[looks.length - 1].colour].name.toUpperCase()} turned out to be the colour everyone will wear this year.`
    : null;

  return { headline, body: lines.slice(1), editorLine, viral, quote: headline, magazine: MAGAZINE };
}

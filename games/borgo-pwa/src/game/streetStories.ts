/** «Storie di strada»: a short chain of driving missions told by three recurring
 * characters. Pure logic: the app feeds it the player's position and car state each
 * frame and renders what it returns (waypoint, timer, cutscenes, outcomes). */
export type Pt = { x: number; z: number };
export type Lang = 'it' | 'en';
type L = { it: string; en: string };

export type CharacterId = 'gigi' | 'rita' | 'nadia';
export const CHARACTERS: Record<CharacterId, { name: string; role: L; look: 'citizen1'|'citizen2'|'citizen3'|'citizen4' }> = {
  gigi: { name: 'Gigi', role: { it: 'meccanico', en: 'mechanic' }, look: 'citizen1' },
  rita: { name: 'Rita', role: { it: 'centralino dei taxi', en: 'taxi dispatcher' }, look: 'citizen2' },
  nadia: { name: 'Nadia', role: { it: 'fotoreporter', en: 'photojournalist' }, look: 'citizen3' }
};

export interface Line { who: CharacterId; text: L }
export type StoryStep =
  | { kind: 'board'; label: L }
  | { kind: 'reach'; at: Pt; radius: number; label: L; limit?: number; inCar?: boolean }
  | { kind: 'careful'; at: Pt; radius: number; label: L; maxBumps: number }
  | { kind: 'follow'; path: Pt[]; speed: number; label: L; far: number; lose: number }
  /** On foot at the spot while the subject (the high-speed train) is in shot. */
  | { kind: 'photo'; at: Pt; radius: number; label: L };
export interface Mission {
  id: string;
  title: L;
  giver: CharacterId;
  /** Where the giver waits (on the pavement, close to a road). */
  meet: Pt;
  intro: Line[];
  steps: StoryStep[];
  outro: Line[];
  /** The run takes place in the thick fog of the Bassa, whatever the forecast. */
  weather?: 'fog';
  /** The giver only waits between these hours (from ≤ hour < to). */
  hours?: readonly [number, number];
}

/** Whether the giver of `m` is out at this hour of the day. */
export function missionReady(m: Mission, hour: number): boolean {
  return !m.hours || (hour >= m.hours[0] && hour < m.hours[1]);
}
/** «all'alba (5–8)», for the toast that says who is waiting next. */
export function hoursLabel(m: Mission, lang: Lang): string {
  if (!m.hours) return '';
  const [a, b] = m.hours, it = lang === 'it';
  const when = a < 9 ? (it ? 'all’alba' : 'at dawn') : a >= 17 ? (it ? 'al tramonto' : 'at sunset') : (it ? 'di giorno' : 'by day');
  return `${when} (${a}:00–${b}:00)`;
}

// Meeting points are on the pavement; destinations sit on drivable roads (checked by a test).
const GARAGE: Pt = { x: 171, z: -88 }, PIAZZA: Pt = { x: -4, z: 34 }, PIAZZA_ROAD: Pt = { x: -38, z: 43 }, TEATRO: Pt = { x: -79, z: 55 };
// The east side: the Coduro bus stop, the Dolce Vita car park, Via Coduro and the ring-road level crossing.
const CODURO_STOP: Pt = { x: 1752.8, z: 722 }, DOLCE_VITA: Pt = { x: 2008.7, z: 783.6 }, CASELLA: Pt = { x: 2229.9, z: 1900 },
  CODURO_NORTH: Pt = { x: 2162.7, z: 1341.5 }, CODURO_SOUTH: Pt = { x: 2198.4, z: 2320 }, TANGENZIALE: Pt = { x: 2086.9, z: 568 };
export const STREET_MISSIONS: Mission[] = [
  {
    id: 'chiavi', title: { it: 'Le chiavi di Gigi', en: "Gigi's keys" }, giver: 'gigi', meet: GARAGE,
    intro: [
      { who: 'gigi', text: { it: 'Tu sei quello nuovo? Bene. Ho una macchina appena sistemata.', en: "You're the new one? Good. I've got a car I've just fixed." } },
      { who: 'gigi', text: { it: 'Fammi un giro fino a Piazza Garibaldi e torna qui. Voglio sentire come va.', en: 'Take her to Piazza Garibaldi and back. I want to hear how she runs.' } },
      { who: 'gigi', text: { it: 'E non metterci una vita: il cliente arriva tra poco.', en: "And don't take all day: the customer is coming soon." } }
    ],
    steps: [
      { kind: 'board', label: { it: 'Sali su un’auto', en: 'Get into a car' } },
      { kind: 'reach', at: PIAZZA_ROAD, radius: 10, inCar: true, limit: 150, label: { it: 'Guida fino a Piazza Garibaldi', en: 'Drive to Piazza Garibaldi' } },
      { kind: 'reach', at: GARAGE, radius: 10, inCar: true, limit: 150, label: { it: 'Torna da Gigi', en: 'Drive back to Gigi' } }
    ],
    outro: [{ who: 'gigi', text: { it: 'Il motore canta. E tu guidi meglio di quanto pensassi. Ripassa, eh.', en: 'The engine sings. And you drive better than I thought. Come back, eh.' } }]
  },
  {
    id: 'corsa', title: { it: 'Una corsa per Rita', en: 'A fare for Rita' }, giver: 'rita', meet: PIAZZA,
    intro: [
      { who: 'rita', text: { it: 'Pronto, centralino… ah, sei tu! Gigi mi ha parlato di te.', en: "Hello, dispatch… oh, it's you! Gigi told me about you." } },
      { who: 'rita', text: { it: 'Ho un signore davanti al Teatro Magnani che deve prendere il treno.', en: 'There is a gentleman outside the Teatro Magnani who has a train to catch.' } },
      { who: 'rita', text: { it: 'Tutti i miei taxi sono fuori. Lo porti tu in stazione? In fretta!', en: 'All my cabs are out. Can you take him to the station? Quickly!' } }
    ],
    steps: [
      { kind: 'board', label: { it: 'Sali su un’auto', en: 'Get into a car' } },
      { kind: 'reach', at: TEATRO, radius: 9, inCar: true, label: { it: 'Passa a prendere il cliente al Teatro', en: 'Pick up the passenger at the theatre' } },
      { kind: 'reach', at: { x: 184, z: -86 }, radius: 12, inCar: true, limit: 140, label: { it: 'Portalo in stazione prima del treno', en: 'Get him to the station before the train' } }
    ],
    outro: [{ who: 'rita', text: { it: 'Ha preso il treno al volo! Ti ha lasciato pure la mancia. Sei dei nostri.', en: 'He caught the train just in time! He even left you a tip. You are one of us.' } }]
  },
  {
    id: 'pedinamento', title: { it: 'Quella macchina rossa', en: 'That red car' }, giver: 'nadia', meet: TEATRO,
    intro: [
      { who: 'nadia', text: { it: 'Ssst. Vedi quella macchina rossa ferma sulla Via Emilia? Da giorni lascia volantini anonimi in tutto il borgo.', en: 'Shh. See that red car parked on the Via Emilia? For days it has been leaving anonymous leaflets all over town.' } },
      { who: 'nadia', text: { it: 'Voglio sapere dove va. Seguila, ma non troppo vicino… e non perderla.', en: 'I want to know where it goes. Follow it, not too close… and do not lose it.' } }
    ],
    steps: [
      { kind: 'board', label: { it: 'Sali su un’auto', en: 'Get into a car' } },
      { kind: 'follow', path: [{ x: -150, z: 12 }, { x: -234, z: 8 }, { x: -330, z: -48 }], speed: 7.5, far: 55, lose: 6,
        label: { it: 'Segui la macchina rossa senza perderla', en: 'Follow the red car without losing it' } }
    ],
    outro: [{ who: 'nadia', text: { it: 'Porta Sud… una vecchia tipografia! Adesso ho la mia storia. Ti devo un caffè.', en: 'The south gate… an old print shop! Now I have my story. I owe you a coffee.' } }]
  },
  {
    id: 'graffio', title: { it: 'Senza un graffio', en: 'Not a scratch' }, giver: 'gigi', meet: GARAGE,
    intro: [
      { who: 'gigi', text: { it: 'Questa è dell’avvocato. Appena verniciata. Va portata davanti al Duomo.', en: "This one belongs to the lawyer. Fresh paint. It goes to the cathedral." } },
      { who: 'gigi', text: { it: 'Se la righi, la vernice la paghi tu. Piano, mi raccomando.', en: 'If you scratch it, you pay for the paint. Gently, please.' } }
    ],
    steps: [
      { kind: 'board', label: { it: 'Sali su un’auto', en: 'Get into a car' } },
      { kind: 'careful', at: { x: -246, z: 22 }, radius: 10, maxBumps: 2, label: { it: 'Porta l’auto al Duomo senza urti', en: 'Bring the car to the cathedral without bumps' } }
    ],
    outro: [{ who: 'gigi', text: { it: 'L’avvocato non si è accorto di niente. Perfetto. Stasera Rita organizza una cosa: vai in piazza.', en: "The lawyer noticed nothing. Perfect. Rita is planning something tonight: go to the square." } }]
  },
  {
    id: 'notte', title: { it: 'La notte del borgo', en: 'The night of the borgo' }, giver: 'rita', meet: PIAZZA,
    intro: [
      { who: 'rita', text: { it: 'Eccoti! Stasera si fa il giro del borgo: cinque tappe, un solo giro.', en: 'There you are! Tonight is the town lap: five stops, one lap.' } },
      { who: 'nadia', text: { it: 'Io scatto le foto all’arrivo. Fammi un bel finale.', en: "I'll take the photos at the finish. Give me a good ending." } },
      { who: 'gigi', text: { it: 'E riportami la macchina intera, eh!', en: 'And bring my car back in one piece, eh!' } }
    ],
    steps: [
      { kind: 'board', label: { it: 'Sali su un’auto', en: 'Get into a car' } },
      { kind: 'reach', at: { x: 47, z: 164 }, radius: 11, inCar: true, limit: 75, label: { it: 'Tappa 1 · Parco', en: 'Stop 1 · Park' } },
      { kind: 'reach', at: { x: -264, z: 182 }, radius: 11, inCar: true, limit: 80, label: { it: 'Tappa 2 · San Pietro', en: 'Stop 2 · San Pietro' } },
      { kind: 'reach', at: { x: -330, z: -48 }, radius: 11, inCar: true, limit: 70, label: { it: 'Tappa 3 · Porta', en: 'Stop 3 · Gate' } },
      { kind: 'reach', at: { x: 205, z: -86 }, radius: 11, inCar: true, limit: 170, label: { it: 'Tappa 4 · Piazza della Repubblica', en: 'Stop 4 · Piazza della Repubblica' } },
      { kind: 'reach', at: PIAZZA_ROAD, radius: 10, inCar: true, limit: 145, label: { it: 'Traguardo · Piazza Garibaldi', en: 'Finish · Piazza Garibaldi' } }
    ],
    outro: [
      { who: 'nadia', text: { it: 'Clic! Questa va in prima pagina.', en: 'Click! This one goes on the front page.' } },
      { who: 'rita', text: { it: 'Il borgo è tuo, stanotte.', en: 'The borgo is yours tonight.' } },
      { who: 'gigi', text: { it: '…e la macchina è ancora intera. Quasi.', en: '…and the car is still in one piece. Almost.' } }
    ]
  },
  {
    id: 'nebbia', title: { it: 'La nebbia della Bassa', en: 'Fog on the plain' }, giver: 'rita', meet: PIAZZA, weather: 'fog',
    intro: [
      { who: 'rita', text: { it: 'Stamattina non si vede a un palmo dal naso. Il nebbione, quello vero della Bassa.', en: "This morning you can't see your hand in front of you. Real fog, the kind the plain is famous for." } },
      { who: 'rita', text: { it: 'Ho una signora al Teatro con il regionale delle otto. I miei autisti non escono, con questa.', en: 'There is a lady at the theatre for the eight o’clock regional. My drivers won’t go out in this.' } },
      { who: 'rita', text: { it: 'Tu guida piano e segui la minimappa: la strada la conosce lei, non i tuoi occhi.', en: 'Drive slowly and follow the minimap: it knows the road, your eyes do not.' } }
    ],
    steps: [
      { kind: 'board', label: { it: 'Sali su un’auto', en: 'Get into a car' } },
      { kind: 'reach', at: TEATRO, radius: 9, inCar: true, label: { it: 'Nella nebbia, passa dal Teatro', en: 'Through the fog, stop at the theatre' } },
      { kind: 'reach', at: { x: 184, z: -86 }, radius: 12, inCar: true, limit: 210, label: { it: 'Segui la minimappa fino alla stazione', en: 'Follow the minimap to the station' } }
    ],
    outro: [
      { who: 'rita', text: { it: 'Arrivata, e il treno era pure in ritardo per la nebbia. Come sempre.', en: 'She made it, and the train was late for the fog anyway. As always.' } },
      { who: 'gigi', text: { it: 'Guidare nella nebbia della Bassa: adesso sì che sei di qui.', en: 'Driving in the fog of the plain: now you really are from here.' } }
    ]
  },
  /* Chapter two: the east side, Coduro and Via Coduro. */
  {
    id: 'giornali', title: { it: 'I giornali dell’alba', en: 'Papers at dawn' }, giver: 'gigi', meet: GARAGE, hours: [5, 9],
    intro: [
      { who: 'gigi', text: { it: 'Il furgone dei giornali ha bucato e sta da me. Le Gazzette sono già caricate.', en: 'The newspaper van has a puncture and it is in my garage. The Gazzette are already loaded.' } },
      { who: 'gigi', text: { it: 'Prima una pila alla fermata di Coduro, poi il resto al Dolce Vita, che apre alle sei.', en: 'First a bundle at the Coduro bus stop, then the rest to the Dolce Vita, which opens at six.' } },
      { who: 'rita', text: { it: 'Gioia senza giornale non serve il caffè. Sbrigati.', en: 'Without the paper Gioia won’t serve coffee. Hurry.' } }
    ],
    steps: [
      { kind: 'board', label: { it: 'Sali su un’auto', en: 'Get into a car' } },
      { kind: 'reach', at: CODURO_STOP, radius: 10, inCar: true, limit: 300, label: { it: 'Prima pila alla fermata di Coduro', en: 'First bundle at the Coduro stop' } },
      { kind: 'reach', at: DOLCE_VITA, radius: 10, inCar: true, limit: 60, label: { it: 'Giornali al Dolce Vita', en: 'Papers to the Dolce Vita' } }
    ],
    outro: [
      { who: 'rita', text: { it: 'Gioia dice che il pensionato delle sette ha già la sua Gazzetta. Missione compiuta.', en: 'Gioia says the seven o’clock pensioner already has his Gazzetta. Job done.' } },
      { who: 'gigi', text: { it: 'Il furgone lo riporti tu domani? Scherzo. Forse.', en: 'Will you bring the van back tomorrow? Joking. Maybe.' } }
    ]
  },
  {
    id: 'coduro-sera', title: { it: 'Via Coduro al tramonto', en: 'Via Coduro at sunset' }, giver: 'gigi', meet: CODURO_NORTH, hours: [18, 21],
    intro: [
      { who: 'gigi', text: { it: 'Quelli di Casella dicono che Via Coduro è la strada più dritta della Bassa. Vediamo.', en: 'The Casella lot say Via Coduro is the straightest road on the plain. Let’s see.' } },
      { who: 'gigi', text: { it: 'Giù fino a Casella Vecchia, in fondo alla strada e di nuovo qui. Col sole basso, occhio ai trattori.', en: 'Down to Casella Vecchia, to the end of the road and back here. With the sun low, mind the tractors.' } }
    ],
    steps: [
      { kind: 'board', label: { it: 'Sali su un’auto', en: 'Get into a car' } },
      { kind: 'reach', at: CASELLA, radius: 11, inCar: true, limit: 82, label: { it: 'Tappa · Casella Vecchia', en: 'Checkpoint · Casella Vecchia' } },
      { kind: 'reach', at: CODURO_SOUTH, radius: 11, inCar: true, limit: 66, label: { it: 'Tappa · in fondo a Via Coduro', en: 'Checkpoint · end of Via Coduro' } },
      { kind: 'reach', at: CODURO_NORTH, radius: 11, inCar: true, limit: 135, label: { it: 'Traguardo · ritorno da Gigi', en: 'Finish · back to Gigi' } }
    ],
    outro: [
      { who: 'gigi', text: { it: 'Dritta è dritta. Ma tu l’hai fatta ancora più dritta.', en: 'Straight it is. But you made it even straighter.' } },
      { who: 'nadia', text: { it: 'Ho una foto di te controsole. Sembri un manifesto. A proposito, domani ho un lavoro per te.', en: 'I got a shot of you against the sun. You look like a poster. By the way, I have a job for you tomorrow.' } }
    ]
  },
  {
    id: 'alta-velocita', title: { it: 'Lo scatto dell’Alta Velocità', en: 'The high-speed shot' }, giver: 'nadia', meet: DOLCE_VITA,
    intro: [
      { who: 'nadia', text: { it: 'Il giornale vuole l’Alta Velocità al passaggio a livello della Tangenziale. Di corsa, non ferma.', en: 'The paper wants the high-speed train at the ring-road crossing. At full speed, it doesn’t stop.' } },
      { who: 'nadia', text: { it: 'Portami alle sbarre della Tangenziale, scendi e aspetta dietro le sbarre: quando arriva, è un attimo.', en: 'Take me to the ring-road barriers, get out and wait behind them: when it comes, it is over in a flash.' } }
    ],
    steps: [
      { kind: 'board', label: { it: 'Sali su un’auto', en: 'Get into a car' } },
      { kind: 'reach', at: TANGENZIALE, radius: 12, inCar: true, label: { it: 'Guida fino al passaggio a livello della Tangenziale', en: 'Drive to the ring-road level crossing' } },
      { kind: 'photo', at: TANGENZIALE, radius: 16, label: { it: 'Scendi e aspetta il treno AV dietro le sbarre', en: 'Get out and wait for the high-speed train behind the barriers' } }
    ],
    outro: [
      { who: 'nadia', text: { it: 'Eccolo! Mosso al punto giusto. Domani è in prima pagina.', en: 'There it is! Blurred just right. Front page tomorrow.' } },
      { who: 'rita', text: { it: 'Prima pagina? Allora il Dolce Vita ne compra dieci copie.', en: 'Front page? Then the Dolce Vita will buy ten copies.' } }
    ]
  }
];

export interface StreetsProgress { done: string[] }
export function readStreets(d: unknown): StreetsProgress {
  const done = (d as { done?: unknown } | null)?.done;
  return { done: STREET_MISSIONS.map(m => m.id).filter(id => Array.isArray(done) && done.includes(id)) };
}
/** The next mission to offer, in order. */
export function nextMission(p: StreetsProgress): Mission | null {
  return STREET_MISSIONS.find(m => !p.done.includes(m.id)) ?? null;
}

export interface Run { mission: Mission; step: number; elapsed: number; lostFor: number; bumps: number }
export interface Frame { pos: Pt; inCar: boolean; bumped: boolean; target?: Pt; targetDone?: boolean; subject?: boolean }
export type Outcome = 'none' | 'step' | 'complete' | 'fail';

export function startRun(mission: Mission): Run { return { mission, step: 0, elapsed: 0, lostFor: 0, bumps: 0 }; }
export function currentStep(run: Run) { return run.mission.steps[run.step]; }
const near = (a: Pt, b: Pt, r: number) => Math.hypot(a.x - b.x, a.z - b.z) <= r;

/** Seconds left on the current step's clock, or null if it has none. */
export function timeLeft(run: Run): number | null {
  const s = currentStep(run);
  return s && s.kind === 'reach' && s.limit ? Math.max(0, s.limit - run.elapsed) : null;
}
/** Why the last failure happened, to tell the player. */
export function failReason(run: Run, lang: Lang): string {
  const s = currentStep(run);
  const it = lang === 'it';
  if (s?.kind === 'careful') return it ? 'Troppi urti: la vernice è rovinata.' : 'Too many bumps: the paint is ruined.';
  if (s?.kind === 'follow') return it ? 'Hai perso di vista la macchina rossa.' : 'You lost sight of the red car.';
  return it ? 'Tempo scaduto.' : 'Out of time.';
}
/** One frame. On 'fail' the run is rewound to the first driving step so the player can retry at once. */
export function advance(run: Run, f: Frame, dt: number): Outcome {
  const s = currentStep(run);
  if (!s) return 'none';
  run.elapsed += dt;
  let done = false;
  switch (s.kind) {
    case 'board': done = f.inCar; break;
    case 'reach':
      if (s.limit && run.elapsed > s.limit) return fail(run);
      done = near(f.pos, s.at, s.radius) && (!s.inCar || f.inCar);
      break;
    case 'careful':
      if (f.bumped && f.inCar) run.bumps++;
      if (run.bumps > s.maxBumps) return fail(run);
      done = near(f.pos, s.at, s.radius) && f.inCar;
      break;
    case 'photo':
      done = near(f.pos, s.at, s.radius) && !f.inCar && !!f.subject;
      break;
    case 'follow': {
      if (!f.target) break;
      const gap = Math.hypot(f.pos.x - f.target.x, f.pos.z - f.target.z);
      run.lostFor = gap > s.far ? run.lostFor + dt : 0;
      if (run.lostFor > s.lose) return fail(run);
      done = !!f.targetDone && gap <= s.far;
      break;
    }
  }
  if (!done) return 'none';
  run.step++; run.elapsed = 0; run.lostFor = 0; run.bumps = 0;
  return run.step >= run.mission.steps.length ? 'complete' : 'step';
}
function fail(run: Run): Outcome {
  const first = run.mission.steps.findIndex(s => s.kind !== 'board');
  run.step = Math.max(0, first); run.elapsed = 0; run.lostFor = 0; run.bumps = 0;
  return 'fail';
}
/** Where the waypoint should point for the current step (the follow target is handled by the app). */
export function stepTarget(run: Run): Pt | null {
  const s = currentStep(run);
  if (!s) return null;
  return s.kind === 'reach' || s.kind === 'careful' || s.kind === 'photo' ? s.at : null;
}
/** A point along a polyline, with its heading; `done` once past the end. */
export function pathPoint(path: Pt[], distance: number): { p: Pt; heading: number; done: boolean } {
  let left = distance;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], len = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= len) {
      const u = len ? left / len : 0;
      return { p: { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u }, heading: Math.atan2(b.x - a.x, b.z - a.z), done: false };
    }
    left -= len;
  }
  const a = path[path.length - 2] ?? path[0], b = path[path.length - 1];
  return { p: { ...b }, heading: Math.atan2(b.x - a.x, b.z - a.z), done: true };
}

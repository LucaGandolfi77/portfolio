export interface SectorDef {
  id: string;
  name: string;
  startKm: number;
  endKm: number;
  baseTempC: number;
  windBase: number;
  crevasseDensity: number;
  auroraChance: number;
  skyTop: string;
  skyBottom: string;
  subtitle: string;
}

export interface CrewDialogue {
  id: string;
  speaker: 'Nadia' | 'Boris' | 'Vera';
  role: string;
  color: string;
  lines: string[];
  spiritGain: number;
}

export interface DilemmaChoice {
  label: string;
  outcome: string;
  fuelDelta?: number;
  hullDelta?: number;
  tempDelta?: number;
  spiritDelta?: number;
  compassionDelta?: number;
}

export interface ExpeditionDilemma {
  id: string;
  triggerKm: number;
  title: string;
  prompt: string;
  choices: DilemmaChoice[];
}

export const SECTORS: SectorDef[] = [
  {
    id: 'mirny',
    name: 'Mirny Ice Shelf',
    startKm: 0,
    endKm: 250,
    baseTempC: -28,
    windBase: 0.25,
    crevasseDensity: 0.2,
    auroraChance: 0.2,
    skyTop: '#0b1933',
    skyBottom: '#2d5478',
    subtitle: 'Leaving the last coastal lights behind.',
  },
  {
    id: 'pionerskaya',
    name: 'Pionerskaya Ridge',
    startKm: 250,
    endKm: 550,
    baseTempC: -44,
    windBase: 0.45,
    crevasseDensity: 0.45,
    auroraChance: 0.4,
    skyTop: '#081329',
    skyBottom: '#1c3b5e',
    subtitle: 'Katabatic winds howl down the white plateau.',
  },
  {
    id: 'sastrugi',
    name: 'Sastrugi Labyrinth',
    startKm: 550,
    endKm: 900,
    baseTempC: -56,
    windBase: 0.6,
    crevasseDensity: 0.72,
    auroraChance: 0.6,
    skyTop: '#060c1d',
    skyBottom: '#172b4a',
    subtitle: 'Frozen waves of wind-carved snow & hidden chasms.',
  },
  {
    id: 'vostok',
    name: 'Vostok Deep Freeze',
    startKm: 900,
    endKm: 1250,
    baseTempC: -78,
    windBase: 0.72,
    crevasseDensity: 0.62,
    auroraChance: 0.92,
    skyTop: '#040712',
    skyBottom: '#10223d',
    subtitle: 'Where breath freezes mid-air under emerald auroras.',
  },
  {
    id: 'pole',
    name: 'Pole of Inaccessibility',
    startKm: 1250,
    endKm: 1500,
    baseTempC: -68,
    windBase: 0.85,
    crevasseDensity: 0.8,
    auroraChance: 1.0,
    skyTop: '#03050d',
    skyBottom: '#182442',
    subtitle: 'The farthest point on Earth from every ocean.',
  },
];

export const CREW_DIALOGUES: CrewDialogue[] = [
  {
    id: 'nadia_1',
    speaker: 'Nadia',
    role: 'Navigator',
    color: '#38bdf8',
    spiritGain: 8,
    lines: [
      '"Every compass needle goes mad this far south. Funny, isn\'t it? When the instruments fail, you finally look at the person sitting next to you."',
      '"I used to think courage meant conquering empty maps. Now I think it just means refusing to let your crew freeze alone."',
    ],
  },
  {
    id: 'boris_1',
    speaker: 'Boris',
    role: 'Chief Mechanic',
    color: '#fb923c',
    spiritGain: 8,
    lines: [
      '"Hear that V-12 diesel purring beneath the floorboards? Outside it\'s minus sixty. Inside, she\'s eighty degrees and smelling of onions and tea."',
      '"People ask why we build machines like the Kharkovchanka. Because steel can be welded, warmth can be shared, and nothing alive should face a blizzard unshielded."',
    ],
  },
  {
    id: 'vera_1',
    speaker: 'Vera',
    role: 'Glaciologist',
    color: '#34d399',
    spiritGain: 10,
    lines: [
      '"Beneath our treads lies ice that fell as snow before human cities existed. Tiny bubbles of ancient sky, waiting patiently."',
      '"We worry so much about leaving grand monuments. Maybe the meaning of a life is simply being a warm lamp for someone else during a long night."',
    ],
  },
  {
    id: 'nadia_2',
    speaker: 'Nadia',
    role: 'Navigator',
    color: '#38bdf8',
    spiritGain: 10,
    lines: [
      '"On the shortwave tonight I heard Mirny playing an old piano record through three thousand kilometers of static. Music travels farther than fear."',
    ],
  },
  {
    id: 'boris_2',
    speaker: 'Boris',
    role: 'Chief Mechanic',
    color: '#fb923c',
    spiritGain: 9,
    lines: [
      '"I welded a small brass star onto the radiator cap before we left. My daughter told me: \'So the snow knows you\'re friendly.\' Best modification I ever made."',
    ],
  },
];

export const DILEMMAS: ExpeditionDilemma[] = [
  {
    id: 'dilemma_sled_dogs',
    triggerKm: 280,
    title: 'Voices on 4.2 MHz',
    prompt:
      'Through the blizzard static, a faint emergency beacon pings 12 km off-course: a stranded 3-person geological sled team whose stove failed.',
    choices: [
      {
        label: 'Detour & Rescue Them (+Spirit, -Fuel)',
        outcome:
          'You swing the 35-ton hull into the crosswind. An hour later, three frostbitten researchers are cradling mugs of hot borscht inside your cabin.',
        fuelDelta: -14,
        tempDelta: -3,
        spiritDelta: 22,
        compassionDelta: 2,
      },
      {
        label: 'Drop Supply Crate & Relay Coordinates (-Hull, +Duty)',
        outcome:
          'You fire flares, drop spare kerosene & rations, and radio Mirny rescue. They wave from the snow as you press onward.',
        fuelDelta: -5,
        spiritDelta: 4,
        compassionDelta: 1,
      },
    ],
  },
  {
    id: 'dilemma_ice_core',
    triggerKm: 640,
    title: 'The Buried Time Capsule',
    prompt:
      'Radar reveals a 1957 wooden expedition crate jutting from blue ice, alongside a fragile weather mast leaning over a deep crevasse.',
    choices: [
      {
        label: 'Carefully Winch & Read the Old Logbook (+Spirit, -Time/Temp)',
        outcome:
          'Inside are wool mittens and a pencil note: "Whoever finds this—may your stove burn bright." Vera weeps quietly.',
        tempDelta: -4,
        spiritDelta: 18,
        compassionDelta: 2,
      },
      {
        label: 'Salvage Fuel Drums & Timber Planks (+Fuel, +Hull)',
        outcome:
          'Boris salvages two sealed kerosene drums and heavy oak planks for crevasse bridging.',
        fuelDelta: 16,
        hullDelta: 12,
        spiritDelta: -4,
        compassionDelta: 0,
      },
    ],
  },
  {
    id: 'dilemma_aurora_silence',
    triggerKm: 1020,
    title: 'The -80°C Whiteout',
    prompt:
      'At Vostok Ridge, the diesel fuel thickens in the lines. Outside, a breathtaking emerald aurora curtains the entire sky.',
    choices: [
      {
        label: 'Park, Brew Spiced Tea & Watch the Sky (+Spirit, -Fuel)',
        outcome:
          'For twenty minutes, nobody speaks. Three tiny humans inside an orange steel hull watch the planet breathe in green fire.',
        fuelDelta: -8,
        spiritDelta: 24,
        tempDelta: 6,
        compassionDelta: 2,
      },
      {
        label: 'Overdrive the Heater & Push Through (-Hull, +Speed)',
        outcome:
          'The engine roars at redline, melting the slush in the injectors while rattling every rivet in the cabin.',
        hullDelta: -10,
        tempDelta: 10,
        spiritDelta: -6,
        compassionDelta: 0,
      },
    ],
  },
];

export const LOST_LETTERS: string[] = [
  'Letter #1 (Mirny, 1958): "Do not measure the South Pole in kilometers. Measure it in cups of tea shared while the wind tries to unmake the world."',
  'Letter #2 (Pionerskaya): "We painted the Kharkovchanka bright red so that even in a blizzard, hope would have a color."',
  'Letter #3 (Komsomolskaya): "If the radio goes silent, remember: someone on the other side of the Earth is still listening for your callsign."',
  'Letter #4 (Vostok): "At minus eighty degrees, anger freezes instantly. Only patience and kindness stay liquid."',
  'Letter #5 (Plateau): "Every track we leave in the snow will vanish by next summer. That does not make the journey meaningless."',
  'Letter #6 (Aurora Camp): "We came looking for the end of the world, and found our own humanity sitting around a kerosene stove."',
  'Letter #7 (Pole of Inaccessibility): "You reached the farthest place from the sea—and proved that warmth travels anywhere."',
];

export interface EndingDef {
  id: 'eternal_lantern' | 'quiet_return' | 'pole_of_memory';
  title: string;
  subtitle: string;
  epilogue: string;
}

export function resolveEnding(spirit: number, compassion: number, hull: number): EndingDef {
  if (compassion >= 4 && spirit >= 65) {
    return {
      id: 'eternal_lantern',
      title: 'Ending I: The Eternal Lantern',
      subtitle: 'Warmth shared outlasts the coldest continent.',
      epilogue:
        'At the Pole of Inaccessibility, you light the brass beacon atop the snow-buried station. Inside the Kharkovchanka, Nadia, Boris, and Vera clink tin mugs together—knowing that life\'s meaning is not conquering silence, but becoming a warm shelter for others inside it.',
    };
  }
  if (hull >= 65) {
    return {
      id: 'pole_of_memory',
      title: 'Ending II: The Pole of Memory',
      subtitle: 'Steel endures, but stories are what remain.',
      epilogue:
        'You reach the weathered monument with hull intact and diesel humming. Vera places your expedition\'s letters inside the brass logbook box—a message for the next travelers who dare the long white silence.',
    };
  }
  return {
    id: 'quiet_return',
    title: 'Ending III: The Quiet Return',
    subtitle: 'Bruised by the ice, transformed by the journey.',
    epilogue:
      'With battered treads and frost-rimmed windows, the Kharkovchanka halts beside the monument. You survived not because you were stronger than Antarctica, but because you refused to let go of one another.',
  };
}

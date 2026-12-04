import {
  CREW_DIALOGUES,
  DILEMMAS,
  LOST_LETTERS,
  SECTORS,
  resolveEnding,
  type CrewDialogue,
  type EndingDef,
  type ExpeditionDilemma,
  type SectorDef,
} from '../data/expeditionData';

export type GearMode = 'park' | 'low' | 'high';
export type ViewMode = 'exterior' | 'cabin' | 'dilemma' | 'ending';

export interface CrevasseHazard {
  id: number;
  km: number;
  widthKm: number;
  revealed: boolean;
  crossed: boolean;
}

export interface SupplyBeacon {
  id: number;
  km: number;
  collected: boolean;
  kind: 'fuel' | 'letter' | 'parts';
}

export interface SimLogEntry {
  km: number;
  text: string;
}

export class ExpeditionSim {
  distanceKm = 0;
  readonly targetKm = 1500;
  gear: GearMode = 'low';
  speedKmh = 0;

  fuel = 100;
  hull = 100;
  cabinTempC = 19;
  spirit = 82;
  battery = 85;
  spareParts = 3;

  lightsOn = true;
  radarPulseTimer = 0;
  radarCooldown = 0;
  windIntensity = 0.25;
  auroraStrength = 0.3;
  timeSec = 0;

  viewMode: ViewMode = 'exterior';
  activeDilemma: ExpeditionDilemma | null = null;
  activeDialogue: CrewDialogue | null = null;
  ending: EndingDef | null = null;
  failedReason: string | null = null;

  compassionScore = 0;
  lettersFound: string[] = [];
  logs: SimLogEntry[] = [{ km: 0, text: 'Departed Mirny Station. V-12 diesel purring steadily.' }];

  crevasses: CrevasseHazard[] = [];
  beacons: SupplyBeacon[] = [];
  private triggeredDilemmas = new Set<string>();
  private dialogueIndex = 0;
  private rngState: number;

  constructor(seed = 1958) {
    this.rngState = seed >>> 0 || 1958;
    this.populateWorld();
  }

  private rand(): number {
    let t = (this.rngState += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private populateWorld(): void {
    // Generate crevasses across the 1,500 km plateau
    let km = 95;
    let cid = 1;
    while (km < 1460) {
      const sec = this.getSectorAt(km);
      this.crevasses.push({
        id: cid++,
        km,
        widthKm: 7,
        revealed: false,
        crossed: false,
      });
      km += 55 + (1 - sec.crevasseDensity) * 65 + this.rand() * 35;
    }

    // Generate 7 lost letters + fuel/parts supply beacons
    const letterKms = [120, 310, 520, 740, 960, 1180, 1410];
    let bid = 1;
    letterKms.forEach((lkm) => {
      this.beacons.push({ id: bid++, km: lkm, collected: false, kind: 'letter' });
    });
    for (let skm = 180; skm < 1440; skm += 160) {
      this.beacons.push({
        id: bid++,
        km: skm,
        collected: false,
        kind: bid % 2 === 0 ? 'fuel' : 'parts',
      });
    }
  }

  getSectorAt(km = this.distanceKm): SectorDef {
    return SECTORS.find((s) => km >= s.startKm && km < s.endKm) ?? SECTORS[SECTORS.length - 1];
  }

  getOutsideTempC(): number {
    const sec = this.getSectorAt();
    return Math.round(sec.baseTempC - this.windIntensity * 9);
  }

  setGear(next: GearMode): void {
    this.gear = next;
  }

  toggleLights(): void {
    this.lightsOn = !this.lightsOn;
  }

  toggleCabin(): void {
    if (this.viewMode === 'dilemma' || this.viewMode === 'ending') return;
    this.viewMode = this.viewMode === 'cabin' ? 'exterior' : 'cabin';
  }

  pulseRadar(): boolean {
    if (this.radarCooldown > 0 || this.battery < 4) return false;
    this.battery = Math.max(0, this.battery - 4);
    this.radarPulseTimer = 1.6;
    this.radarCooldown = 2.8;

    let spotted = 0;
    for (const c of this.crevasses) {
      if (!c.revealed && c.km >= this.distanceKm - 5 && c.km <= this.distanceKm + 95) {
        c.revealed = true;
        spotted++;
      }
    }
    if (spotted > 0) {
      this.addLog(`Radar ping revealed ${spotted} hidden ice crevasse(s) ahead!`);
    }
    return true;
  }

  // --- COZY CABIN ACTIONS ---

  brewMeal(kind: 'borscht' | 'tea'): boolean {
    if (this.fuel < 3) return false;
    this.fuel -= 3;
    this.cabinTempC = Math.min(24, this.cabinTempC + (kind === 'borscht' ? 6 : 4));
    this.spirit = Math.min(100, this.spirit + (kind === 'borscht' ? 14 : 10));
    this.addLog(
      kind === 'borscht'
        ? 'Galley stove warmed the cabin with hot borscht.'
        : 'Steaming black tea & cardamom lifted the crew\'s spirits.',
    );
    return true;
  }

  stokeEngine(): boolean {
    if (this.fuel < 6) return false;
    this.fuel -= 6;
    this.cabinTempC = Math.min(25, this.cabinTempC + 10);
    this.battery = Math.min(100, this.battery + 18);
    this.addLog('Stoked the V-12 diesel heart. Cabin radiator glowing warm.');
    return true;
  }

  repairHull(): boolean {
    if (this.spareParts <= 0 || this.hull >= 100) return false;
    this.spareParts--;
    this.hull = Math.min(100, this.hull + 24);
    this.addLog('Boris welded a cracked track plate from inside the heated hatch.');
    return true;
  }

  talkToCrew(): CrewDialogue {
    const dlg = CREW_DIALOGUES[this.dialogueIndex % CREW_DIALOGUES.length];
    this.dialogueIndex++;
    this.activeDialogue = dlg;
    this.spirit = Math.min(100, this.spirit + dlg.spiritGain);
    return dlg;
  }

  resolveDilemmaChoice(choiceIdx: number): void {
    if (!this.activeDilemma) return;
    const ch = this.activeDilemma.choices[choiceIdx];
    if (!ch) return;
    this.fuel = Math.max(0, Math.min(100, this.fuel + (ch.fuelDelta ?? 0)));
    this.hull = Math.max(0, Math.min(100, this.hull + (ch.hullDelta ?? 0)));
    this.cabinTempC = Math.max(-25, Math.min(25, this.cabinTempC + (ch.tempDelta ?? 0)));
    this.spirit = Math.max(0, Math.min(100, this.spirit + (ch.spiritDelta ?? 0)));
    this.compassionScore += ch.compassionDelta ?? 0;
    this.addLog(ch.outcome);
    this.activeDilemma = null;
    this.viewMode = 'exterior';
  }

  private addLog(text: string): void {
    this.logs.unshift({ km: Math.round(this.distanceKm), text });
    if (this.logs.length > 24) this.logs.length = 24;
  }

  step(dt: number): void {
    if (this.viewMode === 'dilemma' || this.viewMode === 'ending' || this.failedReason) return;
    this.timeSec += dt;

    if (this.radarPulseTimer > 0) this.radarPulseTimer = Math.max(0, this.radarPulseTimer - dt);
    if (this.radarCooldown > 0) this.radarCooldown = Math.max(0, this.radarCooldown - dt);

    const sec = this.getSectorAt();
    this.windIntensity = Math.max(
      0.15,
      Math.min(1.0, sec.windBase + Math.sin(this.timeSec * 0.22) * 0.22),
    );
    this.auroraStrength = sec.auroraChance * (0.6 + 0.4 * Math.sin(this.timeSec * 0.35));

    // Speed & fuel consumption
    const targetSpeed =
      this.fuel <= 0
        ? 0
        : this.gear === 'high'
          ? 28 - this.windIntensity * 6
          : this.gear === 'low'
            ? 14
            : 0;
    this.speedKmh += (targetSpeed - this.speedKmh) * Math.min(1, dt * 3.5);
    this.distanceKm = Math.min(this.targetKm, this.distanceKm + this.speedKmh * dt * 0.55);

    const fuelBurn =
      this.gear === 'high' ? 0.62 : this.gear === 'low' ? 0.34 : 0.12;
    this.fuel = Math.max(0, this.fuel - fuelBurn * dt);

    // Battery & Cabin Temperature physics
    if (this.lightsOn) this.battery = Math.max(0, this.battery - 0.18 * dt);
    if (this.gear !== 'park' && this.fuel > 0) {
      this.battery = Math.min(100, this.battery + 0.35 * dt);
    }

    const heatGain = this.fuel > 0 ? (this.gear === 'high' ? 0.45 : 0.28) : -0.4;
    const coldLoss = Math.abs(this.getOutsideTempC()) * 0.0065 * (0.7 + this.windIntensity * 0.6);
    this.cabinTempC = Math.max(-30, Math.min(25, this.cabinTempC + (heatGain - coldLoss) * dt));

    if (this.cabinTempC < 4) {
      this.spirit = Math.max(0, this.spirit - 1.2 * dt);
    } else if (this.cabinTempC > 15 && this.viewMode === 'cabin') {
      this.spirit = Math.min(100, this.spirit + 0.45 * dt);
    }

    // Check Crevasses
    for (const c of this.crevasses) {
      if (c.crossed) continue;
      if (this.distanceKm >= c.km && this.distanceKm <= c.km + c.widthKm) {
        c.crossed = true;
        c.revealed = true;
        if (this.gear === 'high' && !c.revealed) {
          this.hull = Math.max(0, this.hull - 22);
          this.cabinTempC -= 5;
          this.spirit = Math.max(0, this.spirit - 12);
          this.addLog('CRASH! Struck a hidden ice crevasse at full throttle! (-22% Hull)');
        } else if (this.gear === 'high') {
          this.hull = Math.max(0, this.hull - 14);
          this.spirit = Math.max(0, this.spirit - 6);
          this.addLog('Jolted across a spotted crevasse in High Gear! (-14% Hull)');
        } else {
          this.spirit = Math.min(100, this.spirit + 3);
          this.addLog('Slowed to Low Gear and crept safely across the ice bridge.');
        }
      }
    }

    // Check Supply Beacons & Lost Letters
    for (const b of this.beacons) {
      if (b.collected) continue;
      if (Math.abs(this.distanceKm - b.km) < 10) {
        b.collected = true;
        if (b.kind === 'letter') {
          const letter = LOST_LETTERS[Math.min(LOST_LETTERS.length - 1, this.lettersFound.length)];
          this.lettersFound.push(letter);
          this.spirit = Math.min(100, this.spirit + 10);
          this.addLog(`Recovered Polar Archive: ${letter}`);
        } else if (b.kind === 'fuel') {
          this.fuel = Math.min(100, this.fuel + 22);
          this.addLog('Found buried diesel drums (+22% Fuel).');
        } else {
          this.spareParts++;
          this.addLog('Salvaged spare track plates (+1 Spare Parts).');
        }
      }
    }

    // Check Story Dilemmas
    for (const d of DILEMMAS) {
      if (!this.triggeredDilemmas.has(d.id) && this.distanceKm >= d.triggerKm) {
        this.triggeredDilemmas.add(d.id);
        this.activeDilemma = d;
        this.viewMode = 'dilemma';
        this.gear = 'park';
        return;
      }
    }

    // Check Failure or Victory
    if (this.hull <= 0) {
      this.failedReason = 'The Kharkovchanka\'s chassis succumbed to the Antarctic ice.';
      this.viewMode = 'ending';
    } else if (this.cabinTempC <= -22) {
      this.failedReason = 'Cabin warmth failed in the polar night.';
      this.viewMode = 'ending';
    } else if (this.distanceKm >= this.targetKm) {
      this.ending = resolveEnding(this.spirit, this.compassionScore, this.hull);
      this.viewMode = 'ending';
    }
  }
}

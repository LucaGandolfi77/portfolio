import * as THREE from 'three';
import { CinematicDirector, type Shot } from '../campaign/CinematicDirector';
import { createCar } from './vehicles';
import { setStoryWeather } from '../simulation/WeatherSystem';
import { sharedVillageGeometry, sharedVillageMaterial } from './village';
import { createPerson, type PersonRig } from './person';
import type { MobilityGraph } from '../simulation/MobilityGraph';
import { makeStreetRoute, sampleStreetRoute, type StreetRoute } from '../simulation/StreetMobility';
import {
  CHARACTERS, STREET_MISSIONS, advance, hoursLabel, missionReady, pathPoint, currentStep, failReason, nextMission, startRun, stepTarget, timeLeft,
  type Line, type Lang, type Mission, type Pt, type Run, type StreetsProgress
} from '../game/streetStories';

export interface StoryFrame {
  progress: StreetsProgress;
  lang: Lang;
  pos: Pt;
  inCar: boolean;
  speed: number;
  bumped: boolean;
  reduced: boolean;
  /** False indoors, in another epoch, during races or other scenes: the story pauses. */
  available: boolean;
  nearestCar: () => Pt | null;
  /** Hour of the day, for givers who only wait at dawn or at sunset. */
  hour: number;
  /** For photo steps: whether the subject (the high-speed train) is in shot from here. */
  subject?: boolean;
}
export interface StoryHooks {
  toast(text: string): void;
  sound(kind: 'step' | 'fail' | 'complete'): void;
  save(): void;
  /** The game hands over the camera and input for a cutscene, and takes them back after. */
  cutscene(on: boolean): void;
  /** Park a free car at this spot (the giver "lends" it) if none is close by. */
  provideCar(at: Pt, heading: number): void;
}

/** Runs «Storie di strada» in the present-day town: givers waiting on the pavement, the
 * mission HUD, the car to follow and short dialogue cutscenes. */
export class StreetStoryDirector {
  readonly cinema = new CinematicDirector();
  run: Run | null = null;
  private givers = new Map<string, { rig: PersonRig; marker: THREE.Mesh }>();
  private follow: { group: THREE.Group; route: StreetRoute | null; path: Pt[]; at: number; started: boolean; pos: Pt; done: boolean } | null = null;
  private hud: HTMLDivElement | null = null;
  private busy = false;
  private time = 0;

  constructor(private scene: THREE.Scene, private graph: MobilityGraph, private hooks: StoryHooks) {
    const markerGeo = new THREE.OctahedronGeometry(.22), markerMat = new THREE.MeshBasicMaterial({ color: 0xffc94d });
    for (const m of STREET_MISSIONS) {
      if (this.givers.has(m.giver + m.meet.x)) continue;
      const rig = createPerson(CHARACTERS[m.giver].look);
      rig.group.position.set(m.meet.x, 0, m.meet.z);
      const marker = new THREE.Mesh(markerGeo, markerMat);
      marker.position.set(m.meet.x, 2.35, m.meet.z);
      rig.group.visible = marker.visible = false;
      scene.add(rig.group, marker);
      this.givers.set(m.giver + m.meet.x, { rig, marker });
    }
  }

  update(dt: number, f: StoryFrame): void {
    this.time += dt;
    const next = this.run ? null : nextMission(f.progress);
    const offer = next && missionReady(next, f.hour) ? next : null;
    for (const [key, g] of this.givers) {
      const show = f.available && !!offer && key === offer.giver + offer.meet.x;
      g.rig.group.visible = g.marker.visible = show;
      if (show) {
        g.marker.position.y = 2.35 + (f.reduced ? 0 : Math.sin(this.time * 2.4) * .12);
        g.marker.rotation.y += dt * 1.5;
        g.rig.group.rotation.y = Math.atan2(f.pos.x - offer!.meet.x, f.pos.z - offer!.meet.z);
      }
    }
    if (!f.available || this.busy) { this.setHud(null); if (this.follow) this.follow.group.visible = false; return; }
    if (offer) {
      if (Math.hypot(f.pos.x - offer.meet.x, f.pos.z - offer.meet.z) < 3.6 && f.speed < 2) this.begin(offer, f);
      this.setHud(null);
      return;
    }
    const run = this.run;
    if (!run) { this.setHud(null); return; }
    const step = currentStep(run);
    if (step?.kind === 'follow') this.updateFollow(dt, f, step.speed);
    else this.clearFollow();
    const outcome = advance(run, {
      pos: f.pos, inCar: f.inCar, bumped: f.bumped,
      target: this.follow?.pos, targetDone: this.follow?.done, subject: f.subject
    }, dt);
    if (outcome === 'step') {
      this.hooks.sound('step');
      this.hooks.toast(currentStep(run)!.label[f.lang]);
    } else if (outcome === 'fail') {
      this.hooks.sound('fail');
      this.clearFollow();
      this.hooks.toast(failReason(run, f.lang) + ' ' +
        (f.lang === 'it' ? 'Riprova!' : 'Try again!'));
    } else if (outcome === 'complete') {
      this.clearFollow();
      this.finish(run.mission, f);
      return;
    }
    this.setHud(run, f.lang);
  }

  /** Waypoint for the minimap and the ground marker. */
  waypoint(f: Pick<StoryFrame, 'nearestCar'>): Pt | null {
    const run = this.run;
    if (!run || this.busy) return null;
    const step = currentStep(run);
    if (!step) return null;
    if (step.kind === 'board') return f.nearestCar();
    if (step.kind === 'follow') return this.follow?.pos ?? step.path[0];
    return stepTarget(run);
  }

  private shots(lines: Line[], m: Mission, from: Pt, lang: Lang): Shot[] {
    // A two-shot in profile: the camera sits to the side of the player–character axis and
    // frames the point between them, swinging a little from line to line.
    let dx = m.meet.x - from.x, dz = m.meet.z - from.z, len = Math.hypot(dx, dz);
    if (len < .5) { dx = 0; dz = 1; len = 1; }
    const ux = dx / len, uz = dz / len, cx = (m.meet.x + from.x) / 2, cz = (m.meet.z + from.z) / 2;
    return lines.map((l, i) => {
      const side = i % 2 ? -1 : 1, swing = side * .35;
      const px = uz * side, pz = -ux * side;
      return {
        title: CHARACTERS[l.who].name + ' · ' + CHARACTERS[l.who].role[lang],
        subtitle: l.text[lang],
        duration: Math.max(3.2, l.text[lang].length * .055),
        view: { x: cx, z: cz, nx: px * Math.cos(swing) + ux * Math.sin(swing) * .4, nz: pz * Math.cos(swing) + uz * Math.sin(swing) * .4, height: 2.1, distance: 5.4 }
      };
    });
  }

  private async begin(m: Mission, f: StoryFrame) {
    this.busy = true;
    for (const g of this.givers.values()) g.marker.visible = false;
    this.hooks.cutscene(true);
    try { await this.cinema.run(this.shots(m.intro, m, f.pos, f.lang), new THREE.Vector3(m.meet.x, 0, m.meet.z), f.reduced); }
    finally { this.hooks.cutscene(false); }
    this.run = startRun(m);
    setStoryWeather(m.weather ?? null);
    // The giver hands over a car parked on the nearest road, pointing toward the first stop.
    const first = m.steps.map(s => s.kind === 'follow' ? s.path[0] : s.kind === 'board' ? null : s.at).find(Boolean) ?? m.meet;
    let at = this.graph.project(m.meet, 'car', 30) ?? m.meet;
    if (Math.hypot(at.x - m.meet.x, at.z - m.meet.z) < 4) {
      // Never on top of the character: a few metres toward the first stop.
      const d = Math.hypot(first.x - m.meet.x, first.z - m.meet.z) || 1;
      at = { x: m.meet.x + (first.x - m.meet.x) / d * 5, z: m.meet.z + (first.z - m.meet.z) / d * 5 };
    }
    this.hooks.provideCar(at, Math.atan2(first.x - at.x, first.z - at.z));
    this.busy = false;
    this.hooks.toast(m.title[f.lang] + ' · ' + currentStep(this.run)!.label[f.lang]);
  }

  private async finish(m: Mission, f: StoryFrame) {
    this.busy = true;
    this.run = null;
    setStoryWeather(null);
    this.setHud(null);
    if (!f.progress.done.includes(m.id)) f.progress.done.push(m.id);
    this.hooks.save();
    this.hooks.sound('complete');
    this.hooks.cutscene(true);
    // The epilogue is heard over the radio: a slow orbit around wherever the player finished.
    const outro: Shot[] = m.outro.map((l, i) => {
      const a = .6 + i * .9;
      return { title: CHARACTERS[l.who].name + ' · ' + (f.lang === 'it' ? 'alla radio' : 'on the radio'), subtitle: l.text[f.lang],
        duration: Math.max(3.2, l.text[f.lang].length * .055),
        view: { x: f.pos.x, z: f.pos.z, nx: Math.sin(a), nz: Math.cos(a), height: 3.4, distance: 7.5 } };
    });
    try { await this.cinema.run(outro, new THREE.Vector3(f.pos.x, 0, f.pos.z), f.reduced); }
    finally { this.hooks.cutscene(false); }
    this.busy = false;
    const next = nextMission(f.progress);
    this.hooks.toast((f.lang === 'it' ? 'Missione completata: ' : 'Mission complete: ') + m.title[f.lang] +
      (next ? (f.lang === 'it' ? ' · Ti aspetta ' : ' · Waiting for you: ') + CHARACTERS[next.giver].name +
        (next.hours ? ' ' + hoursLabel(next, f.lang) : '')
        : (f.lang === 'it' ? ' · Hai completato le Storie di strada!' : ' · You finished the Street Stories!')));
  }

  /** The red car waits at the start until the player is close, then drives its route. */
  private updateFollow(dt: number, f: StoryFrame, speed: number) {
    const step = this.run && currentStep(this.run);
    if (!step || step.kind !== 'follow') return;
    if (!this.follow) {
      const pts = step.path.map(p => this.graph.project(p, 'car', 15) ?? p);
      const route = makeStreetRoute(this.graph, pts, 'car');
      const model = createCar(0xb8322a, false);
      this.scene.add(model.group);
      this.follow = { group: model.group, route, path: pts, at: 0, started: false, pos: { ...pts[0] }, done: false };
    }
    const fl = this.follow;
    if (!fl.started && Math.hypot(f.pos.x - fl.pos.x, f.pos.z - fl.pos.z) < 32 && f.inCar) fl.started = true;
    if (fl.started && !fl.done) fl.at += speed * dt;
    // Without a road route (should not happen) it drives the straight polyline instead.
    if (fl.route) {
      const pose = sampleStreetRoute(fl.route, Math.min(fl.at, fl.route.length));
      fl.pos = { x: pose.x, z: pose.z }; fl.group.rotation.y = pose.heading;
      fl.done = fl.at >= fl.route.length;
    } else {
      const pose = pathPoint(fl.path, fl.at);
      fl.pos = pose.p; fl.group.rotation.y = pose.heading; fl.done = pose.done;
    }
    fl.group.visible = true;
    fl.group.position.set(fl.pos.x, .02, fl.pos.z);
  }
  private clearFollow() {
    if (!this.follow) return;
    const g = this.follow.group;
    g.removeFromParent();
    g.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      if (!sharedVillageGeometry(o.geometry)) o.geometry.dispose();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (!sharedVillageMaterial(m)) m.dispose();
    });
    this.follow = null;
  }

  private setHud(run: Run | null, lang: Lang = 'it') {
    if (!run) { if (this.hud) this.hud.hidden = true; return; }
    if (!this.hud && typeof document !== 'undefined') {
      this.hud = document.createElement('div');
      this.hud.className = 'street-story-hud';
      this.hud.setAttribute('aria-live', 'polite');
      document.body.append(this.hud);
    }
    if (!this.hud) return;
    const step = currentStep(run), left = timeLeft(run);
    const clock = left === null ? '' : ` · ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    const extra = step?.kind === 'careful' ? ` · ${lang === 'it' ? 'urti' : 'bumps'} ${run.bumps}/${step.maxBumps}` : '';
    const text = `${run.mission.title[lang]} — ${step?.label[lang] ?? ''}${clock}${extra}`;
    if (this.hud.textContent !== text) this.hud.textContent = text;
    this.hud.hidden = false;
    this.hud.classList.toggle('urgent', left !== null && left < 15);
  }
}

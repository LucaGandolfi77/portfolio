import * as THREE from 'three';
import type {
  ActionName,
  CompiledAction,
  CompiledDialogue,
  CompiledFilm,
} from '../data/types';
import type { BaseEnvironment } from '../environments/BaseEnvironment';
import { clamp, clamp01, lerpAngle, smoothstep, wrapAngle, yawTowards } from '../utils/math';
import { emotionForActor } from './BlenderActor';
import type { ActorAnimationState, StageActor } from './StageActor';

const MOVEMENT_HINT = new Set<ActionName>(['walk', 'run', 'fly', 'dash', 'drift']);
const PERSISTENT = new Set<ActionName>([
  'sit',
  'kneel',
  'float',
  'hover',
  'sleep',
  'row',
  'sing',
  'dance',
  'write',
  'cower',
]);
const TRANSIENTS = new Set<ActionName>([
  'look',
  'point',
  'point_up',
  'raise_arms',
  'open_arms',
  'present',
  'cry',
  'laugh',
  'shock',
  'sniff',
  'pour',
  'spin',
  'stumble',
  'shiver',
  'tremble',
  'sigh',
  'turn_camera',
  'faint',
  'wipe_tear',
]);

const SPEAKER_TO_ACTOR: Record<string, string> = {
  ASTOLFO: 'astolfo',
  GIOVANNI: 'giovanni',
  INDICE: 'indice',
  ORLANDO: 'orlando',
  PASTORE: 'pastore',
  DIMENTICATORE: 'dimenticatore',
};

/**
 * Gesture weight over its life: a small counter-move (anticipation), a fast
 * rise that overshoots, a settle, a hold and a soft release.
 * Negative values push the pose the other way for the anticipation.
 */
export function gestureEnvelope(progress: number, seconds: number): number {
  const p = clamp01(progress);
  // keep anticipation ~0.18 s and the attack ~0.35 s whatever the gesture length
  const len = Math.max(0.6, seconds);
  const a = Math.min(0.2, 0.18 / len);
  const r = Math.min(0.3, 0.35 / len);
  if (p < a) return -0.14 * Math.sin((p / a) * Math.PI);
  if (p < a + r) {
    const u = (p - a) / r;
    const c = 1.9;
    return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2);
  }
  const release = 1 - smoothstep(0.84, 1, p);
  const settle = Math.exp(-(p - a - r) * len * 4) * Math.sin((p - a - r) * len * 9) * 0.04;
  return (1 + settle) * release;
}

interface ActorTrack {
  actor: StageActor;
  actions: CompiledAction[];
  initialPosition: THREE.Vector3;
  initialYaw: number;
  initialVisible: boolean;
}

function isMovement(action: CompiledAction): boolean {
  const flagged = Boolean(action.from && action.to);
  return flagged && Number.isFinite(action.end);
}

export class CharacterAnimator {
  private readonly film: CompiledFilm;
  private stage: BaseEnvironment | null = null;
  private tracks: ActorTrack[] = [];
  private readonly scratchTarget = new THREE.Vector3();

  constructor(film: CompiledFilm) {
    this.film = film;
  }

  setStage(stage: BaseEnvironment | null): void {
    if (this.stage === stage) return;
    this.stage = stage;
    this.tracks = [];

    if (!stage) return;

    for (const actor of stage.actors.values()) {
      const initial = stage.initialState.get(actor.id);
      this.tracks.push({
        actor,
        actions: this.film.actions
          .filter((action) => action.stageId === stage.id && action.character === actor.id)
          .sort((a, b) => a.start - b.start),
        initialPosition: initial?.position.clone() ?? new THREE.Vector3(),
        initialYaw: initial?.yaw ?? 0,
        initialVisible: initial?.visible ?? actor.defaultVisible,
      });
    }
  }

  update(
    time: number,
    cameraPosition: THREE.Vector3,
    activeDialogue: CompiledDialogue | null,
  ): void {
    if (!this.stage) return;

    for (const track of this.tracks) {
      const { actor } = track;
      const position = track.initialPosition.clone();
      let yaw = track.initialYaw;
      let visible = track.initialVisible;
      let base: ActionName = 'idle';
      let baseStart = 0;
      let moving = false;
      let moveSpeed = 1;
      let moveStart = 0;
      let faceTarget: number | null = null;
      let faceStart = 0;
      let turnStart: number | null = null;
      let currentTransient: CompiledAction | null = null;

      for (const action of track.actions) {
        if (action.start > time) break;

        if (action.action === 'turn_camera') {
          // persistent: once turned to the audience, stay turned until another facing action
          turnStart = action.start;
          faceTarget = null;
        } else if (action.face && turnStart !== null && action.start > turnStart) {
          turnStart = null;
        }

        if (action.action === 'show') {
          visible = true;
          if (action.mark) {
            const mark = this.stage.getMark(action.mark);
            if (mark) position.copy(mark);
          }
          continue;
        }
        if (action.action === 'hide') {
          visible = false;
          continue;
        }

        if (isMovement(action) && action.from && action.to) {
          const from = this.stage.getMark(action.from) ?? position;
          const to = this.stage.getMark(action.to) ?? position;
          const duration = Math.max(0.001, action.end - action.start);
          const u = clamp01((time - action.start) / duration);
          position.copy(from).lerp(to, u);
          const dirYaw = yawTowards(from, to);
          yaw = lerpAngle(yaw, dirYaw, smoothstep(0, 0.3, time - action.start));
          if (time < action.end) {
            base = action.action;
            baseStart = action.start;
            moveStart = action.start;
            moving = true;
            const dist = from.distanceTo(to);
            moveSpeed = clamp((dist / duration) * 1.35, 0.9, 2.6);
          } else {
            moving = false;
            if (!PERSISTENT.has(base)) base = 'idle';
          }
          continue;
        }

        if (action.mark) {
          const mark = this.stage.getMark(action.mark);
          if (mark) position.copy(mark);
        }

        if (action.face) {
          const target = this.facePoint(action.face);
          if (target) {
            faceTarget = yawTowards(position, target);
            faceStart = action.start;
          }
        }

        if (action.action === 'idle' || action.action === 'stand') {
          base = 'idle';
          baseStart = action.start;
          moving = false;
          continue;
        }

        if (PERSISTENT.has(action.action)) {
          base = action.action;
          baseStart = action.start;
          moving = false;
          continue;
        }

        if (TRANSIENTS.has(action.action) && Number.isFinite(action.end) && time < action.end) {
          currentTransient = action;
        }
      }

      if (turnStart !== null) {
        const targetYaw = yawTowards(position, cameraPosition);
        yaw = lerpAngle(yaw, targetYaw, smoothstep(0, 1.4, time - turnStart));
      } else if (faceTarget !== null) {
        yaw = lerpAngle(yaw, faceTarget, smoothstep(0, 0.45, time - faceStart));
      }

      actor.root.position.copy(position);
      actor.root.rotation.y = yaw;
      actor.root.visible = visible;

      if (!visible) continue;

      const transient = this.transientState(currentTransient, time);
      const look = this.computeLook(track, currentTransient, position, yaw, cameraPosition, activeDialogue);
      const talk = this.resolveTalk(actor, activeDialogue, time);
      const turnCamera =
        currentTransient?.action === 'turn_camera' ? transient.weight : 0;

      const state: ActorAnimationState = {
        time,
        base,
        transient: transient.action,
        transientProgress: transient.progress,
        transientWeight: transient.weight,
        talk,
        moving,
        moveSpeed,
        walkPhase: (time - (moving ? moveStart : baseStart)) * Math.PI * 2 * moveSpeed,
        emotion: emotionForActor(actor.id),
        lookYaw: look.yaw,
        lookPitch: look.pitch,
        turnCamera,
        variant: actor.kind,
      };

      actor.animate(state);
    }
  }

  private transientState(
    action: CompiledAction | null,
    time: number,
  ): { action: ActionName | null; progress: number; weight: number } {
    if (!action) return { action: null, progress: 0, weight: 0 };
    const progress = clamp01((time - action.start) / Math.max(0.001, action.end - action.start));
    return { action: action.action, progress, weight: gestureEnvelope(progress, action.end - action.start) };
  }

  private computeLook(
    track: ActorTrack,
    currentTransient: CompiledAction | null,
    position: THREE.Vector3,
    bodyYaw: number,
    cameraPosition: THREE.Vector3,
    activeDialogue: CompiledDialogue | null,
  ): { yaw: number; pitch: number } {
    if (currentTransient?.action === 'look') {
      const face = currentTransient.face;
      if (face === 'sky') return { yaw: 0, pitch: -0.45 };
      if (face === 'camera') {
        const targetYaw = yawTowards(position, cameraPosition);
        return { yaw: clamp(wrapAngle(targetYaw - bodyYaw), -0.9, 0.9), pitch: 0 };
      }
      if (face) {
        const target = this.facePoint(face);
        if (target) {
          const targetYaw = yawTowards(position, target);
          return { yaw: clamp(wrapAngle(targetYaw - bodyYaw), -0.9, 0.9), pitch: 0 };
        }
      }
    }

    // default: turn head toward whoever is speaking (if it is someone else on stage)
    if (activeDialogue) {
      const speakerActor = SPEAKER_TO_ACTOR[activeDialogue.speaker];
      if (speakerActor && speakerActor !== track.actor.id) {
        const other = this.stage?.actors.get(speakerActor);
        if (other && other.root.visible) {
          const targetYaw = yawTowards(position, other.root.position);
          const diff = wrapAngle(targetYaw - bodyYaw);
          if (Math.abs(diff) < 1.4) {
            return { yaw: clamp(diff * 0.7, -0.75, 0.75), pitch: 0 };
          }
        }
      }
      if (speakerActor === track.actor.id) {
        // speaker glances toward camera/listener subtly
        const cameraYaw = yawTowards(position, cameraPosition);
        const diff = wrapAngle(cameraYaw - bodyYaw);
        if (Math.abs(diff) < 2.2) {
          return { yaw: clamp(diff * 0.12, -0.3, 0.3), pitch: 0 };
        }
      }
    }
    return { yaw: 0, pitch: 0 };
  }

  private facePoint(face: string): THREE.Vector3 | null {
    if (!this.stage) return null;
    const actor = this.stage.actors.get(face);
    if (actor) return this.scratchTarget.copy(actor.root.position);
    const mark = this.stage.getMark(face);
    if (mark) return this.scratchTarget.copy(mark);
    return null;
  }

  private resolveTalk(
    actor: StageActor,
    activeDialogue: CompiledDialogue | null,
    time: number,
  ): number {
    if (!activeDialogue) return 0;
    if (SPEAKER_TO_ACTOR[activeDialogue.speaker] !== actor.id) return 0;
    const progress = clamp01(
      (time - activeDialogue.start) / Math.max(0.001, activeDialogue.end - activeDialogue.start),
    );
    return smoothstep(0, 0.08, progress) * (1 - smoothstep(0.92, 1, progress));
  }
}

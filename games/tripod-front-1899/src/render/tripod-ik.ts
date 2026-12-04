import * as THREE from 'three';

export interface TripodLegRig {
  hip: THREE.Group;
  knee: THREE.Group;
  phaseOffset: number;
  baseAngle: number;
}

export interface TripodRig {
  hood: THREE.Group;
  legs: TripodLegRig[];
  strideSpeed: number;
  legLength: number;
}

/**
 * Procedural 3-leg inverse-kinematic stepping solver for Martian walkers.
 * Computes alternating tripod gait swing + lift + body bob so walkers
 * visibly stride across bridges, rubble, and the Thames river.
 */
export function updateTripodIK(rig: TripodRig, timeSec: number, moveSpeed: number, inRiver: boolean): void {
  const isMoving = moveSpeed > 0.08;
  const gaitFreq = isMoving ? 3.2 + moveSpeed * 1.4 : 0.8;
  const amp = isMoving ? 0.42 : 0.04;
  const liftAmp = isMoving ? (inRiver ? 0.34 : 0.22) : 0.02;

  // Chassis bob & slight forward lean when striding
  const bob = Math.sin(timeSec * gaitFreq * 2) * (isMoving ? 0.08 : 0.02);
  rig.hood.position.y = (inRiver ? 0.14 : 0) + bob;
  rig.hood.rotation.x = isMoving ? 0.08 : 0;
  rig.hood.rotation.z = Math.sin(timeSec * gaitFreq) * (isMoving ? 0.05 : 0.01);

  for (let i = 0; i < rig.legs.length; i++) {
    const leg = rig.legs[i];
    const phase = timeSec * gaitFreq + leg.phaseOffset;
    const swing = Math.sin(phase) * amp;
    const lift = Math.max(0, Math.cos(phase)) * liftAmp;

    // Hip pitches outward and swings along travel direction
    leg.hip.rotation.x = swing;
    leg.hip.rotation.z = 0.28 + lift * 0.6;
    // Knee counter-bends to keep foot planted cleanly on the war-table
    leg.knee.rotation.x = -swing * 0.85 - lift * 1.1;
    leg.knee.rotation.z = -0.52 - lift * 0.4;
  }
}

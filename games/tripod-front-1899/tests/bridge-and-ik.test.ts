import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CARD_BY_ID, getDefaultDeck } from '../src/data/units.ts';
import { updateTripodIK, type TripodRig } from '../src/render/tripod-ik.ts';
import { BRIDGE_LEFT_X, BRIDGE_RIGHT_X, RIVER_Y_MIN } from '../src/sim/arena-map.ts';
import { SimWorld } from '../src/sim/sim-world.ts';
import { computeMovementWaypoint } from '../src/sim/steering.ts';

function makeWorld() {
  return new SimWorld({
    seed: 777,
    mode: 'skirmish',
    playerFaction: 'coalition',
    enemyFaction: 'martians',
    playerDeck: getDefaultDeck('coalition'),
    enemyDeck: getDefaultDeck('martians'),
    aiDifficulty: 'cadet',
    weather: 'noon',
  });
}

describe('Destructible Bridges, River Wading & 3-Leg IK', () => {
  it('reroutes wheeled/infantry units to the surviving bridge when one bridge collapses', () => {
    const world = makeWorld();
    world.bridges[0].destroyed = true; // Left span collapsed
    world.bridges[0].rebuildTimer = 15;

    const lancerCard = CARD_BY_ID['steam_lancers'];
    world.spawnCardEffect('player', lancerCard, BRIDGE_LEFT_X, 12.0);
    const lancer = world.entities.find((e) => e.cardId === 'steam_lancers')!;
    const wp = computeMovementWaypoint(lancer, null, world.bridges);
    expect(wp.wx).toBeCloseTo(BRIDGE_RIGHT_X, 1);
    expect(wp.holdAtBank).toBe(false);
  });

  it('holds wheeled units at the riverbank when both bridges are destroyed while Tripods & Air cross unimpeded', () => {
    const world = makeWorld();
    world.bridges[0].destroyed = true;
    world.bridges[1].destroyed = true;

    world.spawnCardEffect('player', CARD_BY_ID['mark4_landship'], BRIDGE_LEFT_X, RIVER_Y_MIN - 0.5);
    world.spawnCardEffect('enemy', CARD_BY_ID['apex_tripod'], BRIDGE_LEFT_X, RIVER_Y_MIN + 1.0);
    world.spawnCardEffect('player', CARD_BY_ID['zeppelin_gunboat'], BRIDGE_LEFT_X, RIVER_Y_MIN - 0.5);

    const tank = world.entities.find((e) => e.cardId === 'mark4_landship')!;
    const tripod = world.entities.find((e) => e.cardId === 'apex_tripod')!;
    const zeppelin = world.entities.find((e) => e.cardId === 'zeppelin_gunboat')!;

    const tankWp = computeMovementWaypoint(tank, null, world.bridges);
    const tripodWp = computeMovementWaypoint(tripod, null, world.bridges);
    const airWp = computeMovementWaypoint(zeppelin, null, world.bridges);

    expect(tankWp.holdAtBank).toBe(true);
    expect(tripodWp.holdAtBank).toBe(false);
    expect(airWp.holdAtBank).toBe(false);
  });

  it('rebuilds collapsed bridges after 15 seconds', () => {
    const world = makeWorld();
    world.bridges[0].destroyed = true;
    world.bridges[0].hp = 0;
    world.bridges[0].rebuildTimer = 15.0;

    for (let i = 0; i < 301; i++) {
      world.step({ runEnemyAi: false, runPlayerAi: false });
    }
    expect(world.bridges[0].destroyed).toBe(false);
    expect(world.bridges[0].hp).toBe(world.bridges[0].maxHp);
  });

  it('computes finite alternating 3-leg IK joint angles during walking and river wading', () => {
    const rig: TripodRig = {
      hood: new THREE.Group(),
      strideSpeed: 1,
      legLength: 1.5,
      legs: [0, 1, 2].map((i) => ({
        hip: new THREE.Group(),
        knee: new THREE.Group(),
        phaseOffset: (i * Math.PI * 2) / 3,
        baseAngle: (i * Math.PI * 2) / 3,
      })),
    };
    updateTripodIK(rig, 1.25, 1.4, true);
    expect(Number.isFinite(rig.hood.position.y)).toBe(true);
    expect(rig.hood.position.y).toBeGreaterThan(0.05);
    for (const leg of rig.legs) {
      expect(Number.isFinite(leg.hip.rotation.x)).toBe(true);
      expect(Number.isFinite(leg.knee.rotation.x)).toBe(true);
    }
  });
});

import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { buildCityColliders, CollisionWorld } from '../src/data/colliders';
import { gateDistance, gateRadius, inHistoricCentre, nearestGate, readEpoch, timeGates } from '../src/game/epochs';
import { createInitialState, sanitizeState } from '../src/game/state';
import { findInteraction } from '../src/game/interactions';
import { EpochWorld } from '../src/world/EpochWorld';

describe('time mirror', () => {
  it('places reachable gates in the historic centre', () => {
    const collision = new CollisionWorld(buildCityColliders());
    const state = createInitialState();
    for (const gate of timeGates) {
      expect(inHistoricCentre(gate)).toBe(true);
      expect(collision.isFree(gate.x,gate.z,.34),gate.id).toBe(true);
      expect(nearestGate(gate).id).toBe(gate.id);
      expect(gateDistance(gate)).toBe(0);
      expect(findInteraction(gate,state,null,false,[],{items:[],npcs:[]})?.kind).toBe('time-portal');
    }
    expect(gateDistance({x:0,z:1000})).toBeGreaterThan(gateRadius);
    expect(inHistoricCentre({x:900,z:400})).toBe(false);
  });
  it('restores valid eras and migrates older saves', () => {
    expect(readEpoch('unknown')).toBe('present');
    const state=createInitialState();state.life.epoch='eighties';
    expect(sanitizeState(JSON.parse(JSON.stringify(state)))?.life.epoch).toBe('eighties');
    expect(sanitizeState({ ...state, life: {...state.life, epoch:'invalid'} })?.life.epoch).toBe('present');
  });
  it('builds a switchable street layer and keeps its props on free ground', () => {
    vi.stubGlobal('document', {createElement:()=>({width:0,height:0,getContext:()=>null})});
    try {
      const collision=new CollisionWorld(buildCityColliders()), scene=new THREE.Scene();
      const world=new EpochWorld(scene,collision);
      expect(world.obstacles.length).toBeGreaterThanOrEqual(3);
      for(const c of world.obstacles)expect(collision.isFree(c.x,c.z,.4)).toBe(true);
      world.update(true,2,false,true);
      expect(scene.children.filter(c=>c.visible).length).toBeGreaterThan(0);
      world.update(false,3,true,false);
      expect(scene.children.every(c=>!c.visible)).toBe(true);
    } finally { vi.unstubAllGlobals(); }
  });
});

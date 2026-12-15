import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { epochOrder, isAlternateEpoch, readEpochReturn } from '../src/game/epochs';
import { historicalEras, historyNoteIds } from '../src/data/historicalEras';
import { HistoricalWorld, HISTORY_SPAWN, HISTORY_GATE, NOTE_POINTS } from '../src/world/HistoricalWorld';
import { createInitialState, sanitizeState } from '../src/game/state';

describe('historical panoramas',()=>{
  it('orders eras and provides bilingual notes for every new scene',()=>{
    const eras=epochOrder.filter(isAlternateEpoch);
    expect(eras).toHaveLength(10);
    expect(historyNoteIds).toHaveLength(30);
    expect(new Set(historyNoteIds).size).toBe(30);
    for(const era of eras){
      const data=historicalEras[era];
      expect(data.notes).toHaveLength(3);
      expect(data.name.it.length && data.name.en.length).toBeTruthy();
      for(const note of data.notes)expect(note.text.it.length && note.text.en.length).toBeTruthy();
    }
    expect(historicalEras.bronze.houses).toBeLessThan(historicalEras.roman.houses);
    expect(historicalEras.donnino.houses).toBeLessThan(historicalEras.roman.houses);
    expect(historicalEras.roman.radius).toBeLessThan(historicalEras.nineties.radius);
  });
  it('builds independent walkable scenes with reachable portals and notes',()=>{
    for(const era of epochOrder.filter(isAlternateEpoch)){
      const world=new HistoricalWorld(era);
      expect(world.collision.isFree(HISTORY_SPAWN.x,HISTORY_SPAWN.z,.35),era).toBe(true);
      expect(world.nearGate(HISTORY_GATE),era).toBe(true);
      for(const [index,p] of NOTE_POINTS.entries()){
        expect(world.collision.isFree(p.x,p.z,.35),era+' note '+index).toBe(true);
        expect(world.nearestNote(p)).toBe(index);
      }
      world.update(1,new THREE.PerspectiveCamera(),false);
      world.dispose();
    }
  });
  it('persists valid eras and notes and rejects invalid return coordinates',()=>{
    const state=createInitialState();
    state.life.epoch='roman';
    state.life.epochReturn={x:-313,z:18,rot:0,yaw:1,pitch:.3};
    state.life.historyRead=['roman-1','bronze-0'];
    const restored=sanitizeState(JSON.parse(JSON.stringify(state)));
    expect(restored?.life.epoch).toBe('roman');
    expect(restored?.life.epochReturn).toEqual(state.life.epochReturn);
    expect(restored?.life.historyRead).toEqual(expect.arrayContaining(state.life.historyRead));
    const invalid=sanitizeState({...state,life:{...state.life,historyRead:['fake','roman-1','roman-1'],epochReturn:{x:1e9}}});
    expect(invalid?.life.historyRead).toEqual(['roman-1']);
    expect(invalid?.life.epochReturn).toBeNull();
    expect(readEpochReturn({x:-313,z:18,rot:0,yaw:Infinity,pitch:0})).toBeNull();
  });
});

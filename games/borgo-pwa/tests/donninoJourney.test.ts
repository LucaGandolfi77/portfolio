import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { advanceDonninoJourney, journeyStops, readDonninoJourney } from '../src/game/donninoJourney';
import { HistoricalWorld } from '../src/world/HistoricalWorld';
import { createInitialState, sanitizeState } from '../src/core/GameState';

describe('Sulle tracce di San Donnino',()=>{
  it('requires ordered visits and a final choice, persisted in the save',()=>{
    const state=createInitialState(),p=state.life.donninoJourney;
    expect(advanceDonninoJourney(p,journeyStops[2].id)).toBe(false);
    for(const stop of journeyStops.slice(0,-1)) expect(advanceDonninoJourney(p,stop.id)).toBe(true);
    expect(advanceDonninoJourney(p,journeyStops[4].id,'invalid')).toBe(false);
    expect(advanceDonninoJourney(p,journeyStops[4].id,'cammino')).toBe(true);
    expect(advanceDonninoJourney(p,journeyStops[4].id,'arte')).toBe(false);
    expect(sanitizeState(JSON.parse(JSON.stringify(state)))?.life.donninoJourney).toEqual({stage:5,memory:'cammino'});
    expect(readDonninoJourney({stage:5,memory:'bad'})).toEqual({stage:4,memory:null});
    expect(readDonninoJourney({stage:-1})).toEqual({stage:0,memory:null});
  });
  it('exports five separate Blender miniatures',async()=>{
    const bytes=readFileSync('public/models/donnino-journey.glb');
    const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
    expect(gltf.scene.getObjectByName('journey_guida')).toBeTruthy();
    for(const stop of journeyStops){
      const root=gltf.scene.getObjectByName('journey_'+stop.id);
      expect(root,stop.id).toBeTruthy();
      expect(new THREE.Box3().setFromObject(root!).isEmpty()).toBe(false);
    }
  });
  it('places all exhibits on free ground and makes them interactable',()=>{
    vi.stubGlobal('fetch',vi.fn().mockRejectedValue(Error('offline')));
    try {
      const world=new HistoricalWorld('donnino');
      const journey=world.donninoJourney!;
      const miracle=journey.miraclePosition()!;
      expect(miracle).toBeTruthy();
      expect(world.collision.isFree(miracle.x,miracle.z,1.35)).toBe(true);
      expect(journey.nearMiracle(miracle,false)).toBe(false);
      expect(journey.nearMiracle(miracle,true)).toBe(true);
      expect(journey.nearest(miracle)).toBe(-1);
      expect(journey).toBeTruthy();
      for(const [i] of journeyStops.entries()){
        const p=journey.positionForStop(i)!;
        expect(world.collision.isFree(p.x,p.z,1.35)).toBe(true);
        expect(journey.nearest(p)).toBe(i);
        expect(world.nearGate(p)).toBe(false);
      }
      world.dispose();
    } finally {vi.unstubAllGlobals();}
  });
});

it('contains the separate bridge and animated figure for the miracle',async()=>{
  const bytes=readFileSync('public/models/donnino-miracle.glb');
  const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  for(const name of ['miracle_bridge','miracle_donnino']){
    const node=gltf.scene.getObjectByName(name);
    expect(node,name).toBeTruthy();
    expect(new THREE.Box3().setFromObject(node!).isEmpty()).toBe(false);
  }
});
it('only restores a completed miracle after the journey is complete',()=>{
  const state=createInitialState();
  state.life.donninoMiracle=true;
  expect(sanitizeState(JSON.parse(JSON.stringify(state)))?.life.donninoMiracle).toBe(false);
  state.life.donninoJourney={stage:5,memory:'arte'};
  expect(sanitizeState(JSON.parse(JSON.stringify(state)))?.life.donninoMiracle).toBe(true);
});

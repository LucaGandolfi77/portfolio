import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { chorusGates, chorusStart, chorusTargetSeconds, startChorus, tickChorus, interviewChorus, readChorus, type ChorusRun } from '../src/campaign/storyState';
import { createInitialState, sanitizeState } from '../src/core/GameState';
import { localTime } from '../src/simulation/Seasons';
import { branchCuts } from '../src/campaign/scenes';
import { EndingWorld, isEndingName, endingSites } from '../src/campaign/EndingWorld';
import { encounters } from '../src/campaign/encounters';
import { encounterAction, encounterOutcome } from '../src/campaign/encounterActions';
import { news, campaignRadioLine } from '../src/campaign/broadcast';

const idle=():ChorusRun=>({status:'idle',checkpoint:0,elapsed:0,result:null});
describe('Fuori Onda · story consequences',()=>{
  it('requires a tandem at the start and visits the gates in order',()=>{
    const r=idle();
    expect(startChorus(r,chorusStart,false)).toBe(false);
    expect(startChorus(r,{x:999,z:999},true)).toBe(false);
    expect(startChorus(r,chorusStart,true)).toBe(true);
    expect(tickChorus(r,1,chorusGates[1],true)).toBeNull();
    expect(tickChorus(r,.05,chorusGates[0],false)).toBeNull();
    expect(tickChorus(r,.05,chorusGates[0],true)).toBe('checkpoint');
    expect(tickChorus(r,.05,chorusGates[1],true)).toBe('finish');
    expect(r.result).toBe('winner');
    expect(readChorus(r,true)).toEqual(r);
    expect(startChorus(r,chorusStart,true)).toBe(false);
  });
  it('supports a late finish and a walk-up interview',()=>{
    const r=idle();startChorus(r,chorusStart,true);r.elapsed=chorusTargetSeconds+1;
    tickChorus(r,.05,chorusGates[0],true);tickChorus(r,.05,chorusGates[1],true);
    expect(r.result).toBe('interview');
    const walk=idle();interviewChorus(walk);expect(readChorus(walk,true)).toEqual(walk);
    expect(readChorus({status:'running',checkpoint:99,elapsed:Infinity},true)).toEqual(idle());
    expect(readChorus(r,false)).toEqual(idle());
  });
  it('preserves a running race and temporary weather across saves',()=>{
    const s=createInitialState();s.campaign.done=['01','02'];s.campaign.active='04';s.campaign.step=1;
    startChorus(s.campaign.chorusRun,chorusStart,true);
    tickChorus(s.campaign.chorusRun,.1,chorusGates[0],true);
    s.life.weather='clear';
    const loaded=sanitizeState(JSON.parse(JSON.stringify(s)))!;
    expect(loaded.campaign.chorusRun).toEqual(s.campaign.chorusRun);
    loaded.campaign.active='08';loaded.campaign.step=0;
    expect(localTime(loaded).rain).toBe(true);
    loaded.campaign.step=2;expect(localTime(loaded).weather).toBe('clear');
    loaded.campaign.step=0;loaded.life.epoch='eighties';expect(localTime(loaded).weather).toBe('clear');
    expect(loaded.life.weather).toBe('clear');
  });
  it('selects distinct cuts and broadcasts for choices',()=>{
    expect(branchCuts('01',{},true,null)?.length).toBeGreaterThan(branchCuts('01',{},false,null)?.length ?? 0);
    expect(branchCuts('04',{},false,'winner')).not.toEqual(branchCuts('04',{},false,'interview'));
    expect(branchCuts('07',{'07-1':'Ascolta prima Viola'},false,null)).toBeTruthy();
    expect(branchCuts('09',{'09-2':'Improvvisa una battuta'},false,null)).toBeTruthy();
    const p=createInitialState().campaign;p.done=['04'];p.chorusRun={status:'finished',checkpoint:2,elapsed:10,result:'winner'};
    expect(news(p).some(x=>x.includes('vinto'))).toBe(true);
    const lines=['Piazza aperta','Il contratto','Lato B'].map(ending=>{
      p.ending=ending;return campaignRadioLine(p,'borgo',0);
    });
    expect(new Set(lines).size).toBe(3);
  });
  it('builds and hides the three ending installations',()=>{
    const scene=new THREE.Scene(),world=new EndingWorld(scene);
    expect(isEndingName('__proto__')).toBe(false);
    for(const name of Object.keys(endingSites)){
      world.update(name,true,()=>false);
      expect(world.near({x:0,z:0})).toBeNull();
      world.update(name,true,()=>true);
      expect(world.near({x:0,z:0})).toBeNull();
      const root=scene.children[0];
      expect(root.visible).toBe(true);
      expect(world.near(root.position)).toBe(name);
      world.update(name,false,()=>true);expect(root.visible).toBe(false);
    }
    world.update(null,true,()=>true);expect(scene.children[0].visible).toBe(false);
  });
  it('provides an action and outcome for every encounter choice',()=>{
    for(const e of encounters) e.choices.forEach((_,i)=>{
      expect(['talk','signal','rhythm','photo','timing']).toContain(encounterAction(e.id,i));
      expect(encounterOutcome(e.id,i).length).toBeGreaterThan(0);
    });
  });
});

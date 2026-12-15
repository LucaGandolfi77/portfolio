import { describe, expect, it } from 'vitest';
import { episodes, available, startEpisode, advance, readCampaign, campaignPlace, nearPlace } from '../src/campaign/campaign';
import { encounters } from '../src/campaign/encounters';
import { selectEncounter, finishEncounter } from '../src/campaign/encounterDirector';
import { addClamor, decayClamor, clamorLevel } from '../src/campaign/clamor';
import { weeklyBroadcast } from '../src/campaign/weekly';
import { createInitialState, cloneState, sanitizeState } from '../src/core/GameState';
import { credits } from '../src/simulation/EconomySystem';
import { finaleCuts, prologue, sceneCuts } from '../src/campaign/scenes';

describe('Fuori Onda',()=>{
  it('has a reachable graph and valid locations for every step and encounter',()=>{
    const reached:string[]=[];
    for(const ep of episodes){
      expect(ep.steps.length).toBeGreaterThan(0);
      expect(ep.requires.every(id=>reached.includes(id))).toBe(true);
      for(const step of ep.steps){
        const p=campaignPlace(step.place);
        expect(Number.isFinite(p.x+p.z)).toBe(true);
        expect(nearPlace(step.place,p)).toBe(true);
        if(step.kind==='choice')expect(step.choices!.length).toBeGreaterThan(1);
      }
      reached.push(ep.id);
    }
    for(const e of encounters)expect(Number.isFinite(campaignPlace(e.place).x)).toBe(true);
    expect(new Set(reached).size).toBe(12);
  });
  it('enforces prerequisites, flexible branches and a single ending',()=>{
    const p=readCampaign();
    expect(startEpisode(p,'06')).toBe(false);
    for(const id of ['01','02','05','03','04','06','07','09','08','10','11','12']){
      expect(startEpisode(p,id)).toBe(true);
      expect(startEpisode(p,id)).toBe(false);
      const ep=episodes.find(e=>e.id===id)!;
      for(const step of ep.steps){
        if(step.kind==='choice')expect(advance(p,'invalid')).toBeNull();
        expect(advance(p,step.choices?.[0])).not.toBeNull();
      }
      expect(available(p,ep)).toBe(false);
    }
    expect(p.done).toHaveLength(12);
    expect(p.rewards).toHaveLength(12);
    expect(p.ending).toBe('Piazza aperta');
    expect(advance(p)).toBeNull();
  });
  it('round-trips checkpoints and clones independently',()=>{
    const s=createInitialState(1);
    startEpisode(s.campaign,'01');advance(s.campaign);
    const copy=cloneState(s);
    advance(copy.campaign);
    copy.campaign.clamor.score=80;
    expect(s.campaign.step).toBe(1);
    expect(s.campaign.clamor.score).toBe(0);
    expect(sanitizeState(JSON.parse(JSON.stringify(s)))?.campaign).toEqual(s.campaign);
    expect(sanitizeState({v:4})?.campaign).toEqual(readCampaign());
  });
  it('sanitizes corrupt and impossible progress',()=>{
    const p=readCampaign({done:['12','06','01','01','bad'],active:'12',step:999,
      choices:{'12-1':'bad'},rewards:['fake'],clamor:{score:999,reported:true},
      encounters:['bad','coro','coro'],weekly:[-1,2,2,1.3]});
    expect(p.done).toEqual(['01']);
    expect(p.active).toBeNull();expect(p.rewards).toHaveLength(1);
    expect(p.clamor.score).toBe(100);expect(p.encounters).toEqual(['coro']);expect(p.weekly).toEqual([2]);
  });
  it('keeps encounter selection reproducible, honors cooldown and pays once',()=>{
    const s=createInitialState(1),p=s.campaign,position=campaignPlace('scarlet');
    const first=selectEncounter(p,position,100,true)!;
    expect(selectEncounter(p,position,100,true)).toEqual(first);
    const e=encounters.find(e=>e.id===first.id)!;
    expect(finishEncounter(p,e.id,e.choices[0],100,first.seed)).toBe(true);
    expect(selectEncounter(p,position,189,true)).toBeNull();
    expect(selectEncounter(p,position,190,true)?.id).not.toBe(first.id);
    expect(credits(s)).toBe(6);
    finishEncounter(p,e.id,e.choices[1],200,first.seed);
    expect(credits(s)).toBe(6);
  });
  it('clamps clamour, resets reporter after decay and rotates weekly requests',()=>{
    const p=readCampaign();
    addClamor(p.clamor,120);expect(clamorLevel(p.clamor.score)).toBe('Sei in diretta');
    p.clamor.reported=true;
    for(let i=0;i<11;i++)decayClamor(p.clamor);
    expect(p.clamor.reported).toBe(false);
    expect(weeklyBroadcast(p,0,0)).toBeNull();
    p.ending='Piazza aperta';
    const week=weeklyBroadcast(p,0,0)!;
    p.weekly.push(week.week);
    expect(weeklyBroadcast(p,0,0)?.done).toBe(true);
    expect(weeklyBroadcast(p,7*1440,0)?.week).toBe(week.week+1);
  });
  it('provides all eight cinematic sequences and three isolated endings',()=>{
    expect(prologue[0].title).toContain('C01');
    expect(Object.values(sceneCuts).flat().map(x=>x.title.slice(0,3))).toEqual(
      expect.arrayContaining(['C02','C03','C04','C05','C06','C07']));
    for(const ending of ['Piazza aperta','Il contratto','Lato B'])
      expect(finaleCuts(ending)[0].title).toContain('C08');
  });
});

describe('Fuori Onda production tools',()=>{
  it('validates editor drafts without changing campaign topology',async()=>{
    const {validateEpisodeDraft}=await import('../src/campaign/editor');
    const original=episodes[0], draft=JSON.parse(JSON.stringify(original));
    draft.title='Titolo di prova';
    expect(validateEpisodeDraft(draft,'01').title).toBe('Titolo di prova');
    draft.steps[0].place='missing';
    expect(()=>validateEpisodeDraft(draft,'01')).toThrow();
    draft.steps[0].place='scarlet';draft.steps[0].kind='choice';
    expect(()=>validateEpisodeDraft(draft,'01')).toThrow();
    expect(original.title).toBe('Il solito');
  });
  it('alternates radio broadcasts and original spots',async()=>{
    const {radioLine,programmes,spots}=await import('../src/campaign/broadcast');
    expect(spots).toHaveLength(8);
    expect(radioLine('jazz',0)).toBe(programmes.jazz.lines[0]);
    expect(radioLine('jazz',1)).toBe(spots[0]);
    expect(radioLine('jazz',16)).toBe(programmes.jazz.lines[0]);
  });
});

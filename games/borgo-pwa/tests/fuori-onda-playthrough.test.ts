import { describe, expect, it } from 'vitest';
import { episodes, startEpisode, type StepKind } from '../src/campaign/campaign';
import { campaignRequirements, completeCampaignAction, type CampaignContext } from '../src/campaign/requirements';
import { createInitialState, sanitizeState } from '../src/core/GameState';
import { CinematicScore, scoreBeat } from '../src/campaign/score';

describe('Fuori Onda · checkpoint playthrough',()=>{
  it.each(['Piazza aperta','Il contratto','Lato B'])('reaches %s with a save at every action',ending=>{
    let state=createInitialState(123);
    const order=['01','02','05','03','04','06','07','09','08','10','11','12'];
    for(const id of order) {
      expect(startEpisode(state.campaign,id)).toBe(true);
      const ep=episodes.find(e=>e.id===id)!;
      for(let i=0;i<ep.steps.length;i++) {
        const req=campaignRequirements(state.campaign,{
          position:{x:1e6,z:1e6},epoch:'present',travel:'walk',driven:0
        })!;
        expect(req.ready).toBe(false);
        const context:CampaignContext={position:req.place,epoch:req.epoch,travel:'walk',driven:0};
        const before=JSON.stringify(state.campaign);
        const wrong:StepKind=req.step.kind==='photo'?'record':'photo';
        expect(completeCampaignAction(state.campaign,context,wrong)).toBeNull();
        expect(JSON.stringify(state.campaign)).toBe(before);
        if(req.epoch!=='present') {
          expect(completeCampaignAction(state.campaign,{...context,epoch:'present'},req.step.kind)).toBeNull();
        }
        if(req.step.kind==='photo') {
          expect(completeCampaignAction(state.campaign,{...context,travel:'car'},'photo')).toBeNull();
        }
        if(req.step.kind==='drive') {
          expect(completeCampaignAction(state.campaign,{...context,travel:'car',driven:7},'drive')).toBeNull();
          expect(campaignRequirements(state.campaign,{...context,travel:'bike',driven:8})?.ready).toBe(true);
        }
        const choice=id==='12' && req.step.kind==='choice' ? ending : req.step.choices?.[0];
        expect(completeCampaignAction(state.campaign,context,req.step.kind,choice)).toBe(
          i===ep.steps.length-1 ? 'complete' : 'step'
        );
        const loaded=sanitizeState(JSON.parse(JSON.stringify(state)));
        expect(loaded?.campaign).toEqual(state.campaign);
        state=loaded!;
      }
    }
    expect(state.campaign.done).toHaveLength(12);
    expect(state.campaign.rewards).toHaveLength(12);
    expect(state.campaign.ending).toBe(ending);
    expect(campaignRequirements(state.campaign,{position:{x:0,z:0},epoch:'present',travel:'walk',driven:0})).toBeNull();
  });
});

describe('original cinematic score',()=>{
  it('uses deterministic, distinct arrangements and valid MIDI notes',()=>{
    for(const mood of ['warm','memory','finale'] as const) {
      expect(scoreBeat(0,mood)).toEqual(scoreBeat(16,mood));
      for(let i=0;i<16;i++)for(const n of scoreBeat(i,mood)){
        expect(n.midi).toBeGreaterThanOrEqual(0);
        expect(n.midi).toBeLessThan(128);
        expect(n.duration).toBeGreaterThan(0);
        expect(n.level).toBeGreaterThan(0);
      }
    }
    expect(scoreBeat(1,'finale')).not.toEqual(scoreBeat(1,'warm'));
  });
  it('restarts its clock and does not burst after a suspended frame',()=>{
    let played=0;
    const score=new CinematicScore(()=>played++);
    score.tick(0,'warm');const initial=played;
    score.tick(20,'warm');expect(played).toBe(initial);
    score.reset();score.tick(0,'warm');expect(played).toBe(initial*2);
  });
});

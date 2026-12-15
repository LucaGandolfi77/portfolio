import { describe, expect, it } from 'vitest';
import { createInitialState, sanitizeState } from '../src/core/GameState';
import { jobCatalog, jobIds } from '../src/jobs/catalog';
import { completeShift, readJobs } from '../src/jobs/state';
import { buyJobItem, credits, furnish } from '../src/simulation/EconomySystem';
import { workbenches } from '../src/jobs/workbench';
import { INTERIOR_BY_ID } from '../src/data/interiors';

describe('Mestieri e bottega',()=>{
  it('has a valid location and a complete bench for every applicable job',()=>{
    expect(jobIds).toHaveLength(12);
    for(const id of jobIds){
      expect(INTERIOR_BY_ID.has(jobCatalog[id].site)).toBe(true);
      const bench=workbenches[id];
      if(bench)for(const round of bench.rounds)for(const step of round.steps)expect(bench.tools[step]).toBeDefined();
    }
  });
  it('shares earned tokens with furniture and purchases, including after reload',()=>{
    const s=createInitialState();
    expect(credits(s)).toBe(4);
    expect(completeShift(s.life.jobs,'cameriere',1)).toBe(8);
    expect(credits(s)).toBe(12);
    expect(buyJobItem(s,'paint','salvia')).toBe(true);
    expect(buyJobItem(s,'paint','salvia')).toBe(false);
    expect(furnish(s,'fern')).toBe(false);
    completeShift(s.life.jobs,'postino',0);
    expect(furnish(s,'fern')).toBe(true);
    s.life.jobs.finish.car='salvia';
    const restored=sanitizeState(s)!;
    expect(credits(restored)).toBe(8);
    expect(restored.life.jobs.finish.car).toBe('salvia');
    expect(restored.life.jobs.shifts).toEqual({cameriere:1,postino:1});
  });
  it('filters malformed job data and unowned finishes',()=>{
    const s=readJobs({selected:'cameriere',earned:Infinity,paint:['salvia','salvia'],finish:{car:'rubino',bike:'salvia'}});
    expect(s.earned).toBe(0);
    expect(s.paint).toEqual(['salvia']);
    expect(s.finish).toEqual({car:null,bike:'salvia'});
  });
});

import { describe, expect, it } from 'vitest';
import { auditCampaign, pilotRoutes } from '../src/campaign/productionAudit';
import { recordingCrop, trailerShots, narrativeTrailer } from '../src/campaign/trailer';
import { summarizeFrames } from '../src/campaign/benchmark';
import { campaignClips } from '../src/campaign/clips';
import { readCampaign } from '../src/campaign/campaign';
import { encounterAvailable } from '../src/campaign/encounterDirector';
import { MobilityGraph } from '../src/simulation/MobilityGraph';
import { CollisionWorld, buildCityColliders } from '../src/data/colliders';

describe('production checks',()=>{
  it('validates references, rewards and the prerequisite graph',()=>{
    expect(auditCampaign()).toEqual([]);
  });
  it('checks pilot routes against city collisions',()=>{
    const world=new CollisionWorld(buildCityColliders());
    const graph=new MobilityGraph();graph.applyClearance((x,z,r)=>world.isFree(x,z,r));
    const routes=pilotRoutes(graph,(x,z,r)=>world.isFree(x,z,r));
    expect(routes.filter(r=>r.mode==='foot' && r.available && r.collisionChecked)).toHaveLength(2);
    expect(routes.find(r=>r.id==='diretto-auto')?.available).toBe(true);
  });
  it('exports correctly shaped masters and preserves the source bounds',()=>{
    for(const [w,h] of [[1920,1080],[390,844],[1024,768]])for(const format of ['screen','landscape','portrait'] as const) {
      const c=recordingCrop(w,h,format);
      expect(c.x).toBeGreaterThanOrEqual(-1e-8);expect(c.y).toBeGreaterThanOrEqual(-1e-8);
      expect(c.x+c.width).toBeLessThanOrEqual(w+1e-8);expect(c.y+c.height).toBeLessThanOrEqual(h+1e-8);
      expect(c.width/c.height).toBeCloseTo(format==='portrait'?9/16:format==='landscape'?16/9:w/h);
    }
    expect(trailerShots.reduce((n,s)=>n+s.duration,0)).toBe(15);
    expect(narrativeTrailer.reduce((n,s)=>n+s.duration,0)).toBe(75);
  });
  it('summarizes measured frame intervals and counters',()=>{
    const frame={calls:12,triangles:100,geometries:4,textures:2,dpr:1};
    const s=summarizeFrames([0,10,20,50].map(time=>({...frame,time})));
    expect(s.fps).toBe(60);expect(s.p95Ms).toBe(30);expect(s.peakCalls).toBe(12);
  });
  it('only exposes earned clips and rejects oversized or unearned photos',()=>{
    const photo='data:image/jpeg;base64,YQ==';
    expect(readCampaign({theatrePhoto:photo}).theatrePhoto).toBeNull();
    const p=readCampaign({done:['01','02','03','04','05'],theatrePhoto:photo});
    expect(p.theatrePhoto).toBe(photo);
    expect(campaignClips(p).map(c=>c.id)).toEqual(['02','03','04','05']);
    expect(readCampaign({...p,theatrePhoto:photo+'a'.repeat(100001)}).theatrePhoto).toBeNull();
  });
  it('filters encounters by weather and time',()=>{
    expect(encounterAvailable('sentiero',12)).toBe(false);
    expect(encounterAvailable('sentiero',20)).toBe(true);
    expect(encounterAvailable('skate',16,true)).toBe(false);
  });
});

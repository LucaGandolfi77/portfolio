import { describe, expect, it, vi } from 'vitest';
import * as people from '../src/world/person';
import { buildCityColliders, CollisionWorld } from '../src/data/colliders';
import { ZONES, TRAIN_PLATFORM } from '../src/data/town';
import { cavour, cavourPoint, districtMix, identities, sceneActive } from '../src/data/districtIdentities';
import * as THREE from 'three';
import { DistrictScenes, districtSites } from '../src/world/DistrictScenes';

describe('district identities',()=>{
  it('covers every named district and Via Cavour',()=>{
    for(const z of ZONES) expect(identities[z.id],z.id).toBeDefined();
    expect(identities.cavour.sound).toBe('shops');
    expect(identities.stirone.sound).toBe('river');
    expect(identities.teatro.sound).toBe('music');
  });
  it('blends smoothly and bounds the total audio weight',()=>{
    for(const z of [...ZONES,cavour]) {
      const mix=districtMix(z);
      expect(mix.length).toBeGreaterThan(0);
      expect(mix.reduce((n,w)=>n+w.weight,0)).toBeLessThanOrEqual(1.00001);
      expect(mix.every(w=>w.weight>0 && w.weight<=1)).toBe(true);
    }
    expect(districtMix(cavour)[0].id).toBe('cavour');
    expect(districtMix(TRAIN_PLATFORM)[0].id).toBe('stazione');
    for(const f of [.18,.5,.82]) expect(districtMix(cavourPoint(f))[0].id).toBe('cavour');
    expect(districtMix({x:10000,z:10000})).toEqual([]);
  });
  it('schedules activities around time, rain and season',()=>{
    expect(sceneActive('market',9,false,1)).toBe(true);
    expect(sceneActive('market',18,false,1)).toBe(false);
    expect(sceneActive('skate',17,true,1)).toBe(false);
    expect(sceneActive('woodland',22,false,1)).toBe(true);
    expect(sceneActive('woodland',12,false,1)).toBe(false);
    expect(sceneActive('woodland',12,false,2)).toBe(true);
  });
  it('updates nearby scenes and removes their collisions indoors',()=>{
    const shadow=vi.spyOn(people,'createBlobShadow').mockImplementation(()=>new THREE.Mesh());
    const world=new CollisionWorld(buildCityColliders());
    const scenes=new DistrictScenes(new THREE.Scene(),world);
    const site=scenes.sites.find(s=>s.id==='piazza-duomo')!;
    scenes.update(site,19,false,1,1,.016,true,false);
    expect(scenes.colliders(site).length).toBeGreaterThan(0);
    scenes.update(site,19,false,1,2,.016,false,false);
    expect(scenes.colliders(site)).toEqual([]);
    shadow.mockRestore();
  });
  it('places scenes on free ground and covers the requested districts',()=>{
    const world=new CollisionWorld(buildCityColliders());
    const sites=districtSites(world);
    const ids=new Set(sites.map(s=>s.id));
    expect(ids.size).toBe(ZONES.length+1);
    for(const [id,kinds] of Object.entries({
      'piazza-duomo':['pilgrim','candles','artist'],garibaldi:['market','bikes','aperitivo'],
      teatro:['theatre','music'],stazione:['station'],stirone:['fishing','fossil'],
      azalee:['skate','moped'],stadio:['stadium'],'istituto-agrario':['farm','tractor'],
      pioppi:['woodland'],corea:['courtyard'],cavour:['shop']
    })) for(const kind of kinds)expect(sites.some(s=>s.id===id && s.kind===kind),id+' / '+kind).toBe(true);
    for(const id of ['piazza-duomo','garibaldi','cavour','stazione','teatro','stirone','azalee','stadio','istituto-agrario','pioppi','corea'])
      expect(ids.has(id),id).toBe(true);
    for(const s of sites) expect(world.isFree(s.x,s.z,1.65)).toBe(true);
    for(let i=0;i<sites.length;i++)for(let j=i+1;j<sites.length;j++)
      expect(Math.hypot(sites[i].x-sites[j].x,sites[i].z-sites[j].z)).toBeGreaterThanOrEqual(5.5);
  });
});

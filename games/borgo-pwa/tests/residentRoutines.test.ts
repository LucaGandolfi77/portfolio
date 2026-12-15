import { expect, it, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { installVillage } from '../src/world/village';
import { streetLayout } from '../src/world/world';
import { ResidentRoutes } from '../src/simulation/ResidentRoutes';
import { advanceTownLife, places, profiles, readTownLife, greetResident } from '../src/simulation/Residents';

beforeAll(async()=>{
  const bytes=readFileSync('public/models/village.glb');
  installVillage((await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')).scene);
});

it('reaches each scheduled stop on the actual street layout and gets home before midnight',()=>{
  const {collision}=streetLayout();
  const router=new ResidentRoutes((x,z,r)=>collision.isFree(x,z,r));
  const town=readTownLife();
  const visited=profiles.map(()=>new Set<string>());
  for(let minute=0;minute<1440;minute++){
    advanceTownLife(town,minute,false,router,[],places.piazza,null);
    town.people.forEach((s,i)=>{
      const p=places[s.destination];
      if(Math.hypot(s.x-p.x,s.z-p.z)<1)visited[i].add(s.action+' '+s.destination);
    });
  }
  for(const [i,p] of profiles.entries()){
    for(const entry of p.routine) {
      const stop=entry.place??(entry.action==='drinkCoffee'?p.favoriteCafe:p.home);
      expect(visited[i],p.name+' '+entry.time).toContain(entry.action+' '+stop);
    }
    const s=town.people[i];
    expect(Math.hypot(s.x-places[p.home].x,s.z-places[p.home].z),s.id).toBeLessThan(1);
  }
  for(const [first,second] of [['giovanni','rosa'],['alba','luca'],['paolo','dario']]){
    const a=town.people.find(s=>s.id===first)!,b=town.people.find(s=>s.id===second)!;
    expect(a.lastEncounter[second]).toBeGreaterThan(0);
    expect(a.lastEncounter[second]).toBe(b.lastEncounter[first]);
  }
});

const direct={move:(_id:string,_p:unknown,destination:string)=>places[destination]};
it('changes plans for rain and remembers the reason when greeted',()=>{
  const life=readTownLife();
  advanceTownLife(life,960,true,direct,[],places.piazza,null);
  const g=life.people.find(s=>s.id==='giovanni')!;
  expect(places[g.destination].shelter).toBe(true);
  expect(greetResident(life,g.id,960).some(line=>line.it.includes('portici'))).toBe(true);
  advanceTownLife(life,970,false,direct,[],places.piazza,null);
  expect(g.destination).toBe('ritrovo');
});

it('chooses a different open café and keeps saved citizens when profiles are added',()=>{
  const life=readTownLife();
  const old=places.scarlet.closes;
  try {
    places.scarlet.closes=8;
    advanceTownLife(life,510,false,direct,[],places.piazza,null);
    const g=life.people[0];
    expect(g.destination).not.toBe('scarlet');
    expect(places[g.destination].cafe).toBe(true);
    const saved=readTownLife({minute:510,people:[g]});
    expect(saved.people).toHaveLength(profiles.length);
    expect(saved.people[0].memories).toEqual(g.memories);
  } finally { places.scarlet.closes=old; }
});

it('keeps sleeping residents at home despite strong coffee cravings',()=>{
  const life=readTownLife();
  for(const s of life.people)s.needs.coffee=99;
  advanceTownLife(life,180,false,direct,[],places.piazza,null);
  expect(life.people.every((s,i)=>s.destination===profiles[i].home)).toBe(true);
});

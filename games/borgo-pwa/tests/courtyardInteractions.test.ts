import {expect,it} from 'vitest';
import {courtyards,yardPoint} from '../src/simulation/Courtyards';
import {nearestYard,readYardVisits,recordYard,yardLabel,type YardAction} from '../src/game/courtyardInteractions';
import {createInitialState,sanitizeState,cloneState} from '../src/core/GameState';

const site=courtyards[0];
const clock={hour:16.5,season:0,rain:false,snow:false};
it('offers local activities during the right hours and hides them in bad weather',()=>{
  const ball=yardPoint(site,0,3.54),cat=yardPoint(site,2.55,.8);
  expect(nearestYard(ball,clock)?.action).toBe('ball');
  expect(nearestYard(cat,clock)?.action).toBe('cat');
  expect(nearestYard(ball,{...clock,rain:true})).toBeNull();
  expect(nearestYard(ball,{...clock,hour:3})).toBeNull();
  expect(nearestYard({x:3000,z:3000},clock)).toBeNull();
  expect(yardLabel('cat','en')).toBe('Pet the cat');
});
it('records each activity independently and preserves valid progress through saves',()=>{
  const state=createInitialState();
  const actions:YardAction[]=['ball','cat','neighbors','plants'];
  for(const action of actions){
    const target={id:site.id,index:site.index,action,distance:0};
    const result=recordYard(state.life.yardVisits,target,1);
    expect(result.first).toBe(true);
    expect(recordYard(state.life.yardVisits,target,1).first).toBe(false);
  }
  expect(state.life.yardVisits[site.id]).toBe(15);
  expect(cloneState(state).life.yardVisits).toEqual(state.life.yardVisits);
  expect(sanitizeState(JSON.parse(JSON.stringify(state)))?.life.yardVisits).toEqual(state.life.yardVisits);
  expect(readYardVisits({unknown:15,[site.id]:-1})).toEqual({});
});

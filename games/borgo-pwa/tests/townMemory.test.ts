import { describe, expect, it } from 'vitest';
import { buildCityColliders, CollisionWorld } from '../src/data/colliders';
import { LOST_BALL, readTownMemory, observePerson, recordOrder, favoriteOrder, barGreeting,
  bakeryVisit, buyPaper, paperPrice, paperReserved, childGreeting } from '../src/game/townMemory';
import { readLife } from '../src/game/life';

describe('personal memories', () => {
  it('places the lost ball on accessible ground', () => {
    const world = new CollisionWorld(buildCityColliders());
    expect(world.isFree(LOST_BALL.x, LOST_BALL.z, .35)).toBe(true);
  });
  it('remembers changes and long absences once per encounter', () => {
    const m = readTownMemory();
    expect(observePerson(m,'resident:giovanni', 1,'short',true)).toBeNull();
    expect(observePerson(m,'resident:giovanni', 2,'curly',true)?.it).toContain('acconciatura');
    expect(observePerson(m,'resident:giovanni', 2,'curly',true)).toBeNull();
    expect(observePerson(m,'resident:giovanni', 16,'curly',true)?.it).toContain('settimane');
    expect(m.people['resident:giovanni'].days).toBe(3);
  });
  it('learns an order across different days', () => {
    const m = readTownMemory();
    recordOrder(m,'scarlet','espresso',1);
    recordOrder(m,'scarlet','espresso',1);
    expect(favoriteOrder(m,'scarlet')).toBeNull();
    recordOrder(m,'scarlet','espresso',2);
    expect(favoriteOrder(m,'scarlet')).toBe('espresso');
    expect(barGreeting(m,'scarlet').it).toContain('finestra');
    expect(favoriteOrder(m,'incontro')).toBeNull();
  });
  it('reserves and discounts papers, with one purchase per day', () => {
    const m = readTownMemory();
    expect(buyPaper(m,1,1)).toBeNull();
    expect(buyPaper(m,1,5)).toBe(2);
    expect(buyPaper(m,1,5)).toBeNull();
    expect(buyPaper(m,2,5)).toBe(2);
    expect(paperReserved(m)).toBe(true);
    expect(buyPaper(m,3,5)).toBe(2);
    expect(paperPrice(m)).toBe(1);
    expect(buyPaper(m,4,1)).toBe(1);
  });
  it('offers bread only after regular visits and in the evening', () => {
    const m = readTownMemory();
    bakeryVisit(m,1,19,false); bakeryVisit(m,2,19,false);
    expect(bakeryVisit(m,3,12,true)).toBe(false);
    expect(bakeryVisit(m,3,19,true)).toBe(true);
    expect(bakeryVisit(m,3,19,true)).toBe(false);
  });
  it('persists the ball story and migrates older saves', () => {
    const m = readTownMemory();
    childGreeting(m); expect(m.ball).toBe('search');
    m.ball = 'carrying'; childGreeting(m); expect(m.ball).toBe('returned');
    expect(readLife({townMemory: m}).townMemory.ball).toBe('returned');
    expect(readLife({}).townMemory.ball).toBe('unmet');
    expect(readTownMemory({ball:'invalid',paperDays:[-1,2,2,'3']}).paperDays).toEqual([2]);
  });
});

import { createInitialState, sanitizeState } from '../src/game/state';
import { findInteraction } from '../src/game/interactions';
import { NEWSSTAND, NEWSSTAND_COUNTER } from '../src/data/townFixtures';
import { districtAt } from '../src/world/DistrictManager';

it('connects the street kiosk and the requested ball to interactions', () => {
  const state = createInitialState();
  const world = { items: [], npcs: [] };
  const collision = new CollisionWorld(buildCityColliders());
  expect(collision.isFree(NEWSSTAND.x, NEWSSTAND.z, .34)).toBe(false);
  expect(collision.isFree(NEWSSTAND_COUNTER.x, NEWSSTAND_COUNTER.z, .34)).toBe(true);
  expect(districtAt(LOST_BALL)?.id).toBe('piazza-duomo');
  expect(findInteraction(NEWSSTAND_COUNTER, state, null, false, [], world)?.kind).toBe('newsstand');
  expect(findInteraction(LOST_BALL, state, null, false, [], world)?.kind).not.toBe('lost-ball');
  childGreeting(state.life.townMemory);
  expect(findInteraction(LOST_BALL, state, null, false, [], world)?.kind).toBe('lost-ball');
  state.life.townMemory.ball = 'carrying';
  expect(findInteraction(LOST_BALL, state, null, false, [], world)?.kind).not.toBe('lost-ball');
  childGreeting(state.life.townMemory);
  recordOrder(state.life.townMemory, 'scarlet', 'espresso', 1);
  const loaded = sanitizeState(JSON.parse(JSON.stringify(state)));
  expect(loaded!.life.townMemory.ball).toBe('returned');
  expect(loaded!.life.townMemory.orders.scarlet).toEqual([{drink:'espresso', day:1}]);
});

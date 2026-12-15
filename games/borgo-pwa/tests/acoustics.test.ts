import { it, expect } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { relativePosition, cafeAt } from '../src/audio/Acoustics';
import { groundAt } from '../src/audio/Footfalls';
import { INTERIORS } from '../src/data/interiors';

it('rotates a fixed source across the stereo field and retains elevation',()=>{
  const q = new Quaternion(), source={x:5,z:0,y:8}, p={x:1,z:0,y:2};
  const v=relativePosition(new Vector3(),p,q,source);
  expect(v.toArray()).toEqual([4,4.5,0]);
  q.setFromAxisAngle(new Vector3(0,1,0),Math.PI);
  expect(relativePosition(v,p,q,source).x).toBeCloseTo(-4);
});

it('limits outdoor voices to nearby open cafés',()=>{
  const bar=INTERIORS.find(i=>i.isBar && !i.indoorOnly)!;
  expect(cafeAt(bar.exterior,12)).toBeDefined();
  expect(cafeAt(bar.exterior,3)).toBeUndefined();
  expect(cafeAt({x:3000,z:1000},12)).toBeUndefined();
});

it('keeps indoor and historical footsteps independent of contemporary weather',()=>{
  const p={x:-12,z:32};
  expect(groundAt(p,'cripta','present',true,false)).toBe('marble');
  expect(groundAt(p,undefined,'present',false,true)).toBe('snow');
  expect(groundAt(p,undefined,'bronze',true,false)).toBe('wood');
  expect(groundAt(p,undefined,'medieval',false,true)).toBe('gravel');
  expect(groundAt(p,undefined,'present',true,false)).toBe('wet');
});

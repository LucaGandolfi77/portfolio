import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceFocus,startFocus,HOLD,LIMIT} from '../focus.js';
test('every subject starts outside the focus band and times out without input',()=>{
 for(const depth of [8,12,16,19,28]){
  const f=startFocus(depth,1);
  assert.ok(Math.abs(f.value-f.goal)>f.margin);
  let result;
  for(let n=0;n<=LIMIT*60;n++)result=advanceFocus(f,1/60);
  assert.equal(result,'miss');
 }
});
test('leaving the band resets the hold, all zoom levels can lock',()=>{
 for(const zoom of [1,2,3]){
  const f=startFocus(17,zoom);
  f.value=f.center;
  assert.equal(advanceFocus(f,.35),'adjust');
  f.value=0;advanceFocus(f,.05);assert.equal(f.steady,0);
  f.value=f.center;assert.equal(advanceFocus(f,HOLD-.01),'adjust');
  assert.equal(advanceFocus(f,.02),'sharp');
 }
});

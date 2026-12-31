import test from 'node:test';
import assert from 'node:assert/strict';
import {animals,habitats,names} from '../wildlife.js';

test('album indices remain compatible with earlier saves',()=>{
 assert.deepEqual(names.slice(0,12),['Volpe','Coniglio','Orso','Cerbiatto','Tigre','Panda','Leone','Koala','Volpe artica','Lepre','Orso polare','Pinguino']);
 for(let i=0;i<12;i++)assert.ok(habitats[Math.floor(i/4)][2].includes(i));
});

test('each species has one home and a unique name',()=>{
 assert.equal(habitats.length,10);
 assert.equal(animals.length,60);
 assert.equal(new Set(names).size,60);
 for(const [,cost,ids] of habitats){
  assert.ok(Number.isInteger(cost)&&cost>=0);
  assert.equal(ids.length,6);
 }
 assert.equal(habitats.filter(h=>!h[1]).length,2);
 assert.deepEqual(habitats.flatMap(h=>h[2]).sort((a,b)=>a-b),Object.keys(animals).map(Number));
});

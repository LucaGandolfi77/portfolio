import { expect, it } from 'vitest';
import { Scene, Vector3 } from 'three';
import { createLighting } from '../src/rendering/LightingSystem';
import { daylight } from '../src/rendering/Daylight';
import { surfaceGrain } from '../src/rendering/SurfaceGrain';
import { SKY_SUN_DIRECTION } from '../src/world/sky';

it('keeps the orbit continuous through sunrise, sunset and midnight',()=>{
  const a=new Vector3(),b=new Vector3();
  for(const h of [6,20,24]){
    daylight(h-.001,1,a);
    daylight(h+.001,1,b);
    expect(a.distanceTo(b)).toBeLessThan(.001);
  }
  daylight(13,1,a);
  daylight(13,3,b);
  expect(a.y).toBeGreaterThan(b.y);
  daylight(8,0,a);
  daylight(17,0,b);
  expect(a.x*b.x).toBeLessThan(0);
});

it('preserves the celestial direction when moving the shadow camera',()=>{
  const rig=createLighting(new Scene(),false);
  expect(rig.setClock(13,1)).toBe(true);
  expect(rig.setClock(13,1)).toBe(false);
  rig.setShadowCenter(58,100);
  const vector=rig.sun.position.clone().sub(rig.sun.target.position).normalize();
  expect(vector.distanceTo(rig.direction)).toBeLessThan(1e-6);
  rig.setClock(null,2);
  expect(rig.direction.equals(SKY_SUN_DIRECTION)).toBe(true);
});

it('uses a repeatable, mipmapped material texture',()=>{
  const a=surfaceGrain(), b=surfaceGrain();
  expect(a.image.data.byteLength).toBe(65536);
  expect(a.image.data.every((v,i)=>v===b.image.data[i])).toBe(true);
  expect(a.generateMipmaps).toBe(true);
  a.dispose(); b.dispose();
});

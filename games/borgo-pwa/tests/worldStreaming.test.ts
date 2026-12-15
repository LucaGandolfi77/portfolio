import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { SpatialStream, spatialCells } from '../src/world/WorldStreaming';
import { isTouchDevice, renderProfile, initialRenderQuality } from '../src/rendering/RenderProfiles';
import { STREAMED_MODELS } from '../src/data/streamedModels';
import { BLENDER_LANDMARKS } from '../src/world/models';

describe('district streaming',()=>{
  it('groups coordinates into stable cells including negative coordinates',()=>{
    const cells=spatialCells([{x:-1,z:0},{x:-90,z:5},{x:0,z:0}],128);
    expect(cells).toHaveLength(2);
    expect(cells[0].key).toBe('-1:0');
    expect(cells[0].items).toHaveLength(2);
  });
  it('builds nearby cells first, bounds per-frame work and releases owned geometry',()=>{
    const parent=new THREE.Group(), disposed=vi.fn();
    const cells=spatialCells(Array.from({length:5},(_,i)=>({x:i*128,z:0})));
    const build=vi.fn((_cell,_level)=>{
      const group=new THREE.Group(), geometry=new THREE.BoxGeometry();
      geometry.addEventListener('dispose',disposed);
      const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial());
      mesh.userData.ownedCellGeometry=true;group.add(mesh);
      return group;
    });
    const stream=new SpatialStream(parent,cells,build);
    expect(stream.update({x:0,z:0},'eco',true,true,0)).toBe(true);
    expect(build).toHaveBeenCalledTimes(2);
    expect(build.mock.calls[0][1]).toBe('near');
    stream.update({x:0,z:0},'eco',true,true,.1);
    expect(stream.loadedCount).toBe(4);
    stream.update({x:2000,z:0},'eco',true,true,1);
    expect(stream.loadedCount).toBe(0);
    expect(disposed).toHaveBeenCalledTimes(4);
    expect(parent.children).toHaveLength(0);
  });
  it('rebuilds invalidated cells and clears outdoors on interior transitions',()=>{
    const parent=new THREE.Group(), cells=spatialCells([{x:0,z:0}]);
    const build=vi.fn(()=>new THREE.Group()), stream=new SpatialStream(parent,cells,build);
    stream.update({x:0,z:0},'normal',false,true,0);
    stream.invalidate(cells[0].key);
    stream.update({x:0,z:0},'normal',false,true,.01);
    expect(build).toHaveBeenCalledTimes(2);
    expect(stream.update({x:0,z:0},'normal',false,false,.02)).toBe(true);
    expect(stream.loadedCount).toBe(0);
  });
});
describe('render profiles',()=>{
  it('reduces mobile cost and keeps streaming past the detail radius',()=>{
    const eco=renderProfile('eco',true), normal=renderProfile('normal',true), high=renderProfile('high',false);
    expect(eco.shadowSize).toBe(0);
    expect(eco.dpr).toBeLessThan(normal.dpr);
    expect(eco.residentLimit).toBeLessThan(normal.residentLimit);
    expect(normal.shadowSize).toBeLessThan(high.shadowSize);
    for(const p of [eco,normal,high])expect(p.streamRadius).toBeGreaterThan(p.detailRadius);
  });
  it('starts phones in Eco while leaving tablets on Normal',()=>{
    expect(initialRenderQuality('Mozilla iPhone')).toBe('eco');
    expect(initialRenderQuality('Mozilla Android Mobile')).toBe('eco');
    expect(initialRenderQuality('Mozilla iPad')).toBe('normal');
  });
  it('recognizes iPads using desktop user agents',()=>{
    expect(isTouchDevice({userAgent:'Mozilla Macintosh',maxTouchPoints:5},false)).toBe(true);
    expect(isTouchDevice({userAgent:'Mozilla Macintosh',maxTouchPoints:0},false)).toBe(false);
  });
  it('streams the same landmarks declared by the scene',()=>{
    expect([...STREAMED_MODELS].sort()).toEqual(BLENDER_LANDMARKS.map(p=>p.file).sort());
  });
});

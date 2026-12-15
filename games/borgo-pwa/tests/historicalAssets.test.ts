import { loadTestHistoricalPacks } from './helpers/historicalPacks';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { historicalModelIds, installHistoricalAssets, placeHistoricalModel, createHistoricalWalker } from '../src/world/HistoricalAssets';
import { HistoricalWorld, HISTORY_SPAWN } from '../src/world/HistoricalWorld';
import { Player } from '../src/player/player';

describe('Blender historical assets',()=>{
  it('loads every exported model and shares geometry across placements',async()=>{
    const sceneRoot=await loadTestHistoricalPacks();
    expect(installHistoricalAssets(sceneRoot)).toBe(true);
    const scene=new THREE.Scene();
    for(const id of historicalModelIds){
      expect(placeHistoricalModel(scene,id,10,20,4,3,5),id).toBe(true);
    }
    const bounds=new THREE.Box3().setFromObject(scene.children[0]);
    expect(bounds.getSize(new THREE.Vector3()).x).toBeCloseTo(4);
    expect(bounds.min.y).toBeCloseTo(0);
    const other=new THREE.Scene();
    placeHistoricalModel(other,'bronze_hut',0,0,4,3,5);
    let first:THREE.Mesh|undefined, second:THREE.Mesh|undefined;
    scene.children[0].traverse(o=>{if(o instanceof THREE.Mesh)first=o;});
    other.traverse(o=>{if(o instanceof THREE.Mesh)second=o;});
    expect(first?.geometry).toBe(second?.geometry);
    const world=new HistoricalWorld('roman');
    expect(world.scene.getObjectByName('placed_roman_portico')).toBeTruthy();
    world.dispose();
    expect(second?.geometry).toBeTruthy();
  });
  it('animates independent Blender figures with shared meshes for each period',async()=>{
    const sceneRoot=await loadTestHistoricalPacks();
    expect(installHistoricalAssets(sceneRoot)).toBe(true);
    for(const style of ['bronze','iron','roman','donnino','medieval','ottocento','fifties','seventies','eighties','nineties','future'] as const){
      const a=createHistoricalWalker(style)!,b=createHistoricalWalker(style,true)!;
      expect(a).toBeTruthy();expect(b).toBeTruthy();
      a.pose(1,false);b.pose(2,false);
      const legA=a.group.getObjectByName('p_'+style+'_left_leg')!;
      const legB=b.group.getObjectByName('p_'+style+'_alt_left_leg')!;
      expect(legA.rotation.x).not.toBe(legB.rotation.x);
      expect(new THREE.Box3().setFromObject(a.group).getSize(new THREE.Vector3()).y).toBeGreaterThan(1.4);
      a.pose(1,true);expect(legA.rotation.x).toBe(0);
    }
  });
  it('blocks low flight near roofs and permits flight above them',()=>{
    const world=new HistoricalWorld('roman');
    expect(world.canFlyAt(-300,-1,-74*.38)).toBe(false);
    expect(world.canFlyAt(-300,20,-74*.38)).toBe(true);
    expect(world.canFlyAt(HISTORY_SPAWN.x,2,HISTORY_SPAWN.z)).toBe(true);
    world.dispose();
  });
  it('keeps the jetpack outside an obstacle and supports vertical flight',()=>{
    vi.stubGlobal('document',{createElement:()=>({getContext:()=>null})});
    const p=new Player(new THREE.Scene(),0,0,0);
    vi.unstubAllGlobals();
    p.setFlying(true);
    const bounds={minX:-20,maxX:20,minZ:-20,maxZ:20};
    for(let i=0;i<120;i++)p.updateFlight(1/60,{x:1,z:0},0,0,bounds,(x)=>x<2);
    expect(p.position.x).toBeLessThan(2);
    for(let i=0;i<60;i++)p.updateFlight(1/60,{x:0,z:0},1,0,bounds,()=>true);
    expect(p.position.y).toBeGreaterThan(5);
    p.setFlying(false);
    expect(p.position.y).toBe(0);
  });
});

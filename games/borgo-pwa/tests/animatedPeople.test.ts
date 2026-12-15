import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { AnimatedPeople } from '../src/rendering/AnimatedPeople';

function person(material:THREE.Material,color:THREE.Color){
  const root=new THREE.Group();root.userData.animatedPerson=true;
  const geometry=new THREE.BoxGeometry(1,1,1);
  geometry.clearGroups();
  const colors=new Float32Array(geometry.getAttribute('position').count*3);
  for(let i=0;i<colors.length;i+=3){colors[i]=color.r;colors[i+1]=color.g;colors[i+2]=color.b;}
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  const mesh=new THREE.Mesh(geometry,material);root.add(mesh);
  return {root,mesh};
}

describe('animated people instancing',()=>{
  it('batches rigid parts with separate colours and world transforms',()=>{
    const scene=new THREE.Scene(), material=new THREE.MeshLambertMaterial({vertexColors:true});
    const a=person(material,new THREE.Color('red')),b=person(material,new THREE.Color('blue'));
    b.root.position.x=4;scene.add(a.root,b.root);
    const people=new AnimatedPeople();people.update(scene);
    expect(people.stats).toEqual({batches:1,parts:2,savedDraws:1});
    expect(a.mesh.layers.mask).toBe(0);
    const batch=scene.getObjectByName('AnimatedPeopleInstances')!.children[0] as THREE.InstancedMesh;
    const matrix=new THREE.Matrix4();batch.getMatrixAt(1,matrix);
    expect(matrix.elements[12]).toBe(4);
    expect(batch.material).not.toBe(material);
    const dispose=vi.fn();(batch.material as THREE.Material).addEventListener('dispose',dispose);
    b.root.position.x=7;people.update(scene);batch.getMatrixAt(1,matrix);
    expect(matrix.elements[12]).toBe(7);
    b.root.visible=false;people.update(scene);
    expect(people.stats.batches).toBe(0);
    expect(a.mesh.layers.mask).toBe(1);expect(dispose).toHaveBeenCalledOnce();
    people.dispose();
  });
  it('uses the original material for shared geometry colours',()=>{
    const scene=new THREE.Scene(),mat=new THREE.MeshLambertMaterial({vertexColors:true});
    const a=person(mat,new THREE.Color('red')),b=person(mat,new THREE.Color('red'));
    b.mesh.geometry=a.mesh.geometry;scene.add(a.root,b.root);
    const people=new AnimatedPeople();people.update(scene);
    const batch=scene.getObjectByName('AnimatedPeopleInstances')!.children[0] as THREE.InstancedMesh;
    expect(batch.material).toBe(mat);
    people.dispose();expect(a.mesh.layers.mask).toBe(1);
  });
  it('leaves transparent and untagged meshes alone',()=>{
    const scene=new THREE.Scene(),a=person(new THREE.MeshLambertMaterial({vertexColors:true,transparent:true}),new THREE.Color('red'));
    scene.add(a.root);const people=new AnimatedPeople();people.update(scene);
    expect(people.stats.batches).toBe(0);expect(a.mesh.layers.mask).toBe(1);
  });
});

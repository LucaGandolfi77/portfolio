import * as THREE from 'three';

type Source = {mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshLambertMaterial>; color:THREE.BufferAttribute};
type Batch = {
  mesh:THREE.InstancedMesh; material:THREE.MeshLambertMaterial; texture:THREE.DataTexture|null;
  capacity:number; rows:number; sources:Source[]; versions:number[];
};

/** Rigid parts retain their original joint transforms. Vertex colours are fetched
 * per instance so independently dressed residents can share the same draw. */
export class AnimatedPeople {
  private roots=new Set<THREE.Object3D>();
  private hidden=new Map<THREE.Object3D,number>();
  private batches=new Map<string,Batch>();
  private shapes=new WeakMap<THREE.BufferGeometry,string>();
  private frame=0;
  private container=new THREE.Group();
  constructor(){this.container.name='AnimatedPeopleInstances';this.container.userData.instanceContainer=true;}

  private shape(geometry:THREE.BufferGeometry):string {
    const cached=this.shapes.get(geometry);if(cached)return cached;
    // Hash only attributes used by an untextured Lambert material. Colour is per instance.
    let a=2166136261,b=0x9e3779b9;
    const add=(array:ArrayLike<number>)=>{
      const f=new Float32Array(1), bits=new Uint32Array(f.buffer);
      for(let i=0;i<array.length;i++){
        f[0]=array[i];const n=bits[0];
        a=Math.imul(a^n,16777619);b=Math.imul(b^n,2246822519);
      }
    };
    const position=geometry.getAttribute('position'),normal=geometry.getAttribute('normal');
    add(position.array);add(normal.array);if(geometry.index)add(geometry.index.array);
    const key=[position.count,geometry.index?.count??0,a>>>0,b>>>0].join(':');
    this.shapes.set(geometry,key);return key;
  }

  private eligible(o:THREE.Object3D):Source|undefined {
    if(!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || o instanceof THREE.SkinnedMesh ||
      !(o.material instanceof THREE.MeshLambertMaterial) || !o.material.vertexColors ||
      o.material.transparent || o.material.map || o.material.alphaMap || o.material.envMap ||
      o.geometry.groups.length || o.geometry.morphAttributes.position?.length ||
      !o.geometry.getAttribute('position') || !o.geometry.getAttribute('normal'))return;
    const color=o.geometry.getAttribute('color');
    if(!(color instanceof THREE.BufferAttribute) || color.itemSize!==3 ||
      color.count!==o.geometry.getAttribute('position').count || color.count===0 || color.count>8192)return;
    return {mesh:o as Source['mesh'],color};
  }

  private makeBatch(source:Source,capacity:number,palette:boolean):Batch {
    const vertices=source.color.count, width=Math.min(1024,vertices),rows=Math.ceil(vertices/width);
    let texture:THREE.DataTexture|null=null;
    let material=source.mesh.material;
    if(palette){
      texture=new THREE.DataTexture(new Float32Array(width*rows*capacity*4),width,rows*capacity,
        THREE.RGBAFormat,THREE.FloatType);
      texture.needsUpdate=true;
      const colors=texture;
      material=material.clone();
      material.onBeforeCompile=shader=>{
        shader.uniforms.uPersonColors={value:colors};
        shader.uniforms.uPersonWidth={value:width};
        shader.uniforms.uPersonRows={value:rows};
        shader.vertexShader='uniform highp sampler2D uPersonColors;\nuniform int uPersonWidth;\nuniform int uPersonRows;\n'+
          shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
            vColor.xyz=texelFetch(uPersonColors,ivec2(gl_VertexID % uPersonWidth,
              gl_InstanceID*uPersonRows+gl_VertexID/uPersonWidth),0).rgb;`);
      };
      material.customProgramCacheKey=()=> 'borgo-person-colors-v1';
    }
    const mesh=new THREE.InstancedMesh(source.mesh.geometry,material,capacity);
    mesh.castShadow=source.mesh.castShadow;mesh.receiveShadow=source.mesh.receiveShadow;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count=0;this.container.add(mesh);
    return {mesh,material,texture,capacity,rows,sources:[],versions:[]};
  }
  private release(batch:Batch) {
    batch.mesh.removeFromParent();batch.mesh.dispose();
    if(batch.texture){batch.material.dispose();batch.texture.dispose();}
  }

  update(scene:THREE.Scene) {
    if(this.container.parent!==scene){this.dispose();scene.add(this.container);}
    for(const [object,mask] of this.hidden)object.layers.mask=mask;
    this.hidden.clear();
    // Discover newly mounted café guests and traffic without traversing the world every frame.
    if(this.frame++%30===0){
      const visit=(o:THREE.Object3D)=>{
        if(o===this.container || !o.visible)return;
        if(o.userData.animatedPerson){this.roots.add(o);return;}
        for(const child of o.children)visit(child);
      };
      visit(scene);
    }
    const buckets=new Map<string,Source[]>();
    for(const root of this.roots){
      let ancestor:THREE.Object3D|null=root,visible=true;
      while(ancestor && ancestor!==scene){if(!ancestor.visible)visible=false;ancestor=ancestor.parent;}
      if(!ancestor){this.roots.delete(root);continue;}
      if(!visible)continue;
      root.updateWorldMatrix(true,true);
      root.traverseVisible(o=>{
        const source=this.eligible(o);if(!source)return;
        const m=source.mesh, e=m.matrixWorld.elements;
        const key=[this.shape(m.geometry),m.material.uuid,Math.floor(e[12]/96),Math.floor(e[14]/96),
          Number(m.castShadow),Number(m.receiveShadow)].join('/');
        const list=buckets.get(key)??[];list.push(source);buckets.set(key,list);
      });
    }
    const used=new Set<string>();
    for(const [key,list] of buckets){
      // A single mesh is cheaper to draw directly. Split large groups to bound texture height.
      if(list.length<2)continue;
      for(let start=0;start<list.length;start+=64){
        const sources=list.slice(start,start+64);if(sources.length<2)break;
        const id=key+'/'+start, capacity=2**Math.ceil(Math.log2(sources.length));
        let batch=this.batches.get(id);
        if(batch && batch.capacity<capacity){this.release(batch);this.batches.delete(id);batch=undefined;}
        const palette=sources.some(s=>s.color!==sources[0].color);
        if(batch && !batch.texture && (palette || batch.sources[0]?.color!==sources[0].color)){
          this.release(batch);this.batches.delete(id);batch=undefined;
        }
        if(!batch){batch=this.makeBatch(sources[0],capacity,palette);this.batches.set(id,batch);}
        used.add(id);
        batch.mesh.geometry=sources[0].mesh.geometry;
        const data=batch.texture?.image.data as Float32Array|undefined;
        const width=batch.texture?.image.width??0;
        let dirty=false;
        sources.forEach((source,i)=>{
          const previous=batch!.sources[i];
          if(data && (!previous || previous.color!==source.color ||
            batch!.versions[i]!==source.color.version)){
            const offset=i*batch!.rows*width*4;
            for(let v=0;v<source.color.count;v++){
              data[offset+v*4]=source.color.getX(v);data[offset+v*4+1]=source.color.getY(v);
              data[offset+v*4+2]=source.color.getZ(v);data[offset+v*4+3]=1;
            }
            dirty=true;
          }
          batch!.mesh.setMatrixAt(i,source.mesh.matrixWorld);
          this.hidden.set(source.mesh,source.mesh.layers.mask);source.mesh.layers.mask=0;
        });
        if(dirty && batch.texture)batch.texture.needsUpdate=true;
        batch.sources=sources;batch.versions=sources.map(s=>s.color.version);batch.mesh.count=sources.length;
        batch.mesh.instanceMatrix.needsUpdate=true;batch.mesh.computeBoundingSphere();
      }
    }
    for(const [key,batch] of this.batches)if(!used.has(key)){this.release(batch);this.batches.delete(key);}
  }
  get stats(){
    let parts=0;
    for(const batch of this.batches.values())parts+=batch.mesh.count;
    return {batches:this.batches.size,parts,savedDraws:parts-this.batches.size};
  }
  dispose(){
    for(const [object,mask] of this.hidden)object.layers.mask=mask;
    this.hidden.clear();
    for(const batch of this.batches.values())this.release(batch);
    this.batches.clear();this.roots.clear();this.container.removeFromParent();this.frame=0;
  }
}

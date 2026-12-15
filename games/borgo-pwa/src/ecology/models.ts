import * as THREE from 'three';
import { GeoBatch, staticMaterial } from '../world/batch';
import { fauna, type SpeciesId } from './catalog';

// Small shared, vertex-coloured models. Their forward axis is +Z.
const cache=new Map<SpeciesId,THREE.Group>();
const material=staticMaterial();
export function animalModel(id:SpeciesId):THREE.Group {
  const cached=cache.get(id);if(cached)return cached.clone(true);
  const b=new GeoBatch(),root=new THREE.Group();
  const oval=(x:number,y:number,z:number,a:number,h:number,d:number,c:number,rx=0,ry=0,rz=0)=>
    b.add(new THREE.IcosahedronGeometry(1,1),c,b.matrix(x,y,z,rx,ry,rz,a,h,d));
  const eye=0x202126,cream=0xe6cf9e;
  if(fauna[id].pet){
    const dog=['labrador','beagle','pastore'].includes(id);
    const color:Record<string,number>={labrador:0xc9a16a,beagle:0x9b6036,pastore:0x74513a,tigrato:0xb97941,nero:0x292a30,calico:0xd9b991};
    const c=color[id],s=dog?1:.64;
    oval(0,.52*s,0,.24*s,.29*s,.45*s,c);
    if(id==='beagle'||id==='pastore')oval(0,.65*s,-.08*s,.235*s,.19*s,.33*s,0x443c32);
    if(id==='calico'||id==='tigrato')for(let j=0;j<3;j++)
      oval(0,.75*s,(-.22+j*.18)*s,.20*s,.07*s,.055*s,id==='calico'?0x83533d:0x744824);
    oval(0,.77*s,.34*s,.22*s,.23*s,.22*s,c);
    oval(0,.70*s,.52*s,.15*s,.12*s,.18*s,dog?cream:c);
    oval(0,.75*s,.65*s,.075*s,.06*s,.06*s,eye);
    for(const x of [-1,1]){
      oval(x*.13*s,.83*s,.49*s,.045*s,.045*s,.04*s,eye);
      if(dog && id!=='pastore')oval(x*.22*s,.73*s,.31*s,.09*s,.20*s,.12*s,c);
      else b.cone(.10*s,.23*s,4,x*.14*s,.98*s,.32*s,c);
      for(const z of [-.27,.25]){
        const leg=new THREE.Group();leg.name='leg'+(x<0?'L':'R')+(z<0?'B':'F');
        leg.position.set(x*.15*s,.47*s,z*s);
        const limb=new GeoBatch();
        limb.cylinder(.075*s,.065*s,.42*s,7,0,-.21*s,0,c);
        limb.add(new THREE.IcosahedronGeometry(1,1),c,limb.matrix(0,-.40*s,.04*s,0,0,0,.085*s,.07*s,.13*s));
        const lm=limb.build(material);if(lm)leg.add(lm);root.add(leg);
      }
    }
    const tail=new THREE.Group();tail.name='tail';tail.position.set(0,.61*s,-.37*s);
    const tb=new GeoBatch();
    tb.add(new THREE.IcosahedronGeometry(1,1),c,tb.matrix(0,.03*s,-.14*s,.65,0,0,.075*s,.09*s,.26*s));
    const tm=tb.build(material);if(tm)tail.add(tm);root.add(tail);
  } else if(['piccione','passero','rondine','merlo'].includes(id)){
    const c=id==='piccione'?0x74818e:id==='passero'?0x896348:id==='rondine'?0x344b63:0x31343b;
    oval(0,.19,0,.13,.15,.23,c);
    oval(0,.32,.13,.105,.11,.105,id==='piccione'?0x467c79:c);
    b.cylinder(0,.052,.15,5,0,.30,.27,0xd39844,Math.PI/2);
    for(const x of [-1,1]){
      oval(x*.105,.23,-.04,.05,.105,.19,c);
      oval(x*.073,.34,.19,.025,.025,.025,eye);
      b.cylinder(.017,.017,.09,5,x*.052,.055,.02,0xa36a4e);
    }
    oval(0,.16,-.23,.085,.045,.15,c);
  } else if(id==='anatra'){
    oval(0,.17,0,.21,.17,.35,0x947651);
    oval(0,.34,.22,.13,.19,.13,0x37674e);
    oval(0,.44,.28,.13,.13,.14,0x37674e);
    oval(0,.41,.42,.09,.045,.13,0xd0a444);
    for(const x of [-1,1]){oval(x*.18,.22,-.06,.06,.10,.23,0x70553e);oval(x*.09,.46,.36,.027,.027,.027,eye);}
  } else if(id==='airone'){
    oval(0,.75,0,.19,.24,.39,0x82919c);
    b.cylinder(.037,.045,.54,7,0,1.04,.15,0xb1b5b4,-.23);
    oval(0,1.30,.22,.11,.11,.17,0xadb7bd);
    b.cylinder(0,.065,.30,6,0,1.28,.46,0xcaa65a,Math.PI/2);
    for(const x of [-.085,.085]){
      b.cylinder(.021,.024,.65,6,x,.33,0,0x777152);
      oval(x,1.33,.31,.023,.023,.023,eye);
    }
  } else if(id==='scoiattolo'){
    oval(0,.22,0,.13,.17,.21,0xa55c32);
    oval(0,.34,.16,.12,.12,.13,0xb77848);
    oval(0,.34,-.23,.15,.29,.15,0xa55c32,-.4);
    for(const x of [-.07,.07]){b.cone(.048,.12,4,x,.46,.16,0x93542e);oval(x,.36,.24,.023,.023,.023,eye);}
  } else if(id==='riccio'){
    oval(0,.16,-.04,.18,.16,.27,0x705b46);
    oval(0,.13,.18,.12,.10,.17,0xb49b77);
    oval(0,.14,.32,.048,.045,.06,eye);
    for(let i=0;i<13;i++)b.cone(.045,.09,4,Math.sin(i*2.4)*.13,.25+Math.cos(i)*.025,-.20+(i%5)*.068,0x806a51);
  } else if(id==='lucertola'){
    oval(0,.065,0,.065,.05,.16,0x718650);
    oval(0,.07,.15,.065,.05,.08,0x7d9457);
    oval(0,.05,-.21,.035,.035,.19,0x627848);
    for(const x of [-1,1])for(const z of [-.09,.09])oval(x*.085,.035,z,.07,.025,.035,0x718650);
  } else {
    oval(0,.04,0,.032,.04,.12,id==='lucciola'?0x8caa4c:0x423e36);
    if(id==='lucciola')oval(0,.04,-.09,.048,.048,.06,0xc8ee65);
  }
  const mesh=b.build(material);if(mesh)root.add(mesh);
  if(id==='farfalla' || id==='lucciola' || id==='rondine'){
    for(const side of [-1,1]){
      const wing=new THREE.Group();wing.name=side<0?'wingL':'wingR';
      if(id==='rondine'){
        const wb=new GeoBatch();
        wb.add(new THREE.IcosahedronGeometry(1,1),0x344b63,wb.matrix(side*.20,.22,-.035,0,side*.4,0,.24,.035,.085));
        const w=wb.build(material);if(w)wing.add(w);
      }
      if(id==='farfalla'){
        const wb=new GeoBatch(),c=0xe7a34d;
        for(const z of [-.065,.055])wb.add(new THREE.IcosahedronGeometry(1,1),c,
          wb.matrix(side*.075,.04,z,0,0,0,.085,.018,.085));
        const w=wb.build(material);if(w)wing.add(w);
      }
      root.add(wing);
    }
    if(id==='lucciola'){
      const glow=new THREE.Mesh(new THREE.SphereGeometry(.038,6,4),new THREE.MeshBasicMaterial({color:0xcfff65,toneMapped:false}));
      glow.name='glow';glow.position.set(0,.055,-.095);root.add(glow);
      const halo=new THREE.Mesh(new THREE.SphereGeometry(.14,8,6),new THREE.MeshBasicMaterial({
        color:0xbaff57,transparent:true,opacity:.17,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false
      }));
      halo.name='halo';halo.position.copy(glow.position);root.add(halo);
    }
  }
  cache.set(id,root);return root.clone(true);
}

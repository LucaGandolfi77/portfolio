import * as THREE from 'three';

// One repeatable linear texture. RG encodes slopes, B aggregate, A damp patches.
export function surfaceGrain() {
  const size=128, bytes=new Uint8Array(size*size*4);
  let seed=2987;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0) / 4294967296);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const i=4*(y*size+x);
    const u=x*2*Math.PI/size, v=y*2*Math.PI/size;
    bytes[i]=255*noise();
    bytes[i+1]=255*noise();
    bytes[i+2]=255*noise();
    bytes[i+3]=128+45*Math.sin(u+2*Math.cos(v))+37*Math.cos(2*v+Math.sin(3*u))+25*Math.sin(3*u-4*v);
  }
  const map=new THREE.DataTexture(bytes,size,size);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

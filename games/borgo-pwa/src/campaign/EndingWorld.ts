import * as THREE from 'three';
import { campaignPlace } from './campaign';
import { loadFuoriModel } from './fuoriModels';

export const endingSites = {
  'Piazza aperta': { place:'garibaldi', title:'Microfono di quartiere', detail:'Il microfono pubblico raccoglie le richieste dei quartieri.' },
  'Il contratto': { place:'stazione', title:'Studio itinerante', detail:'La troupe di Viola trasmette dalla postazione mobile.' },
  'Lato B': { place:'scarlet', title:'Archivio indipendente', detail:'Il carrello conserva le copie indipendenti di Radio Borgo.' }
} as const;
export type EndingName=keyof typeof endingSites;
export function isEndingName(value:unknown):value is EndingName {
  return typeof value==='string' && Object.hasOwn(endingSites,value);
}

// Small, reusable scene objects. Their location is resolved against world collision once.
export class EndingWorld {
  private root=new THREE.Group();
  private sets=new Map<EndingName,THREE.Group>();
  private current:EndingName|null=null;
  private placed=false;
  private loading=false;
  constructor(scene:THREE.Scene) {
    this.root.visible=false;scene.add(this.root);
    const mat=(color:number,emissive=0)=>new THREE.MeshStandardMaterial({color,emissive,roughness:.72});
    const wood=mat(0x805336),metal=mat(0x393e43),cream=mat(0xe4c89a),red=mat(0x923c39),light=mat(0xe8a04a,0x56300d);
    const mesh=(g:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number,parent:THREE.Group)=>{
      const o=new THREE.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;
    };
    const box=(p:THREE.Group,m:THREE.Material,x:number,y:number,z:number,a:number,b:number,c:number)=>
      mesh(new THREE.BoxGeometry(a,b,c),m,x,y,z,p);
    const pole=(p:THREE.Group,m:THREE.Material,x:number,y:number,z:number,r:number,h:number)=>
      mesh(new THREE.CylinderGeometry(r,r,h,10),m,x,y,z,p);
    const square=new THREE.Group();
    pole(square,metal,0,.07,0,.38,.14);pole(square,metal,0,.85,0,.035,1.55);
    const mic=pole(square,metal,0,1.64,.09,.075,.29);mic.rotation.x=Math.PI/3;
    box(square,wood,.75,.44,0,.72,.88,.52);box(square,cream,.75,.91,0,.8,.07,.58);
    box(square,light,.75,.65,.27,.39,.09,.025);
    this.sets.set('Piazza aperta',square);
    const studio=new THREE.Group();
    box(studio,metal,0,.4,0,1.5,.58,.72);
    for(const x of [-.56,.56])for(const z of [-.29,.29]) {
      const wheel=pole(studio,metal,x,.15,z,.14,.08);wheel.rotation.x=Math.PI/2;
    }
    const desk=box(studio,cream,0,.73,0,1.57,.1,.79);desk.rotation.x=.06;
    for(let i=0;i<5;i++)box(studio,i===4?light:red,-.52+i*.25,.82,.04,.12,.07,.22);
    pole(studio,metal,.53,1.18,-.22,.025,.75);pole(studio,light,.53,1.57,-.22,.075,.12);
    this.sets.set('Il contratto',studio);
    const cart=new THREE.Group();
    box(cart,wood,0,.46,0,1.14,.42,.66);
    for(const x of [-.43,.43])for(const z of [-.29,.29]){
      const wheel=pole(cart,metal,x,.15,z,.14,.075);wheel.rotation.x=Math.PI/2;
    }
    box(cart,metal,0,.78,0,.88,.25,.49);
    for(const x of [-.23,.23]){
      pole(cart,cream,x,.94,0,.15,.035);
      pole(cart,red,x,.965,0,.04,.025);
    }
    box(cart,light,0,.78,.26,.23,.07,.025);
    this.sets.set('Lato B',cart);
    for(const group of this.sets.values()){group.visible=false;this.root.add(group);}
  }
  update(ending:unknown,visible:boolean,free:(x:number,z:number,r:number)=>boolean) {
    if(!isEndingName(ending)){this.root.visible=false;this.current=null;this.placed=false;return;}
    if(this.current!==ending) {
      this.current=ending;this.placed=false;
      for(const [key,group] of this.sets)group.visible=key===ending;
    }
    if(!visible){this.root.visible=false;return;}
    if(!this.loading) {
      this.loading=true;
      void loadFuoriModel().then(model=>{
        if(!model)return;
        const names:Record<EndingName,string>={'Piazza aperta':'FO_PublicMic','Il contratto':'FO_MobileStudio','Lato B':'FO_ArchiveCart'};
        const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
        for(const [key,group] of this.sets) {
          const source=model.getObjectByName(names[key]);
          if(!source)continue;
          group.traverse(o=>{if(o instanceof THREE.Mesh){
            geometries.add(o.geometry);
            for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);
          }});
          group.clear();group.add(source.clone(true));
        }
        geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
      });
    }
    if(!this.placed) {
      const site=campaignPlace(endingSites[ending].place);
      for(let i=0;i<64;i++){
        const a=i*Math.PI/8,r=3+Math.floor(i/16)*2;
        const x=site.x+Math.sin(a)*r,z=site.z+Math.cos(a)*r;
        if(free(x,z,1.3)){this.root.position.set(x,.03,z);this.placed=true;break;}
      }
    }
    this.root.visible=this.placed;
  }
  near(position:{x:number;z:number}):EndingName|null {
    return this.root.visible && this.current && Math.hypot(position.x-this.root.position.x,position.z-this.root.position.z)<3.2 ? this.current : null;
  }
}

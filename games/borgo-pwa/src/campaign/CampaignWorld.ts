import * as THREE from 'three';
import { loadFuoriModel } from './fuoriModels';
import { createPerson, animateIdle, type PersonRig, type PersonLook } from '../world/person';
import { gesture } from '../animation/PersonMotion';
import { applyPortrait } from '../rendering/Portrait';
import { readAppearance, type Appearance } from '../game/appearance';
import type { OutfitId } from '../game/home';
import { episodes, campaignPlace, type CampaignProgress } from './campaign';

// Lightweight markers are available immediately. The Blender collection is loaded on demand.
export class CampaignWorld {
  private root=new THREE.Group();
  private marker=new THREE.Group();
  private prop=new THREE.Group();
  private cargo=new THREE.Group();
  private encounterMarker=new THREE.Mesh(new THREE.OctahedronGeometry(.25),
    new THREE.MeshBasicMaterial({color:0x84e2d4}));
  private cinemaProps=new THREE.Group();
  private cast=new THREE.Group();
  private castRigs:PersonRig[]=[];
  private contact:PersonRig|null=null;
  private contactLook:PersonLook|null=null;
  private contactKey='';
  private contactValid=false;
  private contactRoot=new THREE.Group();
  private sceneRole='';
  private sceneProp=new THREE.Group();
  private sceneTable=new THREE.Mesh(new THREE.CylinderGeometry(.40,.32,.72,12),
    new THREE.MeshStandardMaterial({color:0x684328}));
  private homeProps=new THREE.Group();
  private homeKey='';
  private model:THREE.Object3D | null=null;
  private loading:Promise<void> | null=null;
  private key='';
  private readonly ring:THREE.Mesh;
  private readonly diamond:THREE.Mesh;
  private readonly fallback=new THREE.Mesh(
    new THREE.BoxGeometry(.8,.46,.28),new THREE.MeshStandardMaterial({color:0xb83f2d})
  );
  constructor(scene:THREE.Scene){
    const glow=new THREE.MeshBasicMaterial({color:0xffc56c,transparent:true,opacity:.85,depthWrite:false});
    this.ring=new THREE.Mesh(new THREE.RingGeometry(1.05,1.14,40),glow);
    this.ring.rotation.x=-Math.PI/2;this.ring.position.y=.065;
    this.diamond=new THREE.Mesh(new THREE.OctahedronGeometry(.22),glow);
    this.marker.add(this.ring,this.diamond);
    const crate=new THREE.Mesh(new THREE.BoxGeometry(.95,.62,.62),new THREE.MeshStandardMaterial({color:0x805038,roughness:.8}));
    crate.position.y=.31;this.prop.add(crate);
    const band=new THREE.Mesh(new THREE.BoxGeometry(.12,.635,.635),new THREE.MeshStandardMaterial({color:0xd9b777}));
    band.position.y=.31;this.prop.add(band);
    this.root.add(this.marker,this.prop);
    this.root.visible=false;this.cargo.visible=false;
    this.cinemaProps.visible=false;this.homeProps.visible=false;
    this.encounterMarker.visible=false;
    this.cast.visible=false;
    this.contactRoot.visible=false;
    scene.add(this.root,this.cargo,this.cinemaProps,this.homeProps,this.encounterMarker,this.cast,this.contactRoot);
  }
  showEncounter(place:{x:number;z:number}|null,time:number,reduced:boolean) {
    this.encounterMarker.visible=!!place;
    if(place) {
      this.encounterMarker.position.set(place.x,2.4+(reduced?0:Math.sin(time*2)*.12),place.z);
      this.encounterMarker.rotation.y=reduced?0:time;
    }
  }
  showScene(position:THREE.Vector3,facing:number,visible:boolean){
    this.cinemaProps.visible=visible;this.cast.visible=visible;
    this.sceneRole='';
    if(!visible)return;
    if(!this.castRigs.length) for(let i=0;i<2;i++) {
      const rig=createPerson('player',true);this.castRigs.push(rig);this.cast.add(rig.group);
    }
    this.cast.position.copy(position);this.cast.rotation.y=facing;
    this.castRigs[0].group.position.set(1.9,0,1.3);
    this.castRigs[0].group.rotation.y=-2.15;
    this.castRigs[1].group.position.set(1.8,0,-1.7);
    this.castRigs[1].group.rotation.y=-.7;
    this.load();
    this.cinemaProps.position.copy(position);
    this.cinemaProps.position.x+=Math.cos(facing)*1.05;
    this.cinemaProps.position.z-=Math.sin(facing)*1.05;
    this.cinemaProps.rotation.y=facing;
    this.sceneTable.position.y=.36;
    this.sceneProp.position.y=.72;
    this.cinemaProps.clear();this.cinemaProps.add(this.sceneTable,this.sceneProp);
  }
  setSceneRole(title:string) {
    if(!this.cast.visible || title===this.sceneRole)return;
    const role=title.slice(0,3);
    // Keep faces stable across the cuts of the same scene.
    const cast:Record<string,[string,string,string]>={
      C01:['Sara','Beppe','FO_Radio'], C02:['Sara','Beppe','FO_Tape'],
      C03:['Lidia','Sara','FO_Tape'], C04:['Ada','Viola','FO_Radio'],
      C05:['Ada','Viola','FO_Tape'], C06:['Viola','Sara','FO_Tape'],
      C07:['Beppe','Sara','FO_Mixer'], C08:['Sara','Ada','FO_Mixer']
    };
    const profiles=cast[role] ?? ['Sara','Beppe','FO_Radio'];
    if(this.sceneRole.slice(0,3)!==role || !this.sceneRole) {
      this.castRigs.forEach((rig,i)=>{
        const id=profiles[i];
        const styles:Record<string,{outfit:OutfitId;appearance:Partial<Appearance>}>={
          Sara:{outfit:'rose',appearance:{cut:'bob',hair:2,skin:1,top:'shirt',topColor:6,beardStyle:'none'}},
          Beppe:{outfit:'linen',appearance:{cut:'waves',hair:0,skin:2,top:'shirt',topColor:0,beardStyle:'stubble'}},
          Lidia:{outfit:'indigo',appearance:{cut:'bun',hair:4,skin:2,top:'knit',topColor:7,glasses:true,wrinkles:2,beardStyle:'none'}},
          Ada:{outfit:'moss',appearance:{cut:'long',hair:0,skin:3,top:'knit',topColor:3,wrinkles:1,beardStyle:'none'}},
          Viola:{outfit:'indigo',appearance:{cut:'short',hair:5,skin:1,top:'shirt',layer:'jacket',topColor:7,layerColor:4,wrinkles:2,beardStyle:'none'}}
        };
        const style=styles[id];
        applyPortrait(rig.group,{outfit:style.outfit,appearance:readAppearance(style.appearance)});
      });
      this.setSceneProp(profiles[2]);
    }
    this.sceneRole=title;
  }
  private setSceneProp(name:string) {
    this.sceneProp.clear();
    const source=this.model?.getObjectByName(name);
    const object=source ? source.clone(true) : this.fallback.clone();
    this.sceneProp.add(object);
    void this.loading?.then(()=>{
      if(!this.cinemaProps.visible || !this.model || this.sceneProp.children[0]!==object)return;
      const loaded=this.model.getObjectByName(name);
      if(loaded){this.sceneProp.clear();this.sceneProp.add(loaded.clone(true));}
    });
  }
  sceneFocus(frame?:'wide'|'detail'|'side',title=''):THREE.Vector3|undefined {
    if(!this.cast.visible)return;
    if(frame==='side' && title.includes('Ada'))return this.castRigs[0].group.localToWorld(new THREE.Vector3(0,1.45,0));
    if(frame==='side' && title.includes('Viola') && this.sceneRole.startsWith('C05'))return this.castRigs[1].group.localToWorld(new THREE.Vector3(0,1.45,0));
    if(frame==='detail')return this.sceneProp.localToWorld(new THREE.Vector3(0,.18,0));
    if(frame==='side')return this.castRigs[0].group.localToWorld(new THREE.Vector3(0,1.45,0));
    return;
  }
  animateScene(time:number,reduced:boolean) {
    if(!this.cast.visible)return;
    const title=this.sceneRole;
    this.castRigs.forEach((rig,i)=>{
      const handover=title.includes('cassetta') || title.includes('Offerta') || title.includes('fotografia');
      const kind=handover ? (i===0?'offer':'receive') :
        title.includes('Ada') || title.includes('Viola') ? (i===0?'talk':'listen') :
        i===Math.floor(time/4)%2?'talk':'idle';
      gesture(rig,kind,reduced?0:time+i*2,reduced?.1:1/30);
    });
  }
  showHome(p:CampaignProgress,visible:boolean){
    this.homeProps.visible=visible && p.done.length>0;
    if(!this.homeProps.visible)return;
    this.load();
    const key=p.done.join(',')+String(!!this.model);
    if(key===this.homeKey)return;
    this.homeKey=key;this.homeProps.clear();
    // A display shelf along the back wall of the apartment.
    const shelf=new THREE.Mesh(new THREE.BoxGeometry(3.2,.12,.62),new THREE.MeshStandardMaterial({color:0x74452e}));
    shelf.position.set(5506,1.05,-4.45);this.homeProps.add(shelf);
    const names=['FO_Radio','FO_Piano','FO_Tape','FO_Tape','FO_Tape','FO_Tape','FO_Tape','FO_Radio','FO_Tape','FO_Mixer','FO_Tape','FO_Stage'];
    p.done.forEach((id,i)=>{
      const name=names[Number(id)-1];
      const obj=new THREE.Group();this.setProp(obj,name,0,name==='FO_Piano'||name==='FO_Stage' ? .19 : .65);
      obj.position.set(5504.65+i*.245,1.12,-4.42);this.homeProps.add(obj);
    });
  }
  private load(){
    if(!this.loading) this.loading=loadFuoriModel().then(g=>{this.model=g;this.key='';});
  }
  private setProp(parent:THREE.Group,name:string,y:number,scale:number){
    const source=this.model?.getObjectByName(name);
    const object=source ? source.clone(true) : this.fallback.clone();
    object.position.set(0,y,0);object.scale.setScalar(scale);
    parent.add(object);
  }
  update(p:CampaignProgress,time:number,position:THREE.Vector3,facing:number,visible:boolean,carrying:boolean,reduced:boolean,
    free?:(x:number,z:number,r:number)=>boolean){
    const ep=episodes.find(e=>e.id===p.active), step=ep?.steps[p.step];
    this.contactRoot.visible=false;
    this.root.visible=!!step && visible;
    this.cargo.visible=!!step && visible && carrying;
    if(!step || !visible)return;
    this.load();
    const place=campaignPlace(step.place);
    // Put the contact on clear ground near the marker. In alternate eras the
    // world uses a different collision map, so keep the marker there.
    if(free && ['meet','record','choice'].includes(step.kind) && step.kind!=='echo') {
      const looks:Record<string,PersonLook>={'01':'sara','02':'beppe','03':'elio','04':'beppe','05':'lidia',
        '06':'ada','07':p.step?'ada':'marta','08':p.step?'marta':'sara','09':'player','10':'nino','11':'marta','12':'sara'};
      const specific:Record<string,PersonLook>={'03-1':'marta','05-2':'lidia','06-2':'nino','01-2':'sara','09-0':'player'};
      const key=ep!.id+'-'+p.step,look=specific[key] ?? looks[ep!.id] ?? 'sara';
      if(key!==this.contactKey) {
        this.contactKey=key;
        if(look!==this.contactLook) {
          this.contactRoot.clear();this.contact=createPerson(look);this.contactRoot.add(this.contact.group);this.contactLook=look;
          if(look==='player')applyPortrait(this.contact.group,{outfit:'indigo',appearance:readAppearance({
            cut:'short',hair:5,skin:1,top:'shirt',layer:'jacket',topColor:7,layerColor:4,wrinkles:2,beardStyle:'none'
          })});
        }
        this.contactValid=false;
        for(let i=0;i<32;i++) {
          const a=i*Math.PI/8,r=2.2+Math.floor(i/8)*1.5,x=place.x+Math.sin(a)*r,z=place.z+Math.cos(a)*r;
          if(free(x,z,.45)){this.contactRoot.position.set(x,0,z);this.contactValid=true;break;}
        }
      }
      this.contactRoot.visible=this.contactValid;
      if(this.contact && this.contactRoot.visible) {
        this.contactRoot.rotation.y=Math.atan2(position.x-this.contactRoot.position.x,position.z-this.contactRoot.position.z);
        animateIdle(this.contact,time,reduced?0:.65);
      }
    }
    this.root.position.set(place.x,0,place.z);
    const next=ep!.id+'-'+p.step+'-'+!!this.model;
    if(next!==this.key){
      this.key=next;
      // Preserve the crate and its band while replacing only the displayed model.
      while(this.prop.children.length>2)this.prop.remove(this.prop.children[2]);
      this.cargo.clear();
      const name=ep!.id==='02'?'FO_Piano': ['10','11','12'].includes(ep!.id)?'FO_Mixer':
        step.kind==='meet' && ep!.id==='01'?'FO_Tape':'FO_Radio';
      const scale=name==='FO_Piano' ? .45 : 1;
      this.setProp(this.prop,name,.63,scale);
      this.setProp(this.cargo,name,0,name==='FO_Piano'?.22:1);
    }
    this.prop.visible=step.kind==='meet' || step.kind==='drive';
    this.diamond.position.y=2.8+(reduced?0:Math.sin(time*2)*.16);
    this.diamond.rotation.y=reduced?0:time*.6;
    this.cargo.position.copy(position);
    this.cargo.position.x+=Math.sin(facing)*.28;
    this.cargo.position.z+=Math.cos(facing)*.28;
    this.cargo.position.y+=1.05;
    this.cargo.rotation.y=facing;
  }
}

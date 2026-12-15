import * as THREE from 'three';

export interface Shot { title:string; subtitle:string; duration:number; cue?:string; frame?:'wide'|'detail'|'side';
  view?:{x:number;z:number;nx:number;nz:number;height:number;distance:number;fair?:boolean}; era?:'eighties' }
// Camera changes are scoped to a single render. Gameplay camera and player state stay intact.
export class CinematicDirector {
  private overlay: HTMLDivElement | null = null;
  private shots: Shot[] = [];
  private index=0;
  private elapsed=0;
  private finish: (()=>void) | null=null;
  private anchor=new THREE.Vector3();
  private base=new THREE.Vector3();
  private reduced=false;
  get active(){return !!this.overlay;}
  get currentShot(){return this.shots[this.index] ?? {title:"",subtitle:"",duration:1};}
  run(shots:Shot[], anchor:THREE.Vector3, reduced:boolean):Promise<void> {
    if(this.active || !shots.length) return Promise.resolve();
    this.shots=shots;this.index=0;this.elapsed=0;this.anchor.copy(anchor);this.reduced=reduced;
    const overlay=document.createElement('div');
    overlay.className='fo-cinema';
    overlay.innerHTML='<div class="fo-cinema-caption"><small></small><p aria-live="polite"></p></div><button type="button">Salta scena</button>';
    overlay.querySelector('button')!.onclick=()=>this.stop();
    overlay.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')this.stop();});
    document.body.append(overlay);this.overlay=overlay;this.caption();
    return new Promise(resolve=>{this.finish=resolve;});
  }
  private caption(){
    const shot=this.shots[this.index];
    if(!this.overlay || !shot)return;
    this.overlay.querySelector('small')!.textContent=shot.title;
    this.overlay.querySelector('p')!.textContent=shot.subtitle;
  }
  tick(dt:number){
    if(!this.active)return;
    this.elapsed+=Math.min(dt,.1);
    if(this.elapsed>=this.shots[this.index].duration){
      this.elapsed=0;this.index++;
      if(this.index>=this.shots.length){this.stop();return;}
      this.caption();
    }
  }
  render(camera:THREE.PerspectiveCamera, draw:()=>void, canPlace?:(x:number,z:number)=>boolean, focus?:THREE.Vector3){
    if(!this.active || (this.reduced && !this.currentShot.view)){draw();return;}
    const pos=camera.position.clone(), rot=camera.quaternion.clone(), fov=camera.fov;
    const progress=this.elapsed/this.shots[this.index].duration;
    const view=this.currentShot.view;
    if(view){
      const progress=this.elapsed/this.currentShot.duration, distance=view.distance*(this.reduced ? 1 : 1.08-.12*progress);
      camera.position.set(view.x+view.nx*distance,view.height,view.z+view.nz*distance);
      camera.lookAt(view.x,1.8,view.z);
      try{draw();} finally{
        camera.position.copy(pos);camera.quaternion.copy(rot);camera.fov=fov;camera.updateProjectionMatrix();
      }
      return;
    }
    this.base.copy(pos);
    const frame=this.shots[this.index].frame ?? (this.index%2 ? 'detail' : 'side');
    const target=focus?.clone() ?? this.anchor.clone();
    if(!focus)target.y+=frame==='detail' ? 1.35 : 1.1;
    const direction=pos.clone().sub(target);
    if(focus && frame==='detail')direction.setLength(2.2);
    if(direction.lengthSq()<.01)direction.set(0,1,3);
    const angle=frame==='side' ? .48 : frame==='wide' ? -.18 : .12;
    direction.applyAxisAngle(new THREE.Vector3(0,1,0),angle);
    const scale=frame==='detail' ? .72-.12*progress : frame==='wide' ? 1.05+.08*progress : .95;
    const candidate=target.clone().addScaledVector(direction,scale);
    if(!canPlace || canPlace(candidate.x,candidate.z)) camera.position.copy(candidate);
    else camera.position.lerp(target,.04*progress);
    camera.lookAt(target);
    camera.fov=fov;camera.updateProjectionMatrix();
    try {draw();} finally {
      camera.position.copy(pos);camera.quaternion.copy(rot);camera.fov=fov;camera.updateProjectionMatrix();
    }
  }
  stop(){
    this.overlay?.remove();this.overlay=null;
    const finish=this.finish;this.finish=null;finish?.();
  }
}

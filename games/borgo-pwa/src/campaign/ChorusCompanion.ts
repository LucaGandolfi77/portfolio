import type { Group } from 'three';
import { createPerson, type PersonRig } from '../world/person';

/** Beppe rides the rear saddle while the tandem challenge is active. */
export class ChorusCompanion {
  private rig:PersonRig|null=null;
  update(vehicle:Group|null,phase:number) {
    if(!vehicle){if(this.rig)this.rig.group.visible=false;return;}
    if(!this.rig) {
      this.rig=createPerson('beppe');
      this.rig.group.scale.setScalar(.86);this.rig.group.position.set(0,.02,-1.35);
      this.rig.leftArm.rotation.x=this.rig.rightArm.rotation.x=-.7;
    }
    if(this.rig.group.parent!==vehicle)vehicle.add(this.rig.group);
    this.rig.group.visible=true;
    this.rig.leftLeg.rotation.x=-1.1+Math.sin(phase)*.3;
    this.rig.rightLeg.rotation.x=-1.1-Math.sin(phase)*.3;
  }
}

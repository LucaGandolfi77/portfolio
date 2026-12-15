import * as THREE from 'three';
import { TransportRig } from '../rendering/TransportModels';
import { createBike } from '../world/vehicles';
import { createPerson } from '../world/person';

/** A short assisted journey uses the player's chosen crew transport. */
export function troupeScooter(lead:boolean):THREE.Group {
  const group=new THREE.Group();
  const model=TransportRig.create(lead?'scooter60':'moped80');
  group.add(model?.group ?? createBike(lead?0x9e5140:0x537e78).group);
  const rider=createPerson(lead?'sara':'beppe');
  rider.group.scale.setScalar(.9);rider.group.position.z=-.23;
  rider.leftLeg.rotation.x=rider.rightLeg.rotation.x=-1.05;
  rider.leftArm.rotation.x=rider.rightArm.rotation.x=-.8;
  group.add(rider.group);
  return group;
}

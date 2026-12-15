import { seededPortrait } from '../game/appearance';
import { createPerson, type PersonLook } from '../world/person';
import { applyPortrait } from './Portrait';

/** Resident IDs keep faces and clothing stable across sessions. */
export function createGeneratedPerson(look: PersonLook, id: string) {
  const rig = createPerson(look, true);
  applyPortrait(rig.group, seededPortrait(id));
  return rig;
}

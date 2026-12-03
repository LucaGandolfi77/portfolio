/* The six classes. blender/build_drones.py builds a `drone_<id>` and a `drone_<id>_lod1` for each.
 * Only the freestyle quad flies so far; size is the motor-to-motor diagonal in metres. */
export const DRONES = [
  { id: 'whoop', size: 0.065 },
  { id: 'freestyle', size: 0.22 },
  { id: 'racer', size: 0.21 },
  { id: 'cinelifter', size: 0.31 },
  { id: 'longrange', size: 0.30 },
  { id: 'courier', size: 0.28 }
];

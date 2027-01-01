"""
ALPINE SHRED: reproducible asset pipeline (Blender 4.2+ / 5.x, Cycles on CPU).

    npm run assets:blender                   # everything
    npm run assets:blender -- pine rider     # only some groups

High-poly sources are modelled in code (signed distance fields, displaced height
fields, subdivided surfaces), then their relief, occlusion and colour are baked in
Cycles onto light game meshes. Outputs:

  public/models/*.glb      geometry only (Draco), materials are names
  public/textures/*.webp   shared PBR maps, bound by src/render/materials.ts

Conventions: origin at ground contact, +Y forward in Blender = -Z in Three.js.
Set ALPINE_THREADS to limit the CPU threads used by Cycles (default 12).
"""

import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

import alpine_environment as env  # noqa: E402
import alpine_park as park  # noqa: E402
import alpine_rider as rider  # noqa: E402

STEPS = {
    "tiles": env.build_surface_tiles,
    "mountains": env.build_mountains,
    "pine": env.build_pine,
    "boulder": env.build_boulder,
    "trim": park.build_trim_sheet,
    "park": park.build_park_features,
    "rider": rider.build_rider,
}


def main():
    from alpine_lib import MODELS_DIR, TEXTURES_DIR

    os.makedirs(MODELS_DIR, exist_ok=True)
    os.makedirs(TEXTURES_DIR, exist_ok=True)
    wanted = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    unknown = [w for w in wanted if w not in STEPS]
    if unknown:
        raise SystemExit(f"Unknown groups {unknown}; choose from {list(STEPS)}")
    for name in wanted or STEPS:
        start = time.time()
        STEPS[name]()
        print(f"=== {name} done in {time.time() - start:.0f}s ===", flush=True)


if __name__ == "__main__":
    main()

#!/usr/bin/env bash
# Rebuild the ABISSO 300 scene and reproduce all deliverables.
# Usage: bash scripts/build_all.sh [--stills-only|--clips-only|--compose-only]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(dirname "$HERE")"
cd "$ROOT"
MODE="${1:-all}"

if [[ "$MODE" == "all" || "$MODE" == "--stills-only" ]]; then
  blender -b --factory-startup --python scripts/build_all.py
  blender -b abisso_300.blend --python scripts/validate_scene.py
  mkdir -p renders/final_raw
  # CPU-friendly final stills: 1440x810, 6 spp + OIDN, lean bounces -> finalized to 1920x1080
  for cam in hero dial bezel bracelet lume wide; do
    blender -b abisso_300.blend --python scripts/render_stills.py -- \
      --cams "$cam" --res 1440x810 --spp 6 --adaptive 0 --lean --outdir renders/final_raw
  done
  python3 scripts/finalize_stills.py --raw renders/final_raw --out renders/final
  python3 scripts/validate_still_dims.py
fi

if [[ "$MODE" == "all" || "$MODE" == "--clips-only" ]]; then
  blender -b abisso_300.blend --python scripts/render_clips.py -- \
    --clip all --res 640x360 --spp 3 --adaptive 0 --outdir renders/clips
fi

if [[ "$MODE" == "all" || "$MODE" == "--compose-only" ]]; then
  python3 scripts/compose_video.py
  python3 scripts/validate_video.py
  python3 scripts/make_assets.py
fi

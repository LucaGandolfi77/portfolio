#!/usr/bin/env bash
# Rebuild the T-50 Studio scene and reproduce all deliverables.
# Usage: bash scripts/build_all.sh [--stills-only|--clips-only|--compose-only]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(dirname "$HERE")"
cd "$ROOT"
MODE="${1:-all}"

if [[ "$MODE" == "all" || "$MODE" == "--stills-only" ]]; then
  blender -b --factory-startup --python scripts/build_all.py
  blender -b t50_studio.blend --python scripts/validate_scene.py
  mkdir -p renders/final_raw
  # CPU-friendly final stills: 1600x900, fixed samples + OIDN, lean bounces
  for spec in "hero 16" "top 12" "detail 14" "rear 12" "lens 14" "wide 10"; do
    set -- $spec
    blender -b t50_studio.blend --python scripts/render_stills.py -- \
      --cams "$1" --res 1600x900 --spp "$2" --adaptive 0 --lean --outdir renders/final_raw
  done
  python3 scripts/finalize_stills.py --raw renders/final_raw --out renders/final
fi

if [[ "$MODE" == "all" || "$MODE" == "--clips-only" ]]; then
  blender -b t50_studio.blend --python scripts/render_clips.py -- \
    --clip all --res 960x540 --spp 4 --adaptive 0 --outdir renders/clips
fi

if [[ "$MODE" == "all" || "$MODE" == "--compose-only" ]]; then
  python3 scripts/compose_video.py
  python3 scripts/validate_video.py
  python3 scripts/make_assets.py
fi

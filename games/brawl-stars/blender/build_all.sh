#!/usr/bin/env bash
# Rebuilds every Brawl Arena asset headlessly.
# Requires the Blender binary (tested with Blender 5.3).
set -euo pipefail
cd "$(dirname "$0")"

blender -b -P make_brawlers.py
blender -b -P make_arena.py
blender -b -P make_props.py
blender -b -P render_portraits.py
echo "Brawl Arena assets rebuilt."

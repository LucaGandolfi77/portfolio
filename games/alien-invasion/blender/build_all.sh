#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

blender -b -P make_alien.py
blender -b -P make_humans.py
blender -b -P make_props.py
blender -b -P render_icons.py
echo "Alien Invasion Blender assets built."

#!/usr/bin/env bash
# Rebuilds every model and picture of Cockpit Arena with headless Blender, then compresses the models.
# Starts from factory settings each time: it never opens or touches a Blender window you have open.
# BLENDER=/path/to/blender to pick a binary; COCKPIT_TMP=dir for raw exports (default: the portable SSD folder).
set -euo pipefail
cd "$(dirname "$0")"
B="${BLENDER:-blender}"
node ../tools/roster-json.mjs
for s in make_roosters make_arenas make_art; do
  echo "== $s"; "$B" -b --factory-startup -P "$s.py" 2>&1 | grep -E "^(rooster|arena|art|exported)|Error|Traceback" || true
done
node ../tools/optimize-models.mjs "${COCKPIT_TMP:-/Volumes/PortableSSD/portfolio-cockpit-arena-tmp}/raw"

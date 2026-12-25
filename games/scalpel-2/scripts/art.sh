#!/bin/bash
# Rebuilds the art from the Blender scripts. Usage: scripts/art.sh patches [name…] | models | portraits | pack
# Intermediate files go to $S2_TMP (external drive), only packed results enter assets/.
set -e
cd "$(dirname "$0")/.."
export S2_TMP=${S2_TMP:-/Volumes/PortableSSD/portfolio-scalpel-2-tmp}
export S2_OUT="$S2_TMP/render" TMPDIR="$S2_TMP/bl"
mkdir -p "$S2_OUT" "$TMPDIR"
B=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
what=$1; shift || true
"$B" -b --factory-startup -P "blender/$what.py" -- "$@" 2>&1 | grep -E "BAKED|DONE|Error|error|Traceback|File|line" || true

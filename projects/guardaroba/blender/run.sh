#!/bin/sh
# blender/run.sh script.py OUT [names ...]
D="$(cd "$(dirname "$0")" && pwd)"; B="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"; S="$1"; shift; export TMPDIR="$D/../work/tmp"
"$B" -b --factory-startup -P "$D/$S" -- "$@" 2>&1 | grep -E "DONE|Error|Traceback|line [0-9]+|ERR"

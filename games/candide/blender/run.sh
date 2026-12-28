#!/bin/sh
# blender/run.sh people|garden|places [group ...]: rebuilds models/*.bin, one job at a time.
D="$(cd "$(dirname "$0")" && pwd)"; B="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"; S="$1"; shift
"$B" -b --factory-startup -P "$D/$S.py" -- "$D/../models" "$@" 2>&1 | grep -E "nodes,|Error|error|Traceback|line [0-9]+"

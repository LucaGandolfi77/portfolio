#!/bin/bash
# ./bl.sh script.py [args]: run a script in headless Blender, with heavy output and temp files outside the repo.
cd "$(dirname "$0")"; export FC_TMP="${FC_TMP:-/Volumes/PortableSSD/portfolio-roma-forensics-tmp}"
[ -d "$FC_TMP" ] || { echo "FC_TMP=$FC_TMP is not available: point FC_TMP at a folder with a few GB free"; exit 1; }
export TMPDIR="$FC_TMP/tmp"; mkdir -p "$TMPDIR"; S="$1"; shift
"${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" -b --factory-startup --python-exit-code 1 -P "$S" -- "$@" 2>&1 | grep -v -E "^(Blender|Fra:|Saved|Time|$)|INFO|Deprecat|use_nodes|\| Saved"
exit ${PIPESTATUS[0]}

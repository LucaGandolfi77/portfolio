#!/bin/zsh
# scripts/build-models.sh [c_hero a_human gear ...]: Blender writes raw GLB on the SSD, gltfpack compresses them into assets/models
set -e -o pipefail
G=${0:A:h:h}; T=${RASPUTIN_TMP:-/Volumes/PortableSSD/portfolio-rasputin-tmp}; mkdir -p $T/raw $T/blendertmp $G/assets/models; export TMPDIR=$T/blendertmp
PACK=${GLTFPACK:-/Volumes/PortableSSD/portfolio-roma-forensics-tmp/npm/node_modules/.bin/gltfpack}
blender -b --factory-startup --python-exit-code 1 -P $G/blender/build.py -- $T/raw $@ 2>&1 | { grep -E "BUILT|Error|line [0-9]+" || true; }
for f in $T/raw/*.glb; do n=${f:t:r}; [[ $n == p_* ]] && continue; [[ $# -gt 0 && ! " $* " == *" $n "* ]] && continue; x=(); [[ $n == a_* ]] && x=(-af 30 -at 14 -ar 11); $PACK -i $f -o $G/assets/models/$n.glb -cc -kv -kn -km -vpf -vtf $x > /dev/null; done
ls -l $G/assets/models | awk '{print $5, $9}'

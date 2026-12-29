#!/bin/zsh
# scripts/build-models.sh [name ...]: Blender writes raw GLB on the SSD, gltfpack compresses them into assets/models
set -e -o pipefail
G=${0:A:h:h}; T=${MARE_TMP:-/Volumes/PortableSSD/portfolio-desert-sniper-tmp}; mkdir -p $T/raw $T/blendertmp $G/assets/models; export TMPDIR=$T/blendertmp
PACK=${GLTFPACK:-/Volumes/PortableSSD/portfolio-roma-forensics-tmp/npm/node_modules/.bin/gltfpack}
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P $G/blender/build.py -- $T/raw $@ 2>&1 | { grep -E "BUILT|Error|line [0-9]+" || true; }
for f in $T/raw/*.glb(N); do n=${f:t:r}; [[ ! -e $G/assets/models/$n.glb || $f -nt $G/assets/models/$n.glb ]] || continue; x=(); [[ $n == a_* ]] && x=(-af 30 -at 14 -ar 11); $PACK -i $f -o $G/assets/models/$n.glb -cc -kv -kn -km -vpf -vtf $x > /dev/null; done
for n in zanzara chiatta cisterna rimorchiatore vela testa vagone p_{capitano,carovana,carovana2,gazza,meccanico,pilota,scorta,tobia,vedetta}; do r=0.1; [[ $n == p_* ]] && r=0.14; [[ -f $T/raw/$n.glb && ( ! -e $G/assets/models/l_$n.glb || $T/raw/$n.glb -nt $G/assets/models/l_$n.glb ) ]] && $PACK -i $T/raw/$n.glb -o $G/assets/models/l_$n.glb -cc -kv -kn -km -vpf -vtf -si $r -sa > /dev/null; done; true
[[ -f $T/raw/hits.json ]] && node -e "const h=JSON.parse(require('fs').readFileSync('$T/raw/hits.json'));require('fs').writeFileSync('$G/src/data/hits.js','/** Hit boxes written by blender/build.py: c centre, s size, in Blender axes (x left, y back, z up). */\nexport const HITS = '+JSON.stringify(h)+';\n')"
ls -l $G/assets/models | awk '{print $5, $9}'

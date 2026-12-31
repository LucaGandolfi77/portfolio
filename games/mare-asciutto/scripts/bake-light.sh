#!/bin/zsh
# scripts/bake-light.sh [light ...|ao]: the game's own ground and suns go to Blender, light pictures come back
set -e -o pipefail
G=${0:A:h:h}; T=${MARE_TMP:-/Volumes/PortableSSD/portfolio-desert-sniper-tmp}; export TMPDIR=$T/blendertmp MARE_RAW=$T/raw; mkdir -p $TMPDIR $G/assets/light
node $G/scripts/dump-maps.mjs $T/raw; node --input-type=module -e "const {MISSIONS}=await import('$G/src/data/missions.js'),{LIGHTS,sunDir}=await import('$G/src/data/lights.js');const s=new Map();for(const m of MISSIONS)s.set(m.map+m.light,{map:m.map,light:m.light,dir:sunDir(LIGHTS[m.light])});(await import('node:fs')).writeFileSync('$T/raw/lights.json',JSON.stringify([...s.values()]))"
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P $G/blender/bake.py -- $T/raw $@ 2>&1 | { grep -E "BAKED|Error|line [0-9]+" || true; }
for f in $T/raw/*_*.png(N); do n=${f:t:r}; o=$G/assets/light/$n.webp; [[ ! -e $o || $f -nt $o ]] && cwebp -quiet -q 62 -m 6 $f -o $o; done; ls -l $G/assets/light | awk '{print $5, $9}'

#!/bin/zsh
# scripts/build-place.sh <place> [light map size] [samples]: Cycles light map, reflections, compressed geometry
set -e
G=${0:A:h:h}; T=${RASPUTIN_TMP:-/Volumes/PortableSSD/portfolio-rasputin-tmp}; mkdir -p $T/raw $T/blendertmp $G/assets/places; export TMPDIR=$T/blendertmp; P=$1
PACK=${GLTFPACK:-/Volumes/PortableSSD/portfolio-roma-forensics-tmp/npm/node_modules/.bin/gltfpack}
node $G/scripts/dump-places.mjs
blender -b --factory-startup --python-exit-code 1 -P $G/blender/place.py -- $T/raw $P ${2:-2048} ${3:-64} 2>&1 | grep -E "PLACE|LIGHT|Error|line [0-9]+|CPU"
$PACK -i $T/raw/p_$P.glb -o $G/assets/places/$P.glb -cc -kv -kn -km -vpf -vt 14 > /dev/null
cwebp -quiet -q 84 $T/raw/${P}_light.png -o $G/assets/places/${P}_light.webp
for f in $T/raw/${P}_env*.png; do cwebp -quiet -q 82 $f -o $G/assets/places/${f:t:r}.webp; done
cp $T/raw/$P.json $G/assets/places/$P.json; ls -l $G/assets/places | awk '{print $5, $9}'

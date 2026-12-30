#!/bin/zsh
# scripts/build-models.sh [name ...]: (--pacchi: only pack what is already there; MARE_DRAFT=1: quick, coarse pictures) Blender writes raw GLB on the SSD, gltfpack compresses them into assets/models
set -e -o pipefail
G=${0:A:h:h}; T=${MARE_TMP:-/Volumes/PortableSSD/portfolio-desert-sniper-tmp}; mkdir -p $T/raw $T/blendertmp $G/assets/models; export TMPDIR=$T/blendertmp
parts() { node -e "const b=require('fs').readFileSync('$1');console.log(JSON.parse(b.subarray(20,20+b.readUInt32LE(12))).nodes.filter(n=>n.mesh!=null).map(n=>n.name).sort().join())" }
PACK=${GLTFPACK:-/Volumes/PortableSSD/portfolio-roma-forensics-tmp/npm/node_modules/.bin/gltfpack}
[[ $1 == --pacchi ]] || /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P $G/blender/build.py -- $T/raw $@ 2>&1 | { grep -E "BUILT|Error|line [0-9]+" || true; }
for f in $T/raw/*.glb(N); do n=${f:t:r}; [[ -f $T/raw/${n}_c.png && $T/raw/${n}_c.png -nt $f ]] && continue; [[ ! -e $G/assets/models/$n.glb || $f -nt $G/assets/models/$n.glb ]] || continue; x=(); [[ $n == a_* ]] && x=(-af 30 -at 14 -ar 11); $PACK -i $f -o $G/assets/models/$n.glb -cc -kv -kn -km -vpf -vtf $x > /dev/null; done
for n in zanzara chiatta cisterna rimorchiatore vela testa vagone p_{capitano,carovana,carovana2,gazza,meccanico,pilota,scorta,tobia,vedetta}; do [[ -f $T/raw/${n}_c.png && $T/raw/${n}_c.png -nt $T/raw/$n.glb ]] && continue; [[ -f $T/raw/$n.glb && ( ! -e $G/assets/models/l_$n.glb || $T/raw/$n.glb -nt $G/assets/models/l_$n.glb ) ]] || continue
  # the light double may lose triangles, never a part: more careful until all of them are there
  for e in 0.05 0.03 0.015 0.007 0.003; do $PACK -i $T/raw/$n.glb -o $G/assets/models/l_$n.glb -cc -kv -kn -km -vpf -vtf -si 0.2 -se $e > /dev/null; [[ $(parts $G/assets/models/l_$n.glb) == $(parts $T/raw/$n.glb) ]] && break; done; echo "l_$n $e"
done; true
# the baked pictures: raw PNG on the SSD, WebP in the game
for f in $T/raw/*_[cn].png(N); do n=${f:t:r}; o=$G/assets/tex/$n.webp; [[ -e $o && ! $f -nt $o ]] && continue; [[ $T/raw/${n%_*}.glb -nt $f ]] || continue   # (its model is still being baked)
  q=62; z=(); case $n in mani_c) q=70;; mani_n) z=(-resize 1536 1536);; p_*_c) z=(-resize 640 640);; p_*_n) z=(-resize 384 384);; (zanzara|chiatta|cisterna|rimorchiatore|vela|testa|vagone)_n) z=(-resize 768 768);; esac
  [[ -n $MARE_DRAFT ]] && z=(); cwebp -quiet -m 6 -q $q $z $f -o $o; done
[[ -f $T/raw/hits.json ]] && node -e "const h=JSON.parse(require('fs').readFileSync('$T/raw/hits.json'));require('fs').writeFileSync('$G/src/data/hits.js','/** Hit boxes written by blender/build.py: c centre, s size, in Blender axes (x left, y back, z up). */\nexport const HITS = '+JSON.stringify(h)+';\n')"
du -ch $G/assets/models/*.glb $G/assets/tex/*.webp | tail -1

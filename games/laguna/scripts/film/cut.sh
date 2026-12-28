#!/bin/sh
# Puts the clips together: scripts/film/cut.sh <dir with the clips and music.wav> portrait|wide <kb/s>
# Lengths and joins follow SHOTS in stage.js and the times in music.py and src/app/film.js.
set -e; D=$1; K=$2; RATE=${3:-1050}k; OUT="$(dirname "$0")/../../media"; mkdir -p "$OUT"
LOOK="eq=contrast=1.04:saturation=1.05,vignette=PI/10,scale=out_range=tv:out_color_matrix=bt709,format=yuv420p"
IN=""; for s in laguna ruota paese bottiglia arrivo gira marea sera; do IN="$IN -i $D/$K-$s.mp4"; done
X="[0][1]xfade=duration=0.6:offset=5.4[a];[a][2]xfade=duration=0.6:offset=9.2[b];[b][3]xfade=duration=0.6:offset=14.2[c];[c][4]xfade=duration=0.6:offset=17.8[d];[d][5]xfade=duration=0.6:offset=23.6[e];[e][6]xfade=duration=0.6:offset=25.8[f];[f][7]xfade=duration=0.6:offset=31.4[g];[g]fade=t=in:d=0.9:color=0x16242b,fade=t=out:st=37.9:d=0.9:color=0x16242b,$LOOK[v]"
for p in 1 2; do
  [ $p = 1 ] && END="-an -f null /dev/null" || END="-map 8:a -c:a aac -b:a 112k -af loudnorm=I=-17:TP=-1.5 -ar 44100 -movflags +faststart -shortest $OUT/intro-$K.mp4"
  ffmpeg -v error -y $IN -i "$D/music.wav" -filter_complex "$X" -map "[v]" -c:v libx264 -profile:v high -level 4.0 -preset slow -b:v $RATE -pass $p -passlogfile "$D/pass-$K" -g 60 -r 30 -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -map_metadata -1 $END
done

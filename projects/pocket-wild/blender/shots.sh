#!/bin/sh
# Contact sheet of the preview frames of one model: blender/shots.sh <shots dir> <id>
ffmpeg -v error -y -framerate 1 -start_number 0 -i "$1/$2_%02d.png" -vf "tile=6x2" -frames:v 1 "$1/sheet_$2.png"

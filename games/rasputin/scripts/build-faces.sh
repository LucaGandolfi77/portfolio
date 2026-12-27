#!/bin/zsh
# build-faces.sh [name...] : portraits -> assets/faces/*.webp
D=${0:A:h:h}; mkdir -p $D/assets/faces
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P $D/blender/faces.py -- $D/assets/faces $@ 2>&1 | grep -E "Error|line "
ls -l $D/assets/faces | awk '{print $5,$9}'

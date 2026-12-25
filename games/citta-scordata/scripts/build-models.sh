#!/bin/bash
# Rebuilds the models. With no arguments, all of them. Two Blenders at a time.
cd "$(dirname "$0")/.." || exit 1
node scripts/dump-machines.mjs
all="${*:-hero people crowd city $(node -e "import('./src/data/machines.js').then((m) => console.log(Object.keys(m.MACHINES).join(' ')))")}"
echo "$all" | tr ' ' '\n' | xargs -P 2 -I{} blender --background --factory-startup --python blender/build.py -- {} 2>&1 | grep -E "BUILT|Error|line [0-9]|person"
node scripts/sockets.mjs

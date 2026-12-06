#!/bin/sh
# Run the staged screenshot scripts in order: each stage saves a savestate the next one loads.
# Usage: tests/run.sh [first_stage] [last_stage]   (stages are tests/s<N>.txt)
# "@name" in a script is replaced by the address of that symbol in build/clessidra.elf.
cd "$(dirname "$0")/.." || exit 1
mkdir -p build/st
NM=/opt/devkitpro/devkitARM/bin/arm-none-eabi-nm
a=${1:-1}; b=${2:-99}
i=$a
while [ $i -le $b ] && [ -f tests/s$i.txt ]; do
	echo "== stage $i"
	# "I file" lines include another script (tests/fight.inc...)
	awk '$1 == "I" { while ((getline l < ("tests/" $2)) > 0) print l; close("tests/" $2); next } { print }' tests/s$i.txt > build/st/run.txt
	for sym in $(grep -o '@[A-Za-z_][A-Za-z0-9_]*' build/st/run.txt | sort -u); do
		addr=$($NM build/clessidra.elf | awk -v s="${sym#@}" '$3 == s { print $1 }')
		sed -i '' "s/$sym/$addr/g" build/st/run.txt
	done
	tools/shot/shot clessidra.gba build/st/run.txt build/st 2 || exit 1
	i=$((i + 1))
done

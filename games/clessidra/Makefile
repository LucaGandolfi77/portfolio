# CLESSIDRA - build the Game Boy Advance ROM with devkitARM.
#   make            -> clessidra.gba
#   make assets     -> re-render with Blender and re-convert (slow, needs Blender)
#   make shots      -> headless playthrough to the end of Act I with libmgba (tools/shot, tests/run.sh)
DEVKITPRO ?= /opt/devkitpro
DEVKITARM ?= $(DEVKITPRO)/devkitARM
BLENDER ?= blender
CC := $(DEVKITARM)/bin/arm-none-eabi-gcc
OBJCOPY := $(DEVKITARM)/bin/arm-none-eabi-objcopy
GBAFIX := $(DEVKITPRO)/tools/bin/gbafix

ARCH := -mthumb -mthumb-interwork -mcpu=arm7tdmi -mtune=arm7tdmi
CFLAGS := $(ARCH) -O2 -std=gnu11 -Wall -Wextra -Wno-unused-parameter -Wno-missing-field-initializers \
	-ffunction-sections -fdata-sections -fno-strict-aliasing
LDFLAGS := $(ARCH) -specs=gba.specs -Wl,--gc-sections -Wl,-Map,build/clessidra.map

SRC := $(wildcard src/*.c) gen/assets.c
OBJ := $(patsubst %.c,build/%.o,$(notdir $(SRC)))
VPATH := src gen

clessidra.gba: build/clessidra.elf
	$(OBJCOPY) -O binary $< $@
	$(GBAFIX) $@ -tCLESSIDRA -cCLSI -mLG -r1 >/dev/null
	@ls -l $@

build/clessidra.elf: $(OBJ)
	$(CC) $(LDFLAGS) -o $@ $^

build/%.o: %.c src/*.h gen/assets.h | build
	$(CC) $(CFLAGS) -c -o $@ $<

build:
	mkdir -p build

assets:
	$(BLENDER) -b --factory-startup --python blender/characters.py
	$(BLENDER) -b --factory-startup --python blender/enemies.py
	$(BLENDER) -b --factory-startup --python blender/tiles.py
	$(BLENDER) -b --factory-startup --python blender/scenes.py
	$(BLENDER) -b --factory-startup --python tools/convert.py

tools/shot/shot: tools/shot/shot.c
	$(MAKE) -C tools/shot

shots: clessidra.gba tools/shot/shot
	tests/run.sh

clean:
	rm -rf build clessidra.gba

.PHONY: assets shots clean

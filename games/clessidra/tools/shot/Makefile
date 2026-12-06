# Headless screenshot harness. Needs Homebrew's mgba (libmgba + headers), nothing else.
MGBA ?= $(shell brew --prefix mgba 2>/dev/null || echo /opt/homebrew/opt/mgba)
shot: shot.c
	cc -O2 -o $@ $< -I$(MGBA)/include -L$(MGBA)/lib -lmgba -lz -Wl,-rpath,$(MGBA)/lib

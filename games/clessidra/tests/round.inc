# one round for whoever is on turn: Attack the first target, hit the ring, parry up to three hits.
# Symbols written @name are resolved by tests/run.sh.
Q @dbg_battle != 1
U @cmd_h != -1 1500
w 4
t A
w 6
t A
U @dbg_ring == 1 200
t A
U @dbg_hit == 2 400
t B
U @dbg_hit == 2 40
t B
U @dbg_hit == 2 40
t B
}

"""A Rustmite, the sewer bug: python3 make_mites.py. Four rigid parts with fixed names; the game runs dozens of them as
instanced meshes and animates the legs procedurally (the two tripod sets swing in turns), so there is no armature."""
import math
import bpy
from mathutils import Matrix
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import reset, export, mat, sphere, empty, bmesh, make, G
reset()
BODY = mat('MiteBody', '#c98a5e', 0.8); LEG = mat('MiteLeg', '#7a4a3a', 0.7); EYE = mat('MiteEye', '#101010', 0.3, emit='#fff0b8')
root = empty('Rustmite', (0, 0, 0), {'role': 'mite'})
def parent(o): o.parent = root; return o
parent(sphere('Body', 0.075, (0, 0.075, 0.01), BODY, scale=(1.0, 1.35, 0.95), seg=(12, 8)))
parent(sphere('Head', 0.058, (0, 0.075, -0.09), BODY, scale=(1, 0.95, 0.9), seg=(10, 6)))
def legs(name, picks):
    """Three legs of one tripod set (side, row) -> one mesh."""
    bm = bmesh.new()
    for s, k in picks:
        m = Matrix.Translation((s * 0.085, (k - 1) * 0.055, 0.03)) @ Matrix.Rotation(-s * 0.7, 4, 'Y') @ Matrix.Scale(1, 4) @ Matrix.Diagonal((0.1, 0.024, 0.024, 1.0))
        bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    return parent(make(name, bm, LEG, G(0, 0, 0)))
legs('LegsA', [(-1, 0), (1, 1), (-1, 2)]); legs('LegsB', [(1, 0), (-1, 1), (1, 2)])
bm = bmesh.new()
for s in (-1, 1): bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=6, radius=0.024, matrix=Matrix.Translation((s * 0.03, 0.128, 0.09)) @ Matrix.Diagonal((1.0, 0.7, 1.15, 1.0)))
parent(make('Eyes', bm, EYE, G(0, 0.0, 0.0)))
export('../models/rustmite.glb')

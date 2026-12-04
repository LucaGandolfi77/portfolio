"""A Rustmite, the sewer bug: python3 make_mites.py. Four rigid parts with fixed names; the game runs dozens of them as
instanced meshes and animates the legs procedurally (the two tripod sets swing in turns), so there is no armature."""
import math
import bpy
from mathutils import Matrix
from common import reset, export, mat, sphere, empty, bmesh, make, G
reset()
BODY = mat('MiteBody', '#8a4a22', 0.7); LEG = mat('MiteLeg', '#2a1a14', 0.6); EYE = mat('MiteEye', '#101010', 0.3, emit='#ff4a1a')
root = empty('Rustmite', (0, 0, 0), {'role': 'mite'})
def parent(o): o.parent = root; return o
parent(sphere('Body', 0.07, (0, 0.06, 0.01), BODY, scale=(1.0, 1.55, 0.75), seg=(10, 6)))
parent(sphere('Head', 0.045, (0, 0.06, -0.1), BODY, scale=(1, 0.9, 0.8), seg=(8, 5)))
def legs(name, picks):
    """Three legs of one tripod set (side, row) -> one mesh."""
    bm = bmesh.new()
    for s, k in picks:
        m = Matrix.Translation((s * 0.085, (k - 1) * 0.055, 0.03)) @ Matrix.Rotation(-s * 0.7, 4, 'Y') @ Matrix.Scale(1, 4) @ Matrix.Diagonal((0.13, 0.018, 0.018, 1.0))
        bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    return parent(make(name, bm, LEG, G(0, 0, 0)))
legs('LegsA', [(-1, 0), (1, 1), (-1, 2)]); legs('LegsB', [(1, 0), (-1, 1), (1, 2)])
bm = bmesh.new()
for s in (-1, 1): bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((s * 0.022, 0.11, 0.07)) @ Matrix.Diagonal((0.022, 0.016, 0.022, 1.0)))
parent(make('Eyes', bm, EYE, G(0, 0.0, 0.0)))
export('../models/rustmite.glb')

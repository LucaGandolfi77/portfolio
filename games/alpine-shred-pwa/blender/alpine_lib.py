"""
Shared toolbox for the Alpine Shred asset pipeline (Blender 4.2+ / 5.x).

 - periodic and 3D noise (numpy only)
 - signed distance fields + surface nets: organic high-poly sources
 - Cycles "selected to active" baking, high-poly -> low-poly
 - WebP / GLB export without embedded images (the game loads shared maps)
"""

import os

import bpy
import numpy as np

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
MODELS_DIR = os.path.join(PROJECT_ROOT, "public", "models")
TEXTURES_DIR = os.path.join(PROJECT_ROOT, "public", "textures")
THREADS = int(os.environ.get("ALPINE_THREADS", "12"))


# ───────────────────────────── maths ─────────────────────────────

def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def srgb_to_linear(c):
    c = np.asarray(c, dtype=np.float64)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def linear_to_srgb(c):
    c = np.clip(c, 0.0, 1.0)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)


def _hash_grad(ix, iy, iz, seed):
    h = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + seed * 974634777) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    h = h ^ (h >> 16)
    a = (h & 0xFFFF) / 65535.0 * 2 * np.pi
    z = ((h >> 16) & 0xFFFF) / 32767.5 - 1.0
    r = np.sqrt(np.maximum(0, 1 - z * z))
    return r * np.cos(a), r * np.sin(a), z


def noise3(p, freq=1.0, seed=0):
    """Perlin gradient noise, about [-1, 1]. p: (..., 3)."""
    q = np.asarray(p, dtype=np.float64) * freq
    i = np.floor(q).astype(np.int64)
    f = q - i
    u = f * f * f * (f * (f * 6 - 15) + 10)
    out = 0.0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                gx, gy, gz = _hash_grad(i[..., 0] + dx, i[..., 1] + dy, i[..., 2] + dz, seed)
                d = gx * (f[..., 0] - dx) + gy * (f[..., 1] - dy) + gz * (f[..., 2] - dz)
                w = (
                    (u[..., 0] if dx else 1 - u[..., 0])
                    * (u[..., 1] if dy else 1 - u[..., 1])
                    * (u[..., 2] if dz else 1 - u[..., 2])
                )
                out = out + d * w
    return out * 1.5


def fbm3(p, freq=1.0, octaves=4, seed=0, gain=0.5):
    total, amp = 0.0, 1.0
    for o in range(octaves):
        total = total + amp * noise3(p, freq * 2 ** o, seed + o * 17)
        amp *= gain
    return total


def periodic_noise(size, low, high, slope, seed, aspect=1.0):
    """Tileable noise: white noise filtered in frequency space (cycles per tile)."""
    rng = np.random.default_rng(seed)
    spec = np.fft.fft2(rng.standard_normal((size, size)))
    fy = np.fft.fftfreq(size) * size
    fx = np.fft.fftfreq(size) * size * aspect
    r = np.hypot(fx[None, :], fy[:, None])
    r[0, 0] = 1.0
    band = smoothstep(low * 0.6, low, r) * (1 - smoothstep(high, high * 1.5, r)) * r ** (-slope)
    band[0, 0] = 0
    out = np.real(np.fft.ifft2(spec * band))
    return out / (np.std(out) + 1e-9)


def height_to_normal(height, strength):
    """Tangent normal (x right, y up in image space) from a tileable height map."""
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.5 * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.5 * strength
    n = np.stack([-dx, -dy, np.ones_like(dx)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


# ───────────────────── signed distance fields ─────────────────────

def sd_ellipsoid(p, c, r):
    q = (p - np.array(c)) / np.array(r)
    k0 = np.linalg.norm(q, axis=-1)
    k1 = np.linalg.norm(q / np.array(r), axis=-1)
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)


def sd_capsule(p, a, b, ra, rb=None):
    rb = ra if rb is None else rb
    a, b = np.array(a, float), np.array(b, float)
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - (a + t[..., None] * ab), axis=-1) - lerp(ra, rb, t)


def sd_box(p, c, half, radius):
    q = np.abs(p - np.array(c)) - (np.array(half) - radius)
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(np.max(q, -1), 0) - radius


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return lerp(b, a, h) - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def surface_nets(fn, lo, hi, voxel):
    """Mesh the zero level of fn(points) on a regular grid. Returns verts, quads."""
    lo, hi = np.array(lo, float), np.array(hi, float)
    n = np.ceil((hi - lo) / voxel).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * voxel for i in range(3)]
    f = np.empty(tuple(n))
    for i in range(0, n[0], 16):
        g = np.stack(np.meshgrid(ax[0][i:i + 16], ax[1], ax[2], indexing="ij"), -1)
        f[i:i + 16] = fn(g)
    f = np.where(f == 0, 1e-9, f)
    c = [slice(None, -1), slice(1, None)]
    acc = np.zeros(tuple(n - 1) + (3,))
    cnt = np.zeros(tuple(n - 1))
    for axis in range(3):
        o1, o2 = [a for a in range(3) if a != axis]
        for s1 in (0, 1):
            for s2 in (0, 1):
                ia, ib = [None] * 3, [None] * 3
                ia[axis], ib[axis] = c[0], c[1]
                ia[o1] = ib[o1] = c[s1]
                ia[o2] = ib[o2] = c[s2]
                fa, fb = f[tuple(ia)], f[tuple(ib)]
                cross = (fa < 0) != (fb < 0)
                with np.errstate(divide="ignore", invalid="ignore"):
                    t = np.where(cross, fa / (fa - fb), 0)
                acc[..., axis] += np.where(cross, t, 0)
                acc[..., o1] += cross * s1
                acc[..., o2] += cross * s2
                cnt += cross
    act = cnt > 0
    idx = np.full(act.shape, -1, dtype=np.int64)
    idx[act] = np.arange(act.sum())
    cell = np.stack(np.nonzero(act), -1)
    verts = lo + (cell + acc[act] / cnt[act][:, None]) * voxel
    quads = []
    for axis in range(3):
        o1, o2 = (axis + 1) % 3, (axis + 2) % 3
        ia, ib = [slice(None)] * 3, [slice(None)] * 3
        ia[axis], ib[axis] = c[0], c[1]
        a, b = f[tuple(ia)], f[tuple(ib)]
        e = np.stack(np.nonzero((a < 0) != (b < 0)), -1)
        ok = (e[:, o1] > 0) & (e[:, o2] > 0) & (e[:, o1] < n[o1] - 1) & (e[:, o2] < n[o2] - 1)
        e = e[ok]
        inside = a[tuple(e.T)] < 0

        def cell_at(d1, d2):
            k = e.copy()
            k[:, o1] += d1
            k[:, o2] += d2
            return idx[tuple(k.T)]

        q = np.stack([cell_at(-1, -1), cell_at(0, -1), cell_at(0, 0), cell_at(-1, 0)], -1)
        q[~inside] = q[~inside][:, ::-1]
        quads.append(q)
    return verts, np.concatenate(quads)


# ───────────────────────────── meshes ─────────────────────────────

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.render.threads_mode = "FIXED"
    scene.render.threads = THREADS
    if scene.world is None:
        scene.world = bpy.data.worlds.new("World")


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def mesh_object(name, verts, faces, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(np.asarray(verts, float).tolist(), [], [list(map(int, f)) for f in faces])
    mesh.validate()
    mesh.polygons.foreach_set("use_smooth", [smooth] * len(mesh.polygons))
    mesh.update()
    return link(bpy.data.objects.new(name, mesh))


def get_co(obj):
    a = np.empty(len(obj.data.vertices) * 3)
    obj.data.vertices.foreach_get("co", a)
    return a.reshape(-1, 3)


def set_co(obj, co):
    obj.data.vertices.foreach_set("co", np.asarray(co, float).ravel())
    obj.data.update()


def get_normals(obj):
    a = np.empty(len(obj.data.vertices) * 3)
    obj.data.vertex_normals.foreach_get("vector", a)
    return a.reshape(-1, 3)


def set_attr(obj, name, rgb):
    """Per-vertex float colour, used as an emission source while baking."""
    rgb = np.broadcast_to(np.asarray(rgb, float), (len(obj.data.vertices), 3))
    at = obj.data.attributes.get(name) or obj.data.attributes.new(name, "FLOAT_COLOR", "POINT")
    at.data.foreach_set("color", np.concatenate([rgb, np.ones((len(rgb), 1))], 1).ravel())


def set_uv(obj, uv_per_vertex=None, uv_per_loop=None):
    layer = obj.data.uv_layers.get("UVMap") or obj.data.uv_layers.new(name="UVMap")
    if uv_per_loop is None:
        li = np.empty(len(obj.data.loops), dtype=np.int64)
        obj.data.loops.foreach_get("vertex_index", li)
        uv_per_loop = np.asarray(uv_per_vertex)[li]
    layer.data.foreach_set("uv", np.asarray(uv_per_loop, float).ravel())


def select_only(objs, active=None):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]


def apply_modifier(obj, kind, **props):
    select_only([obj])
    m = obj.modifiers.new("m", kind)
    for k, v in props.items():
        setattr(m, k, v)
    bpy.ops.object.modifier_apply(modifier=m.name)


def decimate_to(obj, tris):
    obj.data.calc_loop_triangles()
    have = len(obj.data.loop_triangles)
    if have > tris:
        apply_modifier(obj, "DECIMATE", ratio=tris / have)
    apply_modifier(obj, "TRIANGULATE")
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))


def join(objs, name):
    select_only(objs)
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = name
    return o


def smart_uv(obj, angle=1.15, margin=0.006):
    select_only([obj])
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=angle, island_margin=margin, area_weight=0.3)
    bpy.ops.object.mode_set(mode="OBJECT")


def tri_count(objs):
    n = 0
    for o in objs:
        if o.type == "MESH":
            o.data.calc_loop_triangles()
            n += len(o.data.loop_triangles)
    return n


# ───────────────────────────── baking ─────────────────────────────

def emission_material(attr):
    name = f"EMIT_{attr}"
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    a = nt.nodes.new("ShaderNodeAttribute")
    a.attribute_name = attr
    e = nt.nodes.new("ShaderNodeEmission")
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(a.outputs["Color"], e.inputs["Color"])
    nt.links.new(e.outputs[0], o.inputs["Surface"])
    return m


def bake(low, highs, width, height, kind, attr=None, extrusion=0.03, samples=8, margin=12, ao_distance=None):
    """Bake one map from the high-poly objects to `low`. Returns (H, W, 4), row 0 = v 0."""
    img = bpy.data.images.new("bake", width, height, alpha=True, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    img.generated_color = (0, 0, 0, 0)
    mat = bpy.data.materials.new("BAKE_TARGET")
    mat.use_nodes = True
    node = mat.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = img
    mat.node_tree.nodes.active = node
    low.data.materials.clear()
    low.data.materials.append(mat)
    for h in highs:
        h.data.materials.clear()
        h.data.materials.append(emission_material(attr or "albedo"))
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    if ao_distance:
        scene.world.light_settings.distance = ao_distance
    self_bake = len(highs) == 0
    select_only([low] + list(highs), low)
    bpy.ops.object.bake(
        type=kind,
        use_selected_to_active=not self_bake,
        cage_extrusion=extrusion,
        max_ray_distance=extrusion * 2.5,
        margin=margin,
        margin_type="EXTEND",
        use_clear=True,
        normal_space="TANGENT",
        target="IMAGE_TEXTURES",
    )
    px = np.empty(width * height * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    low.data.materials.clear()
    bpy.data.materials.remove(mat)
    return px.reshape(height, width, 4).astype(np.float64)


def save_texture(name, rgb, alpha=None, quality=90, srgb=False):
    """rgb: (H, W, 3) in 0..1, row 0 = bottom (Blender / UV convention)."""
    h, w = rgb.shape[:2]
    data = np.ones((h, w, 4), dtype=np.float32)
    data[..., :3] = linear_to_srgb(rgb) if srgb else np.clip(rgb, 0, 1)
    if alpha is not None:
        data[..., 3] = np.clip(alpha, 0, 1)
    img = bpy.data.images.new("out", w, h, alpha=alpha is not None, float_buffer=False)
    img.colorspace_settings.name = "Non-Color"
    img.alpha_mode = "CHANNEL_PACKED"
    img.pixels.foreach_set(data.ravel())
    path = os.path.join(TEXTURES_DIR, name + ".webp")
    img.filepath_raw = path
    img.file_format = "WEBP"
    img.save(quality=quality)
    bpy.data.images.remove(img)
    print(f"[TEXTURE] {name}.webp {w}x{h} {os.path.getsize(path) / 1024:.0f} KB")


def named_material(name):
    return bpy.data.materials.get(name) or bpy.data.materials.new(name)


def set_material(obj, name):
    obj.data.materials.clear()
    obj.data.materials.append(named_material(name))


def set_vertex_color(obj, rgb):
    """COLOR_0 in the GLB."""
    for a in list(obj.data.color_attributes):
        obj.data.color_attributes.remove(a)
    rgb = np.broadcast_to(np.asarray(rgb, float), (len(obj.data.vertices), 3))
    at = obj.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    at.data.foreach_set("color", np.concatenate([rgb, np.ones((len(rgb), 1))], 1).ravel())
    obj.data.color_attributes.active_color = at


def drop_bake_attrs(obj):
    for a in ("albedo", "orm", "mask"):
        at = obj.data.attributes.get(a)
        if at:
            obj.data.attributes.remove(at)


def export_glb(filename, objects, animations=False):
    """Geometry only: materials are names, the game binds the shared maps."""
    select_only(objects)
    path = os.path.join(MODELS_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="NONE",
        export_vertex_color="ACTIVE",
        export_skins=True,
        export_animations=animations,
        export_animation_mode="NLA_TRACKS",
        export_force_sampling=False,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_draco_color_quantization=8,
    )
    print(f"[EXPORT] {filename} tris={tri_count(objects)} {os.path.getsize(path) / 1024:.1f} KB")

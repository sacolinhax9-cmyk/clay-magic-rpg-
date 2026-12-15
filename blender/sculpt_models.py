"""
Clay Magic — Os Moldados (High-Detail Clay Sculpt Pipeline)
Blender 5.2 procedural clay sculpting & GLB export pipeline.

Upgraded v2 sculpts with finer voxel resolution, sharper silhouettes, sculpted
armor/garment folds, floating arcane shards, carved Secura cracks, cavity AO,
and game-ready decimation for 60fps WebGL1.
"""

import os
import math
import bpy
import bmesh
from mathutils import Vector, Euler

ROOT = "/home/danzx/.gemini/antigravity/scratch/clay-magic-rpg"
ASSETS_DIR = os.path.join(ROOT, "assets")
BLENDER_DIR = os.path.join(ROOT, "blender")
os.makedirs(ASSETS_DIR, exist_ok=True)
os.makedirs(BLENDER_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for col in (bpy.data.meshes, bpy.data.materials, bpy.data.textures, bpy.data.cameras, bpy.data.lights):
        for block in list(col):
            if block.users == 0:
                col.remove(block)


def make_blob(bm, loc, scale=(1, 1, 1), rot=(0, 0, 0), segs=20, rings=14, kind="sphere"):
    if kind == "sphere":
        ret = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
        verts = ret["verts"]
    elif kind == "ico":
        ret = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        verts = ret["verts"]
    elif kind == "cone":
        ret = bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=segs,
            radius1=1.0, radius2=0.14, depth=2.0
        )
        verts = ret["verts"]
    elif kind == "cyl":
        ret = bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=segs,
            radius1=1.0, radius2=1.0, depth=2.0
        )
        verts = ret["verts"]
    elif kind == "crystal":
        ret = bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=True, segments=6,
            radius1=1.0, radius2=0.04, depth=2.3
        )
        verts = ret["verts"]
    else:
        ret = bmesh.ops.create_cube(bm, size=1.6)
        verts = ret["verts"]

    mat = Euler(rot, 'XYZ').to_matrix().to_4x4()
    sx, sy, sz = scale
    lx, ly, lz = loc
    for v in verts:
        p = mat @ Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
        v.co = p + Vector((lx, ly, lz))
    return verts


def make_limb(bm, a, b, r1, r2, segs=14):
    va = Vector(a)
    vb = Vector(b)
    diff = vb - va
    length = diff.length
    if length < 1e-4:
        return
    mid = (va + vb) * 0.5
    z_axis = diff.normalized()
    up = Vector((0, 0, 1)) if abs(z_axis.z) < 0.95 else Vector((1, 0, 0))
    x_axis = up.cross(z_axis).normalized()
    y_axis = z_axis.cross(x_axis).normalized()

    ret = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs,
        radius1=r1, radius2=r2, depth=length
    )
    for v in ret["verts"]:
        local = v.co
        v.co = mid + x_axis * local.x + y_axis * local.y + z_axis * local.z
    make_blob(bm, a, (r1, r1, r1), segs=12, rings=8)
    make_blob(bm, b, (r2, r2, r2), segs=12, rings=8)


def create_clay_object(name, build_fn, voxel_size=0.019, clay_disp=0.015, crack_disp=0.0,
                       target_tris=6400, target_height=1.0, paint_fn=None):
    bm = bmesh.new()
    build_fn(bm)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    # 1. Fine Voxel Remesh for crisp sculpted clay detail
    remesh = obj.modifiers.new(name="ClayRemesh", type='REMESH')
    remesh.mode = 'VOXEL'
    remesh.voxel_size = voxel_size
    remesh.adaptivity = 0.0
    remesh.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=remesh.name)

    # 2. Organic clay smoothing
    smooth = obj.modifiers.new(name="ClaySmooth", type='SMOOTH')
    smooth.factor = 0.52
    smooth.iterations = 3
    bpy.ops.object.modifier_apply(modifier=smooth.name)

    # 3. Hand-sculpted thumbprint clay displacement
    if clay_disp > 0:
        tex_clay = bpy.data.textures.new(f"{name}_ClayNoise", type='CLOUDS')
        tex_clay.noise_scale = 0.30
        tex_clay.noise_depth = 3
        disp = obj.modifiers.new(name="ClayThumbprints", type='DISPLACE')
        disp.texture = tex_clay
        disp.texture_coords = 'LOCAL'
        disp.strength = clay_disp
        disp.mid_level = 0.5
        bpy.ops.object.modifier_apply(modifier=disp.name)

    # 4. Dry-plague crack carving ("A Secura")
    if crack_disp > 0:
        tex_crack = bpy.data.textures.new(f"{name}_Cracks", type='VORONOI')
        tex_crack.noise_scale = 0.20
        tex_crack.distance_metric = 'DISTANCE_SQUARED'
        disp2 = obj.modifiers.new(name="DryCracks", type='DISPLACE')
        disp2.texture = tex_crack
        disp2.texture_coords = 'LOCAL'
        disp2.strength = -crack_disp
        disp2.mid_level = 0.25
        bpy.ops.object.modifier_apply(modifier=disp2.name)

    # 5. Game-ready decimation
    est_tris = len(obj.data.polygons) * 2
    if est_tris > target_tris:
        dec = obj.modifiers.new(name="GameRetopo", type='DECIMATE')
        dec.decimate_type = 'COLLAPSE'
        dec.ratio = max(0.04, min(1.0, target_tris / float(est_tris)))
        dec.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=dec.name)

    tri_mod = obj.modifiers.new(name="Triangulate", type='TRIANGULATE')
    bpy.ops.object.modifier_apply(modifier=tri_mod.name)

    # Normalize bounds: feet on Z=0, centered X/Y, height = target_height
    verts = obj.data.vertices
    min_x = min(v.co.x for v in verts)
    max_x = max(v.co.x for v in verts)
    min_y = min(v.co.y for v in verts)
    max_y = max(v.co.y for v in verts)
    min_z = min(v.co.z for v in verts)
    max_z = max(v.co.z for v in verts)
    cx = (min_x + max_x) * 0.5
    cy = (min_y + max_y) * 0.5
    h = max(1e-4, max_z - min_z)
    sc = target_height / h

    for v in verts:
        v.co.x = (v.co.x - cx) * sc
        v.co.y = (v.co.y - cy) * sc
        v.co.z = (v.co.z - min_z) * sc
    obj.data.update()

    for poly in obj.data.polygons:
        poly.use_smooth = True

    paint_clay_vertex_colors(obj, paint_fn, target_height)

    mat = bpy.data.materials.new(name=f"{name}_ClayMat")
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.72
    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"
    nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    obj.data.materials.append(mat)

    print(f"[Sculpted HQ] {name}: verts={len(obj.data.vertices)}, tris={len(obj.data.polygons)}")
    return obj


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def lerp_rgb(a, b, t):
    t = clamp(t)
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)


def srgb_to_linear(c):
    return tuple((v ** 2.2) for v in c)


def paint_clay_vertex_colors(obj, paint_fn, height):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    bm.normal_update()

    cavities = []
    for v in bm.verts:
        if not v.link_edges:
            cavities.append(0.0)
            continue
        avg = Vector((0, 0, 0))
        for e in v.link_edges:
            avg += e.other_vert(v).co
        avg /= len(v.link_edges)
        cavities.append((v.co - avg).dot(v.normal))

    max_abs = max((abs(c) for c in cavities), default=1e-4) or 1e-4
    norm_cav = [clamp(c / (max_abs * 0.30), -1.0, 1.0) for c in cavities]

    mesh = obj.data
    bm.free()

    if "Col" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["Col"])
    col_attr = mesh.color_attributes.new(name="Col", type='FLOAT_COLOR', domain='POINT')

    for i, v in enumerate(mesh.vertices):
        p = v.co
        n = v.normal
        cav = norm_cav[i]
        ny = clamp(p.z / max(1e-4, height), 0.0, 1.0)
        rgb = paint_fn(p, n, ny, cav) if paint_fn else (0.72, 0.56, 0.44)
        ao = 1.0 + cav * 0.22
        ao *= (0.84 + 0.18 * ny)
        rgb = tuple(clamp(c * ao, 0.0, 1.0) for c in rgb)
        lin = srgb_to_linear(rgb)
        col_attr.data[i].color = (lin[0], lin[1], lin[2], 1.0)

    mesh.update()


# =============================================================================
# 1. MOLDADO ERRANTE (HQ — Hunched Cracked Clay Beast with Claws & Dorsal Spines)
# =============================================================================
def build_moldado_errante(bm):
    # Grounded heavy feet & bent legs
    make_blob(bm, (-0.19, -0.02, 0.06), (0.12, 0.16, 0.08))
    make_blob(bm, (0.19, -0.02, 0.06), (0.12, 0.16, 0.08))
    make_limb(bm, (-0.18, 0.03, 0.08), (-0.16, 0.06, 0.34), 0.10, 0.12)
    make_limb(bm, (0.18, 0.03, 0.08), (0.16, 0.06, 0.34), 0.10, 0.12)
    # Muscular hunched clay torso + rib plates
    make_blob(bm, (0.0, 0.04, 0.47), (0.27, 0.24, 0.24), rot=(0.24, 0, 0))
    make_blob(bm, (0.0, -0.05, 0.67), (0.33, 0.26, 0.23), rot=(0.38, 0, 0))
    # Cracked clay shoulder armor plates
    make_blob(bm, (-0.31, -0.02, 0.72), (0.16, 0.18, 0.14), rot=(0.2, -0.45, 0))
    make_blob(bm, (0.31, -0.02, 0.72), (0.16, 0.18, 0.14), rot=(0.2, 0.45, 0))
    # Sharp jagged clay back spines
    make_blob(bm, (0.0, 0.19, 0.84), (0.09, 0.11, 0.22), rot=(-0.55, 0, 0), kind="cone")
    make_blob(bm, (0.0, 0.24, 0.64), (0.08, 0.09, 0.17), rot=(-0.75, 0, 0), kind="cone")
    make_blob(bm, (-0.17, 0.15, 0.77), (0.08, 0.09, 0.18), rot=(-0.45, -0.4, 0), kind="cone")
    make_blob(bm, (0.17, 0.15, 0.77), (0.08, 0.09, 0.18), rot=(-0.45, 0.4, 0), kind="cone")
    # Ferocious forward head + heavy clay jaw + brow horns
    make_blob(bm, (0.0, -0.24, 0.76), (0.19, 0.19, 0.16))
    make_blob(bm, (0.0, -0.35, 0.82), (0.18, 0.09, 0.06), rot=(0.22, 0, 0))
    make_blob(bm, (0.0, -0.33, 0.67), (0.14, 0.11, 0.07), rot=(-0.15, 0, 0))
    make_blob(bm, (-0.13, -0.26, 0.89), (0.05, 0.05, 0.12), rot=(0.35, -0.35, 0), kind="cone")
    make_blob(bm, (0.13, -0.26, 0.89), (0.05, 0.05, 0.12), rot=(0.35, 0.35, 0), kind="cone")
    # Giant gorilla-like arms + sculpted knuckles/claws
    for s in (-1, 1):
        make_limb(bm, (s * 0.30, -0.02, 0.67), (s * 0.40, -0.15, 0.45), 0.11, 0.13)
        make_limb(bm, (s * 0.40, -0.15, 0.45), (s * 0.42, -0.25, 0.30), 0.13, 0.16)
        make_blob(bm, (s * 0.43, -0.27, 0.27), (0.15, 0.17, 0.14))
        # Clay claw fingers
        for f in (-0.06, 0.0, 0.06):
            make_blob(bm, (s * 0.43 + f, -0.38, 0.20), (0.035, 0.05, 0.09), rot=(0.45, 0, 0), kind="cone")


def paint_moldado_errante(p, n, ny, cav):
    dark_clay = (0.31, 0.22, 0.19)
    dry_ochre = (0.56, 0.41, 0.31)
    ember = (1.0, 0.46, 0.18)
    col = lerp_rgb(dark_clay, dry_ochre, clamp(ny * 0.65 + cav * 0.45))
    # Glowing fierce eyes under brow ridge
    if p.y < -0.26 and 0.66 < ny < 0.78 and 0.04 < abs(p.x) < 0.13:
        return (1.0, 0.62, 0.20)
    # Dark jaw seam
    if p.y < -0.30 and 0.58 < ny < 0.65 and abs(p.x) < 0.11:
        return (0.14, 0.08, 0.07)
    # Glowing Secura chest & back cracks
    if cav < -0.44 and ny > 0.25:
        col = lerp_rgb(col, ember, clamp((-cav - 0.44) * 1.7))
    # Darkened burnt-clay fists & spines
    if (abs(p.x) > 0.32 and ny < 0.44) or (p.y > 0.12 and ny > 0.64):
        col = lerp_rgb(col, (0.24, 0.15, 0.14), 0.55)
    return col


# =============================================================================
# 2. MAGO RACHADO (HQ — Layered Robes, Crooked Hat with Band, Floating Shards, Crystal Staff)
# =============================================================================
def build_mago_rachado(bm):
    # Layered bell cloak with sculpted clay drapery folds
    make_blob(bm, (0.0, 0.0, 0.20), (0.27, 0.25, 0.24), kind="cone")
    make_blob(bm, (0.0, 0.0, 0.46), (0.20, 0.19, 0.26), kind="cyl")
    for i in range(8):
        ang = i * math.tau / 8
        make_limb(bm, (math.cos(ang) * 0.22, math.sin(ang) * 0.20, 0.07),
                  (math.cos(ang) * 0.16, math.sin(ang) * 0.15, 0.48), 0.075, 0.05)
    # Waist sash & layered mantle cape
    make_blob(bm, (0.0, 0.0, 0.48), (0.22, 0.21, 0.065))
    make_blob(bm, (0.0, 0.02, 0.63), (0.27, 0.20, 0.12))
    # Hooded head & shadowed face
    make_blob(bm, (0.0, -0.02, 0.76), (0.15, 0.15, 0.14))
    # Wide crinkled witch/mage hat brim + ribbon band + bent tip
    make_blob(bm, (0.0, 0.0, 0.83), (0.29, 0.28, 0.048), rot=(0.06, -0.05, 0))
    make_blob(bm, (0.0, 0.0, 0.88), (0.17, 0.17, 0.048))
    make_limb(bm, (0.0, 0.0, 0.87), (0.05, 0.07, 1.07), 0.15, 0.065)
    make_limb(bm, (0.05, 0.07, 1.07), (0.15, 0.15, 1.18), 0.065, 0.018)
    # Wide draped sleeves + casting hand
    make_limb(bm, (-0.21, 0.0, 0.61), (-0.28, -0.14, 0.44), 0.085, 0.095)
    make_limb(bm, (0.21, 0.0, 0.61), (0.31, -0.18, 0.56), 0.085, 0.085)
    # Twisted clay staff + prongs + glowing crystal
    make_limb(bm, (0.33, -0.20, 0.05), (0.31, -0.18, 0.52), 0.032, 0.036)
    make_limb(bm, (0.31, -0.18, 0.52), (0.34, -0.22, 0.90), 0.036, 0.044)
    make_blob(bm, (0.34, -0.22, 0.99), (0.095, 0.095, 0.14), kind="crystal")
    # Floating arcane shoulder shards attached near back
    make_blob(bm, (-0.28, 0.14, 0.78), (0.055, 0.055, 0.11), rot=(0.2, -0.35, 0), kind="crystal")
    make_blob(bm, (0.26, 0.16, 0.80), (0.05, 0.05, 0.10), rot=(-0.2, 0.35, 0), kind="crystal")


def paint_mago_rachado(p, n, ny, cav):
    robe_deep = (0.22, 0.16, 0.33)
    robe_violet = (0.44, 0.29, 0.58)
    gold_trim = (0.90, 0.72, 0.36)
    arcane_glow = (0.88, 0.54, 1.0)
    col = lerp_rgb(robe_deep, robe_violet, clamp(ny * 0.9))
    # Waist sash & hat band gold trim
    if (0.38 < ny < 0.44) or (0.72 < ny < 0.765 and math.hypot(p.x, p.y) < 0.19):
        col = gold_trim
    # Floating back crystals
    if p.y > 0.09 and abs(p.x) > 0.19 and ny > 0.62:
        return arcane_glow
    # Staff wood + glowing crystal head
    if p.x > 0.23 and p.y < -0.09:
        if ny > 0.75:
            return (0.95, 0.65, 1.0)
        return (0.36, 0.23, 0.16)
    # Shadowed hood face + bright violet glowing eyes
    if 0.58 < ny < 0.70 and p.y < -0.06:
        if 0.025 < abs(p.x) < 0.088 and 0.625 < ny < 0.675:
            return (0.98, 0.62, 1.0)
        return (0.12, 0.08, 0.18)
    # Glowing cracks in robes
    if cav < -0.45 and ny < 0.68:
        col = lerp_rgb(col, arcane_glow, clamp((-cav - 0.45) * 1.5))
    return col


# =============================================================================
# 3. GOLEM DE TERRACOTA (HQ — Boss Fortress with Armor Plates, Furnace Core & Kiln Crown)
# =============================================================================
def build_golem_terracota(bm):
    # Massive pillar feet & knee armor
    for s in (-1, 1):
        make_blob(bm, (s * 0.26, -0.03, 0.07), (0.16, 0.20, 0.09))
        make_limb(bm, (s * 0.25, 0.0, 0.08), (s * 0.23, 0.0, 0.39), 0.14, 0.17)
        make_blob(bm, (s * 0.24, -0.11, 0.26), (0.11, 0.08, 0.10))  # knee plate
    # Waist belt & massive kiln chest
    make_blob(bm, (0.0, 0.0, 0.44), (0.36, 0.27, 0.17))
    make_blob(bm, (0.0, -0.02, 0.71), (0.50, 0.35, 0.31))
    # Terracotta pectoral armor slabs framing the molten furnace core
    make_blob(bm, (-0.23, -0.26, 0.74), (0.17, 0.11, 0.18), rot=(0, -0.18, 0.2))
    make_blob(bm, (0.23, -0.26, 0.74), (0.17, 0.11, 0.18), rot=(0, 0.18, -0.2))
    make_blob(bm, (0.0, -0.24, 0.56), (0.22, 0.10, 0.09))
    # Layered shoulder fortress pauldrons + kiln chimneys on back
    for s in (-1, 1):
        make_blob(bm, (s * 0.50, 0.0, 0.83), (0.25, 0.27, 0.21), rot=(0, s * 0.38, 0))
        make_blob(bm, (s * 0.48, 0.0, 0.96), (0.17, 0.19, 0.12), rot=(0, s * 0.3, 0))
        make_limb(bm, (s * 0.22, 0.22, 0.84), (s * 0.26, 0.26, 1.12), 0.085, 0.075)
    # Armored kiln-head + horned crown
    make_blob(bm, (0.0, -0.11, 0.99), (0.22, 0.22, 0.18))
    make_blob(bm, (0.0, -0.23, 1.05), (0.20, 0.09, 0.06))  # brow visor
    make_blob(bm, (-0.18, -0.07, 1.17), (0.07, 0.07, 0.17), rot=(0.15, -0.38, 0), kind="cone")
    make_blob(bm, (0.18, -0.07, 1.17), (0.07, 0.07, 0.17), rot=(0.15, 0.38, 0), kind="cone")
    make_blob(bm, (0.0, -0.05, 1.20), (0.085, 0.085, 0.16), kind="cone")
    # Giant boulder arms, forearm bracers & sculpted fists
    for s in (-1, 1):
        make_limb(bm, (s * 0.54, -0.02, 0.75), (s * 0.60, -0.12, 0.46), 0.15, 0.18)
        make_blob(bm, (s * 0.61, -0.15, 0.42), (0.20, 0.21, 0.16))  # bracer
        make_blob(bm, (s * 0.61, -0.20, 0.24), (0.23, 0.24, 0.20))  # giant fist
        for k in (-0.08, 0.0, 0.08):
            make_blob(bm, (s * 0.61 + k, -0.36, 0.22), (0.055, 0.06, 0.07))  # knuckles


def paint_golem_terracota(p, n, ny, cav):
    terracotta = (0.74, 0.32, 0.19)
    kiln_dark = (0.42, 0.17, 0.12)
    gold_plate = (0.88, 0.54, 0.30)
    ember = (1.0, 0.72, 0.22)
    col = lerp_rgb(kiln_dark, terracotta, clamp(ny * 0.65 + 0.32))
    if cav > 0.18:
        col = lerp_rgb(col, gold_plate, clamp(cav * 0.55))
    # Glowing molten furnace core in chest center
    chest_d = math.hypot(p.x, (p.z - 0.58) * 1.15)
    if p.y < -0.18 and chest_d < 0.15:
        t = clamp(1.0 - chest_d / 0.15)
        return lerp_rgb((0.98, 0.42, 0.12), (1.0, 0.92, 0.46), t)
    # Visor slit glowing eyes
    if p.y < -0.18 and 0.76 < ny < 0.84 and abs(p.x) < 0.13:
        return (1.0, 0.86, 0.32)
    # Chimney glowing tips
    if p.y > 0.14 and ny > 0.88:
        return (1.0, 0.55, 0.18)
    # Deep cracks glow molten amber
    if cav < -0.42:
        col = lerp_rgb(col, ember, clamp((-cav - 0.42) * 1.45))
    return col


# =============================================================================
# 4. ANCIÃO MOLDADO (HQ — Friendly Wise Clay Artisan with Detailed Beard & Lantern Staff)
# =============================================================================
def build_anciao_moldado(bm):
    # Grounded wide sage bell robe with subtle vertical folds
    make_blob(bm, (0.0, 0.0, 0.13), (0.31, 0.29, 0.15), kind="cyl")
    make_blob(bm, (0.0, 0.0, 0.36), (0.27, 0.25, 0.25))
    make_blob(bm, (0.0, 0.0, 0.56), (0.24, 0.22, 0.19))
    # Belt + small clay pouch
    make_blob(bm, (0.0, 0.0, 0.44), (0.28, 0.26, 0.055))
    make_blob(bm, (-0.24, -0.10, 0.40), (0.08, 0.08, 0.09))
    # Warm golden shoulder shawl
    make_blob(bm, (0.0, 0.02, 0.67), (0.30, 0.24, 0.12))
    # Friendly round head + nose + thick eyebrows
    make_blob(bm, (0.0, -0.02, 0.79), (0.18, 0.17, 0.17))
    make_blob(bm, (0.0, -0.19, 0.77), (0.045, 0.045, 0.04))  # cute clay nose
    make_blob(bm, (-0.07, -0.17, 0.82), (0.055, 0.03, 0.025), rot=(0, 0, -0.15))
    make_blob(bm, (0.07, -0.17, 0.82), (0.055, 0.03, 0.025), rot=(0, 0, 0.15))
    # Layered flowing clay beard curls
    make_blob(bm, (0.0, -0.16, 0.65), (0.16, 0.11, 0.16))
    make_blob(bm, (-0.08, -0.17, 0.58), (0.08, 0.08, 0.12))
    make_blob(bm, (0.08, -0.17, 0.58), (0.08, 0.08, 0.12))
    make_blob(bm, (0.0, -0.19, 0.50), (0.10, 0.08, 0.12))
    make_blob(bm, (-0.09, -0.17, 0.73), (0.075, 0.055, 0.05))
    make_blob(bm, (0.09, -0.17, 0.73), (0.075, 0.055, 0.05))
    # Wide artisan clay hat + ribbon
    make_blob(bm, (0.0, 0.01, 0.89), (0.33, 0.31, 0.058))
    make_blob(bm, (0.0, 0.02, 0.93), (0.21, 0.21, 0.045))
    make_blob(bm, (0.0, 0.03, 0.98), (0.19, 0.19, 0.14))
    # Arms + carved lantern staff
    make_limb(bm, (-0.24, 0.0, 0.61), (-0.22, -0.14, 0.45), 0.08, 0.075)
    make_limb(bm, (0.24, 0.0, 0.61), (0.29, -0.15, 0.53), 0.08, 0.075)
    make_limb(bm, (0.32, -0.17, 0.04), (0.32, -0.17, 0.94), 0.035, 0.04)
    make_blob(bm, (0.32, -0.17, 0.99), (0.095, 0.095, 0.095))


def paint_anciao_moldado(p, n, ny, cav):
    robe_sage = (0.36, 0.55, 0.45)
    shawl_gold = (0.85, 0.67, 0.35)
    beard_cream = (0.95, 0.91, 0.84)
    clay_skin = (0.86, 0.69, 0.54)
    hat_ochre = (0.68, 0.46, 0.28)
    col = lerp_rgb((0.26, 0.40, 0.34), robe_sage, clamp(ny * 1.4))
    if 0.37 < ny < 0.44:
        col = (0.50, 0.34, 0.22)  # belt
    if 0.56 < ny < 0.70:
        col = shawl_gold
    if p.y < -0.09 and 0.38 < ny < 0.75 and abs(p.x) < 0.17:
        col = beard_cream
    if 0.70 <= ny < 0.85 and p.y < -0.05:
        col = clay_skin
        if 0.04 < abs(p.x) < 0.10 and 0.75 < ny < 0.80 and p.y < -0.13:
            return (0.16, 0.14, 0.13)
        if 0.79 < ny < 0.83 and abs(p.x) < 0.12 and p.y < -0.13:
            return beard_cream
    if ny >= 0.83:
        col = lerp_rgb(hat_ochre, (0.82, 0.61, 0.38), clamp((ny - 0.83) * 4.0))
        if 0.87 < ny < 0.91 and math.hypot(p.x, p.y) < 0.22:
            col = (0.34, 0.52, 0.44)
    if p.x > 0.24 and p.y < -0.08:
        if ny > 0.85:
            return (1.0, 0.90, 0.52)
        return (0.48, 0.33, 0.21)
    return col


# =============================================================================
# 5. MESA DE ESCULTURA & 6. FRAGMENTO ARCANO
# =============================================================================
def build_mesa_escultura(bm):
    make_blob(bm, (0.0, 0.0, 0.12), (0.95, 0.95, 0.16), kind="cyl")
    make_blob(bm, (0.0, 0.0, 0.38), (0.76, 0.76, 0.24), kind="cyl")
    make_blob(bm, (0.0, 0.0, 0.60), (0.89, 0.89, 0.10), kind="cyl")
    make_blob(bm, (0.0, 0.14, 0.93), (0.57, 0.53, 0.47))
    make_blob(bm, (0.0, 0.14, 1.39), (0.22, 0.22, 0.18), kind="cyl")
    make_blob(bm, (0.0, 0.14, 1.53), (0.29, 0.29, 0.07), kind="cyl")
    for i in range(9):
        a = i * math.pi / 8
        make_blob(bm, (math.cos(a) * 0.26, -0.34, 0.72 + math.sin(a) * 0.28), (0.09, 0.10, 0.09))
    make_blob(bm, (0.0, -0.22, 0.76), (0.21, 0.18, 0.14))
    make_blob(bm, (-0.52, -0.36, 0.75), (0.14, 0.14, 0.13))
    make_blob(bm, (0.54, -0.32, 0.73), (0.11, 0.11, 0.16))
    for i in range(6):
        ang = i * math.tau / 6 + 0.5
        make_blob(bm, (math.cos(ang) * 0.82, math.sin(ang) * 0.82, 0.28), (0.13, 0.13, 0.16))


def paint_mesa_escultura(p, n, ny, cav):
    col = (0.64, 0.56, 0.48)
    if 0.34 < ny < 0.46:
        col = (0.86, 0.76, 0.60)
    elif ny >= 0.46:
        col = lerp_rgb((0.78, 0.43, 0.27), (0.58, 0.31, 0.22), clamp((ny - 0.46) * 1.4))
    fire_d = math.hypot(p.x, (p.z - 0.76) * 1.1)
    if p.y < -0.15 and fire_d < 0.22:
        t = clamp(1.0 - fire_d / 0.22)
        return lerp_rgb((0.98, 0.45, 0.14), (1.0, 0.90, 0.44), t)
    if abs(p.x) > 0.36 and p.y < -0.15 and 0.44 < ny < 0.62:
        return (0.46, 0.68, 0.64) if p.x < 0 else (0.80, 0.58, 0.34)
    return col


def build_fragmento_arcano(bm):
    make_blob(bm, (0.0, 0.0, 0.10), (0.24, 0.24, 0.12))
    for i in range(5):
        a = i * math.tau / 5
        make_blob(bm, (math.cos(a) * 0.20, math.sin(a) * 0.20, 0.18), (0.11, 0.11, 0.14),
                  rot=(math.sin(a) * 0.4, -math.cos(a) * 0.4, 0))
    make_blob(bm, (0.0, 0.0, 0.53), (0.17, 0.17, 0.39), kind="crystal")
    make_blob(bm, (-0.14, 0.06, 0.36), (0.09, 0.09, 0.23), rot=(0.15, -0.35, 0), kind="crystal")
    make_blob(bm, (0.14, -0.05, 0.38), (0.09, 0.09, 0.25), rot=(-0.15, 0.32, 0), kind="crystal")


def paint_fragmento_arcano(p, n, ny, cav):
    if ny < 0.26:
        return (0.64, 0.54, 0.48)
    return lerp_rgb((0.68, 0.42, 0.96), (0.98, 0.84, 1.0), clamp((ny - 0.26) / 0.74))


def export_glb(obj, filename):
    path = os.path.join(ASSETS_DIR, filename)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_normals=True,
        export_attributes=True,
        export_apply=True,
    )
    print(f"  -> Exported {filename} ({os.path.getsize(path) / 1024.0:.1f} KB)")


def render_preview(objs):
    spacing = 1.48
    start_x = -spacing * (len(objs) - 1) * 0.5
    for idx, obj in enumerate(objs):
        obj.location = (start_x + idx * spacing, 0.0, 0.0)

    bpy.ops.mesh.primitive_plane_add(size=22.0, location=(0, 0, -0.01))
    ground = bpy.context.active_object
    gmat = bpy.data.materials.new("GroundMat")
    nt = gmat.node_tree
    nt.nodes.clear()
    gout = nt.nodes.new("ShaderNodeOutputMaterial")
    gbsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    gbsdf.inputs["Base Color"].default_value = (0.30, 0.43, 0.26, 1.0)
    gbsdf.inputs["Roughness"].default_value = 0.88
    nt.links.new(gbsdf.outputs["BSDF"], gout.inputs["Surface"])
    ground.data.materials.append(gmat)

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 42
    cam = bpy.data.objects.new("PreviewCam", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (0.0, -10.8, 2.65)
    cam.rotation_euler = (Vector((0.0, 0.0, 0.62)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cam

    for name, loc, energy, color in [
        ("KeyLight", (-3.5, -5.0, 5.5), 450, (1.0, 0.94, 0.84)),
        ("FillLight", (4.5, -3.5, 3.0), 170, (0.82, 0.92, 1.0)),
        ("RimLight", (0.0, 5.0, 4.0), 310, (1.0, 0.88, 0.72)),
    ]:
        ldata = bpy.data.lights.new(name, type='AREA')
        ldata.energy = energy
        ldata.color = color
        ldata.size = 3.5
        lobj = bpy.data.objects.new(name, ldata)
        bpy.context.collection.objects.link(lobj)
        lobj.location = loc
        lobj.rotation_euler = (Vector((0, 0, 0.6)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    if not scene.world:
        scene.world = bpy.data.worlds.new("World")
    bg = next((n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg:
        bg.inputs[0].default_value = (0.50, 0.64, 0.52, 1.0)
        bg.inputs[1].default_value = 0.85
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 480
    scene.render.filepath = os.path.join(BLENDER_DIR, "preview_models.png")

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLENDER_DIR, "clay_magic_models.blend"))
    bpy.ops.render.render(write_still=True)


def main():
    clear_scene()
    specs = [
        ("MoldadoErrante", "moldado_errante.glb", build_moldado_errante, paint_moldado_errante, 0.019, 0.013, 0.025, 6200, 1.0),
        ("MagoRachado",    "mago_rachado.glb",    build_mago_rachado,    paint_mago_rachado,    0.018, 0.012, 0.020, 6400, 1.0),
        ("GolemTerracota", "golem_terracota.glb", build_golem_terracota, paint_golem_terracota, 0.022, 0.018, 0.030, 7400, 1.0),
        ("AnciaoMoldado",  "anciao_moldado.glb",  build_anciao_moldado,  paint_anciao_moldado,  0.019, 0.011, 0.000, 5600, 1.0),
        ("MesaEscultura",  "mesa_escultura.glb",  build_mesa_escultura,  paint_mesa_escultura,  0.026, 0.015, 0.000, 5400, 1.45),
        ("FragmentoArcano","fragmento_arcano.glb",build_fragmento_arcano,paint_fragmento_arcano,0.018, 0.009, 0.000, 2600, 0.85),
    ]

    created = []
    for name, fname, bfn, pfn, vox, cdisp, kdisp, tris, height in specs:
        obj = create_clay_object(
            name=name,
            build_fn=bfn,
            voxel_size=vox,
            clay_disp=cdisp,
            crack_disp=kdisp,
            target_tris=tris,
            target_height=height,
            paint_fn=pfn,
        )
        export_glb(obj, fname)
        created.append(obj)

    render_preview(created)


if __name__ == "__main__":
    main()

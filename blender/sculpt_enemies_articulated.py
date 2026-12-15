"""
Clay Magic — Os Moldados
Articulated Sharp-Clay Enemy Sculpt Pipeline (Blender 5.2)

Instead of blurring colors across a single voxel-remeshed blob, each enemy is
crafted like a real hand-made stop-motion clay figurine: distinct colored clay
pieces pressed firmly together with subtle hand-molded organic undulations,
grouped into articulated limb nodes with exact joint pivots:
  - torso, head, arm_L, arm_R, leg_L, leg_R, extra (floating shards / armor plates)

Exports 4 articulated GLBs:
  1. assets/moldado_errante.glb
  2. assets/mago_rachado.glb
  3. assets/mago_treino.glb
  4. assets/golem_terracota.glb
And renders a crisp showcase sheet -> blender/preview_enemies_v2.png
"""

import os
import math
import bpy
import bmesh
from mathutils import Vector, Euler, noise

ROOT = "/home/danzx/.gemini/antigravity/scratch/clay-magic-rpg"
ASSETS_DIR = os.path.join(ROOT, "assets")
BLENDER_DIR = os.path.join(ROOT, "blender")
os.makedirs(ASSETS_DIR, exist_ok=True)
os.makedirs(BLENDER_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for col in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for block in list(col):
            if block.users == 0:
                col.remove(block)


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def srgb_to_linear(rgb):
    return (rgb[0] ** 2.2, rgb[1] ** 2.2, rgb[2] ** 2.2)


def hex_rgb(h):
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


def clay_piece(pieces, kind, loc, scale, color_hex, rot=(0, 0, 0),
               segs=16, rings=10, lump=0.032, flat_shade=False, seed=0.0):
    """Queue a crisp colored clay piece (coordinates are in local part space around pivot)."""
    pieces.append({
        "kind": kind,
        "loc": Vector(loc),
        "scale": Vector(scale),
        "rot": Euler(rot, 'XYZ'),
        "rgb": hex_rgb(color_hex) if isinstance(color_hex, str) else color_hex,
        "segs": segs,
        "rings": rings,
        "lump": lump,
        "flat_shade": flat_shade,
        "seed": seed,
    })


def clay_capsule(pieces, a, b, r1, r2, color_hex, segs=14, lump=0.028, seed=0.0):
    """Create a tapered hand-rolled clay limb segment with rounded clay ball ends."""
    va, vb = Vector(a), Vector(b)
    diff = vb - va
    length = diff.length
    if length < 1e-4:
        return
    mid = (va + vb) * 0.5
    q = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    pieces.append({
        "kind": "taper",
        "loc": mid,
        "scale": Vector((r1, r2, length)),
        "rot": q.to_euler('XYZ'),
        "rgb": hex_rgb(color_hex) if isinstance(color_hex, str) else color_hex,
        "segs": segs,
        "rings": 8,
        "lump": lump,
        "flat_shade": False,
        "seed": seed,
    })
    clay_piece(pieces, "sphere", a, (r1, r1, r1), color_hex, segs=12, rings=8, lump=lump, seed=seed + 1.1)
    clay_piece(pieces, "sphere", b, (r2, r2, r2), color_hex, segs=12, rings=8, lump=lump, seed=seed + 2.3)


def build_part_object(name, pivot_blender, pieces, shared_mat):
    """Build one articulated Blender mesh object with crisp per-piece clay colors & organic hand-molded form."""
    bm = bmesh.new()
    color_layer = bm.verts.layers.color.new("Col")

    for idx, pc in enumerate(pieces):
        kind = pc["kind"]
        segs = pc["segs"]
        rings = pc["rings"]

        if kind == "sphere":
            ret = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
        elif kind == "cone":
            ret = bmesh.ops.create_cone(
                bm, cap_ends=True, cap_tris=True, segments=segs,
                radius1=1.0, radius2=0.08, depth=2.0
            )
        elif kind == "cyl":
            ret = bmesh.ops.create_cone(
                bm, cap_ends=True, cap_tris=True, segments=segs,
                radius1=1.0, radius2=1.0, depth=2.0
            )
        elif kind == "taper":
            ret = bmesh.ops.create_cone(
                bm, cap_ends=True, cap_tris=True, segments=segs,
                radius1=pc["scale"].x, radius2=pc["scale"].y, depth=pc["scale"].z
            )
        elif kind == "crystal":
            ret = bmesh.ops.create_cone(
                bm, cap_ends=True, cap_tris=True, segments=6,
                radius1=1.0, radius2=0.03, depth=2.2
            )
        elif kind == "box":
            ret = bmesh.ops.create_cube(bm, size=1.6)
            bmesh.ops.subdivide_edges(bm, edges=list({e for v in ret["verts"] for e in v.link_edges}), cuts=2, use_grid_fill=True)
            # Re-gather newly subdivided verts by checking uncolored or using temporary bmesh
            ret = {"verts": [v for v in bm.verts if v[color_layer][3] == 0.0]}
        else:
            ret = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)

        verts = ret["verts"]
        rot_mat = pc["rot"].to_matrix().to_4x4()
        sc = pc["scale"]
        loc = pc["loc"]
        lump = pc["lump"]
        seed_off = Vector((pc["seed"] * 3.7 + idx * 1.9, idx * 2.3, pc["seed"] * 1.3))
        base_rgb = pc["rgb"]

        # Local vertical bounds for gentle sculptural top-to-bottom clay shading (zero color bleeding!)
        zs = [v.co.z for v in verts]
        zmin, zmax = (min(zs), max(zs)) if zs else (0.0, 1.0)
        zspan = max(1e-4, zmax - zmin)

        for v in verts:
            raw = v.co.copy()
            ny = (raw.z - zmin) / zspan
            # Hand-kneaded clay lumpiness (subtle organic imperfection, preserves sharp piece borders!)
            if lump > 0.001:
                nval = noise.noise(raw * 1.7 + seed_off)
                raw *= (1.0 + nval * lump)
            if kind == "taper":
                p = rot_mat @ raw + loc
            else:
                p = rot_mat @ Vector((raw.x * sc.x, raw.y * sc.y, raw.z * sc.z)) + loc
            v.co = p

            # Gentle per-piece clay value variation (warm top, deeper underside — crisp edges!)
            shade = 0.89 + 0.16 * ny
            if lump > 0.001:
                shade += noise.noise(raw * 2.6 + seed_off) * 0.035
            rgb = (
                clamp(base_rgb[0] * shade),
                clamp(base_rgb[1] * shade),
                clamp(base_rgb[2] * shade),
            )
            lin = srgb_to_linear(rgb)
            v[color_layer] = (lin[0], lin[1], lin[2], 1.0)

        # Mark smooth/flat faces for this piece
        piece_vset = set(verts)
        for f in bm.faces:
            if f.verts[0] in piece_vset:
                f.smooth = not pc["flat_shade"]

    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.normal_update()

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    # Ensure glTF-friendly FLOAT_COLOR point attribute named Col
    if "Col" in mesh.color_attributes:
        # Already created via bm.verts.layers.color
        pass
    mesh.materials.append(shared_mat)

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(pivot_blender)
    bpy.context.collection.objects.link(obj)
    return obj


def make_shared_clay_mat():
    mat = bpy.data.materials.new("ArticulatedClayMat")
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.88
    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"
    nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


# =============================================================================
# 1. MOLDADO ERRANTE (Articulated Crisp Clay Brute — Facing -Y in Blender = +Z in glTF)
# Height normalized ~1.0 unit (Z: 0.0 -> 1.0)
# =============================================================================
def create_moldado_errante(mat):
    parts = []

    # TORSO (pivot at waist Z=0.45)
    p = []
    clay_piece(p, "sphere", (0, 0.02, 0.02), (0.24, 0.21, 0.17), "6e503f", lump=0.045)
    clay_piece(p, "sphere", (0, -0.05, 0.20), (0.31, 0.24, 0.21), "7f5d49", rot=(0.25, 0, 0), lump=0.045)
    # Crisp dark dry-clay shoulder caps
    clay_piece(p, "sphere", (-0.27, -0.02, 0.26), (0.14, 0.16, 0.12), "563d30", rot=(0.15, -0.4, 0), lump=0.04)
    clay_piece(p, "sphere", (0.27, -0.02, 0.26), (0.14, 0.16, 0.12), "563d30", rot=(0.15, 0.4, 0), lump=0.04)
    # Crisp glowing orange Secura chest crack inlays (pressed strips!)
    clay_piece(p, "sphere", (0, -0.25, 0.20), (0.13, 0.035, 0.025), "ff7a2e", rot=(0, 0.22, 0), lump=0.02)
    clay_piece(p, "sphere", (0.04, -0.25, 0.14), (0.09, 0.035, 0.022), "ff9b3d", rot=(0, -0.35, 0), lump=0.02)
    # 3 sharp dorsal clay spines on back (+Y)
    clay_piece(p, "cone", (0, 0.20, 0.34), (0.08, 0.09, 0.17), "4a3128", rot=(-0.55, 0, 0), lump=0.03)
    clay_piece(p, "cone", (-0.15, 0.17, 0.26), (0.065, 0.075, 0.14), "4a3128", rot=(-0.45, -0.35, 0), lump=0.03)
    clay_piece(p, "cone", (0.15, 0.17, 0.26), (0.065, 0.075, 0.14), "4a3128", rot=(-0.45, 0.35, 0), lump=0.03)
    # Clay loincloth / belt ring
    clay_piece(p, "cyl", (0, 0.01, -0.06), (0.24, 0.21, 0.055), "563d30", lump=0.03)
    parts.append(build_part_object("torso", (0, 0, 0.45), p, mat))

    # HEAD (pivot at neck (0, -0.14, 0.72))
    p = []
    clay_piece(p, "sphere", (0, -0.08, 0.04), (0.17, 0.16, 0.14), "7f5d49", lump=0.04)
    # Heavy furrowed angry clay brow ridge (separate crisp piece!)
    clay_piece(p, "sphere", (0, -0.21, 0.10), (0.17, 0.065, 0.052), "52392c", rot=(0.18, 0, 0), lump=0.03)
    # Dark recessed eye sockets + razor-sharp glowing amber eyes!
    clay_piece(p, "sphere", (-0.065, -0.215, 0.05), (0.048, 0.028, 0.034), "1e1310", lump=0.0)
    clay_piece(p, "sphere", (0.065, -0.215, 0.05), (0.048, 0.028, 0.034), "1e1310", lump=0.0)
    clay_piece(p, "sphere", (-0.065, -0.232, 0.05), (0.034, 0.022, 0.024), "ffc23b", lump=0.0)
    clay_piece(p, "sphere", (0.065, -0.232, 0.05), (0.034, 0.022, 0.024), "ffc23b", lump=0.0)
    # Heavy jutting lower jaw + crisp upward-pointing fangs on jaw corners
    clay_piece(p, "sphere", (0, -0.19, -0.045), (0.135, 0.09, 0.055), "5e4234", lump=0.03)
    clay_piece(p, "sphere", (0, -0.245, -0.025), (0.095, 0.025, 0.018), "241612", lump=0.0)
    clay_piece(p, "cone", (-0.072, -0.258, -0.018), (0.020, 0.020, 0.036), "f0e2c6", rot=(-0.2, 0, 0), lump=0.0)
    clay_piece(p, "cone", (0.072, -0.258, -0.018), (0.020, 0.020, 0.036), "f0e2c6", rot=(-0.2, 0, 0), lump=0.0)
    # Small clay horns on head
    clay_piece(p, "cone", (-0.11, -0.06, 0.17), (0.042, 0.042, 0.095), "4a3128", rot=(0.25, -0.35, 0), lump=0.02)
    clay_piece(p, "cone", (0.11, -0.06, 0.17), (0.042, 0.042, 0.095), "4a3128", rot=(0.25, 0.35, 0), lump=0.02)
    parts.append(build_part_object("head", (0, -0.14, 0.72), p, mat))

    # ARMS (pivots at shoulders (±0.31, -0.02, 0.67))
    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        p = []
        clay_capsule(p, (0, 0, 0), (side * 0.08, -0.09, -0.21), 0.095, 0.11, "694c3c", lump=0.035)
        clay_capsule(p, (side * 0.08, -0.09, -0.21), (side * 0.09, -0.18, -0.37), 0.11, 0.145, "4e362b", lump=0.04)
        # Massive club fist + crisp dark clay knuckles
        clay_piece(p, "sphere", (side * 0.09, -0.20, -0.40), (0.14, 0.15, 0.13), "452f25", lump=0.04)
        for k in (-0.055, 0.0, 0.055):
            clay_piece(p, "sphere", (side * 0.09 + k, -0.32, -0.41), (0.036, 0.045, 0.055), "33211a", lump=0.02)
        parts.append(build_part_object(name, (side * 0.31, -0.02, 0.67), p, mat))

    # LEGS (pivots at hips (±0.15, 0.02, 0.36))
    for side, name in ((-1, "leg_L"), (1, "leg_R")):
        p = []
        clay_capsule(p, (0, 0, 0), (side * 0.02, 0.0, -0.28), 0.10, 0.085, "5a4134", lump=0.035)
        clay_piece(p, "sphere", (side * 0.02, -0.04, -0.30), (0.105, 0.14, 0.065), "422e24", lump=0.03)
        parts.append(build_part_object(name, (side * 0.15, 0.02, 0.36), p, mat))

    return parts


# =============================================================================
# 2. MAGO RACHADO & MAGO DE TREINO (Articulated Crisp Clay Mage with Floating Shards)
# =============================================================================
def create_mago_articulated(mat, is_training=False):
    parts = []
    if is_training:
        c_robe = "5f759e"
        c_robe_hi = "748cb8"
        c_sash = "f2d27a"
        c_hat = "516791"
        c_face = "22283a"
        c_eye = "8ef0ff"
        c_crystal = "a3e8ff"
        c_wood = "7a563b"
    else:
        c_robe = "4d326e"
        c_robe_hi = "64438a"
        c_sash = "ebb854"
        c_hat = "402660"
        c_face = "180f24"
        c_eye = "f080ff"
        c_crystal = "df82ff"
        c_wood = "593b28"

    # TORSO (layered robe with sculpted vertical folds & crisp golden sash, pivot Z=0.35)
    p = []
    clay_piece(p, "cone", (0, 0, -0.10), (0.25, 0.23, 0.25), c_robe, lump=0.03)
    clay_piece(p, "cyl", (0, 0, 0.10), (0.18, 0.17, 0.16), c_robe_hi, lump=0.028)
    # 6 crisp rolled clay robe pleats around bottom hem
    for i in range(6):
        a = i * math.tau / 6
        clay_capsule(p, (math.cos(a) * 0.21, math.sin(a) * 0.19, -0.26),
                     (math.cos(a) * 0.15, math.sin(a) * 0.14, 0.08), 0.055, 0.04, c_robe, lump=0.02)
    # Crisp golden belt sash + buckle
    clay_piece(p, "cyl", (0, 0, 0.09), (0.205, 0.195, 0.036), c_sash, lump=0.015)
    clay_piece(p, "sphere", (0, -0.195, 0.09), (0.045, 0.028, 0.048), "fff0b3", lump=0.0)
    # Shoulder mantle collar
    clay_piece(p, "sphere", (0, 0.01, 0.24), (0.24, 0.18, 0.085), c_robe_hi, lump=0.025)
    parts.append(build_part_object("torso", (0, 0, 0.35), p, mat))

    # HEAD + CROOKED WIZARD HAT (pivot at neck (0, 0, 0.65))
    p = []
    # Shadowed dark clay face sphere
    clay_piece(p, "sphere", (0, -0.01, 0.06), (0.135, 0.135, 0.13), c_face, lump=0.015)
    # Crisp glowing triangular mage eyes!
    clay_piece(p, "cone", (-0.052, -0.132, 0.07), (0.028, 0.016, 0.032), c_eye, rot=(0, 0, -0.3), lump=0.0)
    clay_piece(p, "cone", (0.052, -0.132, 0.07), (0.028, 0.016, 0.032), c_eye, rot=(0, 0, 0.3), lump=0.0)
    # Wide tilted wizard hat brim
    clay_piece(p, "sphere", (0, 0.0, 0.15), (0.29, 0.28, 0.042), c_hat, rot=(0.08, -0.06, 0), lump=0.03)
    # Crisp golden hat band right above brim!
    clay_piece(p, "cyl", (0, 0.0, 0.195), (0.158, 0.155, 0.026), c_sash, rot=(0.06, -0.04, 0), lump=0.01)
    # Crooked two-stage clay witch hat cone
    clay_capsule(p, (0, 0, 0.20), (0.04, 0.06, 0.37), 0.145, 0.062, c_hat, lump=0.03)
    clay_capsule(p, (0.04, 0.06, 0.37), (0.13, 0.14, 0.45), 0.062, 0.015, c_hat, lump=0.03)
    parts.append(build_part_object("head", (0, 0, 0.65), p, mat))

    # LEFT ARM (draped sleeve + hand, pivot (-0.21, 0.0, 0.58))
    p = []
    clay_capsule(p, (0, 0, 0), (-0.06, -0.10, -0.18), 0.065, 0.082, c_robe_hi, lump=0.025)
    clay_piece(p, "sphere", (-0.07, -0.12, -0.21), (0.052, 0.052, 0.052), c_face, lump=0.02)
    parts.append(build_part_object("arm_L", (-0.21, 0.0, 0.58), p, mat))

    # RIGHT ARM + TWISTED CRYSTAL STAFF (pivot (0.21, 0.0, 0.58))
    p = []
    clay_capsule(p, (0, 0, 0), (0.08, -0.13, -0.08), 0.065, 0.078, c_robe_hi, lump=0.025)
    clay_piece(p, "sphere", (0.10, -0.16, -0.09), (0.052, 0.052, 0.052), c_face, lump=0.02)
    # Crisp twisted clay wood staff held by right hand
    clay_capsule(p, (0.11, -0.18, -0.52), (0.10, -0.16, -0.06), 0.026, 0.030, c_wood, lump=0.02)
    clay_capsule(p, (0.10, -0.16, -0.06), (0.12, -0.20, 0.27), 0.030, 0.036, c_wood, lump=0.02)
    # Gold collar ring + faceted crystal orb at staff tip
    clay_piece(p, "cyl", (0.12, -0.20, 0.28), (0.048, 0.048, 0.02), c_sash, lump=0.0)
    clay_piece(p, "crystal", (0.12, -0.20, 0.38), (0.078, 0.078, 0.11), c_crystal, lump=0.0, flat_shade=True)
    parts.append(build_part_object("arm_R", (0.21, 0.0, 0.58), p, mat))

    # EXTRA: Floating arcane crystals behind shoulders (pivot (0, 0.15, 0.68))
    p = []
    clay_piece(p, "crystal", (-0.24, 0.04, 0.05), (0.048, 0.048, 0.095), c_crystal, rot=(0.15, -0.3, 0), lump=0.0, flat_shade=True)
    clay_piece(p, "crystal", (0.24, 0.04, 0.05), (0.048, 0.048, 0.095), c_crystal, rot=(0.15, 0.3, 0), lump=0.0, flat_shade=True)
    clay_piece(p, "crystal", (0.0, 0.10, 0.18), (0.040, 0.040, 0.085), "fff0ff", rot=(-0.2, 0, 0), lump=0.0, flat_shade=True)
    parts.append(build_part_object("extra", (0, 0.15, 0.68), p, mat))

    return parts


# =============================================================================
# 3. GOLEM DE TERRACOTA (Articulated Boss with Removable/Reactive "Casca Dura" Plates!)
# =============================================================================
def create_golem_terracota(mat):
    parts = []

    # TORSO (massive kiln body + glowing furnace core, pivot Z=0.52)
    p = []
    clay_piece(p, "sphere", (0, 0, -0.08), (0.31, 0.24, 0.15), "7c311d", lump=0.04)
    clay_piece(p, "sphere", (0, -0.01, 0.14), (0.42, 0.31, 0.27), "b24829", lump=0.04)
    # Recessed dark furnace rim + bright golden-orange glowing core!
    clay_piece(p, "sphere", (0, -0.28, 0.12), (0.16, 0.05, 0.16), "3d170e", lump=0.02)
    clay_piece(p, "sphere", (0, -0.31, 0.12), (0.12, 0.045, 0.12), "ff7c1f", lump=0.01)
    clay_piece(p, "sphere", (0, -0.33, 0.12), (0.075, 0.035, 0.075), "ffea66", lump=0.0)
    # Twin kiln chimneys on back with glowing embers inside
    for s in (-1, 1):
        clay_capsule(p, (s * 0.21, 0.20, 0.25), (s * 0.24, 0.23, 0.50), 0.082, 0.072, "7c311d", lump=0.03)
        clay_piece(p, "cyl", (s * 0.24, 0.23, 0.51), (0.09, 0.09, 0.025), "c96534", lump=0.02)
        clay_piece(p, "sphere", (s * 0.24, 0.23, 0.52), (0.055, 0.055, 0.025), "ff9a2e", lump=0.0)
    parts.append(build_part_object("torso", (0, 0, 0.52), p, mat))

    # EXTRA: "CASCA DURA" ARMOR PLATES (separate node so they shrink/open when shell breaks! pivot Z=0.52)
    p = []
    # Pectoral terracotta armor slabs
    clay_piece(p, "sphere", (-0.24, -0.25, 0.19), (0.15, 0.085, 0.16), "d97943", rot=(0, -0.18, 0.25), lump=0.03)
    clay_piece(p, "sphere", (0.24, -0.25, 0.19), (0.15, 0.085, 0.16), "d97943", rot=(0, 0.18, -0.25), lump=0.03)
    clay_piece(p, "sphere", (0, -0.26, -0.04), (0.20, 0.085, 0.075), "c96534", lump=0.03)
    # Huge layered shoulder fortress pauldrons
    for s in (-1, 1):
        clay_piece(p, "sphere", (s * 0.45, 0.0, 0.28), (0.22, 0.24, 0.18), "d97943", rot=(0, s * 0.35, 0), lump=0.035)
        clay_piece(p, "sphere", (s * 0.44, 0.0, 0.39), (0.15, 0.17, 0.10), "edb06b", rot=(0, s * 0.28, 0), lump=0.03)
    parts.append(build_part_object("extra", (0, 0, 0.52), p, mat))

    # HEAD (armored kiln crown, pivot (0, -0.08, 0.84))
    p = []
    clay_piece(p, "sphere", (0, -0.03, 0.07), (0.19, 0.19, 0.16), "b24829", lump=0.035)
    # Crisp visor slit + glowing golden eyes
    clay_piece(p, "sphere", (0, -0.195, 0.08), (0.145, 0.042, 0.048), "26110b", lump=0.0)
    clay_piece(p, "sphere", (-0.06, -0.218, 0.08), (0.042, 0.025, 0.022), "ffe65c", lump=0.0)
    clay_piece(p, "sphere", (0.06, -0.218, 0.08), (0.042, 0.025, 0.022), "ffe65c", lump=0.0)
    # 3-spike terracotta kiln crown
    clay_piece(p, "cone", (0, -0.02, 0.27), (0.065, 0.065, 0.12), "d97943", lump=0.02)
    clay_piece(p, "cone", (-0.14, -0.04, 0.24), (0.055, 0.055, 0.11), "d97943", rot=(0.1, -0.35, 0), lump=0.02)
    clay_piece(p, "cone", (0.14, -0.04, 0.24), (0.055, 0.055, 0.11), "d97943", rot=(0.1, 0.35, 0), lump=0.02)
    parts.append(build_part_object("head", (0, -0.08, 0.84), p, mat))

    # ARMS (colossal boulder smashers, pivot (±0.48, 0.0, 0.72))
    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        p = []
        clay_capsule(p, (0, 0, 0), (side * 0.08, -0.08, -0.25), 0.13, 0.15, "9e3d23", lump=0.04)
        # Baked terracotta forearm bracer
        clay_piece(p, "sphere", (side * 0.09, -0.10, -0.28), (0.17, 0.18, 0.13), "d97943", lump=0.03)
        # Colossal smashing boulder fist + knuckles
        clay_piece(p, "sphere", (side * 0.10, -0.14, -0.45), (0.20, 0.21, 0.18), "85321c", lump=0.045)
        for k in (-0.07, 0.0, 0.07):
            clay_piece(p, "sphere", (side * 0.10 + k, -0.30, -0.46), (0.048, 0.055, 0.062), "c96534", lump=0.02)
        parts.append(build_part_object(name, (side * 0.48, 0.0, 0.72), p, mat))

    # LEGS (heavy terracotta columns with knee plates, pivot (±0.21, 0.0, 0.39))
    for side, name in ((-1, "leg_L"), (1, "leg_R")):
        p = []
        clay_capsule(p, (0, 0, 0), (side * 0.02, 0.0, -0.31), 0.135, 0.125, "85321c", lump=0.04)
        clay_piece(p, "sphere", (side * 0.01, -0.11, -0.13), (0.095, 0.065, 0.085), "d97943", lump=0.025)
        clay_piece(p, "sphere", (side * 0.02, -0.04, -0.33), (0.145, 0.18, 0.075), "6b2616", lump=0.035)
        parts.append(build_part_object(name, (side * 0.21, 0.0, 0.39), p, mat))

    return parts


def export_articulated_glb(objs, filename):
    path = os.path.join(ASSETS_DIR, filename)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_normals=True,
        export_attributes=True,
        export_apply=False,  # preserve node pivot translations!
    )
    total_v = sum(len(o.data.vertices) for o in objs)
    total_t = sum(len(o.data.polygons) for o in objs)
    print(f"  -> Exported {filename} ({os.path.getsize(path) / 1024.0:.1f} KB | parts={len(objs)} | verts={total_v} | tris={total_t})")


def render_enemy_showcase(groups):
    """Line up all 4 redesigned sharp-clay articulated enemies and render a crisp preview."""
    spacing = 1.45
    start_x = -spacing * (len(groups) - 1) * 0.5
    for idx, objs in enumerate(groups):
        ox = start_x + idx * spacing
        for o in objs:
            o.location.x += ox

    bpy.ops.mesh.primitive_plane_add(size=18.0, location=(0, 0, 0.0))
    ground = bpy.context.active_object
    gmat = bpy.data.materials.new("GroundMat")
    nt = gmat.node_tree
    nt.nodes.clear()
    gout = nt.nodes.new("ShaderNodeOutputMaterial")
    gbsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    gbsdf.inputs["Base Color"].default_value = (0.34, 0.48, 0.29, 1.0)
    gbsdf.inputs["Roughness"].default_value = 0.92
    nt.links.new(gbsdf.outputs["BSDF"], gout.inputs["Surface"])
    ground.data.materials.append(gmat)

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 48
    cam = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (0.0, -7.2, 2.0)
    cam.rotation_euler = (Vector((0.0, 0.0, 0.52)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cam

    for name, loc, energy, color in [
        ("Key", (-3.2, -4.5, 5.2), 360, (1.0, 0.95, 0.86)),
        ("Fill", (4.0, -3.5, 2.8), 160, (0.86, 0.94, 1.0)),
        ("Rim", (0.0, 4.5, 3.8), 220, (1.0, 0.92, 0.78)),
    ]:
        ld = bpy.data.lights.new(name, type='AREA')
        ld.energy = energy
        ld.color = color
        ld.size = 3.2
        lo = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 0.5)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 24
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    if not scene.world:
        scene.world = bpy.data.worlds.new("World")
    bg = next((n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg:
        bg.inputs[0].default_value = (0.55, 0.67, 0.53, 1.0)
        bg.inputs[1].default_value = 0.85
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 520
    scene.render.filepath = os.path.join(BLENDER_DIR, "preview_enemies_v2.png")

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLENDER_DIR, "clay_enemies_articulated.blend"))
    bpy.ops.render.render(write_still=True)


def main():
    clear_scene()
    shared_mat = make_shared_clay_mat()

    builders = [
        ("moldado_errante.glb", lambda: create_moldado_errante(shared_mat)),
        ("mago_rachado.glb",    lambda: create_mago_articulated(shared_mat, is_training=False)),
        ("mago_treino.glb",     lambda: create_mago_articulated(shared_mat, is_training=True)),
        ("golem_terracota.glb", lambda: create_golem_terracota(shared_mat)),
    ]

    groups = []
    for fname, fn in builders:
        objs = fn()
        export_articulated_glb(objs, fname)
        groups.append(objs)

    render_enemy_showcase(groups)


if __name__ == "__main__":
    main()

"""
Clay Magic — Os Moldados
Blender 5.2 procedural clay sculpting & GLB export pipeline.

Generates 6 hand-sculpted stop-motion clay 3D models using Blender Voxel Remesh,
clay displacement, Voronoi crack carving ("A Secura"), curvature/crevice AO
vertex color painting, and game-ready decimation:
  1. assets/moldado_errante.glb  (Melee enemy — dried dark clay)
  2. assets/mago_rachado.glb     (Ranged enemy — cracked violet-clay mage)
  3. assets/golem_terracota.glb  (Forest boss — massive terracotta furnace golem)
  4. assets/anciao_moldado.glb   (Friendly Elder NPC — warm artisan clay)
  5. assets/mesa_escultura.glb   (Central Sculpting Table / Kiln Altar)
  6. assets/fragmento_arcano.glb (Arcane Fragment crystal in clay lotus base)

Also saves blender/clay_magic_models.blend and renders a turntable contact sheet
to blender/preview_models.png.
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


def make_blob(bm, loc, scale=(1, 1, 1), rot=(0, 0, 0), segs=18, rings=12, kind="sphere"):
    """Add an organic clay primitive into a bmesh."""
    if kind == "sphere":
        ret = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
        verts = ret["verts"]
    elif kind == "ico":
        ret = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        verts = ret["verts"]
    elif kind == "cone":
        ret = bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=segs,
            radius1=1.0, radius2=0.18, depth=2.0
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
            radius1=1.0, radius2=0.04, depth=2.2
        )
        verts = ret["verts"]
    else:
        ret = bmesh.ops.create_cube(bm, size=1.6)
        verts = ret["verts"]

    eul = Euler(rot, 'XYZ')
    mat = eul.to_matrix().to_4x4()
    sx, sy, sz = scale
    lx, ly, lz = loc
    for v in verts:
        p = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
        p = mat @ p
        v.co = p + Vector((lx, ly, lz))
    return verts


def make_limb(bm, a, b, r1, r2, segs=12):
    """Create a tapered rounded clay limb from point a to point b."""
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
    # Rounded clay caps
    make_blob(bm, a, (r1, r1, r1), segs=12, rings=8)
    make_blob(bm, b, (r2, r2, r2), segs=12, rings=8)


def create_clay_object(name, build_fn, voxel_size=0.026, clay_disp=0.016, crack_disp=0.0,
                       target_tris=4200, target_height=1.0, paint_fn=None):
    """Sculpt a clay mesh via bmesh -> Voxel Remesh -> Smooth -> Clay/Crack Displace -> Decimate -> Vertex Colors."""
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

    # 1. Voxel Remesh — fuses clay blobs seamlessly like Blender Sculpt Mode
    remesh = obj.modifiers.new(name="ClayRemesh", type='REMESH')
    remesh.mode = 'VOXEL'
    remesh.voxel_size = voxel_size
    remesh.adaptivity = 0.0
    remesh.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=remesh.name)

    # 2. Smooth transitions (pinched clay feel)
    smooth = obj.modifiers.new(name="ClaySmooth", type='SMOOTH')
    smooth.factor = 0.55
    smooth.iterations = 3
    bpy.ops.object.modifier_apply(modifier=smooth.name)

    # 3. Hand-sculpted thumbprint clay displacement (Clouds)
    if clay_disp > 0:
        tex_clay = bpy.data.textures.new(f"{name}_ClayNoise", type='CLOUDS')
        tex_clay.noise_scale = 0.34
        tex_clay.noise_depth = 2
        disp = obj.modifiers.new(name="ClayThumbprints", type='DISPLACE')
        disp.texture = tex_clay
        disp.texture_coords = 'LOCAL'
        disp.strength = clay_disp
        disp.mid_level = 0.5
        bpy.ops.object.modifier_apply(modifier=disp.name)

    # 4. Dry-clay crack carving ("A Secura" — Voronoi displacement)
    if crack_disp > 0:
        tex_crack = bpy.data.textures.new(f"{name}_Cracks", type='VORONOI')
        tex_crack.noise_scale = 0.22
        tex_crack.distance_metric = 'DISTANCE_SQUARED'
        disp2 = obj.modifiers.new(name="DryCracks", type='DISPLACE')
        disp2.texture = tex_crack
        disp2.texture_coords = 'LOCAL'
        disp2.strength = -crack_disp
        disp2.mid_level = 0.28
        bpy.ops.object.modifier_apply(modifier=disp2.name)

    # 5. Game-ready decimation for crisp mobile WebGL1 performance
    poly_count = len(obj.data.polygons)
    est_tris = poly_count * 2
    if est_tris > target_tris:
        dec = obj.modifiers.new(name="GameRetopo", type='DECIMATE')
        dec.decimate_type = 'COLLAPSE'
        dec.ratio = max(0.05, min(1.0, target_tris / float(est_tris)))
        dec.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=dec.name)

    # Triangulate cleanly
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

    # Smooth shading
    for poly in obj.data.polygons:
        poly.use_smooth = True

    # 6. Compute crevice/curvature AO and paint sculpted vertex colors
    paint_clay_vertex_colors(obj, paint_fn, target_height)

    # 7. Assign vertex-color material so glTF & Blender preview display vertex colors
    mat = bpy.data.materials.new(name=f"{name}_ClayMat")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.82
    vcol = nt.nodes.new("ShaderNodeVertexColor")
    vcol.layer_name = "Col"
    nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    obj.data.materials.append(mat)

    print(
        f"[Sculpted] {name}: verts={len(obj.data.vertices)}, "
        f"tris={len(obj.data.polygons)}, height={target_height:.2f}"
    )
    return obj


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def lerp_rgb(a, b, t):
    t = clamp(t)
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)


def srgb_to_linear(c):
    return tuple((v ** 2.2) for v in c)


def paint_clay_vertex_colors(obj, paint_fn, height):
    """Compute geometric crevice/cavity shading + region clay painting into vertex color attribute."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    bm.normal_update()

    # Mean curvature / cavity factor per vertex: negative = recessed crevice, positive = raised ridge
    cavities = []
    for v in bm.verts:
        if not v.link_edges:
            cavities.append(0.0)
            continue
        avg = Vector((0, 0, 0))
        for e in v.link_edges:
            avg += e.other_vert(v).co
        avg /= len(v.link_edges)
        delta = v.co - avg
        cav = delta.dot(v.normal)
        cavities.append(cav)

    max_abs = max((abs(c) for c in cavities), default=1e-4) or 1e-4
    norm_cav = [clamp(c / (max_abs * 0.35), -1.0, 1.0) for c in cavities]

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
        # Base region color (in sRGB 0..1)
        rgb = paint_fn(p, n, ny, cav) if paint_fn else (0.72, 0.56, 0.44)
        # Subtle sculptural AO & ridge highlight
        ao = 1.0 + cav * 0.18
        ao *= (0.86 + 0.16 * ny)  # gentle vertical bounce
        rgb = tuple(clamp(c * ao, 0.0, 1.0) for c in rgb)
        # Blender FLOAT_COLOR expects linear RGB (glTF converts properly for display)
        lin = srgb_to_linear(rgb)
        col_attr.data[i].color = (lin[0], lin[1], lin[2], 1.0)

    mesh.update()


# =============================================================================
# 1. MOLDADO ERRANTE (Melee Enemy — Hunched Cracked Dark Clay Brute)
# Facing -Y in Blender (= +Z in glTF)
# =============================================================================
def build_moldado_errante(bm):
    # Stubby heavy legs
    make_limb(bm, (-0.17, 0.04, 0.05), (-0.15, 0.03, 0.32), 0.10, 0.12)
    make_limb(bm, (0.17, 0.04, 0.05), (0.15, 0.03, 0.32), 0.10, 0.12)
    # Hunched muscular clay torso leaning forward (-Y)
    make_blob(bm, (0.0, 0.02, 0.48), (0.28, 0.25, 0.27), rot=(0.25, 0, 0))
    make_blob(bm, (0.0, -0.05, 0.68), (0.31, 0.24, 0.22), rot=(0.35, 0, 0))
    # Jagged dried-clay back spikes (triangular danger silhouette!)
    make_blob(bm, (0.0, 0.18, 0.78), (0.11, 0.13, 0.20), rot=(-0.55, 0, 0), kind="cone")
    make_blob(bm, (-0.16, 0.14, 0.71), (0.09, 0.10, 0.16), rot=(-0.45, -0.35, 0), kind="cone")
    make_blob(bm, (0.16, 0.14, 0.71), (0.09, 0.10, 0.16), rot=(-0.45, 0.35, 0), kind="cone")
    # Low aggressive head thrust forward
    make_blob(bm, (0.0, -0.22, 0.76), (0.19, 0.18, 0.17))
    # Clay brow ridge
    make_blob(bm, (0.0, -0.33, 0.81), (0.17, 0.08, 0.06), rot=(0.2, 0, 0))
    # Oversized heavy clay arms & club fists
    make_limb(bm, (-0.28, -0.02, 0.67), (-0.38, -0.18, 0.44), 0.11, 0.14)
    make_blob(bm, (-0.39, -0.23, 0.37), (0.15, 0.17, 0.15))
    make_limb(bm, (0.28, -0.02, 0.67), (0.38, -0.18, 0.44), 0.11, 0.14)
    make_blob(bm, (0.39, -0.23, 0.37), (0.15, 0.17, 0.15))


def paint_moldado_errante(p, n, ny, cav):
    dark_clay = (0.36, 0.27, 0.23)
    dry_ridge = (0.53, 0.42, 0.34)
    crack_glow = (0.95, 0.42, 0.22)
    col = lerp_rgb(dark_clay, dry_ridge, clamp(ny * 0.7 + cav * 0.4))
    # Glowing corrupted eyes on front (-Y)
    if p.y < -0.27 and 0.67 < p.z < 0.79 and 0.04 < abs(p.x) < 0.14:
        return (1.0, 0.52, 0.24)
    # Recessed dry-plague cracks glow dimly warm amber
    if cav < -0.52 and ny > 0.28:
        col = lerp_rgb(col, crack_glow, clamp((-cav - 0.52) * 1.4))
    # Heavy fists slightly darker burnt clay
    if abs(p.x) > 0.28 and p.z < 0.48:
        col = lerp_rgb(col, (0.28, 0.19, 0.17), 0.55)
    return col


# =============================================================================
# 2. MAGO RACHADO (Ranged Enemy — Tall Hooded Corrupted Clay Mage)
# =============================================================================
def build_mago_rachado(bm):
    # Tapered tattered clay robe base
    make_blob(bm, (0.0, 0.0, 0.24), (0.25, 0.23, 0.28), kind="cone")
    make_blob(bm, (0.0, 0.0, 0.46), (0.19, 0.18, 0.26), kind="cyl")
    # Robe clay folds around hem
    for i in range(6):
        ang = i * math.tau / 6
        make_blob(bm, (math.cos(ang) * 0.19, math.sin(ang) * 0.17, 0.11), (0.09, 0.09, 0.14))
    # Shoulders & mantle
    make_blob(bm, (0.0, 0.0, 0.62), (0.24, 0.17, 0.12))
    # Head + shadowed face recess
    make_blob(bm, (0.0, -0.02, 0.74), (0.14, 0.14, 0.14))
    # Tall crooked clay wizard hat
    make_blob(bm, (0.0, 0.0, 0.81), (0.25, 0.24, 0.05))  # brim
    make_limb(bm, (0.0, 0.0, 0.82), (0.04, 0.08, 1.04), 0.15, 0.06)
    make_limb(bm, (0.04, 0.08, 1.04), (0.12, 0.16, 1.13), 0.06, 0.02)
    # Left arm tucked, right arm extended holding cracked clay staff
    make_limb(bm, (-0.20, 0.0, 0.60), (-0.24, -0.10, 0.42), 0.07, 0.065)
    make_limb(bm, (0.20, 0.0, 0.60), (0.29, -0.18, 0.56), 0.07, 0.065)
    # Staff
    make_limb(bm, (0.31, -0.20, 0.06), (0.32, -0.21, 0.90), 0.032, 0.038)
    make_blob(bm, (0.32, -0.21, 0.96), (0.09, 0.09, 0.12), kind="crystal")


def paint_mago_rachado(p, n, ny, cav):
    robe_dark = (0.26, 0.20, 0.34)
    robe_mid = (0.43, 0.31, 0.54)
    trim = (0.64, 0.45, 0.78)
    col = lerp_rgb(robe_dark, robe_mid, clamp(ny * 0.85))
    # Hat brim & top richer violet
    if ny > 0.70:
        col = lerp_rgb((0.32, 0.22, 0.44), (0.50, 0.35, 0.66), clamp((ny - 0.70) * 3.0))
    # Staff wood + glowing violet crystal top
    if p.x > 0.22 and p.y < -0.10:
        if ny > 0.74:
            return (0.86, 0.56, 1.0)
        return (0.34, 0.24, 0.18)
    # Shadowed face + glowing violet eyes
    if 0.60 < ny < 0.71 and p.y < -0.06:
        if 0.025 < abs(p.x) < 0.09 and 0.64 < ny < 0.69:
            return (0.94, 0.55, 1.0)
        return (0.15, 0.11, 0.20)
    # Glowing arcane cracks
    if cav < -0.46 and ny < 0.68:
        col = lerp_rgb(col, trim, clamp((-cav - 0.46) * 1.6))
    return col


# =============================================================================
# 3. GOLEM DE TERRACOTA (Forest Boss — Massive Kiln-Baked Fortress Boss)
# =============================================================================
def build_golem_terracota(bm):
    # Thick column legs
    make_limb(bm, (-0.24, 0.0, 0.06), (-0.22, 0.0, 0.36), 0.14, 0.16)
    make_limb(bm, (0.24, 0.0, 0.06), (0.22, 0.0, 0.36), 0.14, 0.16)
    # Heavy terracotta waist & massive broad chest
    make_blob(bm, (0.0, 0.0, 0.42), (0.34, 0.26, 0.18))
    make_blob(bm, (0.0, -0.02, 0.68), (0.48, 0.34, 0.30))
    # Layered "casca dura" terracotta shoulder pauldrons
    make_blob(bm, (-0.48, 0.0, 0.80), (0.24, 0.26, 0.21), rot=(0, -0.35, 0))
    make_blob(bm, (0.48, 0.0, 0.80), (0.24, 0.26, 0.21), rot=(0, 0.35, 0))
    # Kiln-crest ridge on back
    make_blob(bm, (0.0, 0.22, 0.86), (0.28, 0.16, 0.18), rot=(-0.25, 0, 0))
    # Crowned terracotta head sunk into shoulders
    make_blob(bm, (0.0, -0.10, 0.96), (0.22, 0.21, 0.18))
    # Terracotta horns / kiln crown
    make_blob(bm, (-0.17, -0.06, 1.12), (0.07, 0.07, 0.15), rot=(0.15, -0.35, 0), kind="cone")
    make_blob(bm, (0.17, -0.06, 1.12), (0.07, 0.07, 0.15), rot=(0.15, 0.35, 0), kind="cone")
    make_blob(bm, (0.0, -0.04, 1.14), (0.08, 0.08, 0.14), kind="cone")
    # Giant boulder arms & massive smashing fists
    make_limb(bm, (-0.52, -0.02, 0.72), (-0.58, -0.14, 0.38), 0.16, 0.19)
    make_blob(bm, (-0.58, -0.18, 0.26), (0.22, 0.23, 0.20))
    make_limb(bm, (0.52, -0.02, 0.72), (0.58, -0.14, 0.38), 0.16, 0.19)
    make_blob(bm, (0.58, -0.18, 0.26), (0.22, 0.23, 0.20))


def paint_golem_terracota(p, n, ny, cav):
    terracotta = (0.72, 0.32, 0.20)
    kiln_dark = (0.45, 0.19, 0.14)
    ochre_rim = (0.86, 0.48, 0.28)
    ember = (1.0, 0.68, 0.22)
    col = lerp_rgb(kiln_dark, terracotta, clamp(ny * 0.7 + 0.3))
    if cav > 0.2:
        col = lerp_rgb(col, ochre_rim, clamp(cav * 0.5))
    # Glowing furnace core in center of chest (-Y)
    chest_dist = math.hypot(p.x, (p.z - 0.58) * 1.15)
    if p.y < -0.18 and chest_dist < 0.16:
        t = clamp(1.0 - chest_dist / 0.16)
        return lerp_rgb((0.95, 0.38, 0.12), (1.0, 0.86, 0.38), t)
    # Glowing visor eyes
    if p.y < -0.18 and 0.75 < ny < 0.85 and abs(p.x) < 0.12:
        return (1.0, 0.82, 0.30)
    # Deep cracks glow like hot kiln clay
    if cav < -0.45:
        col = lerp_rgb(col, ember, clamp((-cav - 0.45) * 1.35))
    return col


# =============================================================================
# 4. ANCIÃO MOLDADO (Friendly Wise Clay Elder NPC — Rounded Warm Silhouette)
# =============================================================================
def build_anciao_moldado(bm):
    # Cozy grounded bell robe (wide flat clay skirt base so he sits firmly on ground)
    make_blob(bm, (0.0, 0.0, 0.14), (0.31, 0.29, 0.16), kind="cyl")
    make_blob(bm, (0.0, 0.0, 0.36), (0.27, 0.25, 0.26))
    make_blob(bm, (0.0, 0.0, 0.56), (0.24, 0.22, 0.20))
    # Warm shoulder shawl
    make_blob(bm, (0.0, 0.02, 0.66), (0.29, 0.23, 0.12))
    # Friendly round head
    make_blob(bm, (0.0, -0.02, 0.78), (0.18, 0.17, 0.17))
    # Big flowing sculpted clay beard (front -Y)
    make_blob(bm, (0.0, -0.16, 0.66), (0.15, 0.11, 0.16))
    make_blob(bm, (0.0, -0.18, 0.54), (0.11, 0.09, 0.13))
    make_blob(bm, (-0.09, -0.16, 0.72), (0.07, 0.06, 0.06))  # mustache L
    make_blob(bm, (0.09, -0.16, 0.72), (0.07, 0.06, 0.06))   # mustache R
    # Round artisan wide-brim clay hat
    make_blob(bm, (0.0, 0.01, 0.88), (0.31, 0.29, 0.065))
    make_blob(bm, (0.0, 0.03, 0.96), (0.19, 0.19, 0.14))
    # Gentle arms + sculpting staff with glowing clay lantern tip
    make_limb(bm, (-0.24, 0.0, 0.60), (-0.22, -0.14, 0.45), 0.08, 0.075)
    make_limb(bm, (0.24, 0.0, 0.60), (0.28, -0.14, 0.52), 0.08, 0.075)
    make_limb(bm, (0.31, -0.16, 0.04), (0.31, -0.16, 0.92), 0.036, 0.04)
    make_blob(bm, (0.31, -0.16, 0.97), (0.09, 0.09, 0.09))


def paint_anciao_moldado(p, n, ny, cav):
    robe_sage = (0.38, 0.54, 0.45)
    shawl_gold = (0.82, 0.66, 0.36)
    beard_cream = (0.94, 0.90, 0.82)
    clay_skin = (0.84, 0.68, 0.54)
    hat_ochre = (0.68, 0.48, 0.30)

    col = lerp_rgb((0.28, 0.42, 0.35), robe_sage, clamp(ny * 1.4))
    # Shoulder shawl
    if 0.56 < ny < 0.70:
        col = shawl_gold
    # Beard on front
    if p.y < -0.09 and 0.42 < ny < 0.74 and abs(p.x) < 0.16:
        col = beard_cream
    # Face
    if 0.70 <= ny < 0.84 and p.y < -0.05:
        col = clay_skin
        if 0.04 < abs(p.x) < 0.10 and 0.76 < ny < 0.81 and p.y < -0.13:
            return (0.18, 0.16, 0.15)
    # Hat
    if ny >= 0.83:
        col = lerp_rgb(hat_ochre, (0.80, 0.60, 0.38), clamp((ny - 0.83) * 4.0))
    # Staff & warm lantern tip
    if p.x > 0.24 and p.y < -0.08:
        if ny > 0.85:
            return (1.0, 0.88, 0.52)
        return (0.48, 0.34, 0.22)
    return col


# =============================================================================
# 5. MESA DE ESCULTURA (Altar / Forno Central de Cozimento)
# =============================================================================
def build_mesa_escultura(bm):
    # Heavy circular stepped clay pedestal
    make_blob(bm, (0.0, 0.0, 0.12), (0.95, 0.95, 0.16), kind="cyl")
    make_blob(bm, (0.0, 0.0, 0.38), (0.76, 0.76, 0.24), kind="cyl")
    # Sculpting tabletop rim
    make_blob(bm, (0.0, 0.0, 0.60), (0.88, 0.88, 0.10), kind="cyl")
    # Domed clay kiln / furnace body resting slightly back (+Y)
    make_blob(bm, (0.0, 0.14, 0.92), (0.56, 0.52, 0.46))
    # Chimney crown at top
    make_blob(bm, (0.0, 0.14, 1.38), (0.22, 0.22, 0.18), kind="cyl")
    make_blob(bm, (0.0, 0.14, 1.52), (0.28, 0.28, 0.07), kind="cyl")
    # Arched kiln mouth frame facing front (-Y)
    for i in range(9):
        a = i * math.pi / 8
        ax = math.cos(a) * 0.26
        az = 0.72 + math.sin(a) * 0.28
        make_blob(bm, (ax, -0.34, az), (0.09, 0.10, 0.09))
    # Glowing clay ember mound inside the mouth
    make_blob(bm, (0.0, -0.22, 0.76), (0.20, 0.18, 0.14))
    # Sculpted potter's clay bowls/pots resting on the front ledge
    make_blob(bm, (-0.52, -0.36, 0.75), (0.14, 0.14, 0.13))
    make_blob(bm, (0.54, -0.32, 0.73), (0.11, 0.11, 0.15))
    # Rune stones around base
    for i in range(6):
        ang = i * math.tau / 6 + 0.5
        make_blob(bm, (math.cos(ang) * 0.82, math.sin(ang) * 0.82, 0.28), (0.13, 0.13, 0.16))


def paint_mesa_escultura(p, n, ny, cav):
    stone_clay = (0.64, 0.56, 0.48)
    terracotta = (0.76, 0.43, 0.28)
    rim_cream = (0.84, 0.74, 0.58)
    col = stone_clay
    if 0.34 < ny < 0.46:
        col = rim_cream
    elif ny >= 0.46:
        col = lerp_rgb(terracotta, (0.58, 0.31, 0.22), clamp((ny - 0.46) * 1.4))
    # Glowing hearth / kiln fire in front arch (-Y)
    fire_dist = math.hypot(p.x, (p.z - 0.76) * 1.1)
    if p.y < -0.15 and fire_dist < 0.22:
        t = clamp(1.0 - fire_dist / 0.22)
        return lerp_rgb((0.96, 0.44, 0.14), (1.0, 0.88, 0.42), t)
    # Potter bowls on table
    if abs(p.x) > 0.36 and p.y < -0.15 and 0.44 < ny < 0.62:
        return (0.48, 0.66, 0.62) if p.x < 0 else (0.78, 0.58, 0.34)
    return col


# =============================================================================
# 6. FRAGMENTO ARCANO (Arcane Crystal in Sculpted Clay Lotus Base)
# =============================================================================
def build_fragmento_arcano(bm):
    # Curled clay lotus base
    make_blob(bm, (0.0, 0.0, 0.10), (0.24, 0.24, 0.12))
    for i in range(5):
        a = i * math.tau / 5
        make_blob(bm, (math.cos(a) * 0.20, math.sin(a) * 0.20, 0.18), (0.11, 0.11, 0.14),
                  rot=(math.sin(a) * 0.4, -math.cos(a) * 0.4, 0))
    # Central tall faceted arcane crystal + 2 side shards
    make_blob(bm, (0.0, 0.0, 0.52), (0.17, 0.17, 0.38), kind="crystal")
    make_blob(bm, (-0.14, 0.06, 0.36), (0.09, 0.09, 0.22), rot=(0.15, -0.35, 0), kind="crystal")
    make_blob(bm, (0.14, -0.05, 0.38), (0.09, 0.09, 0.24), rot=(-0.15, 0.32, 0), kind="crystal")


def paint_fragmento_arcano(p, n, ny, cav):
    if ny < 0.26:
        return (0.64, 0.54, 0.48)
    return lerp_rgb((0.68, 0.42, 0.96), (0.98, 0.82, 1.0), clamp((ny - 0.26) / 0.74))


def export_glb(obj, filename):
    path = os.path.join(ASSETS_DIR, filename)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    # Export with vertex colors (COLOR_0) + normals + Y-up
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_normals=True,
        export_attributes=True,
        export_apply=True,
    )
    size_kb = os.path.getsize(path) / 1024.0
    print(f"  -> Exported {filename} ({size_kb:.1f} KB)")


def render_preview(objs):
    """Arrange all sculpted models in a showcase lineup and render a clay preview PNG."""
    spacing = 1.45
    start_x = -spacing * (len(objs) - 1) * 0.5
    for idx, obj in enumerate(objs):
        obj.location = (start_x + idx * spacing, 0.0, 0.0)

    # Add warm ground plane
    bpy.ops.mesh.primitive_plane_add(size=20.0, location=(0, 0, -0.01))
    ground = bpy.context.active_object
    gmat = bpy.data.materials.new("GroundMat")
    gmat.use_nodes = True
    gmat.node_tree.nodes.clear()
    gout = gmat.node_tree.nodes.new("ShaderNodeOutputMaterial")
    gbsdf = gmat.node_tree.nodes.new("ShaderNodeBsdfPrincipled")
    gbsdf.inputs["Base Color"].default_value = (0.30, 0.42, 0.26, 1.0)
    gbsdf.inputs["Roughness"].default_value = 0.92
    gmat.node_tree.links.new(gbsdf.outputs["BSDF"], gout.inputs["Surface"])
    ground.data.materials.append(gmat)

    # Camera looking at front (-Y -> +Y)
    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 42
    cam = bpy.data.objects.new("PreviewCam", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (0.0, -10.8, 2.7)
    direction = Vector((0.0, 0.0, 0.62)) - cam.location
    cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cam

    # Warm clay 3-point lighting
    for name, loc, energy, color in [
        ("KeyLight", (-3.5, -5.0, 5.5), 420, (1.0, 0.94, 0.84)),
        ("FillLight", (4.5, -3.5, 3.0), 160, (0.82, 0.92, 1.0)),
        ("RimLight", (0.0, 5.0, 4.0), 280, (1.0, 0.88, 0.72)),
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
    scene.world.use_nodes = True
    bg = next((n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg:
        bg.inputs[0].default_value = (0.50, 0.62, 0.46, 1.0)
        bg.inputs[1].default_value = 0.85
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 480
    scene.render.filepath = os.path.join(BLENDER_DIR, "preview_models.png")

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLENDER_DIR, "clay_magic_models.blend"))
    try:
        bpy.ops.render.render(write_still=True)
        print("Rendered showcase preview -> blender/preview_models.png")
    except Exception as exc:
        print(f"Preview render skipped (headless GPU): {exc}")


def main():
    clear_scene()
    specs = [
        ("MoldadoErrante", "moldado_errante.glb", build_moldado_errante, paint_moldado_errante, 0.025, 0.015, 0.026, 3800, 1.0),
        ("MagoRachado",    "mago_rachado.glb",    build_mago_rachado,    paint_mago_rachado,    0.024, 0.014, 0.022, 4000, 1.0),
        ("GolemTerracota", "golem_terracota.glb", build_golem_terracota, paint_golem_terracota, 0.030, 0.020, 0.032, 4800, 1.0),
        ("AnciaoMoldado",  "anciao_moldado.glb",  build_anciao_moldado,  paint_anciao_moldado,  0.024, 0.013, 0.000, 3800, 1.0),
        ("MesaEscultura",  "mesa_escultura.glb",  build_mesa_escultura,  paint_mesa_escultura,  0.032, 0.016, 0.000, 4600, 1.45),
        ("FragmentoArcano","fragmento_arcano.glb",build_fragmento_arcano,paint_fragmento_arcano,0.020, 0.010, 0.000, 2200, 0.85),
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

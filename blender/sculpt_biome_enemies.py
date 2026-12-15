"""
Clay Magic — Os Moldados
Vivid Hand-Sculpted Clay Biome Enemies & Bosses Pipeline (Blender 5.2 + Cycles)

Generates 12 museum-grade articulated .glb + Cycles-baked clay-skin .png figurines
matching the exact handcrafted clay miniature aesthetic of moldado_errante,
mago_rachado, and golem_terracota:
  1. ourico      — Ouriço de Barro (Pântano)
  2. matriarca   — Matriarca Micélio (Boss Pântano)
  3. xama        — Xamã Caveira (Deserto)
  4. escriba     — Arqui-Escriba do Vazio (Boss Deserto)
  5. porcelana   — Esculpido de Porcelana (Porcelana)
  6. gargula     — Gárgula Esmaltada (Porcelana)
  7. imperatriz  — Imperatriz de Porcelana (Boss Porcelana)
  8. fundido     — Bruto Fundido (Fornalha)
  9. brasa       — Brasa Viva (Fornalha)
 10. fornalha    — Senhor da Fornalha / Titã de Obsidiana (Boss Fornalha)
 11. sombra      — Eco Sem Forma (Abismo)
 12. artesao     — O Primeiro Artesão (Boss Final Abismo)

Usage:
  blender --background --python blender/sculpt_biome_enemies.py -- --only ourico,matriarca
"""

import os
import sys
import math
import bpy
import bmesh
from mathutils import Vector, Euler, noise

ROOT = "/home/danzx/.gemini/antigravity/scratch/clay-magic-rpg"
ASSETS_DIR = os.path.join(ROOT, "assets")
os.makedirs(ASSETS_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for col in (
        bpy.data.meshes, bpy.data.materials, bpy.data.textures,
        bpy.data.images, bpy.data.cameras, bpy.data.lights
    ):
        for block in list(col):
            if block.users == 0:
                col.remove(block)


def hex_lin(h):
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    return (r ** 2.2, g ** 2.2, b ** 2.2, 1.0)


def make_vivid_clay_material(
    name,
    base_hex,
    dark_hex=None,
    edge_hex=None,
    emissive_hex=None,
    emissive_strength=0.0,
    rough=0.88,
    grain_scale=40.0,
    rock_cracks=False,
    glow_cracks_hex=None,
    glow_cracks_hi=None,
    glow_cracks_strength=1.05,
    wood_grain=False,
    ao_dist=0.35,
):
    """
    Rich Cycles procedural clay-skin shader that bakes vivid sculptural details:
    - Raytraced Ambient Occlusion + sharpened Pointiness cavity/edge highlights
    - Optional Voronoi carved clay cracks (dark fissures OR glowing lava/kintsugi/spore/void veins!)
    - Hand-kneaded clay mottling & tactile micro-variation
    """
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = rough
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    base_col = hex_lin(base_hex)
    if emissive_strength > 0.01 and not glow_cracks_hex:
        ec = hex_lin(emissive_hex or base_hex)
        bsdf.inputs["Base Color"].default_value = ec
        bsdf.inputs["Emission Color"].default_value = ec
        bsdf.inputs["Emission Strength"].default_value = emissive_strength
        return mat

    dark_col = hex_lin(dark_hex) if dark_hex else (base_col[0] * 0.16, base_col[1] * 0.14, base_col[2] * 0.13, 1.0)
    edge_col = hex_lin(edge_hex) if edge_hex else (
        min(1.0, base_col[0] * 1.40),
        min(1.0, base_col[1] * 1.35),
        min(1.0, base_col[2] * 1.28),
        1.0,
    )

    tc = nt.nodes.new("ShaderNodeTexCoord")

    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 16
    ao.inputs["Distance"].default_value = ao_dist

    ramp_ao = nt.nodes.new("ShaderNodeValToRGB")
    ramp_ao.color_ramp.elements[0].position = 0.26
    ramp_ao.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    ramp_ao.color_ramp.elements[1].position = 0.84
    ramp_ao.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(ao.outputs["AO"], ramp_ao.inputs["Fac"])

    geom = nt.nodes.new("ShaderNodeNewGeometry")
    ramp_edge = nt.nodes.new("ShaderNodeValToRGB")
    ramp_edge.color_ramp.elements[0].position = 0.515
    ramp_edge.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    ramp_edge.color_ramp.elements[1].position = 0.595
    ramp_edge.color_ramp.elements[1].color = (0.68, 0.68, 0.68, 1.0)
    nt.links.new(geom.outputs["Pointiness"], ramp_edge.inputs["Fac"])

    ramp_cav = nt.nodes.new("ShaderNodeValToRGB")
    ramp_cav.color_ramp.elements[0].position = 0.42
    ramp_cav.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    ramp_cav.color_ramp.elements[1].position = 0.505
    ramp_cav.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(geom.outputs["Pointiness"], ramp_cav.inputs["Fac"])

    noise_node = nt.nodes.new("ShaderNodeTexNoise")
    noise_node.inputs["Scale"].default_value = grain_scale
    noise_node.inputs["Detail"].default_value = 6.0
    noise_node.inputs["Roughness"].default_value = 0.66

    if wood_grain:
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (12.0, 12.0, 1.6)
        nt.links.new(tc.outputs["Object"], mapping.inputs["Vector"])
        nt.links.new(mapping.outputs["Vector"], noise_node.inputs["Vector"])
    else:
        nt.links.new(tc.outputs["Object"], noise_node.inputs["Vector"])

    mix_mottle = nt.nodes.new("ShaderNodeMix")
    mix_mottle.data_type = 'RGBA'
    mix_mottle.inputs["A"].default_value = (base_col[0] * 0.80, base_col[1] * 0.78, base_col[2] * 0.76, 1.0)
    mix_mottle.inputs["B"].default_value = (min(1.0, base_col[0] * 1.18), min(1.0, base_col[1] * 1.14), min(1.0, base_col[2] * 1.10), 1.0)
    nt.links.new(noise_node.outputs["Fac"], mix_mottle.inputs["Factor"])

    mix_edge = nt.nodes.new("ShaderNodeMix")
    mix_edge.data_type = 'RGBA'
    mix_edge.inputs["B"].default_value = edge_col
    nt.links.new(ramp_edge.outputs["Color"], mix_edge.inputs["Factor"])
    nt.links.new(mix_mottle.outputs["Result"], mix_edge.inputs["A"])

    mul_ao = nt.nodes.new("ShaderNodeMath")
    mul_ao.operation = 'MULTIPLY'
    nt.links.new(ramp_ao.outputs["Color"], mul_ao.inputs[0])
    nt.links.new(ramp_cav.outputs["Color"], mul_ao.inputs[1])

    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = 'RGBA'
    mix_ao.inputs["A"].default_value = dark_col
    nt.links.new(mul_ao.outputs["Value"], mix_ao.inputs["Factor"])
    nt.links.new(mix_edge.outputs["Result"], mix_ao.inputs["B"])

    final_col_socket = mix_ao.outputs["Result"]

    if rock_cracks or glow_cracks_hex:
        vor = nt.nodes.new("ShaderNodeTexVoronoi")
        vor.feature = 'DISTANCE_TO_EDGE'
        vor.inputs["Scale"].default_value = 9.2 if glow_cracks_hex else 11.0
        dist_mix = nt.nodes.new("ShaderNodeMix")
        dist_mix.data_type = 'VECTOR'
        dist_mix.inputs["Factor"].default_value = 0.08
        nt.links.new(tc.outputs["Object"], dist_mix.inputs["A"])
        nt.links.new(noise_node.outputs["Color"], dist_mix.inputs["B"])
        nt.links.new(dist_mix.outputs["Result"], vor.inputs["Vector"])

        ramp_crack = nt.nodes.new("ShaderNodeValToRGB")
        ramp_crack.color_ramp.elements[0].position = 0.015
        ramp_crack.color_ramp.elements[0].color = (1.0, 1.0, 1.0, 1.0)
        ramp_crack.color_ramp.elements[1].position = 0.088 if glow_cracks_hex else 0.062
        ramp_crack.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1.0)
        nt.links.new(vor.outputs["Distance"], ramp_crack.inputs["Fac"])

        if rock_cracks and not glow_cracks_hex:
            mix_rc = nt.nodes.new("ShaderNodeMix")
            mix_rc.data_type = 'RGBA'
            mix_rc.inputs["B"].default_value = dark_col
            nt.links.new(ramp_crack.outputs["Color"], mix_rc.inputs["Factor"])
            nt.links.new(final_col_socket, mix_rc.inputs["A"])
            final_col_socket = mix_rc.outputs["Result"]

        if glow_cracks_hex:
            inv_ao = nt.nodes.new("ShaderNodeMath")
            inv_ao.operation = 'SUBTRACT'
            inv_ao.inputs[0].default_value = 1.0
            nt.links.new(ramp_ao.outputs["Color"], inv_ao.inputs[1])

            ramp_seam = nt.nodes.new("ShaderNodeValToRGB")
            ramp_seam.color_ramp.elements[0].position = 0.56
            ramp_seam.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
            ramp_seam.color_ramp.elements[1].position = 0.92
            ramp_seam.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
            nt.links.new(inv_ao.outputs["Value"], ramp_seam.inputs["Fac"])

            mix_bounce = nt.nodes.new("ShaderNodeMix")
            mix_bounce.data_type = 'RGBA'
            mix_bounce.inputs["B"].default_value = hex_lin(glow_cracks_hex)
            nt.links.new(ramp_seam.outputs["Color"], mix_bounce.inputs["Factor"])
            nt.links.new(final_col_socket, mix_bounce.inputs["A"])
            final_col_socket = mix_bounce.outputs["Result"]

            crack_mask = nt.nodes.new("ShaderNodeMath")
            crack_mask.operation = 'MAXIMUM'
            nt.links.new(ramp_seam.outputs["Color"], crack_mask.inputs[0])

            mul_vc = nt.nodes.new("ShaderNodeMath")
            mul_vc.operation = 'MULTIPLY'
            mul_vc.inputs[1].default_value = 0.65
            nt.links.new(ramp_crack.outputs["Color"], mul_vc.inputs[0])
            nt.links.new(mul_vc.outputs["Value"], crack_mask.inputs[1])

            glow_ramp = nt.nodes.new("ShaderNodeValToRGB")
            glow_ramp.color_ramp.elements[0].position = 0.16
            glow_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
            e_mid = glow_ramp.color_ramp.elements.new(0.55)
            e_mid.color = hex_lin(glow_cracks_hex)
            glow_ramp.color_ramp.elements[2].position = 0.92
            glow_ramp.color_ramp.elements[2].color = hex_lin(glow_cracks_hi or glow_cracks_hex)
            nt.links.new(crack_mask.outputs["Value"], glow_ramp.inputs["Fac"])

            nt.links.new(glow_ramp.outputs["Color"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = glow_cracks_strength

    nt.links.new(final_col_socket, bsdf.inputs["Base Color"])
    return mat


def add_clay_slab(bm, loc, scale, rot=(0, 0, 0), kind="rock", segs=14, rings=10,
                  facet=0.14, lump=0.055, seed=0.0, mat_idx=0):
    if kind == "rock":
        ret = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    elif kind == "sphere":
        ret = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    elif kind == "cone":
        ret = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=True, segments=segs, radius1=1.0, radius2=0.06, depth=2.0)
    elif kind == "cyl":
        ret = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=True, segments=segs, radius1=1.0, radius2=1.0, depth=2.0)
    elif kind == "crystal":
        ret = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=True, segments=6, radius1=1.0, radius2=0.04, depth=2.3)
    else:
        ret = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)

    verts = ret["verts"]
    rot_m = Euler(rot, 'XYZ').to_matrix().to_4x4()
    sx, sy, sz = scale
    lx, ly, lz = loc
    soff = Vector((seed * 4.1, seed * 2.7 + 1.3, seed * 3.3))

    for v in verts:
        p = v.co.copy()
        if facet > 0.001:
            n = p.normalized()
            f = abs(math.sin(n.x * 3.1 + seed) * math.cos(n.y * 2.9 - seed) * math.sin(n.z * 3.3 + seed * 0.5))
            p *= (1.0 - facet * f)
        if lump > 0.001:
            p *= (1.0 + noise.noise(p * 1.9 + soff) * lump)
        p = rot_m @ Vector((p.x * sx, p.y * sy, p.z * sz)) + Vector((lx, ly, lz))
        v.co = p

    vset = set(verts)
    for f in bm.faces:
        if f.verts[0] in vset:
            f.material_index = mat_idx
            f.smooth = (kind != "crystal")
    return verts


def add_clay_limb(bm, a, b, r1, r2, mat_idx=0, segs=12, lump=0.04, seed=0.0):
    va, vb = Vector(a), Vector(b)
    diff = vb - va
    length = diff.length
    if length < 1e-4:
        return
    mid = (va + vb) * 0.5
    q = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    rot = q.to_euler('XYZ')
    ret = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=True, segments=segs, radius1=r1, radius2=r2, depth=length)
    rot_m = rot.to_matrix().to_4x4()
    soff = Vector((seed * 2.9, seed * 1.7, seed * 3.1))
    for v in ret["verts"]:
        p = v.co.copy()
        if lump > 0.001:
            p.x *= (1.0 + noise.noise(p * 3.0 + soff) * lump)
            p.y *= (1.0 + noise.noise(p * 3.0 + soff + Vector((5, 2, 1))) * lump)
        v.co = rot_m @ p + mid
    vset = set(ret["verts"])
    for f in bm.faces:
        if f.verts[0] in vset:
            f.material_index = mat_idx
            f.smooth = True
    add_clay_slab(bm, a, (r1, r1, r1), kind="sphere", segs=10, rings=7, facet=0.05, lump=lump, seed=seed + 1, mat_idx=mat_idx)
    add_clay_slab(bm, b, (r2, r2, r2), kind="sphere", segs=10, rings=7, facet=0.05, lump=lump, seed=seed + 2, mat_idx=mat_idx)


def add_sculpted_hand(bm, ox, oy, oz, scale=1.0, flip=1, mat_idx=0, glow_idx=1):
    """5-fingered hand-sculpted clay hand (in Blender Z-up, -Y forward)."""
    add_clay_slab(bm, (ox, oy, oz), (0.14 * scale, 0.08 * scale, 0.14 * scale), kind="rock", facet=0.16, lump=0.05, seed=flip * 3, mat_idx=mat_idx)
    add_clay_slab(bm, (ox, oy - 0.05 * scale, oz), (0.055 * scale, 0.04 * scale, 0.055 * scale), kind="sphere", facet=0, lump=0, mat_idx=glow_idx)
    fingers = [
        (-0.13 * flip, -0.02, -0.02, -0.22 * flip, -0.09, 0.12, 0.036),
        (-0.085 * flip, -0.01, 0.11, -0.105 * flip, -0.08, 0.28, 0.033),
        (-0.02 * flip, -0.01, 0.13, -0.02 * flip, -0.09, 0.32, 0.035),
        (0.05 * flip, -0.01, 0.12, 0.07 * flip, -0.08, 0.28, 0.033),
        (0.11 * flip, -0.02, 0.09, 0.15 * flip, -0.07, 0.22, 0.028),
    ]
    for idx, (bx, by, bz, tx, ty, tz, r) in enumerate(fingers):
        mx, my, mz = (bx + tx) * 0.5, (by + ty) * 0.45, (bz + tz) * 0.54 + 0.02
        add_clay_limb(bm, (ox + bx * scale, oy + by * scale, oz + bz * scale), (ox + mx * scale, oy + my * scale, oz + mz * scale), r * scale, r * 0.82 * scale, mat_idx=mat_idx, segs=8, seed=idx)
        add_clay_limb(bm, (ox + mx * scale, oy + my * scale, oz + mz * scale), (ox + tx * scale, oy + ty * scale, oz + tz * scale), r * 0.8 * scale, r * 0.52 * scale, mat_idx=mat_idx, segs=8, seed=idx + 10)


def build_sculpted_part(name, pivot, materials, build_fn, remesh_voxel=0.0, target_tris=1200, accent_fn=None):
    bm = bmesh.new()
    build_fn(bm)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for m in materials:
        mesh.materials.append(m)

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    if remesh_voxel > 0.0:
        rm = obj.modifiers.new("SculptRemesh", 'REMESH')
        rm.mode = 'VOXEL'
        rm.voxel_size = remesh_voxel
        rm.use_smooth_shade = True
        bpy.ops.object.modifier_apply(modifier=rm.name)

        sm = obj.modifiers.new("ClayPinchSmooth", 'SMOOTH')
        sm.factor = 0.35
        sm.iterations = 2
        bpy.ops.object.modifier_apply(modifier=sm.name)

        tex = bpy.data.textures.new(f"{name}_SculptGrain", type='CLOUDS')
        tex.noise_scale = 0.14
        tex.noise_depth = 3
        dp = obj.modifiers.new("ClayToolMarks", 'DISPLACE')
        dp.texture = tex
        dp.texture_coords = 'LOCAL'
        dp.strength = 0.0085
        dp.mid_level = 0.5
        bpy.ops.object.modifier_apply(modifier=dp.name)

        est = len(obj.data.polygons) * 2
        if est > target_tris:
            dc = obj.modifiers.new("GameRetopo", 'DECIMATE')
            dc.ratio = max(0.05, min(1.0, target_tris / float(est)))
            dc.use_collapse_triangulate = True
            bpy.ops.object.modifier_apply(modifier=dc.name)

    tri = obj.modifiers.new("Tri", 'TRIANGULATE')
    bpy.ops.object.modifier_apply(modifier=tri.name)

    if accent_fn:
        bm2 = bmesh.new()
        accent_fn(bm2)
        bmesh.ops.triangulate(bm2, faces=bm2.faces[:])
        m2 = bpy.data.meshes.new(f"{name}_acc")
        bm2.to_mesh(m2)
        bm2.free()
        for m in materials:
            m2.materials.append(m)
        o2 = bpy.data.objects.new(f"{name}_acc", m2)
        bpy.context.collection.objects.link(o2)

        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        o2.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.join()

    obj.location = Vector(pivot)
    return obj


# =============================================================================
# 1. OURIÇO DE BARRO (Spore Swamp — Exact Reference Spiky Clay Urchin!)
# =============================================================================
def create_ourico():
    mat_body = make_vivid_clay_material("OuricoClay", "765a6c", dark_hex="21131d", edge_hex="a38598", rock_cracks=True, grain_scale=36.0)
    mat_spike = make_vivid_clay_material("OuricoSpike", "947488", dark_hex="2a1924", edge_hex="c2a2b6", grain_scale=44.0)
    mat_eye = make_vivid_clay_material("OuricoEye", "ffe442", emissive_hex="ffe442", emissive_strength=1.2)
    mat_sock = make_vivid_clay_material("OuricoSock", "180e14", dark_hex="0b0609", rough=0.95)
    mats = [mat_body, mat_spike, mat_eye, mat_sock]
    parts = []

    def build_torso(bm):
        add_clay_slab(bm, (0, 0, 0), (0.34, 0.34, 0.32), kind="rock", facet=0.14, lump=0.06, seed=1, mat_idx=0)
        spikes = [
            (0, 0, 1), (0.72, 0, 0.68), (-0.72, 0, 0.68), (0, -0.68, 0.72), (0, 0.72, 0.68),
            (0.95, -0.18, 0.16), (-0.95, -0.18, 0.16), (0.9, 0.42, 0.12), (-0.9, 0.42, 0.12),
            (0.52, 0.84, 0.24), (-0.52, 0.84, 0.24), (0, 0.98, -0.08),
            (0.66, -0.65, -0.22), (-0.66, -0.65, -0.22), (0.56, -0.52, 0.60), (-0.56, -0.52, 0.60),
            (0.58, 0.58, -0.42), (-0.58, 0.58, -0.42),
        ]
        for idx, (dx, dy, dz) in enumerate(spikes):
            v = Vector((dx, dy, dz)).normalized()
            add_clay_limb(bm, v * 0.24, v * 0.50, 0.082, 0.015, mat_idx=1, segs=8, lump=0.05, seed=idx + 10)

    parts.append(build_sculpted_part("torso", (0, 0, 0.42), mats, build_torso, remesh_voxel=0.018, target_tris=1850))

    def build_head(bm):
        add_clay_limb(bm, (-0.19, -0.02, 0.09), (-0.03, -0.05, 0.04), 0.044, 0.034, mat_idx=0, segs=8, seed=31)
        add_clay_limb(bm, (0.19, -0.02, 0.09), (0.03, -0.05, 0.04), 0.044, 0.034, mat_idx=0, segs=8, seed=32)

    def head_acc(bm):
        for sx in (-0.11, 0.11):
            add_clay_slab(bm, (sx, -0.04, 0.0), (0.068, 0.038, 0.058), kind="sphere", facet=0, lump=0, mat_idx=3)
            add_clay_slab(bm, (sx, -0.062, 0.0), (0.050, 0.028, 0.044), kind="sphere", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("head", (0, -0.27, 0.44), mats, build_head, remesh_voxel=0.013, target_tris=650, accent_fn=head_acc))

    for side, name in ((-1, "leg_L"), (1, "leg_R")):
        def build_leg(bm, s=side):
            add_clay_limb(bm, (0, 0, 0), (0, -0.02, -0.14), 0.082, 0.072, mat_idx=0, segs=10, seed=40 + s)
            add_clay_slab(bm, (0, -0.05, -0.15), (0.088, 0.105, 0.048), kind="rock", facet=0.14, lump=0.04, seed=42 + s, mat_idx=0)
        parts.append(build_sculpted_part(name, (side * 0.14, 0, 0.18), mats, build_leg, remesh_voxel=0.014, target_tris=420))

    return parts


# =============================================================================
# 2. MATRIARCA MICÉLIO (Spore Swamp Boss)
# =============================================================================
def create_matriarca():
    mat_trunk = make_vivid_clay_material("MatriarcaTrunk", "8c7662", dark_hex="1d1610", edge_hex="bdab93", rock_cracks=True, grain_scale=30.0)
    mat_cap = make_vivid_clay_material("MatriarcaCap", "7e4f6c", dark_hex="21101d", edge_hex="b37b9d", glow_cracks_hex="2ddbc2", glow_cracks_hi="7effed", glow_cracks_strength=0.85)
    mat_glow = make_vivid_clay_material("MatriarcaGlow", "5ef7e2", emissive_hex="5ef7e2", emissive_strength=1.25)
    mat_spot = make_vivid_clay_material("MatriarcaSpot", "ffd980", emissive_hex="ffd980", emissive_strength=0.65)
    mat_vine = make_vivid_clay_material("MatriarcaVine", "4c7356", dark_hex="122116", edge_hex="78ab82", rock_cracks=True)
    mats = [mat_trunk, mat_cap, mat_glow, mat_spot, mat_vine]
    parts = []

    def build_torso(bm):
        add_clay_limb(bm, (0, 0, -0.38), (0, 0, 0.34), 0.30, 0.22, mat_idx=0, segs=12, lump=0.08, seed=1)
        for r in range(6):
            a = r * math.tau / 6
            add_clay_limb(bm, (math.cos(a) * 0.22, math.sin(a) * 0.22, -0.14), (math.cos(a) * 0.48, math.sin(a) * 0.48, -0.39), 0.10, 0.05, mat_idx=0, segs=8, seed=10 + r)

    def torso_acc(bm):
        add_clay_slab(bm, (0, -0.22, 0.06), (0.14, 0.08, 0.19), kind="sphere", facet=0.08, lump=0.04, mat_idx=2)

    parts.append(build_sculpted_part("torso", (0, 0, 0.42), mats, build_torso, remesh_voxel=0.02, target_tris=1500, accent_fn=torso_acc))

    def build_head(bm):
        add_clay_slab(bm, (0, 0, 0.18), (0.72, 0.72, 0.24), kind="rock", facet=0.14, lump=0.07, seed=21, mat_idx=1)
        add_clay_slab(bm, (0, 0, 0.36), (0.44, 0.44, 0.16), kind="rock", facet=0.16, lump=0.06, seed=22, mat_idx=1)
        add_clay_slab(bm, (0, -0.18, -0.02), (0.24, 0.14, 0.14), kind="rock", facet=0.18, lump=0.05, seed=23, mat_idx=0)

    def head_acc(bm):
        add_clay_slab(bm, (0, 0, 0.04), (0.60, 0.60, 0.12), kind="sphere", facet=0.06, lump=0.03, mat_idx=2)
        for s in range(9):
            a = s * math.tau / 9
            add_clay_slab(bm, (math.cos(a) * 0.44, math.sin(a) * 0.44, 0.28), (0.095, 0.095, 0.045), kind="sphere", facet=0, lump=0.03, mat_idx=3)
        for sx in (-0.12, 0.12):
            add_clay_slab(bm, (sx, -0.28, -0.05), (0.065, 0.035, 0.048), kind="sphere", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("head", (0, 0, 0.76), mats, build_head, remesh_voxel=0.022, target_tris=1800, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            add_clay_limb(bm, (0, 0, 0), (s * 0.28, -0.18, -0.16), 0.10, 0.065, mat_idx=4, segs=9, lump=0.07, seed=30 + s)
            add_clay_limb(bm, (s * 0.28, -0.18, -0.16), (s * 0.44, -0.40, -0.32), 0.065, 0.025, mat_idx=4, segs=8, lump=0.07, seed=35 + s)
        def arm_acc(bm, s=side):
            add_clay_slab(bm, (s * 0.36, -0.30, -0.24), (0.07, 0.07, 0.12), kind="crystal", facet=0, lump=0, mat_idx=2)
        parts.append(build_sculpted_part(name, (side * 0.26, -0.05, 0.48), mats, build_arm, remesh_voxel=0.017, target_tris=900, accent_fn=arm_acc))

    for side, name in ((-1, "leg_L"), (1, "leg_R")):
        def build_leg(bm, s=side):
            add_clay_limb(bm, (0, 0, 0), (s * 0.08, -0.06, -0.20), 0.12, 0.095, mat_idx=0, segs=8, seed=40 + s)
        parts.append(build_sculpted_part(name, (side * 0.18, 0, 0.20), mats, build_leg, remesh_voxel=0.017, target_tris=420))

    def build_extra(bm):
        for k in range(6):
            a = k * math.tau / 6
            add_clay_slab(bm, (math.cos(a) * 0.60, math.sin(a) * 0.60, 0.04 * math.sin(k * 2)), (0.085, 0.085, 0.085), kind="sphere", facet=0.05, lump=0.04, mat_idx=2)
    parts.append(build_sculpted_part("extra", (0, 0, 0.58), mats, build_extra, remesh_voxel=0.0, target_tris=600))

    return parts


# =============================================================================
# 3. XAMÃ CAVEIRA (Terracotta Desert — Exact Reference Horned Skull Shaman!)
# =============================================================================
def create_xama():
    mat_robe = make_vivid_clay_material("XamaRobe", "634480", dark_hex="1b0f29", edge_hex="9672ba", grain_scale=44.0)
    mat_moss = make_vivid_clay_material("XamaMoss", "5d7c52", dark_hex="1a2816", edge_hex="8db07e", grain_scale=42.0)
    mat_bone = make_vivid_clay_material("XamaBone", "ede0c8", dark_hex="574836", edge_hex="fff7e8", rock_cracks=True, grain_scale=38.0)
    mat_wood = make_vivid_clay_material("XamaWood", "7c5436", dark_hex="211309", edge_hex="ad7c56", wood_grain=True)
    mat_crys = make_vivid_clay_material("XamaCrys", "d07dff", emissive_hex="d07dff", emissive_strength=1.25)
    mat_sock = make_vivid_clay_material("XamaSock", "120b18", dark_hex="07040a", rough=0.95)
    mats = [mat_robe, mat_moss, mat_bone, mat_wood, mat_crys, mat_sock]
    parts = []

    def build_torso(bm):
        add_clay_limb(bm, (0, 0, -0.40), (0, 0, 0.24), 0.29, 0.16, mat_idx=0, segs=14, lump=0.06, seed=1)
        add_clay_limb(bm, (0, -0.03, -0.34), (0, -0.02, 0.12), 0.22, 0.14, mat_idx=1, segs=12, lump=0.06, seed=2)
        add_clay_slab(bm, (0, 0, -0.02), (0.21, 0.19, 0.055), kind="sphere", facet=0.08, lump=0.04, seed=3, mat_idx=3)
        add_clay_slab(bm, (0.17, -0.12, -0.08), (0.075, 0.06, 0.09), kind="rock", facet=0.14, lump=0.04, seed=4, mat_idx=3)

    def torso_acc(bm):
        add_clay_slab(bm, (0, -0.17, 0.15), (0.055, 0.04, 0.095), kind="crystal", facet=0, lump=0, mat_idx=4)

    parts.append(build_sculpted_part("torso", (0, 0, 0.44), mats, build_torso, remesh_voxel=0.017, target_tris=1500, accent_fn=torso_acc))

    def build_head(bm):
        add_clay_slab(bm, (0, 0.04, 0.05), (0.21, 0.20, 0.22), kind="rock", facet=0.14, lump=0.05, seed=11, mat_idx=0)
        add_clay_slab(bm, (0, -0.09, 0.04), (0.15, 0.14, 0.16), kind="rock", facet=0.16, lump=0.04, seed=12, mat_idx=2)
        add_clay_slab(bm, (0, -0.12, -0.08), (0.095, 0.08, 0.075), kind="rock", facet=0.16, lump=0.04, seed=13, mat_idx=2)
        for s in (-1, 1):
            add_clay_limb(bm, (s * 0.11, -0.05, 0.14), (s * 0.23, -0.07, 0.27), 0.045, 0.028, mat_idx=2, segs=8, seed=14 + s)
            add_clay_limb(bm, (s * 0.23, -0.07, 0.27), (s * 0.26, -0.11, 0.41), 0.028, 0.010, mat_idx=2, segs=8, seed=16 + s)

    def head_acc(bm):
        for sx in (-0.056, 0.056):
            add_clay_slab(bm, (sx, -0.20, 0.04), (0.042, 0.025, 0.045), kind="sphere", facet=0, lump=0, mat_idx=5)
            add_clay_slab(bm, (sx, -0.215, 0.04), (0.022, 0.018, 0.022), kind="sphere", facet=0, lump=0, mat_idx=4)

    parts.append(build_sculpted_part("head", (0, 0, 0.72), mats, build_head, remesh_voxel=0.014, target_tris=1250, accent_fn=head_acc))

    def build_arm_l(bm):
        add_clay_limb(bm, (0, 0, 0), (-0.08, -0.10, -0.22), 0.072, 0.054, mat_idx=0, segs=8, seed=20)
        add_clay_slab(bm, (-0.09, -0.12, -0.24), (0.058, 0.058, 0.058), kind="rock", facet=0.14, lump=0.04, seed=21, mat_idx=1)
    parts.append(build_sculpted_part("arm_L", (-0.21, 0, 0.56), mats, build_arm_l, remesh_voxel=0.014, target_tris=520))

    def build_arm_r(bm):
        add_clay_limb(bm, (0, 0, 0), (0.09, -0.12, -0.18), 0.072, 0.054, mat_idx=0, segs=8, seed=22)
        add_clay_limb(bm, (0.14, -0.16, -0.52), (0.15, -0.18, 0.34), 0.038, 0.030, mat_idx=3, segs=8, lump=0.06, seed=23)
        add_clay_limb(bm, (0.15, -0.18, 0.34), (0.06, -0.22, 0.47), 0.030, 0.018, mat_idx=3, segs=7, lump=0.05, seed=24)

    def arm_r_acc(bm):
        add_clay_slab(bm, (0.14, -0.22, 0.30), (0.075, 0.075, 0.14), kind="crystal", facet=0, lump=0, mat_idx=4)

    parts.append(build_sculpted_part("arm_R", (0.21, 0, 0.56), mats, build_arm_r, remesh_voxel=0.014, target_tris=780, accent_fn=arm_r_acc))

    def build_extra(bm):
        for k in range(3):
            a = k * math.tau / 3
            add_clay_slab(bm, (math.cos(a) * 0.38, math.sin(a) * 0.38, 0.05), (0.05, 0.05, 0.10), kind="crystal", facet=0, lump=0, mat_idx=4)
    parts.append(build_sculpted_part("extra", (0, 0, 0.74), mats, build_extra, remesh_voxel=0.0, target_tris=320))

    return parts


# =============================================================================
# 4. ARQUI-ESCRIBA DO VAZIO (Terracotta Desert Boss)
# =============================================================================
def create_escriba():
    mat_robe = make_vivid_clay_material("EscribaRobe", "412859", dark_hex="12091c", edge_hex="78539c", glow_cracks_hex="a44eff", glow_cracks_hi="e6a8ff", glow_cracks_strength=0.9)
    mat_gold = make_vivid_clay_material("EscribaGold", "e8be5a", dark_hex="594112", edge_hex="fff0a8", rough=0.55)
    mat_void = make_vivid_clay_material("EscribaVoid", "140b20", dark_hex="07030c", rough=0.95)
    mat_glow = make_vivid_clay_material("EscribaGlow", "e38eff", emissive_hex="e38eff", emissive_strength=1.35)
    mat_blade = make_vivid_clay_material("EscribaBlade", "261838", dark_hex="0c0614", edge_hex="a46be0", glow_cracks_hex="c86eff", glow_cracks_hi="f2c2ff", glow_cracks_strength=1.1)
    mats = [mat_robe, mat_gold, mat_void, mat_glow, mat_blade]
    parts = []

    def build_torso(bm):
        add_clay_limb(bm, (0, 0, -0.36), (0, 0, 0.30), 0.28, 0.20, mat_idx=0, segs=14, lump=0.06, seed=1)
        add_clay_slab(bm, (0, 0, 0.24), (0.36, 0.24, 0.12), kind="rock", facet=0.16, lump=0.05, seed=2, mat_idx=0)
        add_clay_slab(bm, (0, -0.14, 0.24), (0.28, 0.10, 0.06), kind="rock", facet=0.12, lump=0.03, seed=3, mat_idx=1)

    def torso_acc(bm):
        add_clay_slab(bm, (0, -0.22, 0.12), (0.085, 0.05, 0.15), kind="crystal", facet=0, lump=0, mat_idx=3)

    parts.append(build_sculpted_part("torso", (0, 0, 0.52), mats, build_torso, remesh_voxel=0.019, target_tris=1600, accent_fn=torso_acc))

    def build_head(bm):
        add_clay_limb(bm, (0, 0, -0.06), (0, 0.07, 0.34), 0.21, 0.04, mat_idx=0, segs=12, lump=0.05, seed=10)
        add_clay_slab(bm, (0, -0.06, 0.04), (0.14, 0.13, 0.15), kind="sphere", facet=0.06, lump=0.02, mat_idx=2)

    def head_acc(bm):
        for sx in (-0.052, 0.052):
            add_clay_slab(bm, (sx, -0.17, 0.05), (0.035, 0.022, 0.028), kind="sphere", facet=0, lump=0, mat_idx=3)

    parts.append(build_sculpted_part("head", (0, 0, 0.86), mats, build_head, remesh_voxel=0.015, target_tris=980, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            add_clay_limb(bm, (0, 0, 0), (s * 0.24, -0.18, -0.18), 0.105, 0.075, mat_idx=0, segs=9, seed=20 + s)
        def arm_acc(bm, s=side):
            add_clay_slab(bm, (s * 0.28, -0.22, -0.20), (0.08, 0.08, 0.08), kind="sphere", facet=0, lump=0, mat_idx=3)
        parts.append(build_sculpted_part(name, (side * 0.28, 0, 0.68), mats, build_arm, remesh_voxel=0.016, target_tris=650, accent_fn=arm_acc))

    def build_extra(bm):
        for i in range(6):
            a = i * math.tau / 6
            ox, oy, oz = math.cos(a) * 0.58, 0.14 + math.sin(a) * 0.20, 0.18 + math.sin(a) * 0.26
            add_clay_limb(bm, (ox, oy, oz - 0.18), (ox, oy, oz + 0.26), 0.048, 0.010, mat_idx=4, segs=6, seed=30 + i)
            add_clay_slab(bm, (ox, oy, oz - 0.20), (0.05, 0.05, 0.09), kind="crystal", facet=0, lump=0, mat_idx=3 if i % 2 else 1)
    parts.append(build_sculpted_part("extra", (0, 0, 0.72), mats, build_extra, remesh_voxel=0.0, target_tris=720))

    return parts


# =============================================================================
# 5. ESCULPIDO DE PORCELANA (Porcelain Peaks mob — White & Gold Kintsugi Knight!)
# =============================================================================
def create_porcelana():
    mat_porc = make_vivid_clay_material("PorcWhite", "e6f0f8", dark_hex="607891", edge_hex="ffffff", rough=0.42, glow_cracks_hex="e3bd56", glow_cracks_hi="ffea96", glow_cracks_strength=0.72)
    mat_blue = make_vivid_clay_material("PorcBlue", "456fb2", dark_hex="16294a", edge_hex="7da8e8", rough=0.45)
    mat_cyan = make_vivid_clay_material("PorcCyan", "5ceeff", emissive_hex="5ceeff", emissive_strength=1.25)
    mat_gold = make_vivid_clay_material("PorcGold", "e8c460", dark_hex="634914", edge_hex="fff1ad", rough=0.45)
    mats = [mat_porc, mat_blue, mat_cyan, mat_gold]
    parts = []

    def build_torso(bm):
        add_clay_limb(bm, (0, 0, -0.22), (0, 0, 0.26), 0.14, 0.21, mat_idx=0, segs=12, lump=0.03, seed=1)
        add_clay_slab(bm, (0, 0, 0.04), (0.19, 0.16, 0.05), kind="sphere", facet=0.08, lump=0.02, mat_idx=3)
        for s in (-1, 1):
            add_clay_slab(bm, (s * 0.21, 0, 0.24), (0.12, 0.11, 0.085), kind="rock", facet=0.14, lump=0.03, seed=2 + s, mat_idx=1)

    parts.append(build_sculpted_part("torso", (0, 0, 0.52), mats, build_torso, remesh_voxel=0.015, target_tris=1200))

    def build_head(bm):
        add_clay_slab(bm, (0, 0, 0.04), (0.14, 0.14, 0.17), kind="sphere", facet=0.08, lump=0.02, seed=10, mat_idx=0)

    def head_acc(bm):
        for sx in (-0.048, 0.048):
            add_clay_slab(bm, (sx, -0.13, 0.05), (0.034, 0.02, 0.024), kind="sphere", facet=0, lump=0, mat_idx=2)
        add_clay_slab(bm, (0, 0, 0.20), (0.05, 0.05, 0.10), kind="crystal", facet=0, lump=0, mat_idx=3)

    parts.append(build_sculpted_part("head", (0, 0, 0.84), mats, build_head, remesh_voxel=0.013, target_tris=720, accent_fn=head_acc))

    def build_arm_l(bm):
        add_clay_limb(bm, (0, 0, 0), (-0.05, -0.06, -0.34), 0.062, 0.048, mat_idx=0, segs=9, seed=20)
        add_clay_slab(bm, (-0.06, -0.05, -0.18), (0.08, 0.045, 0.19), kind="rock", facet=0.12, lump=0.02, mat_idx=1)
    parts.append(build_sculpted_part("arm_L", (-0.23, 0, 0.72), mats, build_arm_l, remesh_voxel=0.014, target_tris=560))

    def build_arm_r(bm):
        add_clay_limb(bm, (0, 0, 0), (0.05, -0.08, -0.32), 0.062, 0.048, mat_idx=0, segs=9, seed=21)

    def arm_r_acc(bm):
        add_clay_limb(bm, (0.06, -0.10, -0.32), (0.06, -0.58, -0.26), 0.052, 0.010, mat_idx=2, segs=6, lump=0)

    parts.append(build_sculpted_part("arm_R", (0.23, 0, 0.72), mats, build_arm_r, remesh_voxel=0.014, target_tris=520, accent_fn=arm_r_acc))

    for side, name in ((-1, "leg_L"), (1, "leg_R")):
        def build_leg(bm, s=side):
            add_clay_limb(bm, (0, 0, 0), (0, 0, -0.30), 0.068, 0.052, mat_idx=0, segs=8, seed=30 + s)
        parts.append(build_sculpted_part(name, (side * 0.09, 0, 0.30), mats, build_leg, remesh_voxel=0.014, target_tris=420))

    return parts


# =============================================================================
# 6. GÁRGULA ESMALTADA (Porcelain Peaks Winged Caster)
# =============================================================================
def create_gargula():
    mat_porc = make_vivid_clay_material("GargPorc", "e2edf6", dark_hex="536b84", edge_hex="ffffff", rough=0.42, glow_cracks_hex="e0be5a", glow_cracks_hi="ffed9e", glow_cracks_strength=0.68)
    mat_blue = make_vivid_clay_material("GargBlue", "3f6ab0", dark_hex="132545", edge_hex="7da8e8", rough=0.45)
    mat_cyan = make_vivid_clay_material("GargCyan", "5ceeff", emissive_hex="5ceeff", emissive_strength=1.3)
    mat_gold = make_vivid_clay_material("GargGold", "e8c460", dark_hex="634914", edge_hex="fff1ad", rough=0.45)
    mats = [mat_porc, mat_blue, mat_cyan, mat_gold]
    parts = []

    def build_torso(bm):
        add_clay_slab(bm, (0, 0, 0.04), (0.20, 0.16, 0.24), kind="rock", facet=0.14, lump=0.03, seed=1, mat_idx=0)
        add_clay_slab(bm, (0, 0, -0.14), (0.16, 0.14, 0.06), kind="sphere", facet=0.1, lump=0.02, mat_idx=3)

    def torso_acc(bm):
        add_clay_slab(bm, (0, -0.14, 0.06), (0.09, 0.06, 0.12), kind="crystal", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("torso", (0, 0, 0.56), mats, build_torso, remesh_voxel=0.015, target_tris=960, accent_fn=torso_acc))

    def build_head(bm):
        add_clay_slab(bm, (0, 0, 0.02), (0.14, 0.15, 0.15), kind="rock", facet=0.14, lump=0.03, seed=10, mat_idx=0)
        for s in (-1, 1):
            add_clay_limb(bm, (s * 0.09, 0.0, 0.11), (s * 0.21, 0.09, 0.26), 0.042, 0.012, mat_idx=1, segs=7, seed=12 + s)

    def head_acc(bm):
        for sx in (-0.05, 0.05):
            add_clay_slab(bm, (sx, -0.14, 0.03), (0.036, 0.022, 0.026), kind="sphere", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("head", (0, -0.05, 0.86), mats, build_head, remesh_voxel=0.014, target_tris=780, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_wing(bm, s=side):
            add_clay_limb(bm, (0, 0, 0), (s * 0.44, 0.10, 0.20), 0.058, 0.032, mat_idx=1, segs=7, seed=20 + s)
            add_clay_limb(bm, (s * 0.44, 0.10, 0.20), (s * 0.65, 0.14, -0.06), 0.034, 0.014, mat_idx=3, segs=6, seed=22 + s)
            add_clay_slab(bm, (s * 0.34, 0.11, 0.02), (0.25, 0.04, 0.16), rot=(0, s * 0.22, 0), kind="rock", facet=0.12, lump=0.03, mat_idx=0)
        parts.append(build_sculpted_part(name, (side * 0.18, 0.06, 0.68), mats, build_wing, remesh_voxel=0.016, target_tris=720))

    def build_extra(bm):
        for k in range(3):
            a = k * math.tau / 3
            add_clay_slab(bm, (math.cos(a) * 0.40, math.sin(a) * 0.40, 0.08), (0.055, 0.055, 0.11), kind="crystal", facet=0, lump=0, mat_idx=2)
    parts.append(build_sculpted_part("extra", (0, 0, 0.68), mats, build_extra, remesh_voxel=0.0, target_tris=320))

    return parts


# =============================================================================
# 7. IMPERATRIZ DE PORCELANA (Porcelain Peaks Boss)
# =============================================================================
def create_imperatriz():
    mat_porc = make_vivid_clay_material("ImpPorc", "ecf4fb", dark_hex="5a7594", edge_hex="ffffff", rough=0.40, glow_cracks_hex="e5c258", glow_cracks_hi="ffef9c", glow_cracks_strength=0.75)
    mat_blue = make_vivid_clay_material("ImpBlue", "3a65ad", dark_hex="122342", edge_hex="78a6e8", rough=0.42)
    mat_gold = make_vivid_clay_material("ImpGold", "ebca64", dark_hex="634812", edge_hex="fff4b5", rough=0.42)
    mat_cyan = make_vivid_clay_material("ImpCyan", "68f2ff", emissive_hex="68f2ff", emissive_strength=1.35)
    mats = [mat_porc, mat_blue, mat_gold, mat_cyan]
    parts = []

    def build_torso(bm):
        add_clay_limb(bm, (0, 0, -0.50), (0, 0, 0.06), 0.42, 0.18, mat_idx=0, segs=16, lump=0.04, seed=1)
        add_clay_limb(bm, (0, -0.04, -0.46), (0, -0.04, 0.05), 0.28, 0.14, mat_idx=1, segs=12, lump=0.04, seed=2)
        add_clay_limb(bm, (0, 0, 0.05), (0, 0, 0.34), 0.16, 0.22, mat_idx=0, segs=12, lump=0.03, seed=3)
        add_clay_slab(bm, (0, 0, 0.06), (0.21, 0.18, 0.055), kind="sphere", facet=0.08, lump=0.02, mat_idx=2)
        for s in (-1, 1):
            add_clay_slab(bm, (s * 0.25, 0, 0.30), (0.14, 0.13, 0.09), kind="rock", facet=0.14, lump=0.03, seed=4 + s, mat_idx=1)

    parts.append(build_sculpted_part("torso", (0, 0, 0.52), mats, build_torso, remesh_voxel=0.018, target_tris=1700))

    def build_head(bm):
        add_clay_slab(bm, (0, 0, 0.04), (0.145, 0.145, 0.165), kind="sphere", facet=0.06, lump=0.02, mat_idx=0)
        for k in range(-2, 3):
            ang = k * 0.48
            h = 0.29 if k == 0 else (0.21 if abs(k) == 1 else 0.15)
            add_clay_limb(bm, (math.sin(ang) * 0.11, -math.cos(ang) * 0.08, 0.16), (math.sin(ang) * 0.15, -math.cos(ang) * 0.10, 0.16 + h), 0.034, 0.008, mat_idx=2 if k == 0 else 1, segs=6, seed=10 + k)

    def head_acc(bm):
        for sx in (-0.05, 0.05):
            add_clay_slab(bm, (sx, -0.14, 0.05), (0.035, 0.02, 0.024), kind="sphere", facet=0, lump=0, mat_idx=3)

    parts.append(build_sculpted_part("head", (0, 0, 0.92), mats, build_head, remesh_voxel=0.014, target_tris=1050, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            add_clay_limb(bm, (0, 0, 0), (s * 0.15, -0.14, -0.32), 0.072, 0.052, mat_idx=0, segs=8, seed=20 + s)
        def arm_acc(bm, s=side):
            add_clay_slab(bm, (s * 0.17, -0.18, -0.35), (0.08, 0.08, 0.16), kind="crystal", facet=0, lump=0, mat_idx=3)
        parts.append(build_sculpted_part(name, (side * 0.26, 0, 0.78), mats, build_arm, remesh_voxel=0.015, target_tris=600, accent_fn=arm_acc))

    def build_extra(bm):
        for m in range(8):
            a = m * math.tau / 8
            add_clay_slab(bm, (math.cos(a) * 0.56, math.sin(a) * 0.56, 0.08 + math.sin(a * 2) * 0.14), (0.09, 0.024, 0.15), rot=(0, 0, a), kind="crystal", facet=0, lump=0, mat_idx=3 if m % 2 else 2)
    parts.append(build_sculpted_part("extra", (0, 0, 0.78), mats, build_extra, remesh_voxel=0.0, target_tris=520))

    return parts


# =============================================================================
# 8. BRUTO FUNDIDO (Furnace Crater mob — Volcanic Basalt & Molten Lava Brute!)
# =============================================================================
def create_fundido():
    mat_rock = make_vivid_clay_material("FundRock", "3c302e", dark_hex="120c0a", edge_hex="6e5752", glow_cracks_hex="ff5c10", glow_cracks_hi="ffcb38", glow_cracks_strength=1.2, grain_scale=30.0)
    mat_lava = make_vivid_clay_material("FundLava", "ff7e1a", emissive_hex="ff881e", emissive_strength=1.35)
    mat_eye = make_vivid_clay_material("FundEye", "ffc938", emissive_hex="ffc938", emissive_strength=1.4)
    mats = [mat_rock, mat_lava, mat_eye]
    parts = []

    def build_torso(bm):
        add_clay_slab(bm, (0, 0, 0.08), (0.34, 0.26, 0.30), kind="rock", facet=0.26, lump=0.07, seed=1, mat_idx=0)
        for sx in (-0.15, 0.15):
            add_clay_slab(bm, (sx, -0.15, 0.18), (0.14, 0.11, 0.12), kind="rock", facet=0.25, lump=0.06, seed=3 + sx, mat_idx=0)
        add_clay_slab(bm, (0, 0.08, 0.26), (0.30, 0.22, 0.16), kind="rock", facet=0.25, lump=0.06, seed=5, mat_idx=0)

    def torso_acc(bm):
        add_clay_slab(bm, (0, -0.18, 0.08), (0.15, 0.10, 0.18), kind="sphere", facet=0.1, lump=0.04, mat_idx=1)

    parts.append(build_sculpted_part("torso", (0, 0, 0.48), mats, build_torso, remesh_voxel=0.018, target_tris=1500, accent_fn=torso_acc))

    def build_head(bm):
        add_clay_slab(bm, (0, 0, 0.02), (0.18, 0.17, 0.16), kind="rock", facet=0.24, lump=0.06, seed=10, mat_idx=0)
        for s in (-1, 1):
            add_clay_limb(bm, (s * 0.12, 0, 0.10), (s * 0.23, -0.04, 0.26), 0.046, 0.014, mat_idx=0, segs=7, seed=12 + s)

    def head_acc(bm):
        for sx in (-0.06, 0.06):
            add_clay_slab(bm, (sx, -0.16, 0.03), (0.042, 0.026, 0.028), kind="sphere", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("head", (0, -0.06, 0.82), mats, build_head, remesh_voxel=0.015, target_tris=900, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            add_clay_slab(bm, (s * 0.04, 0, 0.02), (0.17, 0.16, 0.16), kind="rock", facet=0.25, lump=0.06, seed=20 + s, mat_idx=0)
            add_clay_limb(bm, (s * 0.04, 0, -0.06), (s * 0.09, -0.07, -0.38), 0.12, 0.14, mat_idx=0, segs=9, seed=22 + s)
        def arm_acc(bm, s=side):
            add_clay_slab(bm, (s * 0.10, -0.09, -0.40), (0.14, 0.14, 0.13), kind="rock", facet=0.18, lump=0.04, mat_idx=1)
        parts.append(build_sculpted_part(name, (side * 0.35, 0, 0.66), mats, build_arm, remesh_voxel=0.017, target_tris=1000, accent_fn=arm_acc))

    for side, name in ((-1, "leg_L"), (1, "leg_R")):
        def build_leg(bm, s=side):
            add_clay_limb(bm, (0, 0, 0), (0, -0.02, -0.26), 0.115, 0.125, mat_idx=0, segs=9, seed=30 + s)
        parts.append(build_sculpted_part(name, (side * 0.15, 0, 0.26), mats, build_leg, remesh_voxel=0.016, target_tris=620))

    return parts


# =============================================================================
# 9. BRASA VIVA (Furnace Crater Floating Magma Elemental)
# =============================================================================
def create_brasa():
    mat_core = make_vivid_clay_material("BrasaCore", "ff6c14", dark_hex="7a1c04", edge_hex="ffe059", glow_cracks_hex="ffaa20", glow_cracks_hi="fff49c", glow_cracks_strength=1.4)
    mat_rock = make_vivid_clay_material("BrasaRock", "342927", dark_hex="100b0a", edge_hex="634f4b", glow_cracks_hex="ff5c10", glow_cracks_hi="ffbe30", glow_cracks_strength=0.95)
    mat_eye = make_vivid_clay_material("BrasaEye", "fff59e", emissive_hex="fff59e", emissive_strength=1.5)
    mats = [mat_core, mat_rock, mat_eye]
    parts = []

    def build_torso(bm):
        add_clay_slab(bm, (0, 0, 0), (0.24, 0.24, 0.28), kind="rock", facet=0.22, lump=0.07, seed=1, mat_idx=0)
        add_clay_slab(bm, (0, 0, 0.26), (0.14, 0.14, 0.22), kind="crystal", facet=0.06, lump=0.03, mat_idx=0)

    parts.append(build_sculpted_part("torso", (0, 0, 0.54), mats, build_torso, remesh_voxel=0.016, target_tris=900))

    def build_head(bm):
        for s in (-1, 1):
            add_clay_limb(bm, (s * 0.13, 0.02, 0.14), (s * 0.24, 0.06, 0.29), 0.044, 0.012, mat_idx=1, segs=6, seed=10 + s)

    def head_acc(bm):
        for sx in (-0.075, 0.075):
            add_clay_slab(bm, (sx, -0.06, 0.04), (0.05, 0.03, 0.038), kind="sphere", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("head", (0, -0.18, 0.58), mats, build_head, remesh_voxel=0.014, target_tris=460, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            add_clay_slab(bm, (s * 0.08, -0.06, -0.06), (0.09, 0.09, 0.16), kind="crystal", facet=0.08, lump=0.03, mat_idx=0)
        parts.append(build_sculpted_part(name, (side * 0.26, 0, 0.56), mats, build_arm, remesh_voxel=0.0, target_tris=320))

    def build_extra(bm):
        for k in range(5):
            a = k * math.tau / 5
            add_clay_slab(bm, (math.cos(a) * 0.42, math.sin(a) * 0.42, math.sin(k * 1.7) * 0.10), (0.105, 0.095, 0.095), kind="rock", facet=0.26, lump=0.06, seed=20 + k, mat_idx=1)
    parts.append(build_sculpted_part("extra", (0, 0, 0.54), mats, build_extra, remesh_voxel=0.016, target_tris=780))

    return parts


# =============================================================================
# 10. SENHOR DA FORNALHA / TITÃ DE OBSIDIANA (Exact Right-Side Boss of Reference!)
# =============================================================================
def create_fornalha():
    mat_obs = make_vivid_clay_material(
        "FornObsidian", "3a2e2c", dark_hex="120c0a", edge_hex="725b56",
        glow_cracks_hex="ff5a0e", glow_cracks_hi="ffca33", glow_cracks_strength=1.3,
        grain_scale=28.0, ao_dist=0.40
    )
    mat_armor = make_vivid_clay_material(
        "FornArmor", "473632", dark_hex="160d0b", edge_hex="84675f",
        glow_cracks_hex="ff6414", glow_cracks_hi="ffd042", glow_cracks_strength=1.15,
        grain_scale=32.0, ao_dist=0.38
    )
    mat_lava = make_vivid_clay_material("FornLava", "ff7c18", emissive_hex="ff8a22", emissive_strength=1.45)
    mat_eye = make_vivid_clay_material("FornEye", "ffc933", emissive_hex="ffc933", emissive_strength=1.5)
    mats = [mat_obs, mat_armor, mat_lava, mat_eye]
    parts = []

    def build_torso(bm):
        # Broad volcanic obsidian chest & articulated armor slabs with deep magma crevices
        add_clay_slab(bm, (0, 0.02, 0.08), (0.31, 0.23, 0.27), kind="rock", facet=0.26, lump=0.06, seed=1, mat_idx=0)
        for sx in (-0.155, 0.155):
            add_clay_slab(bm, (sx, -0.17, 0.21), (0.155, 0.11, 0.12), rot=(0.12, sx * 0.8, 0), kind="rock", facet=0.28, lump=0.05, seed=2 + sx, mat_idx=1)
        for rz in (0.04, -0.07):
            for sx in (-0.095, 0.095):
                add_clay_slab(bm, (sx, -0.17, rz), (0.095, 0.075, 0.068), kind="rock", facet=0.25, lump=0.05, seed=5 + rz + sx, mat_idx=1)
        # Waist armored tasset / loincloth plate
        add_clay_slab(bm, (0, -0.12, -0.17), (0.16, 0.12, 0.14), kind="rock", facet=0.24, lump=0.05, seed=9, mat_idx=1)
        add_clay_slab(bm, (0, 0.08, 0.28), (0.34, 0.22, 0.17), kind="rock", facet=0.26, lump=0.06, seed=10, mat_idx=0)

    def torso_acc(bm):
        # Blazing molten lava core shining between every chest & rib plate!
        add_clay_slab(bm, (0, -0.13, 0.12), (0.19, 0.12, 0.21), kind="sphere", facet=0.08, lump=0.03, mat_idx=2)

    parts.append(build_sculpted_part("torso", (0, 0, 0.50), mats, build_torso, remesh_voxel=0.018, target_tris=2000, accent_fn=torso_acc))

    def build_head(bm):
        # Horned volcanic demon-skull helmet!
        add_clay_slab(bm, (0, -0.04, 0.04), (0.17, 0.16, 0.18), kind="rock", facet=0.26, lump=0.05, seed=20, mat_idx=0)
        add_clay_slab(bm, (0, -0.16, -0.05), (0.13, 0.09, 0.085), kind="rock", facet=0.24, lump=0.04, seed=21, mat_idx=1)
        for s in (-1, 1):
            add_clay_limb(bm, (s * 0.11, -0.02, 0.13), (s * 0.26, -0.04, 0.27), 0.056, 0.032, mat_idx=0, segs=8, seed=22 + s)
            add_clay_limb(bm, (s * 0.26, -0.04, 0.27), (s * 0.22, -0.09, 0.45), 0.032, 0.010, mat_idx=1, segs=7, seed=24 + s)

    def head_acc(bm):
        for sx in (-0.062, 0.062):
            add_clay_slab(bm, (sx, -0.185, 0.055), (0.042, 0.024, 0.026), kind="sphere", facet=0, lump=0, mat_idx=3)
        add_clay_slab(bm, (0, -0.215, -0.04), (0.075, 0.028, 0.028), kind="sphere", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("head", (0, -0.05, 0.86), mats, build_head, remesh_voxel=0.015, target_tris=1250, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            # Colossal spiked obsidian pauldron + magma-cracked forearm + gauntlets!
            add_clay_slab(bm, (s * 0.07, 0, 0.05), (0.22, 0.21, 0.19), kind="rock", facet=0.28, lump=0.06, seed=30 + s, mat_idx=1)
            add_clay_limb(bm, (s * 0.16, 0, 0.18), (s * 0.30, 0.02, 0.38), 0.068, 0.014, mat_idx=1, segs=7, seed=32 + s)
            add_clay_limb(bm, (s * 0.20, 0, 0.08), (s * 0.36, 0.02, 0.20), 0.052, 0.012, mat_idx=0, segs=6, seed=34 + s)
            add_clay_slab(bm, (s * 0.12, -0.04, -0.16), (0.135, 0.135, 0.15), kind="rock", facet=0.26, lump=0.05, seed=36 + s, mat_idx=0)
            add_clay_slab(bm, (s * 0.14, -0.10, -0.34), (0.165, 0.165, 0.165), kind="rock", facet=0.28, lump=0.06, seed=38 + s, mat_idx=1)
            for idx, off in enumerate((-0.06, 0.0, 0.06)):
                add_clay_slab(bm, (s * 0.14 + off, -0.22, -0.45), (0.048, 0.062, 0.072), kind="rock", facet=0.2, lump=0.03, seed=40 + idx, mat_idx=0)

        def arm_acc(bm, s=side):
            add_clay_slab(bm, (s * 0.11, -0.03, -0.06), (0.105, 0.105, 0.065), kind="sphere", facet=0, lump=0, mat_idx=2)
            add_clay_slab(bm, (s * 0.13, -0.08, -0.24), (0.11, 0.11, 0.065), kind="sphere", facet=0, lump=0, mat_idx=2)

        parts.append(build_sculpted_part(name, (side * 0.37, 0, 0.70), mats, build_arm, remesh_voxel=0.018, target_tris=1400, accent_fn=arm_acc))

    for side, name in ((-1, "leg_L"), (1, "leg_R")):
        def build_leg(bm, s=side):
            add_clay_slab(bm, (s * 0.02, 0, -0.09), (0.14, 0.14, 0.13), kind="rock", facet=0.26, lump=0.05, seed=50 + s, mat_idx=1)
            add_clay_slab(bm, (s * 0.03, 0, -0.24), (0.13, 0.13, 0.125), kind="rock", facet=0.26, lump=0.05, seed=52 + s, mat_idx=0)
            add_clay_slab(bm, (s * 0.03, -0.05, -0.35), (0.13, 0.16, 0.075), kind="rock", facet=0.24, lump=0.04, seed=54 + s, mat_idx=1)

        def leg_acc(bm, s=side):
            add_clay_slab(bm, (s * 0.025, -0.04, -0.17), (0.10, 0.10, 0.055), kind="sphere", facet=0, lump=0, mat_idx=2)

        parts.append(build_sculpted_part(name, (side * 0.17, 0, 0.38), mats, build_leg, remesh_voxel=0.017, target_tris=900, accent_fn=leg_acc))

    def build_extra(bm):
        for k in (-1, 0, 1):
            add_clay_limb(bm, (k * 0.18, 0.16, 0.26), (k * 0.30, 0.30, 0.56), 0.075, 0.015, mat_idx=1, segs=7, seed=60 + k)
    parts.append(build_sculpted_part("extra", (0, 0, 0.54), mats, build_extra, remesh_voxel=0.016, target_tris=680))

    return parts


# =============================================================================
# 11. ECO SEM FORMA (Abyss of the Broken Mold mob)
# =============================================================================
def create_sombra():
    mat_void = make_vivid_clay_material("SombVoid", "3d2856", dark_hex="120a1f", edge_hex="7854a3", glow_cracks_hex="a856ff", glow_cracks_hi="ffda73", glow_cracks_strength=0.95)
    mat_clay = make_vivid_clay_material("SombClay", "8c778e", dark_hex="2a1e30", edge_hex="c4aec6", glow_cracks_hex="ffd25a", glow_cracks_hi="fff2a6", glow_cracks_strength=1.0)
    mat_gold = make_vivid_clay_material("SombGold", "ffd86b", emissive_hex="ffd86b", emissive_strength=1.35)
    mat_purp = make_vivid_clay_material("SombPurp", "d684ff", emissive_hex="d684ff", emissive_strength=1.3)
    mats = [mat_void, mat_clay, mat_gold, mat_purp]
    parts = []

    def build_torso(bm):
        add_clay_limb(bm, (0, 0, -0.30), (0, 0, 0.24), 0.08, 0.25, mat_idx=0, segs=12, lump=0.07, seed=1)

    def torso_acc(bm):
        add_clay_slab(bm, (0, -0.14, 0.12), (0.10, 0.06, 0.14), kind="crystal", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("torso", (0, 0, 0.54), mats, build_torso, remesh_voxel=0.016, target_tris=1100, accent_fn=torso_acc))

    def build_head(bm):
        add_clay_slab(bm, (0, 0, 0.04), (0.155, 0.145, 0.185), kind="rock", facet=0.18, lump=0.05, seed=10, mat_idx=1)

    def head_acc(bm):
        for sx in (-0.05, 0.05):
            add_clay_slab(bm, (sx, -0.14, 0.05), (0.036, 0.022, 0.026), kind="sphere", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("head", (0, 0, 0.86), mats, build_head, remesh_voxel=0.014, target_tris=720, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            add_clay_limb(bm, (0, 0, 0), (s * 0.16, -0.20, -0.24), 0.072, 0.045, mat_idx=0, segs=8, seed=20 + s)
        def arm_acc(bm, s=side):
            add_clay_slab(bm, (s * 0.18, -0.24, -0.26), (0.065, 0.065, 0.13), kind="crystal", facet=0, lump=0, mat_idx=3)
        parts.append(build_sculpted_part(name, (side * 0.26, 0, 0.70), mats, build_arm, remesh_voxel=0.015, target_tris=520, accent_fn=arm_acc))

    def build_extra(bm):
        for k in range(4):
            a = k * math.tau / 4
            add_clay_slab(bm, (math.cos(a) * 0.44, math.sin(a) * 0.44, 0.10), (0.06, 0.06, 0.12), kind="crystal", facet=0, lump=0, mat_idx=3 if k % 2 else 2)
    parts.append(build_sculpted_part("extra", (0, 0, 0.62), mats, build_extra, remesh_voxel=0.0, target_tris=380))

    return parts


# =============================================================================
# 12. O PRIMEIRO ARTESÃO (Abyss Final Boss — Sculptor Deity + 4 Giant Clay Hands!)
# =============================================================================
def create_artesao():
    mat_clay = make_vivid_clay_material(
        "ArtClay", "997e88", dark_hex="2a1d26", edge_hex="d6bcc6",
        glow_cracks_hex="ffbc38", glow_cracks_hi="fff4a8", glow_cracks_strength=1.25,
        grain_scale=30.0, ao_dist=0.38
    )
    mat_hand = make_vivid_clay_material(
        "ArtHand", "8c7380", dark_hex="231822", edge_hex="c9b0bd",
        glow_cracks_hex="c46eff", glow_cracks_hi="ffd973", glow_cracks_strength=0.9,
        grain_scale=34.0
    )
    mat_gold = make_vivid_clay_material("ArtGold", "ffd45e", emissive_hex="ffd86b", emissive_strength=1.45)
    mat_purp = make_vivid_clay_material("ArtPurp", "b964ff", emissive_hex="c478ff", emissive_strength=1.35)
    mats = [mat_clay, mat_hand, mat_gold, mat_purp]
    parts = []

    def build_torso(bm):
        add_clay_limb(bm, (0, 0, -0.38), (0, 0, 0.34), 0.16, 0.32, mat_idx=0, segs=14, lump=0.06, seed=1)
        for sx in (-0.18, 0.18):
            add_clay_slab(bm, (sx, -0.10, 0.24), (0.14, 0.11, 0.13), kind="rock", facet=0.22, lump=0.05, seed=3 + sx, mat_idx=0)

    def torso_acc(bm):
        add_clay_slab(bm, (0, 0, -0.44), (0.58, 0.58, 0.08), kind="sphere", facet=0.05, lump=0.03, mat_idx=3)
        add_clay_slab(bm, (0, 0, -0.40), (0.36, 0.36, 0.075), kind="sphere", facet=0.05, lump=0.02, mat_idx=2)
        add_clay_slab(bm, (0, -0.18, 0.12), (0.15, 0.09, 0.20), kind="sphere", facet=0.08, lump=0.03, mat_idx=2)

    parts.append(build_sculpted_part("torso", (0, 0, 0.56), mats, build_torso, remesh_voxel=0.018, target_tris=1650, accent_fn=torso_acc))

    def build_head(bm):
        add_clay_slab(bm, (0, 0, 0.06), (0.17, 0.16, 0.21), kind="rock", facet=0.16, lump=0.04, seed=10, mat_idx=0)

    def head_acc(bm):
        add_clay_limb(bm, (-0.04, -0.15, 0.22), (0.04, -0.16, -0.06), 0.025, 0.022, mat_idx=2, segs=6, lump=0)
        for sx in (-0.055, 0.055):
            add_clay_slab(bm, (sx, -0.155, 0.08), (0.036, 0.02, 0.024), kind="sphere", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("head", (0, 0, 0.96), mats, build_head, remesh_voxel=0.015, target_tris=820, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            add_sculpted_hand(bm, s * 0.14, -0.12, -0.06, scale=1.35, flip=s, mat_idx=1, glow_idx=2)
        parts.append(build_sculpted_part(name, (side * 0.44, -0.06, 0.72), mats, build_arm, remesh_voxel=0.017, target_tris=1150))

    def build_extra(bm):
        add_sculpted_hand(bm, -0.44, 0.06, 0.22, scale=1.05, flip=-1, mat_idx=1, glow_idx=3)
        add_sculpted_hand(bm, 0.44, 0.06, 0.22, scale=1.05, flip=1, mat_idx=1, glow_idx=3)

    def extra_acc(bm):
        for k in range(6):
            a = k * math.tau / 6
            add_clay_slab(bm, (math.cos(a) * 0.66, 0.08, 0.16 + math.sin(a) * 0.26), (0.07, 0.07, 0.14), kind="crystal", facet=0, lump=0, mat_idx=2 if k % 2 else 3)

    parts.append(build_sculpted_part("extra", (0, 0.14, 0.90), mats, build_extra, remesh_voxel=0.018, target_tris=1400, accent_fn=extra_acc))

    return parts


# =============================================================================
# CYCLES SHARED ATLAS UV UNWRAP + VIVID CLAY SKIN BAKING + GLB EXPORT
# =============================================================================
def unwrap_and_bake_character(objs, tex_name, tex_size=768):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False

    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.014)
    bpy.ops.object.mode_set(mode='OBJECT')

    img = bpy.data.images.new(name=tex_name, width=tex_size, height=tex_size, alpha=False)
    used_mats = {m for o in objs for m in o.data.materials if m}

    bake_nodes = []
    for m in used_mats:
        nt = m.node_tree
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = img
        tn.select = True
        nt.nodes.active = tn
        bake_nodes.append((nt, tn))

    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, margin=8, use_clear=True)

    img_emit = bpy.data.images.new(name=f"{tex_name}_emit", width=tex_size, height=tex_size, alpha=False)
    for nt, tn in bake_nodes:
        tn.image = img_emit
    bpy.ops.object.bake(type='EMIT', margin=6, use_clear=True)

    px_diff = list(img.pixels)
    px_emit = list(img_emit.pixels)
    for i in range(0, len(px_diff), 4):
        er, eg, eb = px_emit[i], px_emit[i + 1], px_emit[i + 2]
        if er > 0.015 or eg > 0.015 or eb > 0.015:
            px_diff[i] = min(1.0, max(px_diff[i], er * 1.15))
            px_diff[i + 1] = min(1.0, max(px_diff[i + 1], eg * 1.15))
            px_diff[i + 2] = min(1.0, max(px_diff[i + 2], eb * 1.15))
    img.pixels = px_diff

    png_path = os.path.join(ASSETS_DIR, f"{tex_name}.png")
    img.filepath_raw = png_path
    img.file_format = 'PNG'
    img.save()
    print(f"  -> Baked {tex_size}x{tex_size} Clay Skin: {tex_name}.png ({os.path.getsize(png_path)/1024:.1f} KB)")


def export_articulated_glb(objs, filename):
    path = os.path.join(ASSETS_DIR, filename)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_normals=True,
        export_texcoords=True,
        export_materials='NONE',
        export_apply=False,
    )
    tv = sum(len(o.data.vertices) for o in objs)
    tt = sum(len(o.data.polygons) for o in objs)
    print(f"  -> Exported {filename} ({os.path.getsize(path)/1024:.1f} KB | parts={len(objs)} | verts={tv} | tris={tt})")


SPECS = {
    "ourico":     (create_ourico,     768),
    "matriarca":  (create_matriarca, 1024),
    "xama":       (create_xama,       768),
    "escriba":    (create_escriba,   1024),
    "porcelana":  (create_porcelana,  768),
    "gargula":    (create_gargula,    768),
    "imperatriz": (create_imperatriz,1024),
    "fundido":    (create_fundido,    768),
    "brasa":      (create_brasa,      768),
    "fornalha":   (create_fornalha,  1024),
    "sombra":     (create_sombra,     768),
    "artesao":    (create_artesao,   1024),
}


def main():
    only = None
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1:]
        if "--only" in args:
            idx = args.index("--only")
            if idx + 1 < len(args):
                only = [s.strip() for s in args[idx + 1].split(",") if s.strip()]

    targets = only or list(SPECS.keys())
    for name in targets:
        if name not in SPECS:
            print(f"Unknown spec: {name}")
            continue
        clear_scene()
        fn, tex_size = SPECS[name]
        print(f"=== Sculpting & Cycles-Baking {name} ({tex_size}x{tex_size}) ===")
        objs = fn()
        unwrap_and_bake_character(objs, f"biome_{name}", tex_size=tex_size)
        export_articulated_glb(objs, f"biome_{name}.glb")


if __name__ == "__main__":
    main()

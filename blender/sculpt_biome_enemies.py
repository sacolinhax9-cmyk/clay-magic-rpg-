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
from mathutils.bvhtree import BVHTree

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
    bm.faces.ensure_lookup_table()
    orig_mat_indices = [f.material_index for f in bm.faces]
    unique_mats = set(orig_mat_indices)
    single_non_zero_mat = orig_mat_indices[0] if (len(unique_mats) == 1 and orig_mat_indices[0] != 0) else None
    bvh = BVHTree.FromBMesh(bm) if (remesh_voxel > 0.0 and len(unique_mats) > 1) else None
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

    # Restore exact per-face sculpted material assignments lost by Voxel Remesh!
    if bvh is not None:
        for poly in obj.data.polygons:
            _loc, _norm, idx, _dist = bvh.find_nearest(poly.center)
            if idx is not None and idx < len(orig_mat_indices):
                poly.material_index = orig_mat_indices[idx]
    elif single_non_zero_mat is not None:
        for poly in obj.data.polygons:
            poly.material_index = single_non_zero_mat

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

    obj.data.validate(verbose=False)
    obj.location = Vector(pivot)
    return obj


# =============================================================================
# 1. OURIÇO DE BARRO (Spore Swamp — Ultra-Detailed Spiky Clay Urchin!)
# =============================================================================
def create_ourico():
    mat_body = make_vivid_clay_material(
        "OuricoClay", "7c5b6e", dark_hex="1e111a", edge_hex="b896ab",
        glow_cracks_hex="3be6c4", glow_cracks_hi="9efff0", glow_cracks_strength=0.65,
        rock_cracks=True, grain_scale=38.0
    )
    mat_spike = make_vivid_clay_material("OuricoSpike", "b58fa6", dark_hex="301b29", edge_hex="ebd0e0", grain_scale=44.0)
    mat_spore = make_vivid_clay_material("OuricoSpore", "4ef5d6", emissive_hex="4ef5d6", emissive_strength=1.2)
    mat_eye = make_vivid_clay_material("OuricoEye", "ffea47", emissive_hex="ffea47", emissive_strength=1.4)
    mat_sock = make_vivid_clay_material("OuricoSock", "140b10", dark_hex="080407", rough=0.95)
    mats = [mat_body, mat_spike, mat_eye, mat_sock, mat_spore]
    parts = []

    def build_torso(bm):
        add_clay_slab(bm, (0, 0, 0), (0.36, 0.35, 0.34), kind="rock", facet=0.16, lump=0.06, seed=1, mat_idx=0)
        # Sculpted spiky clay crown & dorsal quills (22 distinct spikes!)
        spikes = [
            (0, 0, 1), (0.72, 0, 0.68), (-0.72, 0, 0.68), (0, -0.68, 0.72), (0, 0.72, 0.68),
            (0.96, -0.18, 0.16), (-0.96, -0.18, 0.16), (0.92, 0.42, 0.14), (-0.92, 0.42, 0.14),
            (0.52, 0.85, 0.25), (-0.52, 0.85, 0.25), (0, 0.98, -0.06),
            (0.68, -0.65, -0.22), (-0.68, -0.65, -0.22), (0.56, -0.52, 0.62), (-0.56, -0.52, 0.62),
            (0.58, 0.58, -0.40), (-0.58, 0.58, -0.40), (0.38, 0.38, 0.84), (-0.38, 0.38, 0.84),
            (0.36, -0.34, 0.86), (-0.36, -0.34, 0.86),
        ]
        for idx, (dx, dy, dz) in enumerate(spikes):
            v = Vector((dx, dy, dz)).normalized()
            add_clay_limb(bm, v * 0.25, v * 0.55, 0.086, 0.014, mat_idx=1, segs=8, lump=0.05, seed=idx + 10)

    def torso_acc(bm):
        # Bioluminescent swamp spore nodes tucked between the clay quills!
        for k in range(6):
            a = k * math.tau / 6 + 0.5
            add_clay_slab(bm, (math.cos(a) * 0.31, math.sin(a) * 0.31, 0.16), (0.052, 0.052, 0.052), kind="sphere", facet=0, lump=0.02, mat_idx=4)

    parts.append(build_sculpted_part("torso", (0, 0, 0.42), mats, build_torso, remesh_voxel=0.017, target_tris=2200, accent_fn=torso_acc))

    def build_head(bm):
        # Fierce sculpted clay brow ridges & spiky lower jaw tusks
        add_clay_limb(bm, (-0.21, -0.01, 0.10), (-0.03, -0.06, 0.04), 0.048, 0.036, mat_idx=0, segs=8, seed=31)
        add_clay_limb(bm, (0.21, -0.01, 0.10), (0.03, -0.06, 0.04), 0.048, 0.036, mat_idx=0, segs=8, seed=32)
        add_clay_slab(bm, (0, -0.03, -0.09), (0.14, 0.05, 0.045), kind="rock", facet=0.14, lump=0.03, seed=33, mat_idx=0)
        for sx in (-0.065, 0.065):
            add_clay_limb(bm, (sx, -0.06, -0.10), (sx * 0.9, -0.08, -0.04), 0.024, 0.006, mat_idx=1, segs=6, seed=34)

    def head_acc(bm):
        for sx in (-0.115, 0.115):
            add_clay_slab(bm, (sx, -0.04, 0.0), (0.072, 0.04, 0.062), kind="sphere", facet=0, lump=0, mat_idx=3)
            add_clay_slab(bm, (sx, -0.065, 0.0), (0.054, 0.03, 0.048), kind="sphere", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("head", (0, -0.28, 0.44), mats, build_head, remesh_voxel=0.013, target_tris=820, accent_fn=head_acc))

    for side, name in ((-1, "leg_L"), (1, "leg_R")):
        def build_leg(bm, s=side):
            add_clay_limb(bm, (0, 0, 0), (0, -0.02, -0.14), 0.086, 0.076, mat_idx=0, segs=10, seed=40 + s)
            add_clay_slab(bm, (0, -0.05, -0.15), (0.095, 0.115, 0.052), kind="rock", facet=0.14, lump=0.04, seed=42 + s, mat_idx=0)
            for toe in (-0.045, 0.0, 0.045):
                add_clay_limb(bm, (toe, -0.12, -0.16), (toe * 1.1, -0.18, -0.17), 0.024, 0.008, mat_idx=1, segs=6, seed=45)
        parts.append(build_sculpted_part(name, (side * 0.15, 0, 0.18), mats, build_leg, remesh_voxel=0.014, target_tris=520))

    return parts


# =============================================================================
# 2. MATRIARCA MICÉLIO (Spore Swamp BOSS — Royal 3-Tier Crimson-Jade Sovereign!)
# =============================================================================
def create_matriarca():
    mat_trunk = make_vivid_clay_material("MatriarcaTrunk", "6c5545", dark_hex="160e0a", edge_hex="ab9078", rock_cracks=True, grain_scale=28.0)
    mat_cap = make_vivid_clay_material(
        "MatriarcaCap", "a62b5c", dark_hex="290817", edge_hex="e86ca0",
        glow_cracks_hex="22f0c4", glow_cracks_hi="9efff0", glow_cracks_strength=1.15
    )
    mat_gold = make_vivid_clay_material("MatriarcaGold", "f2cb5e", dark_hex="5e420e", edge_hex="fff4b2", rough=0.45)
    mat_glow = make_vivid_clay_material("MatriarcaGlow", "48ffe0", emissive_hex="48ffe0", emissive_strength=1.45)
    mat_spot = make_vivid_clay_material("MatriarcaSpot", "ffe36e", emissive_hex="ffe36e", emissive_strength=0.95)
    mat_vine = make_vivid_clay_material("MatriarcaVine", "2a6e54", dark_hex="091f16", edge_hex="5ec499", glow_cracks_hex="38ffd8", glow_cracks_hi="b0fff2", glow_cracks_strength=0.75)
    mats = [mat_trunk, mat_cap, mat_glow, mat_spot, mat_vine, mat_gold]
    parts = []

    def build_torso(bm):
        # Royal sculpted bark-clay throne dress with 8 sweeping root buttresses & golden fungal rings
        add_clay_limb(bm, (0, 0, -0.44), (0, 0, 0.36), 0.36, 0.21, mat_idx=0, segs=14, lump=0.07, seed=1)
        add_clay_slab(bm, (0, 0, 0.20), (0.30, 0.26, 0.08), kind="rock", facet=0.14, lump=0.04, seed=2, mat_idx=5)
        for r in range(8):
            a = r * math.tau / 8
            add_clay_limb(bm, (math.cos(a) * 0.24, math.sin(a) * 0.24, -0.10), (math.cos(a) * 0.56, math.sin(a) * 0.56, -0.44), 0.11, 0.045, mat_idx=0 if r % 2 == 0 else 4, segs=8, seed=10 + r)
        # Royal collar mantle of overlapping mini mushroom petals
        for p in range(6):
            a = p * math.tau / 6 + 0.3
            add_clay_slab(bm, (math.cos(a) * 0.26, math.sin(a) * 0.26, 0.27), (0.15, 0.15, 0.06), kind="rock", facet=0.12, lump=0.04, seed=20 + p, mat_idx=1)

    def torso_acc(bm):
        # Radiant emerald-turquoise sovereign heart core
        add_clay_slab(bm, (0, -0.23, 0.05), (0.16, 0.09, 0.22), kind="crystal", facet=0, lump=0, mat_idx=2)
        for s in range(6):
            a = s * math.tau / 6
            add_clay_slab(bm, (math.cos(a) * 0.36, math.sin(a) * 0.36, -0.22), (0.06, 0.06, 0.06), kind="sphere", facet=0, lump=0, mat_idx=3)

    parts.append(build_sculpted_part("torso", (0, 0, 0.44), mats, build_torso, remesh_voxel=0.02, target_tris=1800, accent_fn=torso_acc))

    def build_head(bm):
        # Iconic 3-TIERED ROYAL CATHEDRAL MUSHROOM CROWN!
        add_clay_slab(bm, (0, 0, 0.18), (0.86, 0.86, 0.24), kind="rock", facet=0.14, lump=0.07, seed=21, mat_idx=1)
        add_clay_slab(bm, (0, 0, 0.38), (0.58, 0.58, 0.18), kind="rock", facet=0.16, lump=0.06, seed=22, mat_idx=1)
        add_clay_slab(bm, (0, 0, 0.55), (0.32, 0.32, 0.15), kind="rock", facet=0.16, lump=0.05, seed=24, mat_idx=5)
        add_clay_slab(bm, (0, -0.18, -0.02), (0.24, 0.15, 0.15), kind="rock", facet=0.18, lump=0.05, seed=23, mat_idx=0)
        # Crown spore horns rising from the top tier
        for h in range(5):
            a = h * math.tau / 5
            add_clay_limb(bm, (math.cos(a) * 0.22, math.sin(a) * 0.22, 0.52), (math.cos(a) * 0.34, math.sin(a) * 0.34, 0.78), 0.055, 0.015, mat_idx=5, segs=7, seed=26 + h)

    def head_acc(bm):
        # Glowing turquoise bioluminescent gills + golden royal spots + hanging spore crystals!
        add_clay_slab(bm, (0, 0, 0.03), (0.72, 0.72, 0.12), kind="sphere", facet=0.05, lump=0.03, mat_idx=2)
        for s in range(10):
            a = s * math.tau / 10
            add_clay_slab(bm, (math.cos(a) * 0.56, math.sin(a) * 0.56, 0.28), (0.105, 0.105, 0.05), kind="sphere", facet=0, lump=0.02, mat_idx=3)
            if s % 2 == 0:
                add_clay_slab(bm, (math.cos(a) * 0.74, math.sin(a) * 0.74, 0.04), (0.045, 0.045, 0.13), kind="crystal", facet=0, lump=0, mat_idx=2)
        for sx in (-0.12, 0.12):
            add_clay_slab(bm, (sx, -0.29, -0.04), (0.072, 0.038, 0.052), kind="sphere", facet=0, lump=0, mat_idx=2)
        add_clay_slab(bm, (0, -0.26, 0.05), (0.052, 0.032, 0.052), kind="crystal", facet=0, lump=0, mat_idx=3)

    parts.append(build_sculpted_part("head", (0, 0, 0.80), mats, build_head, remesh_voxel=0.022, target_tris=2200, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            # Massive royal blooming spore-vine whips with golden cuff & crystal claws
            add_clay_slab(bm, (s * 0.06, 0, 0.02), (0.16, 0.15, 0.12), kind="rock", facet=0.14, lump=0.04, seed=29 + s, mat_idx=1)
            add_clay_limb(bm, (0, 0, 0), (s * 0.32, -0.20, -0.16), 0.115, 0.075, mat_idx=4, segs=9, lump=0.07, seed=30 + s)
            add_clay_limb(bm, (s * 0.32, -0.20, -0.16), (s * 0.50, -0.44, -0.34), 0.078, 0.032, mat_idx=4, segs=8, lump=0.07, seed=35 + s)
        def arm_acc(bm, s=side):
            add_clay_slab(bm, (s * 0.44, -0.38, -0.28), (0.10, 0.10, 0.18), kind="crystal", facet=0, lump=0, mat_idx=2)
            add_clay_slab(bm, (s * 0.28, -0.18, -0.14), (0.09, 0.09, 0.05), kind="sphere", facet=0, lump=0, mat_idx=5)
        parts.append(build_sculpted_part(name, (side * 0.28, -0.05, 0.52), mats, build_arm, remesh_voxel=0.017, target_tris=1050, accent_fn=arm_acc))

    for side, name in ((-1, "leg_L"), (1, "leg_R")):
        def build_leg(bm, s=side):
            add_clay_limb(bm, (0, 0, 0), (s * 0.10, -0.06, -0.22), 0.13, 0.10, mat_idx=0, segs=8, seed=40 + s)
        parts.append(build_sculpted_part(name, (side * 0.20, 0, 0.22), mats, build_leg, remesh_voxel=0.017, target_tris=420))

    def build_extra(bm):
        # Orbiting Royal Spore Cathedral Halo (8 glowing spore lanterns + miniature crimson caps!)
        for k in range(8):
            a = k * math.tau / 8
            ox, oy, oz = math.cos(a) * 0.78, math.sin(a) * 0.78, 0.08 * math.sin(k * 2)
            add_clay_slab(bm, (ox, oy, oz), (0.09, 0.09, 0.12), kind="crystal", facet=0, lump=0, mat_idx=2 if k % 2 == 0 else 3)
            add_clay_slab(bm, (ox, oy, oz + 0.09), (0.14, 0.14, 0.05), kind="sphere", facet=0.08, lump=0.02, mat_idx=1)
    parts.append(build_sculpted_part("extra", (0, 0, 0.64), mats, build_extra, remesh_voxel=0.0, target_tris=900))

    return parts


# =============================================================================
# 3. XAMÃ CAVEIRA (Desert/Swamp Mob — Detailed Horned Skull Shaman w/ Rune Staff!)
# =============================================================================
def create_xama():
    mat_robe = make_vivid_clay_material("XamaRobe", "68458a", dark_hex="1b0f29", edge_hex="a37cc9", glow_cracks_hex="b462ff", glow_cracks_hi="eec4ff", glow_cracks_strength=0.45, grain_scale=44.0)
    mat_moss = make_vivid_clay_material("XamaMoss", "54804a", dark_hex="142611", edge_hex="8ec27e", grain_scale=42.0)
    mat_bone = make_vivid_clay_material("XamaBone", "f2e6cf", dark_hex="574836", edge_hex="fffaf0", rock_cracks=True, grain_scale=38.0)
    mat_wood = make_vivid_clay_material("XamaWood", "825737", dark_hex="211309", edge_hex="bd8a60", wood_grain=True)
    mat_crys = make_vivid_clay_material("XamaCrys", "d884ff", emissive_hex="d884ff", emissive_strength=1.4)
    mat_sock = make_vivid_clay_material("XamaSock", "120b18", dark_hex="07040a", rough=0.95)
    mat_gold = make_vivid_clay_material("XamaGold", "e8be5a", dark_hex="59400e", edge_hex="fff0a6", rough=0.45)
    mats = [mat_robe, mat_moss, mat_bone, mat_wood, mat_crys, mat_sock, mat_gold]
    parts = []

    def build_torso(bm):
        add_clay_limb(bm, (0, 0, -0.42), (0, 0, 0.25), 0.31, 0.16, mat_idx=0, segs=14, lump=0.06, seed=1)
        # Layered ragged mossy poncho & bone shoulder mantle
        add_clay_limb(bm, (0, -0.03, -0.34), (0, -0.02, 0.14), 0.24, 0.15, mat_idx=1, segs=12, lump=0.06, seed=2)
        for p in (-1, 1):
            add_clay_slab(bm, (p * 0.20, 0.0, 0.20), (0.12, 0.11, 0.08), kind="rock", facet=0.14, lump=0.04, seed=5 + p, mat_idx=1)
        # Carved bone collar charms across chest
        for b in (-2, -1, 0, 1, 2):
            a = b * 0.32
            add_clay_limb(bm, (math.sin(a) * 0.15, -math.cos(a) * 0.14, 0.20), (math.sin(a) * 0.18, -math.cos(a) * 0.17, 0.11), 0.024, 0.008, mat_idx=2, segs=6, seed=8 + b)
        add_clay_slab(bm, (0, 0, -0.02), (0.23, 0.21, 0.058), kind="sphere", facet=0.08, lump=0.04, seed=3, mat_idx=3)
        add_clay_slab(bm, (0.18, -0.13, -0.09), (0.082, 0.065, 0.098), kind="rock", facet=0.14, lump=0.04, seed=4, mat_idx=3)

    def torso_acc(bm):
        add_clay_slab(bm, (0, -0.18, 0.14), (0.062, 0.045, 0.11), kind="crystal", facet=0, lump=0, mat_idx=4)

    parts.append(build_sculpted_part("torso", (0, 0, 0.44), mats, build_torso, remesh_voxel=0.017, target_tris=1800, accent_fn=torso_acc))

    def build_head(bm):
        # Hooded skull mask with carved cheekbones, fangs & gold-ringed curved horns!
        add_clay_slab(bm, (0, 0.05, 0.05), (0.22, 0.21, 0.23), kind="rock", facet=0.14, lump=0.05, seed=11, mat_idx=0)
        add_clay_slab(bm, (0, -0.09, 0.04), (0.155, 0.145, 0.165), kind="rock", facet=0.16, lump=0.04, seed=12, mat_idx=2)
        add_clay_slab(bm, (0, -0.13, -0.08), (0.10, 0.085, 0.075), kind="rock", facet=0.16, lump=0.04, seed=13, mat_idx=2)
        for s in (-1, 1):
            add_clay_limb(bm, (s * 0.11, -0.05, 0.14), (s * 0.25, -0.07, 0.29), 0.048, 0.030, mat_idx=2, segs=8, seed=14 + s)
            add_clay_slab(bm, (s * 0.19, -0.06, 0.23), (0.046, 0.046, 0.025), kind="sphere", facet=0, lump=0, mat_idx=6)
            add_clay_limb(bm, (s * 0.25, -0.07, 0.29), (s * 0.27, -0.12, 0.44), 0.030, 0.010, mat_idx=2, segs=8, seed=16 + s)

    def head_acc(bm):
        for sx in (-0.058, 0.058):
            add_clay_slab(bm, (sx, -0.205, 0.04), (0.044, 0.026, 0.048), kind="sphere", facet=0, lump=0, mat_idx=5)
            add_clay_slab(bm, (sx, -0.222, 0.04), (0.026, 0.020, 0.026), kind="sphere", facet=0, lump=0, mat_idx=4)
        add_clay_slab(bm, (0, -0.215, -0.03), (0.022, 0.016, 0.030), kind="sphere", facet=0, lump=0, mat_idx=5)

    parts.append(build_sculpted_part("head", (0, 0, 0.72), mats, build_head, remesh_voxel=0.014, target_tris=1400, accent_fn=head_acc))

    def build_arm_l(bm):
        add_clay_limb(bm, (0, 0, 0), (-0.09, -0.12, -0.22), 0.078, 0.056, mat_idx=0, segs=8, seed=20)
        add_clay_slab(bm, (-0.10, -0.14, -0.24), (0.062, 0.062, 0.062), kind="rock", facet=0.14, lump=0.04, seed=21, mat_idx=1)
    def arm_l_acc(bm):
        add_clay_slab(bm, (-0.12, -0.18, -0.24), (0.055, 0.055, 0.055), kind="sphere", facet=0, lump=0, mat_idx=4)
    parts.append(build_sculpted_part("arm_L", (-0.22, 0, 0.56), mats, build_arm_l, remesh_voxel=0.014, target_tris=580, accent_fn=arm_l_acc))

    def build_arm_r(bm):
        add_clay_limb(bm, (0, 0, 0), (0.09, -0.12, -0.18), 0.078, 0.056, mat_idx=0, segs=8, seed=22)
        add_clay_limb(bm, (0.14, -0.16, -0.54), (0.15, -0.18, 0.36), 0.040, 0.032, mat_idx=3, segs=8, lump=0.06, seed=23)
        add_clay_limb(bm, (0.15, -0.18, 0.36), (0.05, -0.23, 0.50), 0.032, 0.018, mat_idx=3, segs=7, lump=0.05, seed=24)

    def arm_r_acc(bm):
        add_clay_slab(bm, (0.13, -0.23, 0.32), (0.085, 0.085, 0.16), kind="crystal", facet=0, lump=0, mat_idx=4)

    parts.append(build_sculpted_part("arm_R", (0.22, 0, 0.56), mats, build_arm_r, remesh_voxel=0.014, target_tris=860, accent_fn=arm_r_acc))

    def build_extra(bm):
        for k in range(3):
            a = k * math.tau / 3
            add_clay_slab(bm, (math.cos(a) * 0.40, math.sin(a) * 0.40, 0.05), (0.055, 0.055, 0.11), kind="crystal", facet=0, lump=0, mat_idx=4)
    parts.append(build_sculpted_part("extra", (0, 0, 0.74), mats, build_extra, remesh_voxel=0.0, target_tris=340))

    return parts


# =============================================================================
# 4. ARQUI-ESCRIBA DO VAZIO (Terracotta Desert BOSS — Pharaoh Gold & Lapis Sun-Lich!)
# =============================================================================
def create_escriba():
    mat_robe = make_vivid_clay_material("EscribaLapis", "1c2b66", dark_hex="070d26", edge_hex="4a6bd1", glow_cracks_hex="f5c84c", glow_cracks_hi="fff4a8", glow_cracks_strength=1.0)
    mat_gold = make_vivid_clay_material("EscribaGold", "f2c64e", dark_hex="5e410d", edge_hex="fff6b5", rough=0.40)
    mat_void = make_vivid_clay_material("EscribaVoid", "10081c", dark_hex="05020a", rough=0.95)
    mat_glow = make_vivid_clay_material("EscribaGlow", "e88cff", emissive_hex="e88cff", emissive_strength=1.45)
    mat_sun = make_vivid_clay_material("EscribaSun", "ffdc52", emissive_hex="ffe05c", emissive_strength=1.4)
    mat_blade = make_vivid_clay_material("EscribaBlade", "261442", dark_hex="0b0517", edge_hex="c47cff", glow_cracks_hex="e080ff", glow_cracks_hi="ffd966", glow_cracks_strength=1.25)
    mats = [mat_robe, mat_gold, mat_void, mat_glow, mat_blade, mat_sun]
    parts = []

    def build_torso(bm):
        # Majestic Pharaoh stepped lapis robes + wide golden pectoral collar & wing-cape!
        add_clay_limb(bm, (0, 0, -0.44), (0, 0, 0.34), 0.34, 0.21, mat_idx=0, segs=14, lump=0.05, seed=1)
        # Wide sweeping royal pharaoh gold collar & shoulder plates
        add_clay_slab(bm, (0, 0, 0.26), (0.44, 0.28, 0.11), kind="rock", facet=0.14, lump=0.04, seed=2, mat_idx=1)
        add_clay_slab(bm, (0, -0.14, 0.22), (0.34, 0.12, 0.08), kind="rock", facet=0.12, lump=0.03, seed=3, mat_idx=1)
        # Sculpted royal waist sash & golden scarab belt
        add_clay_slab(bm, (0, 0, -0.02), (0.28, 0.24, 0.07), kind="rock", facet=0.12, lump=0.03, seed=4, mat_idx=1)
        add_clay_slab(bm, (0, -0.22, -0.22), (0.14, 0.07, 0.22), kind="rock", facet=0.12, lump=0.03, seed=5, mat_idx=1)
        # Sweeping golden back cape fins
        for s in (-1, 1):
            add_clay_slab(bm, (s * 0.34, 0.16, 0.02), (0.18, 0.06, 0.40), rot=(0, s * 0.28, 0), kind="rock", facet=0.14, lump=0.04, seed=6 + s, mat_idx=0)

    def torso_acc(bm):
        # Blazing amethyst-and-gold chest scarab crystal
        add_clay_slab(bm, (0, -0.24, 0.14), (0.11, 0.06, 0.17), kind="crystal", facet=0, lump=0, mat_idx=3)
        add_clay_slab(bm, (0, -0.24, -0.02), (0.09, 0.06, 0.09), kind="sphere", facet=0, lump=0, mat_idx=5)

    parts.append(build_sculpted_part("torso", (0, 0, 0.54), mats, build_torso, remesh_voxel=0.019, target_tris=1900, accent_fn=torso_acc))

    def build_head(bm):
        # Iconic PHARAOH NEMES HEADDRESS + GOLDEN SUN-DISK & SERPENT HORNS!
        add_clay_slab(bm, (0, -0.04, 0.04), (0.15, 0.15, 0.18), kind="rock", facet=0.14, lump=0.03, seed=10, mat_idx=1)
        # Flared Nemes royal hood wings on both sides
        for s in (-1, 1):
            add_clay_slab(bm, (s * 0.22, 0.02, -0.02), (0.16, 0.12, 0.24), rot=(0, s * 0.22, 0), kind="rock", facet=0.14, lump=0.04, seed=12 + s, mat_idx=0)
            add_clay_limb(bm, (s * 0.12, 0.02, 0.16), (s * 0.24, 0.02, 0.44), 0.045, 0.014, mat_idx=1, segs=7, seed=14 + s)
        add_clay_slab(bm, (0, 0.02, 0.20), (0.20, 0.16, 0.10), kind="rock", facet=0.12, lump=0.03, seed=16, mat_idx=1)

    def head_acc(bm):
        # Floating blazing golden sun-disk between pharaoh horns + glowing void eyes + third eye!
        add_clay_slab(bm, (0, 0.02, 0.40), (0.14, 0.07, 0.14), kind="sphere", facet=0, lump=0, mat_idx=5)
        for sx in (-0.055, 0.055):
            add_clay_slab(bm, (sx, -0.185, 0.06), (0.038, 0.022, 0.028), kind="sphere", facet=0, lump=0, mat_idx=3)
        add_clay_slab(bm, (0, -0.17, 0.16), (0.042, 0.025, 0.065), kind="crystal", facet=0, lump=0, mat_idx=3)

    parts.append(build_sculpted_part("head", (0, 0, 0.92), mats, build_head, remesh_voxel=0.015, target_tris=1450, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            add_clay_slab(bm, (s * 0.05, 0, 0.04), (0.15, 0.14, 0.11), kind="rock", facet=0.14, lump=0.03, seed=19 + s, mat_idx=1)
            add_clay_limb(bm, (0, 0, 0), (s * 0.26, -0.20, -0.20), 0.10, 0.07, mat_idx=0, segs=9, seed=20 + s)
            # Holding a royal golden Scribe Staff (Right) or Runic Tablet (Left)!
            if s > 0:
                add_clay_limb(bm, (0.30, -0.24, -0.58), (0.32, -0.26, 0.48), 0.036, 0.028, mat_idx=1, segs=8, seed=25)
            else:
                add_clay_slab(bm, (-0.30, -0.28, -0.16), (0.16, 0.045, 0.22), rot=(0.2, 0.3, 0.3), kind="rock", facet=0.10, lump=0.02, seed=26, mat_idx=1)
        def arm_acc(bm, s=side):
            if s > 0:
                add_clay_slab(bm, (0.32, -0.26, 0.56), (0.10, 0.10, 0.18), kind="crystal", facet=0, lump=0, mat_idx=3)
            else:
                add_clay_slab(bm, (-0.30, -0.32, -0.16), (0.09, 0.03, 0.12), kind="crystal", facet=0, lump=0, mat_idx=3)
        parts.append(build_sculpted_part(name, (side * 0.30, 0, 0.72), mats, build_arm, remesh_voxel=0.016, target_tris=920, accent_fn=arm_acc))

    def build_extra(bm):
        # Colossal rotating Sun-Wheel Halo of 8 floating Gilded Obelisk-Blades!
        for i in range(8):
            a = i * math.tau / 8
            ox, oy, oz = math.cos(a) * 0.72, 0.22, 0.22 + math.sin(a) * 0.44
            add_clay_limb(bm, (ox, oy, oz - 0.18), (ox, oy, oz + 0.30), 0.055, 0.010, mat_idx=4, segs=6, seed=30 + i)
            add_clay_slab(bm, (ox, oy, oz - 0.20), (0.06, 0.06, 0.10), kind="crystal", facet=0, lump=0, mat_idx=5 if i % 2 else 3)
    parts.append(build_sculpted_part("extra", (0, 0, 0.76), mats, build_extra, remesh_voxel=0.0, target_tris=960))

    return parts


# =============================================================================
# 5. ESCULPIDO DE PORCELANA (Porcelain Peaks Mob — Sculpted Kintsugi Sentinel Knight!)
# =============================================================================
def create_porcelana():
    mat_porc = make_vivid_clay_material("PorcWhite", "e6f2fa", dark_hex="56708c", edge_hex="ffffff", rough=0.38, glow_cracks_hex="e8c456", glow_cracks_hi="fff0a0", glow_cracks_strength=0.82)
    mat_blue = make_vivid_clay_material("PorcBlue", "3868b8", dark_hex="12254a", edge_hex="78aef5", rough=0.42)
    mat_cyan = make_vivid_clay_material("PorcCyan", "5cf0ff", emissive_hex="5cf0ff", emissive_strength=1.35)
    mat_gold = make_vivid_clay_material("PorcGold", "ebc65e", dark_hex="634812", edge_hex="fff3b0", rough=0.40)
    mats = [mat_porc, mat_blue, mat_cyan, mat_gold]
    parts = []

    def build_torso(bm):
        add_clay_limb(bm, (0, 0, -0.24), (0, 0, 0.27), 0.15, 0.23, mat_idx=0, segs=12, lump=0.03, seed=1)
        # Sculpted cobalt breastplate + golden waist belt + armored knee-length tabard
        add_clay_slab(bm, (0, -0.10, 0.14), (0.19, 0.10, 0.15), kind="rock", facet=0.12, lump=0.02, seed=2, mat_idx=1)
        add_clay_slab(bm, (0, 0, 0.02), (0.20, 0.17, 0.055), kind="sphere", facet=0.08, lump=0.02, mat_idx=3)
        add_clay_slab(bm, (0, -0.13, -0.15), (0.12, 0.05, 0.16), kind="rock", facet=0.10, lump=0.02, seed=3, mat_idx=1)
        for s in (-1, 1):
            add_clay_slab(bm, (s * 0.23, 0, 0.25), (0.135, 0.125, 0.095), kind="rock", facet=0.14, lump=0.03, seed=4 + s, mat_idx=1)
            add_clay_limb(bm, (s * 0.26, 0, 0.30), (s * 0.33, 0, 0.40), 0.035, 0.008, mat_idx=3, segs=6, seed=6 + s)

    def torso_acc(bm):
        add_clay_slab(bm, (0, -0.19, 0.14), (0.055, 0.035, 0.085), kind="crystal", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("torso", (0, 0, 0.52), mats, build_torso, remesh_voxel=0.015, target_tris=1450, accent_fn=torso_acc))

    def build_head(bm):
        # Knightly Porcelain Visor Helm + Sweeping Sapphire Crest Plume!
        add_clay_slab(bm, (0, 0, 0.04), (0.15, 0.15, 0.18), kind="rock", facet=0.12, lump=0.02, seed=10, mat_idx=0)
        add_clay_slab(bm, (0, -0.10, 0.02), (0.12, 0.07, 0.12), kind="rock", facet=0.10, lump=0.02, seed=11, mat_idx=1)
        add_clay_limb(bm, (0, 0.02, 0.20), (0, 0.24, 0.32), 0.048, 0.018, mat_idx=1, segs=7, seed=12)

    def head_acc(bm):
        for sx in (-0.048, 0.048):
            add_clay_slab(bm, (sx, -0.155, 0.05), (0.038, 0.02, 0.022), kind="sphere", facet=0, lump=0, mat_idx=2)
        add_clay_slab(bm, (0, -0.02, 0.22), (0.052, 0.052, 0.10), kind="crystal", facet=0, lump=0, mat_idx=3)

    parts.append(build_sculpted_part("head", (0, 0, 0.85), mats, build_head, remesh_voxel=0.013, target_tris=900, accent_fn=head_acc))

    def build_arm_l(bm):
        add_clay_limb(bm, (0, 0, 0), (-0.06, -0.07, -0.34), 0.065, 0.050, mat_idx=0, segs=9, seed=20)
        # Ornate Kintsugi Kite Shield!
        add_clay_slab(bm, (-0.11, -0.08, -0.22), (0.055, 0.16, 0.24), kind="rock", facet=0.14, lump=0.02, mat_idx=1)
        add_clay_slab(bm, (-0.14, -0.08, -0.22), (0.03, 0.09, 0.15), kind="rock", facet=0.10, lump=0.02, mat_idx=3)
    parts.append(build_sculpted_part("arm_L", (-0.25, 0, 0.72), mats, build_arm_l, remesh_voxel=0.014, target_tris=720))

    def build_arm_r(bm):
        add_clay_limb(bm, (0, 0, 0), (0.06, -0.09, -0.32), 0.065, 0.050, mat_idx=0, segs=9, seed=21)
        add_clay_slab(bm, (0.07, -0.11, -0.32), (0.09, 0.04, 0.04), kind="rock", facet=0.1, lump=0.02, mat_idx=3)

    def arm_r_acc(bm):
        add_clay_limb(bm, (0.07, -0.12, -0.32), (0.07, -0.68, -0.24), 0.058, 0.010, mat_idx=2, segs=6, lump=0)

    parts.append(build_sculpted_part("arm_R", (0.25, 0, 0.72), mats, build_arm_r, remesh_voxel=0.014, target_tris=620, accent_fn=arm_r_acc))

    for side, name in ((-1, "leg_L"), (1, "leg_R")):
        def build_leg(bm, s=side):
            add_clay_limb(bm, (0, 0, 0), (0, 0, -0.30), 0.072, 0.056, mat_idx=0, segs=8, seed=30 + s)
            add_clay_slab(bm, (0, -0.05, -0.16), (0.072, 0.05, 0.065), kind="rock", facet=0.12, lump=0.02, mat_idx=3)
        parts.append(build_sculpted_part(name, (side * 0.10, 0, 0.30), mats, build_leg, remesh_voxel=0.014, target_tris=480))

    return parts


# =============================================================================
# 6. GÁRGULA ESMALTADA (Porcelain Peaks Winged Caster — Cathedral Crystal Gargoyle!)
# =============================================================================
def create_gargula():
    mat_porc = make_vivid_clay_material("GargPorc", "dceaf5", dark_hex="4a627d", edge_hex="ffffff", rough=0.38, glow_cracks_hex="e4c258", glow_cracks_hi="ffef9e", glow_cracks_strength=0.78)
    mat_blue = make_vivid_clay_material("GargBlue", "2e5ea8", dark_hex="0f2142", edge_hex="72a8f2", rough=0.42)
    mat_cyan = make_vivid_clay_material("GargCyan", "5ef2ff", emissive_hex="5ef2ff", emissive_strength=1.4)
    mat_gold = make_vivid_clay_material("GargGold", "edc75e", dark_hex="634812", edge_hex="fff3b0", rough=0.40)
    mats = [mat_porc, mat_blue, mat_cyan, mat_gold]
    parts = []

    def build_torso(bm):
        add_clay_slab(bm, (0, 0, 0.04), (0.22, 0.18, 0.26), kind="rock", facet=0.16, lump=0.03, seed=1, mat_idx=0)
        add_clay_slab(bm, (0, 0, -0.15), (0.18, 0.15, 0.065), kind="sphere", facet=0.1, lump=0.02, mat_idx=3)
        # Sculpted gargoyle tail curled beneath
        add_clay_limb(bm, (0, 0.12, -0.16), (0, 0.30, -0.34), 0.055, 0.020, mat_idx=1, segs=7, seed=3)

    def torso_acc(bm):
        add_clay_slab(bm, (0, -0.16, 0.06), (0.10, 0.065, 0.14), kind="crystal", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("torso", (0, 0, 0.56), mats, build_torso, remesh_voxel=0.015, target_tris=1150, accent_fn=torso_acc))

    def build_head(bm):
        add_clay_slab(bm, (0, 0, 0.02), (0.15, 0.16, 0.16), kind="rock", facet=0.16, lump=0.03, seed=10, mat_idx=0)
        # Swept back cathedral gargoyle ears/horns with golden collars
        for s in (-1, 1):
            add_clay_limb(bm, (s * 0.09, 0.0, 0.11), (s * 0.24, 0.11, 0.30), 0.046, 0.012, mat_idx=1, segs=7, seed=12 + s)
            add_clay_slab(bm, (s * 0.15, 0.04, 0.19), (0.045, 0.045, 0.025), kind="sphere", facet=0, lump=0, mat_idx=3)

    def head_acc(bm):
        for sx in (-0.052, 0.052):
            add_clay_slab(bm, (sx, -0.15, 0.03), (0.040, 0.024, 0.028), kind="sphere", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("head", (0, -0.05, 0.86), mats, build_head, remesh_voxel=0.014, target_tris=900, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_wing(bm, s=side):
            # Layered Cathedral Porcelain & Gold-Ribbed Gargoyle Wings!
            add_clay_limb(bm, (0, 0, 0), (s * 0.48, 0.10, 0.24), 0.062, 0.036, mat_idx=1, segs=7, seed=20 + s)
            add_clay_limb(bm, (s * 0.48, 0.10, 0.24), (s * 0.72, 0.15, -0.06), 0.038, 0.014, mat_idx=3, segs=6, seed=22 + s)
            for f in range(3):
                add_clay_slab(bm, (s * (0.28 + f * 0.15), 0.12, 0.06 - f * 0.08), (0.14, 0.038, 0.18 - f * 0.02), rot=(0, s * (0.2 + f * 0.12), 0), kind="rock", facet=0.12, lump=0.02, mat_idx=0 if f % 2 == 0 else 1)
        def wing_acc(bm, s=side):
            add_clay_slab(bm, (s * 0.48, 0.10, 0.28), (0.05, 0.05, 0.12), kind="crystal", facet=0, lump=0, mat_idx=2)
        parts.append(build_sculpted_part(name, (side * 0.18, 0.06, 0.68), mats, build_wing, remesh_voxel=0.016, target_tris=920, accent_fn=wing_acc))

    def build_extra(bm):
        for k in range(4):
            a = k * math.tau / 4
            add_clay_slab(bm, (math.cos(a) * 0.44, math.sin(a) * 0.44, 0.08), (0.058, 0.058, 0.12), kind="crystal", facet=0, lump=0, mat_idx=2 if k % 2 == 0 else 3)
    parts.append(build_sculpted_part("extra", (0, 0, 0.68), mats, build_extra, remesh_voxel=0.0, target_tris=380))

    return parts


# =============================================================================
# 7. IMPERATRIZ DE PORCELANA (Porcelain Peaks BOSS — Imperial Rose-Gold & Sapphire Empress!)
# =============================================================================
def create_imperatriz():
    mat_porc = make_vivid_clay_material("ImpPorc", "f8eef2", dark_hex="785a73", edge_hex="ffffff", rough=0.36, glow_cracks_hex="f2c94c", glow_cracks_hi="fff6ad", glow_cracks_strength=0.95)
    mat_royal = make_vivid_clay_material("ImpRoyal", "1b3e8c", dark_hex="091538", edge_hex="5d92ff", rough=0.40, glow_cracks_hex="f0c850", glow_cracks_hi="fff0a0", glow_cracks_strength=0.75)
    mat_rose = make_vivid_clay_material("ImpRose", "c93b6b", dark_hex="400d21", edge_hex="ff85ad", rough=0.42)
    mat_gold = make_vivid_clay_material("ImpGold", "f5cf58", dark_hex="63460d", edge_hex="fff6b8", rough=0.38)
    mat_cyan = make_vivid_clay_material("ImpCyan", "68f4ff", emissive_hex="68f4ff", emissive_strength=1.45)
    mats = [mat_porc, mat_royal, mat_gold, mat_cyan, mat_rose]
    parts = []

    def build_torso(bm):
        # Grand Imperial Tiered Ballgown with Golden Kintsugi Flounces & Royal Crimson-Sapphire Mantle!
        add_clay_limb(bm, (0, 0, -0.54), (0, 0, 0.04), 0.56, 0.22, mat_idx=0, segs=18, lump=0.03, seed=1)
        add_clay_limb(bm, (0, 0, -0.50), (0, 0, -0.26), 0.59, 0.44, mat_idx=1, segs=16, lump=0.03, seed=2)
        add_clay_limb(bm, (0, -0.05, -0.48), (0, -0.05, 0.04), 0.30, 0.15, mat_idx=4, segs=12, lump=0.03, seed=3)
        add_clay_limb(bm, (0, 0, 0.04), (0, 0, 0.36), 0.17, 0.24, mat_idx=0, segs=12, lump=0.03, seed=4)
        add_clay_slab(bm, (0, 0, 0.06), (0.24, 0.21, 0.065), kind="sphere", facet=0.08, lump=0.02, mat_idx=2)
        # Grand Imperial Peacock-Fan Golden High Collar behind her neck & shoulders!
        for c in range(-3, 4):
            ca = c * 0.32
            add_clay_limb(bm, (math.sin(ca) * 0.22, 0.12, 0.28), (math.sin(ca) * 0.42, 0.22, 0.62 - abs(c) * 0.04), 0.065, 0.022, mat_idx=2 if c % 2 == 0 else 1, segs=6, seed=10 + c)
        for s in (-1, 1):
            add_clay_slab(bm, (s * 0.28, 0, 0.32), (0.16, 0.15, 0.11), kind="rock", facet=0.14, lump=0.03, seed=5 + s, mat_idx=2)

    def torso_acc(bm):
        add_clay_slab(bm, (0, -0.22, 0.20), (0.09, 0.05, 0.13), kind="crystal", facet=0, lump=0, mat_idx=3)

    parts.append(build_sculpted_part("torso", (0, 0, 0.56), mats, build_torso, remesh_voxel=0.018, target_tris=2100, accent_fn=torso_acc))

    def build_head(bm):
        # Porcelain Empress Mask + Towering 7-Spire Golden Diadem Crown!
        add_clay_slab(bm, (0, 0, 0.04), (0.155, 0.155, 0.175), kind="sphere", facet=0.06, lump=0.02, mat_idx=0)
        add_clay_slab(bm, (0, 0, 0.17), (0.17, 0.17, 0.05), kind="sphere", facet=0.08, lump=0.02, mat_idx=2)
        for k in range(-3, 4):
            ang = k * 0.40
            h = 0.38 if k == 0 else (0.28 if abs(k) == 1 else (0.21 if abs(k) == 2 else 0.15))
            add_clay_limb(bm, (math.sin(ang) * 0.12, -math.cos(ang) * 0.09, 0.18), (math.sin(ang) * 0.18, -math.cos(ang) * 0.12, 0.18 + h), 0.038, 0.008, mat_idx=2 if k % 2 == 0 else 4, segs=6, seed=20 + k)

    def head_acc(bm):
        for sx in (-0.052, 0.052):
            add_clay_slab(bm, (sx, -0.15, 0.05), (0.038, 0.022, 0.026), kind="sphere", facet=0, lump=0, mat_idx=3)
        add_clay_slab(bm, (0, -0.12, 0.42), (0.055, 0.04, 0.11), kind="crystal", facet=0, lump=0, mat_idx=3)

    parts.append(build_sculpted_part("head", (0, 0, 0.96), mats, build_head, remesh_voxel=0.014, target_tris=1300, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            add_clay_limb(bm, (0, 0, 0), (s * 0.18, -0.16, -0.34), 0.078, 0.056, mat_idx=0, segs=8, seed=30 + s)
            # Royal Golden Scepter-Fan Blade held in each hand!
            add_clay_limb(bm, (s * 0.20, -0.18, -0.36), (s * 0.24, -0.52, -0.22), 0.035, 0.022, mat_idx=2, segs=7, seed=32 + s)
        def arm_acc(bm, s=side):
            add_clay_slab(bm, (s * 0.25, -0.58, -0.20), (0.11, 0.04, 0.22), rot=(0.4, 0, s * 0.3), kind="crystal", facet=0, lump=0, mat_idx=3)
        parts.append(build_sculpted_part(name, (side * 0.28, 0, 0.82), mats, build_arm, remesh_voxel=0.015, target_tris=720, accent_fn=arm_acc))

    def build_extra(bm):
        # Radiant Empress Mirror-Wheel Halo (10 faceted diamond shards + golden crown arcs!)
        for m in range(10):
            a = m * math.tau / 10
            add_clay_slab(bm, (math.cos(a) * 0.68, math.sin(a) * 0.68, 0.12 + math.sin(a * 2) * 0.16), (0.11, 0.028, 0.19), rot=(0, 0, a), kind="crystal", facet=0, lump=0, mat_idx=3 if m % 2 else 2)
    parts.append(build_sculpted_part("extra", (0, 0, 0.84), mats, build_extra, remesh_voxel=0.0, target_tris=720))

    return parts


# =============================================================================
# 8. BRUTO FUNDIDO (Furnace Crater Mob — Cracked Ash-Slate Lava Brawler!)
# =============================================================================
def create_fundido():
    mat_rock = make_vivid_clay_material("FundRock", "4f4240", dark_hex="181210", edge_hex="8a746f", glow_cracks_hex="ff4d0a", glow_cracks_hi="ffbe30", glow_cracks_strength=1.25, grain_scale=30.0)
    mat_lava = make_vivid_clay_material("FundLava", "ff7012", emissive_hex="ff7e18", emissive_strength=1.4)
    mat_eye = make_vivid_clay_material("FundEye", "ffd438", emissive_hex="ffd438", emissive_strength=1.45)
    mats = [mat_rock, mat_lava, mat_eye]
    parts = []

    def build_torso(bm):
        # Hunched raw volcanic boulder torso (distinct silhouette from upright armored Boss Fornalha!)
        add_clay_slab(bm, (0, 0, 0.08), (0.36, 0.28, 0.30), kind="rock", facet=0.28, lump=0.07, seed=1, mat_idx=0)
        for sx in (-0.16, 0.16):
            add_clay_slab(bm, (sx, -0.16, 0.18), (0.15, 0.12, 0.13), kind="rock", facet=0.26, lump=0.06, seed=3 + sx, mat_idx=0)
        add_clay_slab(bm, (0, 0.12, 0.30), (0.34, 0.25, 0.19), kind="rock", facet=0.28, lump=0.07, seed=5, mat_idx=0)
        for k in (-1, 0, 1):
            add_clay_limb(bm, (k * 0.14, 0.20, 0.34), (k * 0.20, 0.32, 0.50), 0.055, 0.014, mat_idx=0, segs=6, seed=8 + k)

    def torso_acc(bm):
        add_clay_slab(bm, (0, -0.19, 0.08), (0.16, 0.11, 0.19), kind="sphere", facet=0.1, lump=0.04, mat_idx=1)

    parts.append(build_sculpted_part("torso", (0, 0, 0.48), mats, build_torso, remesh_voxel=0.017, target_tris=1700, accent_fn=torso_acc))

    def build_head(bm):
        add_clay_slab(bm, (0, -0.02, 0.02), (0.19, 0.18, 0.16), kind="rock", facet=0.26, lump=0.06, seed=10, mat_idx=0)
        add_clay_slab(bm, (0, -0.14, -0.07), (0.14, 0.09, 0.065), kind="rock", facet=0.24, lump=0.04, seed=11, mat_idx=0)

    def head_acc(bm):
        for sx in (-0.065, 0.065):
            add_clay_slab(bm, (sx, -0.18, 0.03), (0.045, 0.028, 0.030), kind="sphere", facet=0, lump=0, mat_idx=2)
        add_clay_slab(bm, (0, -0.20, -0.06), (0.08, 0.026, 0.024), kind="sphere", facet=0, lump=0, mat_idx=1)

    parts.append(build_sculpted_part("head", (0, -0.10, 0.80), mats, build_head, remesh_voxel=0.015, target_tris=900, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            add_clay_slab(bm, (s * 0.05, 0, 0.02), (0.18, 0.17, 0.17), kind="rock", facet=0.26, lump=0.06, seed=20 + s, mat_idx=0)
            add_clay_limb(bm, (s * 0.05, 0, -0.06), (s * 0.10, -0.08, -0.39), 0.125, 0.155, mat_idx=0, segs=9, seed=22 + s)
            for k in (-0.055, 0.0, 0.055):
                add_clay_slab(bm, (s * 0.10 + k, -0.20, -0.42), (0.045, 0.06, 0.06), kind="rock", facet=0.2, lump=0.03, mat_idx=0)
        def arm_acc(bm, s=side):
            add_clay_slab(bm, (s * 0.10, -0.10, -0.40), (0.145, 0.145, 0.135), kind="rock", facet=0.18, lump=0.04, mat_idx=1)
        parts.append(build_sculpted_part(name, (side * 0.36, 0, 0.64), mats, build_arm, remesh_voxel=0.017, target_tris=1150, accent_fn=arm_acc))

    for side, name in ((-1, "leg_L"), (1, "leg_R")):
        def build_leg(bm, s=side):
            add_clay_limb(bm, (0, 0, 0), (0, -0.02, -0.26), 0.12, 0.135, mat_idx=0, segs=9, seed=30 + s)
        parts.append(build_sculpted_part(name, (side * 0.16, 0, 0.26), mats, build_leg, remesh_voxel=0.016, target_tris=650))

    return parts


# =============================================================================
# 9. BRASA VIVA (Furnace Crater Mob — Blazing Lava-Wisp Elemental + Orbital Rocks!)
# =============================================================================
def create_brasa():
    mat_core = make_vivid_clay_material("BrasaCore", "ff6c14", dark_hex="7a1c04", edge_hex="ffe45e", glow_cracks_hex="ffaa20", glow_cracks_hi="fff6a6", glow_cracks_strength=1.5)
    mat_rock = make_vivid_clay_material("BrasaRock", "302523", dark_hex="0d0807", edge_hex="634f4b", glow_cracks_hex="ff5c10", glow_cracks_hi="ffc436", glow_cracks_strength=1.05)
    mat_eye = make_vivid_clay_material("BrasaEye", "fff8a8", emissive_hex="fff8a8", emissive_strength=1.6)
    mats = [mat_core, mat_rock, mat_eye]
    parts = []

    def build_torso(bm):
        add_clay_slab(bm, (0, 0, 0), (0.26, 0.26, 0.30), kind="rock", facet=0.22, lump=0.07, seed=1, mat_idx=0)
        add_clay_slab(bm, (0, 0, 0.30), (0.16, 0.16, 0.26), kind="crystal", facet=0.06, lump=0.03, mat_idx=0)
        add_clay_slab(bm, (0, 0, -0.26), (0.12, 0.12, 0.18), kind="crystal", facet=0.06, lump=0.03, mat_idx=0)

    parts.append(build_sculpted_part("torso", (0, 0, 0.56), mats, build_torso, remesh_voxel=0.015, target_tris=1100))

    def build_head(bm):
        # Jagged dark obsidian floating brow mask & curved flame horns!
        add_clay_slab(bm, (0, 0.02, 0.05), (0.18, 0.08, 0.11), kind="rock", facet=0.24, lump=0.04, seed=9, mat_idx=1)
        for s in (-1, 1):
            add_clay_limb(bm, (s * 0.14, 0.02, 0.13), (s * 0.28, 0.07, 0.34), 0.048, 0.012, mat_idx=1, segs=6, seed=10 + s)

    def head_acc(bm):
        for sx in (-0.075, 0.075):
            add_clay_slab(bm, (sx, -0.06, 0.04), (0.054, 0.032, 0.040), kind="sphere", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("head", (0, -0.20, 0.60), mats, build_head, remesh_voxel=0.014, target_tris=640, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            add_clay_slab(bm, (s * 0.08, -0.06, -0.06), (0.10, 0.10, 0.19), kind="crystal", facet=0.08, lump=0.03, mat_idx=0)
            add_clay_slab(bm, (s * 0.08, -0.04, 0.05), (0.09, 0.09, 0.08), kind="rock", facet=0.24, lump=0.04, mat_idx=1)
        parts.append(build_sculpted_part(name, (side * 0.29, 0, 0.56), mats, build_arm, remesh_voxel=0.015, target_tris=460))

    def build_extra(bm):
        for k in range(6):
            a = k * math.tau / 6
            add_clay_slab(bm, (math.cos(a) * 0.48, math.sin(a) * 0.48, math.sin(k * 1.7) * 0.12), (0.115, 0.105, 0.105), kind="rock", facet=0.28, lump=0.06, seed=20 + k, mat_idx=1)
    parts.append(build_sculpted_part("extra", (0, 0, 0.56), mats, build_extra, remesh_voxel=0.016, target_tris=960))

    return parts


# =============================================================================
# 10. SENHOR DA FORNALHA (Furnace Crater BOSS — Crowned Molten-Bronze Warlord + Great Hammer!)
# =============================================================================
def create_fornalha():
    mat_obs = make_vivid_clay_material(
        "FornObsidian", "2b2022", dark_hex="0d0809", edge_hex="634b4e",
        glow_cracks_hex="ff5508", glow_cracks_hi="ffdc42", glow_cracks_strength=1.4,
        grain_scale=28.0, ao_dist=0.40
    )
    mat_bronze = make_vivid_clay_material(
        "FornBronze", "a36531", dark_hex="361b08", edge_hex="f5b867",
        glow_cracks_hex="ff6e14", glow_cracks_hi="ffe66b", glow_cracks_strength=0.95,
        rough=0.46, grain_scale=34.0
    )
    mat_lava = make_vivid_clay_material("FornLava", "ff881a", emissive_hex="ff9a26", emissive_strength=1.55)
    mat_eye = make_vivid_clay_material("FornEye", "fff26b", emissive_hex="fff26b", emissive_strength=1.6)
    mats = [mat_obs, mat_bronze, mat_lava, mat_eye]
    parts = []

    def build_torso(bm):
        # Colossal Furnace-King Obsidian & Burnished Bronze Breastplate + Armored Tassets!
        add_clay_slab(bm, (0, 0.02, 0.08), (0.34, 0.25, 0.30), kind="rock", facet=0.26, lump=0.06, seed=1, mat_idx=0)
        for sx in (-0.17, 0.17):
            add_clay_slab(bm, (sx, -0.18, 0.22), (0.17, 0.12, 0.13), rot=(0.12, sx * 0.8, 0), kind="rock", facet=0.28, lump=0.05, seed=2 + sx, mat_idx=1)
        for rz in (0.04, -0.08):
            for sx in (-0.10, 0.10):
                add_clay_slab(bm, (sx, -0.18, rz), (0.10, 0.08, 0.07), kind="rock", facet=0.25, lump=0.05, seed=5 + rz + sx, mat_idx=1)
        # Sovereign Bronze Belt & 3 Armored War-Tasset Plates
        add_clay_slab(bm, (0, 0, -0.11), (0.30, 0.24, 0.075), kind="rock", facet=0.20, lump=0.04, seed=8, mat_idx=1)
        for tx in (-0.18, 0.0, 0.18):
            add_clay_slab(bm, (tx, -0.14, -0.22), (0.11, 0.09, 0.16), kind="rock", facet=0.22, lump=0.04, seed=9 + tx, mat_idx=1 if tx == 0 else 0)
        add_clay_slab(bm, (0, 0.10, 0.30), (0.38, 0.24, 0.18), kind="rock", facet=0.26, lump=0.06, seed=10, mat_idx=0)

    def torso_acc(bm):
        # Blazing White-Gold Furnace Core shining through his rib-grate!
        add_clay_slab(bm, (0, -0.14, 0.13), (0.21, 0.13, 0.23), kind="sphere", facet=0.08, lump=0.03, mat_idx=2)
        add_clay_slab(bm, (0, -0.22, 0.15), (0.10, 0.06, 0.11), kind="crystal", facet=0, lump=0, mat_idx=3)

    parts.append(build_sculpted_part("torso", (0, 0, 0.52), mats, build_torso, remesh_voxel=0.018, target_tris=2200, accent_fn=torso_acc))

    def build_head(bm):
        # Crowned Demon-King War-Helm with QUADRUPLE BULL HORNS + Bronze Crown Crest!
        add_clay_slab(bm, (0, -0.04, 0.04), (0.18, 0.17, 0.19), kind="rock", facet=0.26, lump=0.05, seed=20, mat_idx=0)
        add_clay_slab(bm, (0, -0.17, -0.06), (0.14, 0.10, 0.09), kind="rock", facet=0.24, lump=0.04, seed=21, mat_idx=1)
        # Crown spikes across brow
        for c in (-1, 0, 1):
            add_clay_limb(bm, (c * 0.07, -0.14, 0.16), (c * 0.09, -0.16, 0.30 + (0.06 if c == 0 else 0)), 0.034, 0.008, mat_idx=1, segs=6, seed=18 + c)
        # Giant sweeping primary + secondary horns!
        for s in (-1, 1):
            add_clay_limb(bm, (s * 0.12, -0.02, 0.14), (s * 0.32, -0.04, 0.30), 0.062, 0.034, mat_idx=1, segs=8, seed=22 + s)
            add_clay_limb(bm, (s * 0.32, -0.04, 0.30), (s * 0.26, -0.12, 0.54), 0.034, 0.010, mat_idx=0, segs=7, seed=24 + s)
            add_clay_limb(bm, (s * 0.14, 0.04, 0.06), (s * 0.28, 0.06, 0.18), 0.040, 0.012, mat_idx=0, segs=6, seed=26 + s)

    def head_acc(bm):
        for sx in (-0.065, 0.065):
            add_clay_slab(bm, (sx, -0.195, 0.055), (0.046, 0.025, 0.028), kind="sphere", facet=0, lump=0, mat_idx=3)
        add_clay_slab(bm, (0, -0.225, -0.045), (0.085, 0.030, 0.032), kind="sphere", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("head", (0, -0.05, 0.90), mats, build_head, remesh_voxel=0.015, target_tris=1450, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            # Massive bronze-trimmed spiked pauldrons + gauntlets + GIANT VOLCANIC WAR-HAMMER on Right Hand!
            add_clay_slab(bm, (s * 0.08, 0, 0.06), (0.24, 0.23, 0.21), kind="rock", facet=0.28, lump=0.06, seed=30 + s, mat_idx=1)
            add_clay_limb(bm, (s * 0.18, 0, 0.20), (s * 0.34, 0.02, 0.44), 0.072, 0.014, mat_idx=1, segs=7, seed=32 + s)
            add_clay_limb(bm, (s * 0.22, 0, 0.08), (s * 0.40, 0.02, 0.22), 0.056, 0.012, mat_idx=0, segs=6, seed=34 + s)
            add_clay_slab(bm, (s * 0.13, -0.04, -0.16), (0.145, 0.145, 0.155), kind="rock", facet=0.26, lump=0.05, seed=36 + s, mat_idx=0)
            add_clay_slab(bm, (s * 0.15, -0.10, -0.35), (0.175, 0.175, 0.175), kind="rock", facet=0.28, lump=0.06, seed=38 + s, mat_idx=1)
            if s > 0:
                # Colossal Forged Molten War-Hammer extending forward from Right Fist!
                add_clay_limb(bm, (0.16, 0.10, -0.38), (0.18, -0.78, -0.26), 0.052, 0.046, mat_idx=0, segs=8, seed=42)
                add_clay_slab(bm, (0.18, -0.78, -0.24), (0.26, 0.18, 0.20), kind="rock", facet=0.24, lump=0.05, seed=43, mat_idx=1)
            else:
                # Heavy Spiked Magma Shield-Buckler fused to Left Forearm!
                add_clay_slab(bm, (-0.28, -0.12, -0.26), (0.09, 0.24, 0.28), kind="rock", facet=0.22, lump=0.04, seed=44, mat_idx=1)

        def arm_acc(bm, s=side):
            add_clay_slab(bm, (s * 0.12, -0.03, -0.06), (0.11, 0.11, 0.068), kind="sphere", facet=0, lump=0, mat_idx=2)
            if s > 0:
                add_clay_slab(bm, (0.18, -0.94, -0.24), (0.18, 0.06, 0.14), kind="sphere", facet=0.08, lump=0.03, mat_idx=2)
                add_clay_slab(bm, (0.18, -0.78, -0.02), (0.10, 0.08, 0.14), kind="crystal", facet=0, lump=0, mat_idx=3)
            else:
                add_clay_slab(bm, (-0.36, -0.12, -0.26), (0.06, 0.12, 0.14), kind="crystal", facet=0, lump=0, mat_idx=2)

        parts.append(build_sculpted_part(name, (side * 0.40, 0, 0.72), mats, build_arm, remesh_voxel=0.018, target_tris=1700, accent_fn=arm_acc))

    for side, name in ((-1, "leg_L"), (1, "leg_R")):
        def build_leg(bm, s=side):
            add_clay_slab(bm, (s * 0.02, 0, -0.09), (0.15, 0.15, 0.14), kind="rock", facet=0.26, lump=0.05, seed=50 + s, mat_idx=1)
            add_clay_slab(bm, (s * 0.03, 0, -0.25), (0.14, 0.14, 0.13), kind="rock", facet=0.26, lump=0.05, seed=52 + s, mat_idx=0)
            add_clay_slab(bm, (s * 0.03, -0.05, -0.36), (0.14, 0.17, 0.08), kind="rock", facet=0.24, lump=0.04, seed=54 + s, mat_idx=1)

        def leg_acc(bm, s=side):
            add_clay_slab(bm, (s * 0.025, -0.05, -0.17), (0.11, 0.11, 0.06), kind="sphere", facet=0, lump=0, mat_idx=2)

        parts.append(build_sculpted_part(name, (side * 0.18, 0, 0.40), mats, build_leg, remesh_voxel=0.017, target_tris=920, accent_fn=leg_acc))

    def build_extra(bm):
        # Twin Back-Mounted Volcanic Furnace Smokestacks + Blazing Fire-Halo Spikes!
        for s in (-1, 1):
            add_clay_limb(bm, (s * 0.24, 0.18, 0.14), (s * 0.34, 0.30, 0.66), 0.11, 0.085, mat_idx=0, segs=9, seed=60 + s)
            add_clay_slab(bm, (s * 0.34, 0.30, 0.68), (0.11, 0.11, 0.04), kind="rock", facet=0.14, lump=0.03, seed=62 + s, mat_idx=1)
        add_clay_limb(bm, (0, 0.20, 0.22), (0, 0.34, 0.72), 0.085, 0.016, mat_idx=1, segs=7, seed=64)

    def extra_acc(bm):
        for s in (-1, 1):
            add_clay_slab(bm, (s * 0.34, 0.30, 0.80), (0.09, 0.09, 0.18), kind="crystal", facet=0, lump=0, mat_idx=2)
        add_clay_slab(bm, (0, 0.34, 0.82), (0.08, 0.08, 0.16), kind="crystal", facet=0, lump=0, mat_idx=3)

    parts.append(build_sculpted_part("extra", (0, 0, 0.56), mats, build_extra, remesh_voxel=0.016, target_tris=980, accent_fn=extra_acc))

    return parts


# =============================================================================
# 11. ECO SEM FORMA (Abyss Mob — Obsidian-Violet Void Wraith w/ Dual Void Blades!)
# =============================================================================
def create_sombra():
    mat_void = make_vivid_clay_material("SombVoid", "2a1842", dark_hex="090412", edge_hex="6e44a8", glow_cracks_hex="a856ff", glow_cracks_hi="f0b0ff", glow_cracks_strength=1.1)
    mat_mask = make_vivid_clay_material("SombMask", "5e4c6b", dark_hex="1a1024", edge_hex="9e86b0", glow_cracks_hex="d27aff", glow_cracks_hi="ffdc75", glow_cracks_strength=0.95)
    mat_gold = make_vivid_clay_material("SombGold", "ffd86b", emissive_hex="ffd86b", emissive_strength=1.4)
    mat_purp = make_vivid_clay_material("SombPurp", "d884ff", emissive_hex="d884ff", emissive_strength=1.45)
    mats = [mat_void, mat_mask, mat_gold, mat_purp]
    parts = []

    def build_torso(bm):
        # Tattered dark-obsidian floating void shroud with jagged shadow shoulders!
        add_clay_limb(bm, (0, 0, -0.34), (0, 0, 0.25), 0.09, 0.28, mat_idx=0, segs=12, lump=0.08, seed=1)
        for s in (-1, 1):
            add_clay_limb(bm, (s * 0.22, 0, 0.20), (s * 0.34, 0.08, 0.38), 0.085, 0.018, mat_idx=0, segs=7, seed=4 + s)
            add_clay_limb(bm, (s * 0.14, 0.06, -0.22), (s * 0.22, 0.14, -0.44), 0.06, 0.012, mat_idx=0, segs=6, seed=6 + s)

    def torso_acc(bm):
        add_clay_slab(bm, (0, -0.16, 0.12), (0.11, 0.06, 0.16), kind="crystal", facet=0, lump=0, mat_idx=3)

    parts.append(build_sculpted_part("torso", (0, 0, 0.56), mats, build_torso, remesh_voxel=0.016, target_tris=1400, accent_fn=torso_acc))

    def build_head(bm):
        # Hooded Shadow Wraith + Cracked Obsidian-Violet Hollow Mask & Curved Horns
        add_clay_slab(bm, (0, 0.04, 0.05), (0.20, 0.19, 0.22), kind="rock", facet=0.18, lump=0.05, seed=9, mat_idx=0)
        add_clay_slab(bm, (0, -0.05, 0.04), (0.145, 0.13, 0.18), kind="rock", facet=0.16, lump=0.04, seed=10, mat_idx=1)
        for s in (-1, 1):
            add_clay_limb(bm, (s * 0.10, 0.02, 0.16), (s * 0.18, 0.10, 0.34), 0.036, 0.010, mat_idx=0, segs=6, seed=12 + s)

    def head_acc(bm):
        for sx in (-0.05, 0.05):
            add_clay_slab(bm, (sx, -0.175, 0.05), (0.040, 0.024, 0.028), kind="sphere", facet=0, lump=0, mat_idx=3)

    parts.append(build_sculpted_part("head", (0, 0, 0.88), mats, build_head, remesh_voxel=0.014, target_tris=960, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            add_clay_limb(bm, (0, 0, 0), (s * 0.17, -0.20, -0.24), 0.075, 0.048, mat_idx=0, segs=8, seed=20 + s)
        def arm_acc(bm, s=side):
            # Glowing Violet Energy Scythe-Blades!
            add_clay_limb(bm, (s * 0.18, -0.22, -0.25), (s * 0.22, -0.56, -0.18), 0.058, 0.010, mat_idx=3, segs=6, lump=0)
        parts.append(build_sculpted_part(name, (side * 0.27, 0, 0.72), mats, build_arm, remesh_voxel=0.015, target_tris=580, accent_fn=arm_acc))

    def build_extra(bm):
        for k in range(4):
            a = k * math.tau / 4
            add_clay_slab(bm, (math.cos(a) * 0.48, math.sin(a) * 0.48, 0.10), (0.065, 0.065, 0.14), kind="crystal", facet=0, lump=0, mat_idx=3 if k % 2 else 2)
    parts.append(build_sculpted_part("extra", (0, 0, 0.64), mats, build_extra, remesh_voxel=0.0, target_tris=420))

    return parts


# =============================================================================
# 12. O PRIMEIRO ARTESÃO (Abyss FINAL BOSS — Celestial Ivory-Gold Creator Deity + 6 Hands & Potter Wheel!)
# =============================================================================
def create_artesao():
    mat_ivory = make_vivid_clay_material(
        "ArtIvory", "ede4d8", dark_hex="574854", edge_hex="ffffff",
        glow_cracks_hex="ffbe33", glow_cracks_hi="fff6ad", glow_cracks_strength=1.35,
        rough=0.42, grain_scale=30.0, ao_dist=0.38
    )
    mat_hand = make_vivid_clay_material(
        "ArtHand", "decab8", dark_hex="4a3846", edge_hex="fff3e6",
        glow_cracks_hex="ffca42", glow_cracks_hi="fff5ad", glow_cracks_strength=1.1,
        grain_scale=34.0
    )
    mat_gold = make_vivid_clay_material("ArtGold", "ffd859", emissive_hex="ffde6b", emissive_strength=1.5)
    mat_purp = make_vivid_clay_material("ArtPurp", "c064ff", emissive_hex="cc78ff", emissive_strength=1.45)
    mat_cosmos = make_vivid_clay_material("ArtCosmos", "221238", dark_hex="0a0414", edge_hex="7842b8", glow_cracks_hex="ffd454", glow_cracks_hi="fff2a0", glow_cracks_strength=1.15)
    mats = [mat_ivory, mat_hand, mat_gold, mat_purp, mat_cosmos]
    parts = []

    def build_torso(bm):
        # Divine Ivory-Marble Sculptor Deity Torso hovering above a Triple-Ringed Potter's Wheel of Creation!
        add_clay_limb(bm, (0, 0, -0.36), (0, 0, 0.36), 0.17, 0.35, mat_idx=0, segs=16, lump=0.05, seed=1)
        # Cosmic star-mantle drapery over shoulders
        for sx in (-0.22, 0.22):
            add_clay_slab(bm, (sx, 0.02, 0.28), (0.18, 0.16, 0.14), kind="rock", facet=0.18, lump=0.04, seed=3 + sx, mat_idx=4)
        # Sculpted Golden Collar & Floating Potter's Wheel Pedestal
        add_clay_slab(bm, (0, 0, 0.32), (0.34, 0.26, 0.07), kind="rock", facet=0.12, lump=0.03, seed=6, mat_idx=2)
        add_clay_slab(bm, (0, 0, -0.44), (0.64, 0.64, 0.08), kind="rock", facet=0.10, lump=0.03, seed=7, mat_idx=4)

    def torso_acc(bm):
        add_clay_slab(bm, (0, 0, -0.40), (0.52, 0.52, 0.05), kind="sphere", facet=0.04, lump=0.02, mat_idx=2)
        add_clay_slab(bm, (0, 0, -0.36), (0.34, 0.34, 0.05), kind="sphere", facet=0.04, lump=0.02, mat_idx=3)
        add_clay_slab(bm, (0, -0.20, 0.12), (0.16, 0.09, 0.22), kind="crystal", facet=0, lump=0, mat_idx=2)

    parts.append(build_sculpted_part("torso", (0, 0, 0.58), mats, build_torso, remesh_voxel=0.018, target_tris=1900, accent_fn=torso_acc))

    def build_head(bm):
        # Divine Split Sculptor Mask (Ivory Marble + Cosmic Obsidian) + Sunburst Creator Crown!
        add_clay_slab(bm, (-0.04, 0, 0.06), (0.15, 0.16, 0.22), kind="rock", facet=0.14, lump=0.04, seed=10, mat_idx=0)
        add_clay_slab(bm, (0.05, 0, 0.06), (0.14, 0.15, 0.21), kind="rock", facet=0.16, lump=0.04, seed=11, mat_idx=4)
        # Radiant 9-Ray Golden Sun-Halo Arch rising behind the deity's head!
        for r in range(-4, 5):
            ra = r * 0.34
            add_clay_limb(bm, (math.sin(ra) * 0.18, 0.12, 0.12 + math.cos(ra) * 0.12), (math.sin(ra) * 0.44, 0.14, 0.20 + math.cos(ra) * 0.42), 0.036, 0.008, mat_idx=2 if r % 2 == 0 else 3, segs=6, seed=14 + r)

    def head_acc(bm):
        add_clay_limb(bm, (-0.03, -0.16, 0.25), (0.03, -0.17, -0.08), 0.028, 0.024, mat_idx=2, segs=6, lump=0)
        for sx in (-0.06, 0.06):
            add_clay_slab(bm, (sx, -0.16, 0.08), (0.040, 0.022, 0.028), kind="sphere", facet=0, lump=0, mat_idx=2 if sx < 0 else 3)

    parts.append(build_sculpted_part("head", (0, 0, 1.00), mats, build_head, remesh_voxel=0.015, target_tris=1300, accent_fn=head_acc))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            add_sculpted_hand(bm, s * 0.15, -0.14, -0.06, scale=1.42, flip=s, mat_idx=1, glow_idx=2)
            if s > 0:
                # Golden Creator's Chisel-Spear held in the Right Giant Hand!
                add_clay_limb(bm, (0.20, -0.20, -0.45), (0.20, -0.24, 0.62), 0.038, 0.012, mat_idx=2, segs=7, seed=25)
        def arm_acc(bm, s=side):
            if s < 0:
                # Floating Cosmic Creation Sphere hovering in Left Palm!
                add_clay_slab(bm, (-0.22, -0.26, 0.18), (0.14, 0.14, 0.14), kind="sphere", facet=0, lump=0, mat_idx=3)
            else:
                add_clay_slab(bm, (0.20, -0.25, 0.66), (0.08, 0.05, 0.18), kind="crystal", facet=0, lump=0, mat_idx=2)
        parts.append(build_sculpted_part(name, (side * 0.48, -0.06, 0.76), mats, build_arm, remesh_voxel=0.017, target_tris=1350, accent_fn=arm_acc))

    def build_extra(bm):
        # 4 Towering Celestial Sculpted Hands arranged like a Divine Halo behind him!
        add_sculpted_hand(bm, -0.58, 0.10, 0.24, scale=1.18, flip=-1, mat_idx=1, glow_idx=2)
        add_sculpted_hand(bm, 0.58, 0.10, 0.24, scale=1.18, flip=1, mat_idx=1, glow_idx=2)
        add_sculpted_hand(bm, -0.42, 0.14, -0.20, scale=0.98, flip=-1, mat_idx=1, glow_idx=3)
        add_sculpted_hand(bm, 0.42, 0.14, -0.20, scale=0.98, flip=1, mat_idx=1, glow_idx=3)

    def extra_acc(bm):
        for k in range(8):
            a = k * math.tau / 8
            add_clay_slab(bm, (math.cos(a) * 0.78, 0.12, 0.12 + math.sin(a) * 0.42), (0.075, 0.075, 0.16), kind="crystal", facet=0, lump=0, mat_idx=2 if k % 2 else 3)

    parts.append(build_sculpted_part("extra", (0, 0.16, 0.94), mats, build_extra, remesh_voxel=0.019, target_tris=2100, accent_fn=extra_acc))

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
    "ourico":     (create_ourico,     1024),
    "matriarca":  (create_matriarca,  1024),
    "xama":       (create_xama,       1024),
    "escriba":    (create_escriba,    1024),
    "porcelana":  (create_porcelana,  1024),
    "gargula":    (create_gargula,    1024),
    "imperatriz": (create_imperatriz, 1024),
    "fundido":    (create_fundido,    1024),
    "brasa":      (create_brasa,      1024),
    "fornalha":   (create_fornalha,   1024),
    "sombra":     (create_sombra,     1024),
    "artesao":    (create_artesao,    1024),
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

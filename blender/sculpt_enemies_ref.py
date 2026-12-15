"""
Clay Magic — Os Moldados
Vivid 1024x1024 Hand-Sculpted Clay Skin & Articulated Rig Pipeline (Blender 5.2 + Cycles)

Upgrades enemy skins to match the vivid, ultra-detailed reference miniatures:
  - 1024x1024 baked Cycles clay textures per enemy (4x sharper pixel density!)
  - Real Voronoi carved rock cracks & spatula edge highlights (Moldado Errante)
  - Glowing fiery orange-gold molten crack network + ember bounce inside deep
    crevices between carved terracotta boulder slabs (Golem de Terracota)
  - Vibrant royal-purple cloth fold shading, crisp shadowed gold trim seams,
    twisted rope belt texture, gnarled wood bark grain, vivid magenta glowing
    eyes & faceted amethyst crystal highlights (Mago Rachado & Mago de Treino)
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
    grain_scale=42.0,
    rock_cracks=False,
    lava_cracks=False,
    wood_grain=False,
    ao_dist=0.34,
):
    """
    Rich Cycles procedural clay-skin shader that bakes vivid sculptural details:
    - Deep raytraced Ambient Occlusion + sharpened Pointiness cavity/edge highlights
    - Optional Voronoi carved clay cracks (dark rock fissures OR fiery glowing lava!)
    - Optional gnarled wood bark grain (for staff)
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
    if emissive_strength > 0.01 and not lava_cracks:
        ec = hex_lin(emissive_hex or base_hex)
        bsdf.inputs["Base Color"].default_value = ec
        bsdf.inputs["Emission Color"].default_value = ec
        bsdf.inputs["Emission Strength"].default_value = emissive_strength
        return mat

    dark_col = hex_lin(dark_hex) if dark_hex else (base_col[0] * 0.16, base_col[1] * 0.14, base_col[2] * 0.13, 1.0)
    edge_col = hex_lin(edge_hex) if edge_hex else (
        min(1.0, base_col[0] * 1.42),
        min(1.0, base_col[1] * 1.36),
        min(1.0, base_col[2] * 1.28),
        1.0,
    )

    tc = nt.nodes.new("ShaderNodeTexCoord")

    # 1. Strong Raytraced Ambient Occlusion (carves deep dark shadows between every boulder & cloth fold!)
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 24
    ao.inputs["Distance"].default_value = ao_dist

    ramp_ao = nt.nodes.new("ShaderNodeValToRGB")
    ramp_ao.color_ramp.elements[0].position = 0.28
    ramp_ao.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    ramp_ao.color_ramp.elements[1].position = 0.84
    ramp_ao.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(ao.outputs["AO"], ramp_ao.inputs["Fac"])

    # 2. Geometry Pointiness for crisp sculpted edge highlights & recessed groove darkening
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

    # 3. Hand-kneaded clay mottling & tactile noise (or wood bark grain)
    noise_node = nt.nodes.new("ShaderNodeTexNoise")
    noise_node.inputs["Scale"].default_value = grain_scale
    noise_node.inputs["Detail"].default_value = 7.0
    noise_node.inputs["Roughness"].default_value = 0.68

    if wood_grain:
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (12.0, 12.0, 1.6)
        nt.links.new(tc.outputs["Object"], mapping.inputs["Vector"])
        nt.links.new(mapping.outputs["Vector"], noise_node.inputs["Vector"])
    else:
        nt.links.new(tc.outputs["Object"], noise_node.inputs["Vector"])

    # Blend base clay with subtle warm mottled variation
    mix_mottle = nt.nodes.new("ShaderNodeMix")
    mix_mottle.data_type = 'RGBA'
    mix_mottle.inputs["A"].default_value = (base_col[0] * 0.80, base_col[1] * 0.78, base_col[2] * 0.76, 1.0)
    mix_mottle.inputs["B"].default_value = (min(1.0, base_col[0] * 1.18), min(1.0, base_col[1] * 1.14), min(1.0, base_col[2] * 1.10), 1.0)
    nt.links.new(noise_node.outputs["Fac"], mix_mottle.inputs["Factor"])

    # Add sculpted edge highlights on raised ridges!
    mix_edge = nt.nodes.new("ShaderNodeMix")
    mix_edge.data_type = 'RGBA'
    mix_edge.inputs["B"].default_value = edge_col
    nt.links.new(ramp_edge.outputs["Color"], mix_edge.inputs["Factor"])
    nt.links.new(mix_mottle.outputs["Result"], mix_edge.inputs["A"])

    # Multiply AO and Cavity for super-crisp dark sculpted creases!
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

    # 4. Optional Voronoi etched rock cracks (Moldado Errante & Golem)
    if rock_cracks or lava_cracks:
        vor = nt.nodes.new("ShaderNodeTexVoronoi")
        vor.feature = 'DISTANCE_TO_EDGE'
        vor.inputs["Scale"].default_value = 9.5 if lava_cracks else 11.0
        # Distort Voronoi slightly with noise so cracks look jagged & hand-carved!
        dist_mix = nt.nodes.new("ShaderNodeMix")
        dist_mix.data_type = 'VECTOR'
        dist_mix.inputs["Factor"].default_value = 0.08
        nt.links.new(tc.outputs["Object"], dist_mix.inputs["A"])
        nt.links.new(noise_node.outputs["Color"], dist_mix.inputs["B"])
        nt.links.new(dist_mix.outputs["Result"], vor.inputs["Vector"])

        ramp_crack = nt.nodes.new("ShaderNodeValToRGB")
        ramp_crack.color_ramp.elements[0].position = 0.015
        ramp_crack.color_ramp.elements[0].color = (1.0, 1.0, 1.0, 1.0)
        ramp_crack.color_ramp.elements[1].position = 0.085 if lava_cracks else 0.06
        ramp_crack.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1.0)
        nt.links.new(vor.outputs["Distance"], ramp_crack.inputs["Fac"])

        if rock_cracks and not lava_cracks:
            mix_rc = nt.nodes.new("ShaderNodeMix")
            mix_rc.data_type = 'RGBA'
            mix_rc.inputs["B"].default_value = dark_col
            nt.links.new(ramp_crack.outputs["Color"], mix_rc.inputs["Factor"])
            nt.links.new(final_col_socket, mix_rc.inputs["A"])
            final_col_socket = mix_rc.outputs["Result"]

        if lava_cracks:
            # Deep seams (low AO) + Voronoi cracks glow blazing orange-gold!
            inv_ao = nt.nodes.new("ShaderNodeMath")
            inv_ao.operation = 'SUBTRACT'
            inv_ao.inputs[0].default_value = 1.0
            nt.links.new(ramp_ao.outputs["Color"], inv_ao.inputs[1])

            ramp_seam_glow = nt.nodes.new("ShaderNodeValToRGB")
            ramp_seam_glow.color_ramp.elements[0].position = 0.55
            ramp_seam_glow.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
            ramp_seam_glow.color_ramp.elements[1].position = 0.92
            ramp_seam_glow.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
            nt.links.new(inv_ao.outputs["Value"], ramp_seam_glow.inputs["Fac"])

            # Warm orange lava bounce onto rock edges near deep seams
            mix_warm_bounce = nt.nodes.new("ShaderNodeMix")
            mix_warm_bounce.data_type = 'RGBA'
            mix_warm_bounce.inputs["B"].default_value = hex_lin("ff6d14")
            nt.links.new(ramp_seam_glow.outputs["Color"], mix_warm_bounce.inputs["Factor"])
            nt.links.new(final_col_socket, mix_warm_bounce.inputs["A"])
            final_col_socket = mix_warm_bounce.outputs["Result"]

            # Combine Voronoi crack lines (strongest near joints/crevices) + deep AO seam fire
            crack_mask = nt.nodes.new("ShaderNodeMath")
            crack_mask.operation = 'MAXIMUM'
            nt.links.new(ramp_seam_glow.outputs["Color"], crack_mask.inputs[0])

            mul_vc = nt.nodes.new("ShaderNodeMath")
            mul_vc.operation = 'MULTIPLY'
            mul_vc.inputs[1].default_value = 0.55
            nt.links.new(ramp_crack.outputs["Color"], mul_vc.inputs[0])
            nt.links.new(mul_vc.outputs["Value"], crack_mask.inputs[1])

            # Emit fiery molten orange-yellow inside cracks & seams!
            lava_col_ramp = nt.nodes.new("ShaderNodeValToRGB")
            lava_col_ramp.color_ramp.elements[0].position = 0.15
            lava_col_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
            e_mid = lava_col_ramp.color_ramp.elements.new(0.55)
            e_mid.color = hex_lin("ff5508")
            lava_col_ramp.color_ramp.elements[2].position = 0.92
            lava_col_ramp.color_ramp.elements[2].color = hex_lin("ffbe26")
            nt.links.new(crack_mask.outputs["Value"], lava_col_ramp.inputs["Fac"])

            nt.links.new(lava_col_ramp.outputs["Color"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = 1.05

    nt.links.new(final_col_socket, bsdf.inputs["Base Color"])
    return mat


def add_clay_slab(bm, loc, scale, rot=(0, 0, 0), kind="rock", segs=14, rings=10,
                  facet=0.14, lump=0.055, seed=0.0, mat_idx=0):
    if kind == "rock":
        ret = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    elif kind == "sphere":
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
    elif kind == "crystal":
        ret = bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=True, segments=6,
            radius1=1.0, radius2=0.04, depth=2.3
        )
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


def add_clay_limb(bm, a, b, r1, r2, mat_idx=0, segs=14, lump=0.04, seed=0.0):
    va, vb = Vector(a), Vector(b)
    diff = vb - va
    length = diff.length
    if length < 1e-4:
        return
    mid = (va + vb) * 0.5
    q = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    rot = q.to_euler('XYZ')
    ret = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=True, segments=segs,
        radius1=r1, radius2=r2, depth=length
    )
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
    add_clay_slab(bm, a, (r1, r1, r1), kind="sphere", segs=12, rings=8, facet=0.05, lump=lump, seed=seed + 1, mat_idx=mat_idx)
    add_clay_slab(bm, b, (r2, r2, r2), kind="sphere", segs=12, rings=8, facet=0.05, lump=lump, seed=seed + 2, mat_idx=mat_idx)


def build_sculpted_part(name, pivot, materials, build_fn, remesh_voxel=0.0, target_tris=1400,
                        accent_fn=None):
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
        sm.factor = 0.36
        sm.iterations = 2
        bpy.ops.object.modifier_apply(modifier=sm.name)

        tex = bpy.data.textures.new(f"{name}_SculptGrain", type='CLOUDS')
        tex.noise_scale = 0.14
        tex.noise_depth = 3
        dp = obj.modifiers.new("ClayToolMarks", 'DISPLACE')
        dp.texture = tex
        dp.texture_coords = 'LOCAL'
        dp.strength = 0.009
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
# #1 MOLDADO ERRANTE (Vivid Carved Brown Clay Brute with Cracks & Glowing Yellow Eyes)
# =============================================================================
def create_moldado_errante():
    mat_clay = make_vivid_clay_material(
        "ErranteClay", "765c47", dark_hex="1c130c", edge_hex="a3856b",
        rough=0.90, grain_scale=34.0, rock_cracks=True, ao_dist=0.38
    )
    mat_dark = make_vivid_clay_material(
        "ErranteDark", "523e30", dark_hex="140c08", edge_hex="785c48",
        rough=0.92, grain_scale=38.0, rock_cracks=True, ao_dist=0.36
    )
    mat_eye = make_vivid_clay_material("ErranteEye", "ffcf2e", emissive_hex="ffcf2e", emissive_strength=1.12)
    mat_socket = make_vivid_clay_material("ErranteSocket", "120a06", dark_hex="090503", rough=0.95)
    mats = [mat_clay, mat_dark, mat_eye, mat_socket]

    parts = []

    def build_torso(bm):
        add_clay_slab(bm, (0, 0.02, 0.06), (0.24, 0.19, 0.22), kind="rock", facet=0.22, lump=0.06, seed=1, mat_idx=0)
        add_clay_slab(bm, (-0.135, -0.145, 0.20), (0.145, 0.125, 0.125), rot=(0.1, -0.18, 0.12), kind="rock", facet=0.25, lump=0.06, seed=2, mat_idx=0)
        add_clay_slab(bm, (0.135, -0.145, 0.20), (0.145, 0.125, 0.125), rot=(0.1, 0.18, -0.12), kind="rock", facet=0.25, lump=0.06, seed=3, mat_idx=0)
        for sx in (-0.082, 0.082):
            add_clay_slab(bm, (sx, -0.155, 0.04), (0.088, 0.082, 0.075), kind="rock", facet=0.24, lump=0.05, seed=4 + sx, mat_idx=0)
            add_clay_slab(bm, (sx, -0.135, -0.06), (0.082, 0.075, 0.065), kind="rock", facet=0.24, lump=0.05, seed=6 + sx, mat_idx=0)
        add_clay_slab(bm, (0, 0.08, 0.26), (0.31, 0.21, 0.18), kind="rock", facet=0.24, lump=0.06, seed=8, mat_idx=0)
        add_clay_slab(bm, (-0.17, 0.11, 0.42), (0.058, 0.058, 0.135), rot=(-0.25, -0.35, 0), kind="cone", facet=0.18, lump=0.05, seed=9, mat_idx=1)
        add_clay_slab(bm, (0.17, 0.11, 0.42), (0.058, 0.058, 0.135), rot=(-0.25, 0.35, 0), kind="cone", facet=0.18, lump=0.05, seed=10, mat_idx=1)
        add_clay_slab(bm, (-0.28, 0.05, 0.35), (0.048, 0.048, 0.105), rot=(-0.15, -0.6, 0), kind="cone", facet=0.18, lump=0.05, seed=11, mat_idx=1)
        add_clay_slab(bm, (0.28, 0.05, 0.35), (0.048, 0.048, 0.105), rot=(-0.15, 0.6, 0), kind="cone", facet=0.18, lump=0.05, seed=12, mat_idx=1)
        add_clay_slab(bm, (0.0, 0.18, 0.37), (0.052, 0.055, 0.115), rot=(-0.5, 0, 0), kind="cone", facet=0.18, lump=0.05, seed=13, mat_idx=1)
        add_clay_slab(bm, (0, 0.0, -0.13), (0.21, 0.17, 0.10), kind="rock", facet=0.22, lump=0.05, seed=14, mat_idx=0)

    parts.append(build_sculpted_part("torso", (0, 0, 0.44), mats, build_torso, remesh_voxel=0.017, target_tris=1900))

    def build_head(bm):
        add_clay_slab(bm, (0, -0.07, 0.04), (0.19, 0.17, 0.16), kind="rock", facet=0.24, lump=0.05, seed=21, mat_idx=0)
        add_clay_slab(bm, (-0.08, -0.21, 0.10), (0.098, 0.068, 0.050), rot=(0.15, 0.12, -0.22), kind="rock", facet=0.22, lump=0.04, seed=22, mat_idx=0)
        add_clay_slab(bm, (0.08, -0.21, 0.10), (0.098, 0.068, 0.050), rot=(0.15, -0.12, 0.22), kind="rock", facet=0.22, lump=0.04, seed=23, mat_idx=0)
        add_clay_slab(bm, (0, -0.19, -0.05), (0.165, 0.10, 0.075), kind="rock", facet=0.24, lump=0.05, seed=24, mat_idx=0)
        add_clay_slab(bm, (-0.14, -0.16, -0.01), (0.075, 0.07, 0.065), kind="rock", facet=0.22, lump=0.04, seed=25, mat_idx=0)
        add_clay_slab(bm, (0.14, -0.16, -0.01), (0.075, 0.07, 0.065), kind="rock", facet=0.22, lump=0.04, seed=26, mat_idx=0)
        add_clay_slab(bm, (0, -0.22, 0.04), (0.036, 0.045, 0.05), kind="rock", facet=0.20, lump=0.03, seed=27, mat_idx=0)

    def head_accents(bm):
        add_clay_slab(bm, (-0.072, -0.215, 0.048), (0.054, 0.032, 0.036), kind="sphere", facet=0, lump=0, mat_idx=3)
        add_clay_slab(bm, (0.072, -0.215, 0.048), (0.054, 0.032, 0.036), kind="sphere", facet=0, lump=0, mat_idx=3)
        add_clay_slab(bm, (-0.072, -0.234, 0.048), (0.038, 0.022, 0.024), kind="sphere", facet=0, lump=0, mat_idx=2)
        add_clay_slab(bm, (0.072, -0.234, 0.048), (0.038, 0.022, 0.024), kind="sphere", facet=0, lump=0, mat_idx=2)
        add_clay_slab(bm, (0, -0.268, -0.025), (0.11, 0.025, 0.018), kind="sphere", facet=0, lump=0, mat_idx=3)

    parts.append(build_sculpted_part("head", (0, -0.10, 0.68), mats, build_head, remesh_voxel=0.014, target_tris=1250, accent_fn=head_accents))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            add_clay_slab(bm, (s * 0.04, 0.0, 0.02), (0.16, 0.16, 0.15), kind="rock", facet=0.25, lump=0.06, seed=30 + s, mat_idx=0)
            add_clay_slab(bm, (s * 0.11, -0.03, -0.13), (0.12, 0.12, 0.13), kind="rock", facet=0.24, lump=0.06, seed=32 + s, mat_idx=0)
            add_clay_slab(bm, (s * 0.14, -0.09, -0.29), (0.148, 0.152, 0.15), kind="rock", facet=0.25, lump=0.06, seed=34 + s, mat_idx=0)
            add_clay_slab(bm, (s * 0.12, -0.15, -0.44), (0.142, 0.152, 0.132), kind="rock", facet=0.24, lump=0.05, seed=36 + s, mat_idx=0)
            add_clay_slab(bm, (s * 0.01, -0.21, -0.43), (0.062, 0.075, 0.058), rot=(0, 0, s * 0.4), kind="rock", facet=0.18, lump=0.04, seed=37 + s, mat_idx=0)
            for idx, off in enumerate((-0.055, 0.0, 0.055)):
                add_clay_slab(bm, (s * 0.12 + off, -0.255, -0.47), (0.044, 0.058, 0.066), kind="rock", facet=0.18, lump=0.03, seed=38 + idx, mat_idx=0)

        parts.append(build_sculpted_part(name, (side * 0.30, -0.01, 0.64), mats, build_arm, remesh_voxel=0.016, target_tris=1300))

    for side, name in ((-1, "leg_L"), (1, "leg_R")):
        def build_leg(bm, s=side):
            add_clay_slab(bm, (s * 0.02, 0.0, -0.07), (0.12, 0.12, 0.12), kind="rock", facet=0.24, lump=0.05, seed=50 + s, mat_idx=0)
            add_clay_slab(bm, (s * 0.03, 0.01, -0.21), (0.11, 0.11, 0.11), kind="rock", facet=0.24, lump=0.05, seed=52 + s, mat_idx=0)
            add_clay_slab(bm, (s * 0.03, -0.03, -0.30), (0.112, 0.142, 0.065), kind="rock", facet=0.20, lump=0.04, seed=54 + s, mat_idx=0)
            for idx, tx in enumerate((-0.055, 0.0, 0.055)):
                add_clay_slab(bm, (s * 0.03 + tx, -0.145, -0.31), (0.040, 0.056, 0.046), kind="rock", facet=0.16, lump=0.03, seed=56 + idx, mat_idx=0)

        parts.append(build_sculpted_part(name, (side * 0.15, 0.01, 0.34), mats, build_leg, remesh_voxel=0.015, target_tris=880))

    return parts


# =============================================================================
# #2 MAGO RACHADO & MAGO DE TREINO (Vivid Royal-Violet Robe, Gleaming Gold Trim, Rope Belt & Bark Staff)
# =============================================================================
def create_mago_ref(is_training=False):
    if is_training:
        mat_robe = make_vivid_clay_material("TrainRobe", "4e74bd", dark_hex="162445", edge_hex="7da5eb", rough=0.86, ao_dist=0.36)
        mat_robe_in = make_vivid_clay_material("TrainRobeIn", "2b4375", dark_hex="0d172e", edge_hex="4969a6", rough=0.90)
        mat_gold = make_vivid_clay_material("TrainGold", "f7dc7e", dark_hex="6e591f", edge_hex="fff4b8", rough=0.65)
        mat_hat = make_vivid_clay_material("TrainHat", "5a82cc", dark_hex="1b2b52", edge_hex="8bb2f2", rough=0.86)
        mat_belt = make_vivid_clay_material("TrainBelt", "997550", dark_hex="2e1e10", edge_hex="c49e74", rough=0.92, wood_grain=True)
        mat_eye = make_vivid_clay_material("TrainEye", "38f0ff", emissive_hex="38f0ff", emissive_strength=1.15)
        mat_crystal = make_vivid_clay_material("TrainCrystal", "5eeeff", emissive_hex="5eeeff", emissive_strength=1.05, rough=0.32)
    else:
        mat_robe = make_vivid_clay_material("MageRobe", "763eb0", dark_hex="1f0c38", edge_hex="a970e3", rough=0.86, ao_dist=0.36)
        mat_robe_in = make_vivid_clay_material("MageRobeIn", "441e70", dark_hex="120624", edge_hex="693aa1", rough=0.90)
        mat_gold = make_vivid_clay_material("MageGold", "f5be42", dark_hex="63400a", edge_hex="ffe48f", rough=0.65)
        mat_hat = make_vivid_clay_material("MageHat", "8147bd", dark_hex="220d3d", edge_hex="b47eed", rough=0.86)
        mat_belt = make_vivid_clay_material("MageBelt", "946e48", dark_hex="2b1c0e", edge_hex="bf976d", rough=0.92, wood_grain=True)
        mat_eye = make_vivid_clay_material("MageEye", "d94cff", emissive_hex="d94cff", emissive_strength=1.15)
        mat_crystal = make_vivid_clay_material("MageCrystal", "c752ff", emissive_hex="c752ff", emissive_strength=1.05, rough=0.32)

    mat_face = make_vivid_clay_material("MageFace", "0b0512", dark_hex="050208", rough=0.96)
    mat_wood = make_vivid_clay_material("MageWood", "734e32", dark_hex="211309", edge_hex="9e714c", rough=0.92, wood_grain=True)
    mats = [mat_robe, mat_robe_in, mat_gold, mat_hat, mat_belt, mat_face, mat_eye, mat_crystal, mat_wood]

    parts = []

    def build_torso(bm):
        add_clay_slab(bm, (0, 0.0, -0.14), (0.20, 0.18, 0.21), kind="cone", facet=0.06, lump=0.035, seed=1, mat_idx=1)
        add_clay_slab(bm, (0, 0.0, 0.09), (0.15, 0.135, 0.15), kind="cyl", facet=0.05, lump=0.03, seed=2, mat_idx=0)
        for i in range(7):
            a = i * math.tau / 7 + 0.45
            add_clay_limb(bm, (math.cos(a) * 0.22, math.sin(a) * 0.19, -0.31),
                          (math.cos(a) * 0.13, math.sin(a) * 0.12, 0.05), 0.058, 0.042, mat_idx=0, lump=0.04, seed=3 + i)
        add_clay_slab(bm, (0, 0.02, 0.22), (0.20, 0.15, 0.072), kind="sphere", facet=0.08, lump=0.03, seed=11, mat_idx=0)
        add_clay_slab(bm, (-0.09, -0.09, 0.18), (0.09, 0.075, 0.062), kind="sphere", facet=0.08, lump=0.03, seed=12, mat_idx=0)
        add_clay_slab(bm, (0.09, -0.09, 0.18), (0.09, 0.075, 0.062), kind="sphere", facet=0.08, lump=0.03, seed=13, mat_idx=0)

    def torso_accents(bm):
        # Thick sculpted GOLD TRIM along open-front cloak, bottom front edges & scalloped mantle
        add_clay_limb(bm, (-0.045, -0.138, 0.05), (-0.175, -0.168, -0.30), 0.022, 0.024, mat_idx=2, lump=0.02, seed=20)
        add_clay_limb(bm, (0.045, -0.138, 0.05), (0.175, -0.168, -0.30), 0.022, 0.024, mat_idx=2, lump=0.02, seed=21)
        add_clay_limb(bm, (-0.19, -0.04, 0.16), (-0.08, -0.158, 0.13), 0.020, 0.022, mat_idx=2, lump=0.02, seed=22)
        add_clay_limb(bm, (-0.08, -0.158, 0.13), (0.0, -0.168, 0.185), 0.022, 0.020, mat_idx=2, lump=0.02, seed=23)
        add_clay_limb(bm, (0.0, -0.168, 0.185), (0.08, -0.158, 0.13), 0.020, 0.022, mat_idx=2, lump=0.02, seed=24)
        add_clay_limb(bm, (0.08, -0.158, 0.13), (0.19, -0.04, 0.16), 0.022, 0.020, mat_idx=2, lump=0.02, seed=25)
        # Braided brown clay rope belt + knot!
        for k in (-0.016, 0.016):
            for i in range(12):
                a1 = i * math.tau / 12
                a2 = (i + 1) * math.tau / 12
                add_clay_limb(bm, (math.cos(a1) * 0.168, math.sin(a1) * 0.152, 0.055 + k),
                              (math.cos(a2) * 0.168, math.sin(a2) * 0.152, 0.055 + k), 0.017, 0.017, mat_idx=4, segs=8, lump=0.02, seed=30 + i)
        add_clay_slab(bm, (0.0, -0.168, 0.055), (0.032, 0.025, 0.032), kind="sphere", facet=0.08, lump=0.03, mat_idx=4)
        # Glowing diamond amulet clasp at throat
        add_clay_slab(bm, (0.0, -0.178, 0.195), (0.024, 0.020, 0.030), kind="crystal", facet=0, lump=0, mat_idx=7)

    parts.append(build_sculpted_part("torso", (0, 0, 0.35), mats, build_torso, remesh_voxel=0.015, target_tris=1450, accent_fn=torso_accents))

    def build_hat(bm):
        add_clay_slab(bm, (0, 0.0, 0.13), (0.295, 0.285, 0.044), rot=(0.06, -0.04, 0), kind="sphere", facet=0.08, lump=0.055, seed=40, mat_idx=3)
        add_clay_limb(bm, (0, 0, 0.14), (0.03, 0.04, 0.34), 0.145, 0.065, mat_idx=3, lump=0.06, seed=41)
        add_clay_limb(bm, (0.03, 0.04, 0.34), (-0.04, 0.08, 0.44), 0.065, 0.016, mat_idx=3, lump=0.05, seed=42)
        add_clay_slab(bm, (0, 0.04, 0.04), (0.155, 0.14, 0.12), kind="sphere", facet=0.06, lump=0.04, seed=43, mat_idx=0)

    def head_accents(bm):
        add_clay_slab(bm, (0, -0.02, 0.05), (0.125, 0.125, 0.115), kind="sphere", facet=0, lump=0.01, mat_idx=5)
        add_clay_slab(bm, (-0.048, -0.138, 0.062), (0.030, 0.018, 0.020), rot=(0, 0, -0.22), kind="sphere", facet=0, lump=0, mat_idx=6)
        add_clay_slab(bm, (0.048, -0.138, 0.062), (0.030, 0.018, 0.020), rot=(0, 0, 0.22), kind="sphere", facet=0, lump=0, mat_idx=6)
        add_clay_slab(bm, (0, 0.0, 0.176), (0.158, 0.154, 0.028), kind="cyl", facet=0.04, lump=0.03, mat_idx=1)

    parts.append(build_sculpted_part("head", (0, 0, 0.64), mats, build_hat, remesh_voxel=0.014, target_tris=1250, accent_fn=head_accents))

    def build_arm_l(bm):
        add_clay_limb(bm, (0, 0, 0), (-0.09, -0.07, -0.19), 0.065, 0.092, mat_idx=0, lump=0.045, seed=50)

    def acc_arm_l(bm):
        add_clay_slab(bm, (-0.095, -0.075, -0.195), (0.096, 0.096, 0.028), rot=(0.25, -0.35, 0), kind="cyl", facet=0.04, lump=0.02, mat_idx=2)
        add_clay_slab(bm, (-0.105, -0.09, -0.23), (0.048, 0.052, 0.048), kind="sphere", facet=0.06, lump=0.03, mat_idx=0)

    parts.append(build_sculpted_part("arm_L", (-0.19, 0, 0.54), mats, build_arm_l, remesh_voxel=0.013, target_tris=550, accent_fn=acc_arm_l))

    def build_arm_r(bm):
        add_clay_limb(bm, (0, 0, 0), (0.10, -0.11, -0.11), 0.065, 0.088, mat_idx=0, lump=0.045, seed=55)

    def acc_arm_r(bm):
        add_clay_slab(bm, (0.105, -0.12, -0.115), (0.092, 0.092, 0.028), rot=(0.45, 0.35, 0), kind="cyl", facet=0.04, lump=0.02, mat_idx=2)
        add_clay_slab(bm, (0.12, -0.15, -0.12), (0.048, 0.052, 0.048), kind="sphere", facet=0.06, lump=0.03, mat_idx=0)
        add_clay_limb(bm, (0.14, -0.18, -0.52), (0.12, -0.16, -0.12), 0.025, 0.029, mat_idx=8, lump=0.09, seed=60)
        add_clay_limb(bm, (0.12, -0.16, -0.12), (0.15, -0.19, 0.21), 0.029, 0.033, mat_idx=8, lump=0.09, seed=61)
        add_clay_limb(bm, (0.15, -0.19, 0.20), (0.10, -0.22, 0.31), 0.023, 0.015, mat_idx=8, lump=0.06, seed=62)
        add_clay_limb(bm, (0.15, -0.19, 0.20), (0.20, -0.17, 0.32), 0.023, 0.015, mat_idx=8, lump=0.06, seed=63)
        add_clay_slab(bm, (0.15, -0.19, 0.34), (0.072, 0.068, 0.115), kind="crystal", facet=0, lump=0, mat_idx=7)

    parts.append(build_sculpted_part("arm_R", (0.19, 0, 0.54), mats, build_arm_r, remesh_voxel=0.013, target_tris=650, accent_fn=acc_arm_r))

    def acc_shards(bm):
        add_clay_slab(bm, (-0.23, 0.03, 0.04), (0.038, 0.038, 0.082), rot=(0.18, -0.28, 0), kind="crystal", facet=0, lump=0, mat_idx=7)
        add_clay_slab(bm, (0.23, 0.03, 0.04), (0.038, 0.038, 0.082), rot=(0.18, 0.28, 0), kind="crystal", facet=0, lump=0, mat_idx=7)

    parts.append(build_sculpted_part("extra", (0, 0.15, 0.65), mats, lambda bm: None, remesh_voxel=0.0, accent_fn=acc_shards))

    return parts


# =============================================================================
# #3 GOLEM DE TERRACOTA (Vivid Terracotta Boulders + Blazing Molten Orange-Gold Lava Crack Network!)
# =============================================================================
def create_golem_terracota_ref():
    mat_terra = make_vivid_clay_material(
        "TerraRock", "c45e31", dark_hex="381206", edge_hex="eb905e",
        rough=0.86, grain_scale=32.0, lava_cracks=True, ao_dist=0.38
    )
    mat_terra_hi = make_vivid_clay_material(
        "TerraPlate", "d66e3b", dark_hex="421608", edge_hex="f7a472",
        rough=0.84, grain_scale=32.0, lava_cracks=True, ao_dist=0.36
    )
    mat_lava = make_vivid_clay_material("TerraLava", "ff6608", emissive_hex="ff6608", emissive_strength=1.12)
    mat_core = make_vivid_clay_material("TerraCore", "ffbe24", emissive_hex="ffbe24", emissive_strength=1.18)
    mat_socket = make_vivid_clay_material("TerraSocket", "1c0803", dark_hex="0d0401", rough=0.95)
    mats = [mat_terra, mat_terra_hi, mat_lava, mat_core, mat_socket]

    parts = []

    def build_torso(bm):
        add_clay_slab(bm, (-0.15, -0.13, 0.19), (0.16, 0.145, 0.135), rot=(0.1, -0.15, 0.14), kind="rock", facet=0.26, lump=0.06, seed=1, mat_idx=0)
        add_clay_slab(bm, (0.15, -0.13, 0.19), (0.16, 0.145, 0.135), rot=(0.1, 0.15, -0.14), kind="rock", facet=0.26, lump=0.06, seed=2, mat_idx=0)
        add_clay_slab(bm, (-0.095, -0.145, 0.03), (0.105, 0.10, 0.072), kind="rock", facet=0.25, lump=0.05, seed=3, mat_idx=0)
        add_clay_slab(bm, (0.095, -0.145, 0.03), (0.105, 0.10, 0.072), kind="rock", facet=0.25, lump=0.05, seed=4, mat_idx=0)
        add_clay_slab(bm, (-0.19, -0.04, 0.02), (0.09, 0.12, 0.10), kind="rock", facet=0.24, lump=0.05, seed=16, mat_idx=0)
        add_clay_slab(bm, (0.19, -0.04, 0.02), (0.09, 0.12, 0.10), kind="rock", facet=0.24, lump=0.05, seed=17, mat_idx=0)
        add_clay_slab(bm, (0.0, -0.135, -0.09), (0.17, 0.11, 0.075), kind="rock", facet=0.25, lump=0.05, seed=5, mat_idx=0)
        add_clay_slab(bm, (0.0, 0.10, 0.18), (0.30, 0.21, 0.22), kind="rock", facet=0.25, lump=0.06, seed=6, mat_idx=0)
        add_clay_slab(bm, (-0.18, 0.11, 0.37), (0.07, 0.07, 0.14), rot=(-0.2, -0.3, 0), kind="cone", facet=0.18, lump=0.05, seed=7, mat_idx=0)
        add_clay_slab(bm, (0.18, 0.11, 0.37), (0.07, 0.07, 0.14), rot=(-0.2, 0.3, 0), kind="cone", facet=0.18, lump=0.05, seed=8, mat_idx=0)
        add_clay_slab(bm, (0.0, 0.18, 0.34), (0.065, 0.07, 0.13), rot=(-0.45, 0, 0), kind="cone", facet=0.18, lump=0.05, seed=9, mat_idx=0)
        add_clay_slab(bm, (0, 0, -0.18), (0.23, 0.17, 0.09), kind="rock", facet=0.22, lump=0.05, seed=10, mat_idx=0)

    def torso_lava_core(bm):
        add_clay_slab(bm, (0, -0.02, 0.07), (0.20, 0.17, 0.19), kind="sphere", facet=0, lump=0.02, mat_idx=2)
        add_clay_slab(bm, (0, -0.145, 0.105), (0.068, 0.058, 0.072), kind="sphere", facet=0, lump=0, mat_idx=3)

    parts.append(build_sculpted_part("torso", (0, 0, 0.48), mats, build_torso, remesh_voxel=0.018, target_tris=1900, accent_fn=torso_lava_core))

    def build_shell_plates(bm):
        for s in (-1, 1):
            add_clay_slab(bm, (s * 0.34, -0.02, 0.25), (0.15, 0.16, 0.12), rot=(0, s * 0.32, 0), kind="rock", facet=0.25, lump=0.05, seed=15 + s, mat_idx=1)

    parts.append(build_sculpted_part("extra", (0, 0, 0.48), mats, build_shell_plates, remesh_voxel=0.017, target_tris=650))

    def build_head(bm):
        add_clay_slab(bm, (0, -0.05, 0.06), (0.19, 0.17, 0.16), kind="rock", facet=0.24, lump=0.05, seed=21, mat_idx=0)
        add_clay_slab(bm, (-0.08, -0.19, 0.12), (0.095, 0.065, 0.05), rot=(0.15, 0.15, -0.22), kind="rock", facet=0.2, lump=0.04, seed=22, mat_idx=1)
        add_clay_slab(bm, (0.08, -0.19, 0.12), (0.095, 0.065, 0.05), rot=(0.15, -0.15, 0.22), kind="rock", facet=0.2, lump=0.04, seed=23, mat_idx=1)
        add_clay_slab(bm, (0, -0.17, -0.04), (0.155, 0.10, 0.075), kind="rock", facet=0.24, lump=0.04, seed=24, mat_idx=0)
        add_clay_slab(bm, (0, -0.21, 0.05), (0.04, 0.045, 0.045), kind="rock", facet=0.2, lump=0.03, seed=25, mat_idx=1)
        add_clay_slab(bm, (-0.16, -0.02, 0.20), (0.055, 0.055, 0.10), rot=(0.1, -0.45, 0), kind="cone", facet=0.18, lump=0.04, seed=26, mat_idx=0)
        add_clay_slab(bm, (0.16, -0.02, 0.20), (0.055, 0.055, 0.10), rot=(0.1, 0.45, 0), kind="cone", facet=0.18, lump=0.04, seed=27, mat_idx=0)

    def head_accents(bm):
        add_clay_slab(bm, (-0.068, -0.195, 0.065), (0.052, 0.03, 0.034), kind="sphere", facet=0, lump=0, mat_idx=4)
        add_clay_slab(bm, (0.068, -0.195, 0.065), (0.052, 0.03, 0.034), kind="sphere", facet=0, lump=0, mat_idx=4)
        add_clay_slab(bm, (-0.068, -0.214, 0.065), (0.036, 0.022, 0.022), kind="sphere", facet=0, lump=0, mat_idx=3)
        add_clay_slab(bm, (0.068, -0.214, 0.065), (0.036, 0.022, 0.022), kind="sphere", facet=0, lump=0, mat_idx=3)
        add_clay_slab(bm, (0, -0.244, -0.015), (0.098, 0.024, 0.016), kind="sphere", facet=0, lump=0, mat_idx=4)

    parts.append(build_sculpted_part("head", (0, -0.06, 0.72), mats, build_head, remesh_voxel=0.015, target_tris=1200, accent_fn=head_accents))

    for side, name in ((-1, "arm_L"), (1, "arm_R")):
        def build_arm(bm, s=side):
            add_clay_slab(bm, (s * 0.06, 0.0, 0.01), (0.17, 0.17, 0.15), kind="rock", facet=0.25, lump=0.06, seed=30 + s, mat_idx=1)
            add_clay_slab(bm, (s * 0.12, -0.02, -0.15), (0.13, 0.13, 0.12), kind="rock", facet=0.25, lump=0.06, seed=32 + s, mat_idx=0)
            add_clay_slab(bm, (s * 0.14, -0.08, -0.32), (0.155, 0.155, 0.145), kind="rock", facet=0.25, lump=0.06, seed=34 + s, mat_idx=1)
            add_clay_slab(bm, (s * 0.12, -0.14, -0.47), (0.15, 0.16, 0.14), kind="rock", facet=0.24, lump=0.05, seed=36 + s, mat_idx=0)
            add_clay_slab(bm, (s * 0.0, -0.20, -0.46), (0.065, 0.08, 0.06), kind="rock", facet=0.18, lump=0.04, seed=37 + s, mat_idx=1)
            for idx, off in enumerate((-0.06, 0.0, 0.06)):
                add_clay_slab(bm, (s * 0.12 + off, -0.25, -0.50), (0.045, 0.06, 0.07), kind="rock", facet=0.18, lump=0.03, seed=38 + idx, mat_idx=0)

        def arm_lava(bm, s=side):
            add_clay_slab(bm, (s * 0.09, -0.01, -0.07), (0.112, 0.112, 0.068), kind="sphere", facet=0, lump=0, mat_idx=2)
            add_clay_slab(bm, (s * 0.13, -0.05, -0.24), (0.122, 0.122, 0.068), kind="sphere", facet=0, lump=0, mat_idx=2)

        parts.append(build_sculpted_part(name, (side * 0.34, 0.0, 0.67), mats, build_arm, remesh_voxel=0.017, target_tris=1250, accent_fn=arm_lava))

    for side, name in ((-1, "leg_L"), (1, "leg_R")):
        def build_leg(bm, s=side):
            add_clay_slab(bm, (s * 0.02, 0.0, -0.08), (0.135, 0.135, 0.125), kind="rock", facet=0.24, lump=0.05, seed=50 + s, mat_idx=0)
            add_clay_slab(bm, (s * 0.03, 0.0, -0.23), (0.125, 0.125, 0.115), kind="rock", facet=0.24, lump=0.05, seed=52 + s, mat_idx=1)
            add_clay_slab(bm, (s * 0.03, -0.04, -0.33), (0.125, 0.155, 0.07), kind="rock", facet=0.22, lump=0.04, seed=54 + s, mat_idx=0)
            for idx, tx in enumerate((-0.06, 0.0, 0.06)):
                add_clay_slab(bm, (s * 0.03 + tx, -0.15, -0.34), (0.042, 0.06, 0.048), kind="rock", facet=0.16, lump=0.03, seed=56 + idx, mat_idx=1)

        def leg_lava(bm, s=side):
            add_clay_slab(bm, (s * 0.025, 0.0, -0.155), (0.105, 0.105, 0.058), kind="sphere", facet=0, lump=0, mat_idx=2)

        parts.append(build_sculpted_part(name, (side * 0.17, 0.0, 0.37), mats, build_leg, remesh_voxel=0.016, target_tris=900, accent_fn=leg_lava))

    return parts


# =============================================================================
# 1024x1024 CYCLES SHARED ATLAS UV UNWRAP + VIVID CLAY SKIN BAKING
# =============================================================================
def unwrap_and_bake_character(objs, tex_name, tex_size=1024):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 24
    scene.cycles.use_denoising = False

    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.012)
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

    # Composite crisp vivid diffuse + radiant emissive eyes/lava/crystals
    px_diff = list(img.pixels)
    px_emit = list(img_emit.pixels)
    for i in range(0, len(px_diff), 4):
        er, eg, eb = px_emit[i], px_emit[i + 1], px_emit[i + 2]
        if er > 0.015 or eg > 0.015 or eb > 0.015:
            px_diff[i] = min(1.0, max(px_diff[i], er * 1.12))
            px_diff[i + 1] = min(1.0, max(px_diff[i + 1], eg * 1.12))
            px_diff[i + 2] = min(1.0, max(px_diff[i + 2], eb * 1.12))
    img.pixels = px_diff

    png_path = os.path.join(ASSETS_DIR, f"{tex_name}.png")
    img.filepath_raw = png_path
    img.file_format = 'PNG'
    img.save()

    baked_mat = bpy.data.materials.new(f"{tex_name}_BakedMat")
    nt = baked_mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.88
    tn = nt.nodes.new("ShaderNodeTexImage")
    tn.image = img
    nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    for o in objs:
        o.data.materials.clear()
        o.data.materials.append(baked_mat)

    print(f"  -> Baked {tex_size}x{tex_size} Vivid Clay Skin: {tex_name}.png ({os.path.getsize(png_path)/1024:.1f} KB)")
    return png_path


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


def render_showcase(groups):
    spacing = 1.38
    start_x = -spacing * (len(groups) - 1) * 0.5
    for idx, objs in enumerate(groups):
        ox = start_x + idx * spacing
        for o in objs:
            o.location.x += ox

    bpy.ops.mesh.primitive_plane_add(size=16.0, location=(0, 0, 0.0))
    ground = bpy.context.active_object
    gmat = bpy.data.materials.new("CuttingMat")
    nt = gmat.node_tree
    nt.nodes.clear()
    gout = nt.nodes.new("ShaderNodeOutputMaterial")
    gbsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    gbsdf.inputs["Base Color"].default_value = (0.09, 0.24, 0.18, 1.0)
    gbsdf.inputs["Roughness"].default_value = 0.85
    nt.links.new(gbsdf.outputs["BSDF"], gout.inputs["Surface"])
    ground.data.materials.append(gmat)

    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 50
    cam = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (0.0, -7.8, 1.65)
    cam.rotation_euler = (Vector((0.0, 0.0, 0.48)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cam

    for name, loc, energy, color in [
        ("Key", (-3.0, -4.2, 4.8), 380, (1.0, 0.95, 0.86)),
        ("Fill", (3.8, -3.2, 2.5), 140, (0.86, 0.93, 1.0)),
        ("Rim", (0.0, 4.2, 3.6), 220, (1.0, 0.90, 0.76)),
    ]:
        ld = bpy.data.lights.new(name, type='AREA')
        ld.energy = energy
        ld.color = color
        ld.size = 3.0
        lo = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 0.48)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 28
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    if not scene.world:
        scene.world = bpy.data.worlds.new("World")
    bg = next((n for n in scene.world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg:
        bg.inputs[0].default_value = (0.58, 0.56, 0.50, 1.0)
        bg.inputs[1].default_value = 0.85
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 540
    scene.render.filepath = os.path.join(BLENDER_DIR, "preview_enemies_v3.png")

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLENDER_DIR, "clay_enemies_ref_sculpt.blend"))
    bpy.ops.render.render(write_still=True)


def main():
    clear_scene()
    specs = [
        ("moldado_errante", create_moldado_errante),
        ("mago_rachado",    lambda: create_mago_ref(is_training=False)),
        ("mago_treino",     lambda: create_mago_ref(is_training=True)),
        ("golem_terracota", create_golem_terracota_ref),
    ]

    groups = []
    for base_name, fn in specs:
        print(f"=== Sculpting & Baking 1024x1024 Vivid Skin: {base_name} ===")
        objs = fn()
        unwrap_and_bake_character(objs, base_name, tex_size=1024)
        export_articulated_glb(objs, f"{base_name}.glb")
        for o in objs:
            o.hide_render = True
            o.hide_viewport = True
        groups.append(objs)

    for objs in groups:
        for o in objs:
            o.hide_render = False
            o.hide_viewport = False

    render_showcase(groups)


if __name__ == "__main__":
    main()

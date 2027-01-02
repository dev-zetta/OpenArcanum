#!/usr/bin/env python3
"""High-Detail Procedural Steampunk 3D Model & Animation Builder for OpenArcanum Mk.II Constructs.

Builds two high-poly (~45k-65k tris), smooth-beveled, multi-action Blender 5.x (.blend) and
glTF (.glb) assets on top of 100% CC0 Mesh2Motion armatures & animations:
  1. Reaper Arachnid Mk.II (MechanicalSpiderMk2) on SpiderRig
  2. Dreadnought Automaton Mk.II (AutomatonMk2) on rig-human Armature

Design & Material Fidelity:
  - Smooth-shaded 36-48 segment machined cylinders with coplanar cap guard-loops + 2-segment
    chamfered rims, 2-segment beveled armor plates, hollowed spoked cogwheels with involute
    beveled teeth & bolted hubs, circumferential rivet rings, telescoping chrome hydraulic
    actuators with copper steam lines, and 16-segment hollow-ground razor blades.
  - Multi-lobe reflective PBR metal shaders (antique burnished bronze, oiled blued gunmetal,
    weathered cast iron, mirror-polished razor steel) with procedural brushed/hammered micro-bump
    and clearcoat specular highlights tuned to bake authentic 1990s pre-rendered metallic sheen.
  - 100% rigid 1.0 per-bone mechanical vertex weighting so solid metal never stretches.
"""

import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Quaternion, Vector

M2M_RIGS = "/home/gmax/dev/3d-tools/mesh2motion-assets/rigs"
OUT_DIR = "/home/gmax/dev/local-tmp/3d-vault/mk2-constructs"
os.makedirs(OUT_DIR, exist_ok=True)


# ---------------------------------------------------------------------------
# Procedural High-Sheen Steampunk Metal & Emissive Shaders
# ---------------------------------------------------------------------------

def make_metal_material(
    name: str,
    cavity_rgb: tuple[float, float, float],
    base_rgb: tuple[float, float, float],
    edge_rgb: tuple[float, float, float],
    metallic: float,
    roughness: float,
    coat_weight: float = 0.30,
    coat_roughness: float = 0.08,
    bump_strength: float = 0.06,
    noise_scale: float = 42.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        bsdf.inputs["Coat Roughness"].default_value = coat_roughness
    elif "Clearcoat" in bsdf.inputs:
        bsdf.inputs["Clearcoat"].default_value = coat_weight
        bsdf.inputs["Clearcoat Roughness"].default_value = coat_roughness
    if "Anisotropic" in bsdf.inputs:
        bsdf.inputs["Anisotropic"].default_value = 0.32

    # Curvature / edge-wear pointiness color ramp so bevels & rivet rims gleam
    geom = nt.nodes.new("ShaderNodeNewGeometry")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.455
    ramp.color_ramp.elements[0].color = (*cavity_rgb, 1.0)
    mid_el = ramp.color_ramp.elements.new(0.505)
    mid_el.color = (*base_rgb, 1.0)
    ramp.color_ramp.elements[2].position = 0.585
    ramp.color_ramp.elements[2].color = (*edge_rgb, 1.0)

    # Procedural hammered / brushed metal micro-variation (object space)
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = noise_scale
    noise.inputs["Detail"].default_value = 6.0
    noise.inputs["Roughness"].default_value = 0.6

    rough_map = nt.nodes.new("ShaderNodeMapRange")
    rough_map.inputs["From Min"].default_value = 0.25
    rough_map.inputs["From Max"].default_value = 0.75
    rough_map.inputs["To Min"].default_value = max(0.05, roughness - 0.05)
    rough_map.inputs["To Max"].default_value = min(0.55, roughness + 0.08)

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.008

    nt.links.new(geom.outputs["Pointiness"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], rough_map.inputs["Value"])
    nt.links.new(rough_map.outputs["Result"], bsdf.inputs["Roughness"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_emissive_material(name: str, rgb: tuple[float, float, float], strength: float) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.08
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*rgb, 1.0)
    if "Emission Strength" in bsdf.inputs:
        bsdf.inputs["Emission Strength"].default_value = strength
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def create_steampunk_palette() -> dict[str, bpy.types.Material]:
    return {
        # Oiled Blued Gunmetal Steel — deep dark charcoal-gunmetal body with bright silver-chrome specular streak
        "iron": make_metal_material(
            "OiledGunmetal",
            cavity_rgb=(0.014, 0.016, 0.020),
            base_rgb=(0.068, 0.075, 0.088),
            edge_rgb=(0.48, 0.52, 0.58),
            metallic=0.88,
            roughness=0.18,
            coat_weight=0.28,
            coat_roughness=0.06,
            bump_strength=0.04,
        ),
        # Polished Blackened Boiler Iron — matches Troika's dark Mechanized Arachnid drum + crisp white-silver shine
        "dark_iron": make_metal_material(
            "BlackenedBoilerSteel",
            cavity_rgb=(0.005, 0.006, 0.008),
            base_rgb=(0.026, 0.029, 0.035),
            edge_rgb=(0.34, 0.38, 0.44),
            metallic=0.86,
            roughness=0.19,
            coat_weight=0.34,
            coat_roughness=0.055,
            bump_strength=0.05,
        ),
        # Antique Burnished Arcanum Bronze/Brass — rich dark weathered bronze core + gleaming champagne-gold rim shine
        "brass": make_metal_material(
            "BurnishedBronzeBrass",
            cavity_rgb=(0.042, 0.025, 0.010),
            base_rgb=(0.275, 0.172, 0.074),
            edge_rgb=(0.86, 0.69, 0.38),
            metallic=0.91,
            roughness=0.17,
            coat_weight=0.26,
            coat_roughness=0.055,
            bump_strength=0.045,
        ),
        # Polished Steam-Pipe Copper
        "copper": make_metal_material(
            "PolishedSteamCopper",
            cavity_rgb=(0.055, 0.020, 0.010),
            base_rgb=(0.36, 0.145, 0.072),
            edge_rgb=(0.90, 0.54, 0.34),
            metallic=0.92,
            roughness=0.16,
            coat_weight=0.25,
            coat_roughness=0.055,
            bump_strength=0.04,
        ),
        # Mirror-Honed Razor Chrome Steel — gleams bright silver-white on blades, teeth, rams & rivets
        "steel": make_metal_material(
            "MirrorRazorSteel",
            cavity_rgb=(0.14, 0.16, 0.19),
            base_rgb=(0.64, 0.68, 0.75),
            edge_rgb=(1.00, 1.00, 1.00),
            metallic=0.95,
            roughness=0.11,
            coat_weight=0.38,
            coat_roughness=0.04,
            bump_strength=0.02,
        ),
        "crimson": make_emissive_material("CrimsonOptic", (1.0, 0.06, 0.02), 10.5),
        "furnace": make_emissive_material("FurnaceCore", (1.0, 0.32, 0.02), 9.5),
    }


# ---------------------------------------------------------------------------
# High-Poly Smooth-Beveled Rigid Construct Assembler
# ---------------------------------------------------------------------------

class RigidConstructAssembler:
    def __init__(self, armature: bpy.types.Object, materials: dict[str, bpy.types.Material]):
        self.armature = armature
        self.materials = materials
        self.mat_names = list(materials.keys())
        self.parts: list[tuple[bmesh.types.BMesh, str, int]] = []

    def mat_idx(self, key: str) -> int:
        return self.mat_names.index(key)

    def bone_endpoints(self, bone_name: str) -> tuple[Vector, Vector, Vector, float]:
        b = self.armature.data.bones[bone_name]
        h = self.armature.matrix_world @ b.head_local
        t = self.armature.matrix_world @ b.tail_local
        vec = t - h
        length = max(vec.length, 1e-4)
        return h, t, vec.normalized(), length

    @staticmethod
    def align_z_to_vec(origin: Vector, direction: Vector) -> Matrix:
        q = Vector((0.0, 0.0, 1.0)).rotation_difference(direction.normalized())
        return Matrix.LocRotScale(origin, q, Vector((1.0, 1.0, 1.0)))

    def add_bm(self, bm: bmesh.types.BMesh, bone_name: str, mat_key: str, xform: Matrix | None = None):
        if xform is not None:
            bmesh.ops.transform(bm, matrix=xform, verts=bm.verts)
        self.parts.append((bm, bone_name, self.mat_idx(mat_key)))

    def add_cylinder(
        self,
        bone_name: str,
        mat_key: str,
        p0: Vector,
        p1: Vector,
        r0: float,
        r1: float,
        segs: int = 36,
        bevel_ratio: float = 0.09,
    ):
        """Smooth-shaded machined cylinder with chamfered end rims and flat-normal guard loops."""
        vec = p1 - p0
        length = vec.length
        if length < 1e-5:
            return
        use_segs = max(20, segs if segs >= 20 else segs * 3)
        mid = 0.5 * (p0 + p1)
        bm = bmesh.new()
        bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=use_segs, radius1=r0, radius2=r1, depth=length
        )
        # Bevel the two circular cap rim loops so edges catch gleaming specular highlights
        cap_faces = [f for f in bm.faces if len(f.verts) >= use_segs - 1]
        rim_edges = list({e for f in cap_faces for e in f.edges})
        bev = min(min(r0, r1) * bevel_ratio, length * 0.22)
        if rim_edges and bev > 1e-4:
            bmesh.ops.bevel(
                bm, geom=rim_edges, offset=bev, segments=2, profile=0.65, affect="EDGES", clamp_overlap=True
            )
            # Inset flat end-caps slightly so cap normals stay 100% flat without pillowing
            end_caps = [f for f in bm.faces if abs(f.normal.z) > 0.96 and len(f.verts) >= 8]
            if end_caps:
                bmesh.ops.inset_individual(bm, faces=end_caps, thickness=bev * 0.55, depth=0.0)
        self.add_bm(bm, bone_name, mat_key, self.align_z_to_vec(mid, vec))

    def add_box(
        self,
        bone_name: str,
        mat_key: str,
        center: Vector,
        size: tuple[float, float, float],
        rot_euler=(0.0, 0.0, 0.0),
        bevel_frac: float = 0.11,
    ):
        """Smooth-beveled machined armor plate / housing (zero raw sharp CG cubes)."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        sx, sy, sz = size
        bmesh.ops.scale(bm, vec=Vector((sx, sy, sz)), verts=bm.verts)
        bev = min(sx, sy, sz) * bevel_frac
        if bev > 1e-4:
            bmesh.ops.bevel(
                bm, geom=list(bm.edges), offset=bev, segments=2, profile=0.68, affect="EDGES", clamp_overlap=True
            )
        mat = Matrix.LocRotScale(center, Euler(rot_euler, "XYZ"), Vector((1.0, 1.0, 1.0)))
        self.add_bm(bm, bone_name, mat_key, mat)

    def add_sphere(
        self,
        bone_name: str,
        mat_key: str,
        center: Vector,
        radius: tuple[float, float, float],
        subdiv: int = 3,
    ):
        """High-resolution smooth UV dome/ball-joint (eliminates faceted icosphere triangles)."""
        bm = bmesh.new()
        u_segs = 32 if subdiv >= 2 else 22
        v_segs = 20 if subdiv >= 2 else 14
        bmesh.ops.create_uvsphere(bm, u_segments=u_segs, v_segments=v_segs, radius=1.0)
        mat = Matrix.LocRotScale(center, Quaternion(), Vector(radius))
        self.add_bm(bm, bone_name, mat_key, mat)

    def add_rivet_ring(
        self,
        bone_name: str,
        mat_key: str,
        center: Vector,
        axis: Vector,
        ring_radius: float,
        rivet_radius: float = 0.013,
        count: int = 16,
        phase: float = 0.0,
    ):
        """Places a ring of gleaming hemispherical machined rivets around a band or bulkhead."""
        xform = self.align_z_to_vec(center, axis)
        for i in range(count):
            ang = phase + (2.0 * math.pi * i) / count
            rad_dir = Vector((math.cos(ang), math.sin(ang), 0.0))
            pos = rad_dir * ring_radius
            bm = bmesh.new()
            bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=rivet_radius)
            local_m = self.align_z_to_vec(pos, rad_dir) @ Matrix.Scale(0.65, 4, Vector((0, 0, 1)))
            self.add_bm(bm, bone_name, mat_key, xform @ local_m)

    def add_riveted_strap(
        self,
        bone_name: str,
        strap_mat: str,
        rivet_mat: str,
        p0: Vector,
        p1: Vector,
        radius: float,
        rivet_count: int = 16,
        rivet_r: float = 0.014,
    ):
        """Raised chamfered boiler strap studded with gleaming rivets."""
        self.add_cylinder(bone_name, strap_mat, p0, p1, radius, radius, segs=44, bevel_ratio=0.14)
        self.add_rivet_ring(
            bone_name, rivet_mat, 0.5 * (p0 + p1), p1 - p0, radius + rivet_r * 0.25, rivet_r, count=rivet_count
        )

    def add_hydraulic_piston(
        self,
        bone_name: str,
        housing_mat: str,
        ram_mat: str,
        p0: Vector,
        p1: Vector,
        outer_r: float,
        split: float = 0.58,
        add_coils: bool = True,
    ):
        """Telescoping steampunk hydraulic cylinder + mirror-chrome piston ram + gland collar + clevis caps."""
        vec = p1 - p0
        L = vec.length
        if L < 1e-4:
            return
        u = vec.normalized()
        p_split = p0 + u * (L * split)
        # Clevis end mounts
        self.add_sphere(bone_name, "brass", p0, (outer_r * 1.18, outer_r * 1.18, outer_r * 1.18), subdiv=1)
        self.add_sphere(bone_name, "brass", p1, (outer_r * 0.95, outer_r * 0.95, outer_r * 0.95), subdiv=1)
        # Outer cylinder barrel + machined brass gland collar
        self.add_cylinder(bone_name, housing_mat, p0, p_split, outer_r, outer_r, segs=24, bevel_ratio=0.10)
        self.add_cylinder(
            bone_name,
            "brass" if housing_mat != "brass" else "iron",
            p_split - u * (L * 0.08),
            p_split + u * (L * 0.03),
            outer_r * 1.22,
            outer_r * 1.18,
            segs=24,
        )
        # Mirror-chrome inner ram
        self.add_cylinder(bone_name, ram_mat, p_split - u * (L * 0.05), p1, outer_r * 0.62, outer_r * 0.62, segs=22)
        if add_coils and L > 0.14:
            for c_t in (0.68, 0.77, 0.86):
                cp = p0 + u * (L * c_t)
                self.add_cylinder(
                    bone_name, "iron", cp - u * 0.008, cp + u * 0.008, outer_r * 0.86, outer_r * 0.86, segs=20
                )

    def add_spoked_cogwheel(
        self,
        bone_name: str,
        rim_mat: str,
        tooth_mat: str,
        center: Vector,
        axis: Vector,
        inner_r: float,
        outer_r: float,
        tooth_r: float,
        thickness: float,
        teeth: int = 18,
        spokes: int = 6,
    ):
        """High-detail machined steampunk cogwheel: recessed web, radial spokes, outer rim, bolted hub, beveled involute teeth."""
        xform = self.align_z_to_vec(center, axis)
        ring_segs = max(36, teeth * 2)

        # 1. Recessed inner web disc (thinner than outer rim for deep shadow pockets!)
        self.add_bm(
            self._make_beveled_disc(inner_r * 0.85, outer_r * 0.94, thickness * 0.42, ring_segs),
            bone_name,
            "dark_iron" if rim_mat == "brass" else "iron",
            xform,
        )

        # 2. Raised Outer Gear Rim Ring (hollow torus/annulus)
        bm_rim = self._make_annulus(outer_r * 0.74, outer_r, thickness, ring_segs)
        self.add_bm(bm_rim, bone_name, rim_mat, xform)

        # 3. Radial Structural Spokes + Hub Bolts
        spoke_len = max(0.01, outer_r * 0.78 - inner_r * 0.75)
        spoke_w = max(0.014, (2.0 * math.pi * inner_r) / max(spokes * 2.2, 6.0))
        for s_i in range(spokes):
            ang = (2.0 * math.pi * s_i) / spokes
            mid_r = 0.5 * (inner_r * 0.75 + outer_r * 0.78)
            s_pos = Vector((math.cos(ang) * mid_r, math.sin(ang) * mid_r, 0.0))
            bm_s = bmesh.new()
            bmesh.ops.create_cube(bm_s, size=1.0)
            bmesh.ops.scale(bm_s, vec=Vector((spoke_len, spoke_w, thickness * 0.82)), verts=bm_s.verts)
            bmesh.ops.bevel(
                bm_s, geom=list(bm_s.edges), offset=min(spoke_w, thickness) * 0.16, segments=2, affect="EDGES", clamp_overlap=True
            )
            s_mat = Matrix.LocRotScale(s_pos, Euler((0.0, 0.0, ang), "XYZ"), Vector((1.0, 1.0, 1.0)))
            self.add_bm(bm_s, bone_name, rim_mat, xform @ s_mat)

        # 4. Raised Central Axle Hub + Domed Center Cap + Bolt Ring
        hub_mat = "brass" if rim_mat != "brass" else "iron"
        self.add_bm(self._make_beveled_disc(0.0, inner_r, thickness * 1.42, 28), bone_name, hub_mat, xform)
        for z_sgn in (-1.0, 1.0):
            bm_cap = bmesh.new()
            bmesh.ops.create_uvsphere(bm_cap, u_segments=20, v_segments=12, radius=inner_r * 0.58)
            cap_m = Matrix.LocRotScale(
                Vector((0.0, 0.0, z_sgn * thickness * 0.72)),
                Quaternion(),
                Vector((1.0, 1.0, 0.45)),
            )
            self.add_bm(bm_cap, bone_name, "steel", xform @ cap_m)

        # Bolt heads around hub flange
        bolt_r = max(0.007, inner_r * 0.14)
        for b_i in range(max(6, spokes)):
            ang = (2.0 * math.pi * b_i) / max(6, spokes) + (math.pi / max(6, spokes))
            for z_sgn in (-1.0, 1.0):
                bm_b = bmesh.new()
                bmesh.ops.create_uvsphere(bm_b, u_segments=10, v_segments=6, radius=bolt_r)
                bm_m = Matrix.LocRotScale(
                    Vector((math.cos(ang) * inner_r * 0.74, math.sin(ang) * inner_r * 0.74, z_sgn * thickness * 0.72)),
                    Quaternion(),
                    Vector((1.0, 1.0, 0.55)),
                )
                self.add_bm(bm_b, bone_name, "steel", xform @ bm_m)

        # 5. Precision Beveled Trapezoidal / Saw Gear Teeth
        tooth_len = max(0.012, tooth_r - outer_r * 0.95)
        base_pitch_w = (2.0 * math.pi * outer_r) / (teeth * 1.85)
        for i in range(teeth):
            ang = (2.0 * math.pi * i) / teeth
            bm_t = bmesh.new()
            bmesh.ops.create_cube(bm_t, size=1.0)
            # Taper outer face (+X) into crisp involute gear tooth / sawtooth
            for v in bm_t.verts:
                if v.co.x > 0:
                    v.co.y *= 0.34
                    v.co.z *= 0.72
            bmesh.ops.scale(bm_t, vec=Vector((tooth_len, base_pitch_w, thickness * 0.88)), verts=bm_t.verts)
            bev_t = min(tooth_len, base_pitch_w, thickness) * 0.14
            if bev_t > 1e-4:
                bmesh.ops.bevel(bm_t, geom=list(bm_t.edges), offset=bev_t, segments=1, affect="EDGES", clamp_overlap=True)
            mid_tr = outer_r * 0.95 + 0.5 * tooth_len
            t_pos = Vector((math.cos(ang) * mid_tr, math.sin(ang) * mid_tr, 0.0))
            t_mat = Matrix.LocRotScale(t_pos, Euler((0.0, 0.0, ang), "XYZ"), Vector((1.0, 1.0, 1.0)))
            self.add_bm(bm_t, bone_name, tooth_mat, xform @ t_mat)

    @staticmethod
    def _make_beveled_disc(inner_ignore: float, radius: float, thickness: float, segs: int) -> bmesh.types.BMesh:
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius, radius2=radius, depth=thickness)
        caps = [f for f in bm.faces if len(f.verts) >= segs - 1]
        rim_edges = list({e for f in caps for e in f.edges})
        bev = min(radius * 0.10, thickness * 0.22)
        if rim_edges and bev > 1e-4:
            bmesh.ops.bevel(bm, geom=rim_edges, offset=bev, segments=2, profile=0.65, affect="EDGES", clamp_overlap=True)
            end_caps = [f for f in bm.faces if abs(f.normal.z) > 0.96 and len(f.verts) >= 8]
            if end_caps:
                bmesh.ops.inset_individual(bm, faces=end_caps, thickness=bev * 0.5, depth=0.0)
        return bm

    @staticmethod
    def _make_annulus(r_in: float, r_out: float, thickness: float, segs: int) -> bmesh.types.BMesh:
        bm = bmesh.new()
        hz = 0.5 * thickness
        rings = []
        # 8-point beveled rectangular cross-section swept around Z axis for smooth gleaming torus rim
        b = min((r_out - r_in) * 0.18, thickness * 0.20)
        profile = [
            (r_in + b, -hz),
            (r_out - b, -hz),
            (r_out, -hz + b),
            (r_out, hz - b),
            (r_out - b, hz),
            (r_in + b, hz),
            (r_in, hz - b),
            (r_in, -hz + b),
        ]
        for i in range(segs):
            ang = (2.0 * math.pi * i) / segs
            ca, sa = math.cos(ang), math.sin(ang)
            ring = [bm.verts.new((r * ca, r * sa, z)) for r, z in profile]
            rings.append(ring)
        p_len = len(profile)
        for i in range(segs):
            r_cur = rings[i]
            r_nxt = rings[(i + 1) % segs]
            for j in range(p_len):
                jn = (j + 1) % p_len
                bm.faces.new((r_cur[j], r_nxt[j], r_nxt[jn], r_cur[jn]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return bm

    def add_spur_gear(
        self,
        bone_name: str,
        mat_key: str,
        tooth_mat_key: str,
        center: Vector,
        axis: Vector,
        inner_r: float,
        outer_r: float,
        tooth_r: float,
        thickness: float,
        teeth: int = 16,
    ):
        self.add_spoked_cogwheel(
            bone_name, mat_key, tooth_mat_key, center, axis, inner_r, outer_r, tooth_r, thickness,
            teeth=max(14, teeth), spokes=6 if outer_r >= 0.14 else 5
        )

    def add_curved_scythe_blade(
        self,
        bone_name: str,
        mat_key: str,
        p0: Vector,
        p1: Vector,
        outward_hint: Vector,
        base_width: float,
        thickness: float,
        curve_bow: float = 0.08,
        segs: int = 16,
        overshoot: float = 1.04,
    ):
        """High-poly 16-segment hollow-ground scythe blade with beveled spine, fuller ridge & razor edge."""
        axis = p1 - p0
        L = axis.length
        if L < 1e-4:
            return
        use_segs = max(14, segs * 2 if segs < 12 else segs)
        u = axis.normalized()
        side = u.cross(outward_hint)
        if side.length < 1e-4:
            side = u.cross(Vector((0.0, 1.0, 0.0)))
        side.normalize()
        back_dir = side.cross(u).normalized()

        bm = bmesh.new()
        rings = []
        for i in range(use_segs + 1):
            t = i / use_segs
            along = p0 + u * (L * (overshoot * t))
            bow = back_dir * (math.sin(t * math.pi) * curve_bow * L)
            w = max(0.003, base_width * (1.0 - 0.92 * (t ** 1.38)))
            th = max(0.0015, thickness * (1.0 - 0.86 * t))
            c = along + bow
            # 6-vertex hollow-ground blade profile so specular light rolls smoothly across cheek & spine
            v_edge = bm.verts.new(c - back_dir * (w * 0.68))
            v_cheek_l = bm.verts.new(c - back_dir * (w * 0.12) + side * (th * 0.72))
            v_spine_l = bm.verts.new(c + back_dir * (w * 0.36) + side * th)
            v_back = bm.verts.new(c + back_dir * (w * 0.50))
            v_spine_r = bm.verts.new(c + back_dir * (w * 0.36) - side * th)
            v_cheek_r = bm.verts.new(c - back_dir * (w * 0.12) - side * (th * 0.72))
            rings.append((v_edge, v_cheek_l, v_spine_l, v_back, v_spine_r, v_cheek_r))

        n_prof = 6
        for i in range(use_segs):
            ra = rings[i]
            rb = rings[i + 1]
            for j in range(n_prof):
                jn = (j + 1) % n_prof
                bm.faces.new((ra[j], ra[jn], rb[jn], rb[j]))
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        self.add_bm(bm, bone_name, mat_key)

    def build_mesh_object(self, mesh_name: str) -> bpy.types.Object:
        master = bmesh.new()
        dvert_lay = master.verts.layers.deform.new()

        bone_to_vg: dict[str, int] = {}
        for _, bname, _ in self.parts:
            if bname not in bone_to_vg:
                bone_to_vg[bname] = len(bone_to_vg)

        for bm, bname, midx in self.parts:
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            # Pre-split only sharp mechanical creases (> 46 deg) inside each BMesh so
            # curved 36-48 seg barrels & 2-seg bevels shade 100% butter-smooth while
            # flat armor plates never pillow!
            sharp_edges = [
                e for e in bm.edges
                if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(46.0)
            ]
            if sharp_edges:
                bmesh.ops.split_edges(bm, edges=sharp_edges)

            vg_idx = bone_to_vg[bname]
            vert_map = {}
            for v in bm.verts:
                nv = master.verts.new(v.co)
                nv[dvert_lay][vg_idx] = 1.0
                vert_map[v.index] = nv
            for f in bm.faces:
                try:
                    nf = master.faces.new([vert_map[v.index] for v in f.verts])
                    nf.material_index = midx
                    nf.smooth = True
                except ValueError:
                    pass
            bm.free()

        mesh_data = bpy.data.meshes.new(mesh_name)
        master.to_mesh(mesh_data)
        tri_est = sum(max(1, len(p.vertices) - 2) for p in mesh_data.polygons)
        print(f"[{mesh_name}] High-detail smooth-beveled mesh built: {len(mesh_data.vertices)} verts, ~{tri_est} tris")
        master.free()

        obj = bpy.data.objects.new(mesh_name, mesh_data)
        bpy.context.scene.collection.objects.link(obj)
        for m in self.materials.values():
            obj.data.materials.append(m)

        for bname, _ in sorted(bone_to_vg.items(), key=lambda kv: kv[1]):
            obj.vertex_groups.new(name=bname)

        obj.parent = self.armature
        mod = obj.modifiers.new(name="Armature", type="ARMATURE")
        mod.object = self.armature
        return obj


# ---------------------------------------------------------------------------
# Animation Loader & Blender 5.0+ Slotted NLA Binder
# ---------------------------------------------------------------------------

def attach_animations(armature: bpy.types.Object, action_specs: list[tuple[str, str, bool]]):
    anim_data = armature.animation_data_create()
    for track in list(anim_data.nla_tracks):
        anim_data.nla_tracks.remove(track)

    property_defaults = {f'["{k}"]': float(v) for k, v in armature.items() if isinstance(v, (int, float))}
    for pb in armature.pose.bones:
        for k, v in pb.items():
            if isinstance(v, (int, float)):
                property_defaults[f'pose.bones["{pb.name}"]["{k}"]'] = float(v)

    summary = []
    for rel_path, target_name, reverse_keys in action_specs:
        full_path = os.path.join(M2M_RIGS, rel_path)
        local_before = {o.as_pointer() for o in bpy.data.objects}
        with bpy.data.libraries.load(full_path, link=False) as (df, dt):
            dt.actions = [a for a in df.actions if not a.startswith("RIG_") and "Empty" not in a]
            dt.scenes = df.scenes[:1]
        scene_range = None
        for sc in dt.scenes:
            if sc is not None:
                scene_range = (sc.frame_start, sc.frame_end)
                bpy.data.scenes.remove(sc)
        for o in [obj for obj in bpy.data.objects if obj.library is None and obj.as_pointer() not in local_before]:
            bpy.data.objects.remove(o)

        src_action = next((a for a in dt.actions if a is not None), None)
        if src_action is None:
            raise RuntimeError(f"No action loaded from {full_path}")

        action = src_action.copy() if reverse_keys else src_action
        if reverse_keys:
            bpy.data.actions.remove(src_action)
        action.name = target_name

        start, end = scene_range if scene_range else (int(action.curve_frame_range[0]), int(action.curve_frame_range[1]))
        shift = 1 - start
        for layer in action.layers:
            for strip in layer.strips:
                for cb in strip.channelbags:
                    keyed = {fc.data_path for fc in cb.fcurves}
                    for p_path, p_val in property_defaults.items():
                        if p_path not in keyed:
                            cb.fcurves.new(p_path).keyframe_points.insert(1.0, p_val)
                    for fc in cb.fcurves:
                        if reverse_keys:
                            coords = [(start + end - kp.co.x + shift, kp.co.y) for kp in fc.keyframe_points]
                            coords.sort(key=lambda xy: xy[0])
                            for kp, (nx, ny) in zip(fc.keyframe_points, coords):
                                kp.co.x = nx
                                kp.co.y = ny
                        elif shift != 0:
                            for kp in fc.keyframe_points:
                                kp.co.x += shift
                        fc.update()

        new_end = end - start + 1
        action.use_frame_range = True
        action.frame_range = (1, new_end)

        track = anim_data.nla_tracks.new()
        track.name = target_name
        nla_strip = track.strips.new(target_name, 1, action)
        if nla_strip.action_slot is None and action.slots:
            nla_strip.action_slot = action.slots[0]
        summary.append((target_name, 1, new_end))

    return summary


# ---------------------------------------------------------------------------
# 1. Build REAPER ARACHNID Mk.II (MechanicalSpiderMk2)
# ---------------------------------------------------------------------------

def build_reaper_arachnid():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(M2M_RIGS, "rig-spider.blend"))
    arm = bpy.data.objects["SpiderRig"]

    for obj in list(bpy.data.objects):
        if obj.type == "MESH":
            if obj.name.startswith("shape_"):
                obj.hide_render = True
            else:
                bpy.data.objects.remove(obj, do_unlink=True)

    palette = create_steampunk_palette()
    asm = RigidConstructAssembler(arm, palette)

    # --- A. Smooth Pressurized Boiler Drum Abdomen with Riveted Bronze Straps & Machined Bulkhead ---
    asm.add_cylinder("tail_1", "dark_iron", Vector((0, 0.18, 0.22)), Vector((0, 0.44, 0.27)), 0.235, 0.315, segs=48)
    asm.add_cylinder("tail_2", "dark_iron", Vector((0, 0.42, 0.27)), Vector((0, 0.74, 0.31)), 0.325, 0.300, segs=48)
    asm.add_cylinder("tail_3", "iron", Vector((0, 0.72, 0.31)), Vector((0, 0.94, 0.32)), 0.292, 0.185, segs=48)

    # Concentric Machined Rear Pressure-Bulkhead Cap (homage to vanilla Spider's gleaming rear rings + molten sight-glass)
    asm.add_riveted_strap(
        "tail_3", "brass", "steel", Vector((0, 0.91, 0.32)), Vector((0, 0.96, 0.32)), 0.195, rivet_count=14, rivet_r=0.012
    )
    asm.add_cylinder("tail_3", "steel", Vector((0, 0.94, 0.32)), Vector((0, 0.98, 0.32)), 0.135, 0.115, segs=36)
    asm.add_sphere("tail_3", "furnace", Vector((0, 0.99, 0.32)), (0.078, 0.032, 0.078), subdiv=2)
    # Crosshair iron cage bars over rear furnace sight-glass
    asm.add_cylinder("tail_3", "dark_iron", Vector((-0.09, 1.005, 0.32)), Vector((0.09, 1.005, 0.32)), 0.010, 0.010, segs=16)
    asm.add_cylinder("tail_3", "dark_iron", Vector((0.0, 1.005, 0.23)), Vector((0.0, 1.005, 0.41)), 0.010, 0.010, segs=16)

    # 4 Thick Riveted Antique-Bronze Boiler Straps studded with gleaming steel rivets
    for bname, y_pos, z_pos, rad in [
        ("tail_1", 0.27, 0.24, 0.278),
        ("tail_1", 0.39, 0.265, 0.322),
        ("tail_2", 0.56, 0.292, 0.340),
        ("tail_2", 0.72, 0.310, 0.312),
    ]:
        asm.add_riveted_strap(
            bname, "brass", "steel",
            Vector((0, y_pos - 0.028, z_pos)), Vector((0, y_pos + 0.028, z_pos)),
            rad, rivet_count=18, rivet_r=0.014
        )

    # Recessed Louvered Firebox Grates + Copper Steam Manifold Pipes + Fluted V-Splayed Exhaust Stacks
    for sgn in (-1.0, 1.0):
        # Bronze firebox bezel + glowing coal core + 4 vertical iron grate ribs
        asm.add_box("tail_2", "brass", Vector((sgn * 0.295, 0.49, 0.295)), (0.065, 0.24, 0.115), (0.0, sgn * 0.18, 0.0))
        asm.add_box("tail_2", "furnace", Vector((sgn * 0.312, 0.49, 0.295)), (0.045, 0.20, 0.082), (0.0, sgn * 0.18, 0.0))
        for gy in (0.42, 0.465, 0.515, 0.56):
            asm.add_cylinder(
                "tail_2", "dark_iron",
                Vector((sgn * 0.332, gy, 0.245)), Vector((sgn * 0.332, gy, 0.345)),
                0.009, 0.009, segs=16
            )

        # Curved copper high-pressure steam manifold pipe running from boiler forward into thorax
        asm.add_cylinder("tail_1", "copper", Vector((sgn * 0.22, 0.42, 0.42)), Vector((sgn * 0.20, 0.12, 0.35)), 0.028, 0.028, segs=24)
        asm.add_cylinder("tail_1", "brass", Vector((sgn * 0.21, 0.26, 0.385)), Vector((sgn * 0.21, 0.30, 0.395)), 0.038, 0.038, segs=24)

        # V-splayed Machined Brass Smokestacks with Ribbed Cooling Collars & Crowned Spark Arrestors
        p_base = Vector((sgn * 0.18, 0.56, 0.47))
        p_top = Vector((sgn * 0.42, 0.78, 0.75))
        u_st = (p_top - p_base).normalized()
        asm.add_sphere("tail_2", "iron", p_base, (0.09, 0.09, 0.075), subdiv=2)
        asm.add_cylinder("tail_2", "brass", p_base, p_top, 0.072, 0.056, segs=32)
        for ring_t in (0.25, 0.52):
            rp = p_base.lerp(p_top, ring_t)
            asm.add_cylinder("tail_2", "iron", rp - u_st * 0.015, rp + u_st * 0.015, 0.078, 0.078, segs=28)
        asm.add_cylinder("tail_2", "dark_iron", p_top - u_st * 0.05, p_top + u_st * 0.06, 0.086, 0.104, segs=32)
        asm.add_rivet_ring("tail_2", "steel", p_top + u_st * 0.01, u_st, 0.094, 0.009, count=10)
        asm.add_sphere("tail_2", "furnace", p_top + u_st * 0.04, (0.058, 0.058, 0.032), subdiv=2)

    # 3 Hollow-Ground Dorsal Razor-Steel Saw-Fins along boiler spine
    for bname, y0, z0, h_fin in [("tail_1", 0.29, 0.49, 0.24), ("tail_2", 0.50, 0.56, 0.28), ("tail_3", 0.72, 0.54, 0.22)]:
        asm.add_curved_scythe_blade(
            bname, "steel",
            Vector((0, y0, z0)), Vector((0, y0 + 0.12, z0 + h_fin)),
            Vector((0, -1, 0)), base_width=0.115, thickness=0.026, curve_bow=0.12
        )

    # --- B. Smooth Layered Carapace & Exposed Interlocking Clockwork Gear-Train ---
    asm.add_cylinder("hips", "iron", Vector((0, 0.18, 0.22)), Vector((0, -0.02, 0.23)), 0.20, 0.23, segs=36)
    # Multi-layered curved gunmetal & bronze cephalothorax carapace
    asm.add_sphere("spine_1", "dark_iron", Vector((0, -0.07, 0.26)), (0.25, 0.22, 0.15), subdiv=3)
    asm.add_box("spine_1", "brass", Vector((0, -0.07, 0.22)), (0.46, 0.30, 0.12))
    asm.add_sphere("spine_2", "iron", Vector((0, -0.22, 0.26)), (0.21, 0.17, 0.14), subdiv=3)
    # Dorsal exposed clockwork pit: central spoked drive gear + twin counter-rotating pinion gears
    asm.add_spoked_cogwheel("spine_1", "brass", "steel", Vector((0.0, -0.05, 0.40)), Vector((0, 0, 1)), 0.065, 0.165, 0.215, 0.048, teeth=16, spokes=6)
    for sgn in (-1.0, 1.0):
        asm.add_spoked_cogwheel("spine_2", "iron", "brass", Vector((sgn * 0.145, -0.18, 0.37)), Vector((sgn * 0.28, 0, 1)), 0.042, 0.105, 0.142, 0.040, teeth=14, spokes=5)

    # --- C. Armored Predator Cowl, 6 Brass-Bezeled Crimson Lenses & 22-Tooth Under-Slung Steam Buzzsaw ---
    asm.add_sphere("head", "dark_iron", Vector((0, -0.34, 0.27)), (0.185, 0.155, 0.125), subdiv=3)
    asm.add_box("head", "iron", Vector((0, -0.35, 0.22)), (0.34, 0.22, 0.11), (-0.18, 0.0, 0.0))
    asm.add_curved_scythe_blade(
        "head", "brass",
        Vector((0, -0.26, 0.35)), Vector((0, -0.49, 0.44)),
        Vector((0, 0, 1)), base_width=0.085, thickness=0.026, curve_bow=0.09
    )

    # 6 Machined Brass Optical Barrels housing Glowing Crimson Glass Lenses
    for ox, oy, oz, rad in [
        (-0.082, -0.455, 0.255, 0.046),
        (0.082, -0.455, 0.255, 0.046),
        (-0.152, -0.415, 0.275, 0.034),
        (0.152, -0.415, 0.275, 0.034),
        (-0.044, -0.468, 0.308, 0.028),
        (0.044, -0.468, 0.308, 0.028),
    ]:
        p_eye = Vector((ox, oy, oz))
        asm.add_cylinder(
            "head", "brass",
            p_eye + Vector((0, 0.035, 0)), p_eye - Vector((0, 0.014, 0)),
            rad * 1.24, rad * 1.18, segs=24
        )
        asm.add_sphere("head", "crimson", p_eye - Vector((0, 0.008, 0)), (rad * 0.88, rad * 0.55, rad * 0.88), subdiv=2)

    # Under-Slung 22-Tooth Spoked Razor-Steel Circular Buzzsaw + Riveted Bronze Half-Shroud
    asm.add_cylinder("head", "brass", Vector((0.0, -0.41, 0.145)), Vector((0.0, -0.44, 0.165)), 0.175, 0.155, segs=32)
    asm.add_spoked_cogwheel(
        "head", "steel", "steel",
        Vector((0.0, -0.48, 0.12)), Vector((0.0, 0.15, 1.0)),
        inner_r=0.068, outer_r=0.195, tooth_r=0.268, thickness=0.026, teeth=22, spokes=6
    )

    # --- D. Twin Hollow-Ground Reaper Mandible Scythes ---
    for sgn, bname in ((1.0, "teeth_l"), (-1.0, "teeth_r")):
        h, t, _, _ = asm.bone_endpoints(bname)
        asm.add_sphere(bname, "brass", h, (0.068, 0.068, 0.068), subdiv=2)
        asm.add_cylinder(bname, "iron", h, h + Vector((sgn * 0.04, -0.065, -0.01)), 0.058, 0.048, segs=24)
        asm.add_curved_scythe_blade(
            bname, "steel",
            h + Vector((sgn * 0.05, -0.02, 0.0)),
            t + Vector((-sgn * 0.02, -0.22, -0.04)),
            Vector((-sgn, -0.4, 0.0)),
            base_width=0.098, thickness=0.030, curve_bow=0.25
        )

    # --- E. 8 Double-Strut Hydraulic Scythe Legs (Matching Vanilla Spider's Open Mechanical Truss Elegance + Mk.II Armor) ---
    for side_sgn, side_ch in ((1.0, "l"), (-1.0, "r")):
        for idx_let, leg_scale in (("a", 1.15), ("b", 1.05), ("c", 1.05), ("d", 1.10)):
            b1 = f"leg_{idx_let}_1_{side_ch}"
            b2 = f"leg_{idx_let}_2_{side_ch}"
            b3 = f"leg_{idx_let}_3_{side_ch}"

            h1, t1, u1, L1 = asm.bone_endpoints(b1)
            h2, t2, u2, L2 = asm.bone_endpoints(b2)
            h3, t3, u3, L3 = asm.bone_endpoints(b3)

            # Machined bronze ball-and-socket hip housing with steel axle bolt
            asm.add_sphere(b1, "brass", h1, (0.088, 0.088, 0.088), subdiv=2)
            asm.add_sphere(b1, "steel", h1 + Vector((0, 0, 0.055)), (0.038, 0.038, 0.038), subdiv=1)

            # Twin parallel upper femur truss rods + lower telescoping chrome hydraulic actuator
            lat = u1.cross(Vector((0, 0, 1)))
            if lat.length < 1e-4:
                lat = Vector((0, 1, 0))
            lat.normalize()
            for r_sgn in (-1.0, 1.0):
                off_lat = lat * (r_sgn * 0.036 * leg_scale) + Vector((0, 0, 0.018))
                asm.add_cylinder(b1, "dark_iron", h1 + off_lat, t1 + off_lat, 0.036 * leg_scale, 0.031 * leg_scale, segs=24)
            # Bridge collar mid-femur
            p_mid1 = h1.lerp(t1, 0.48)
            asm.add_cylinder(b1, "brass", p_mid1 - u1 * 0.025, p_mid1 + u1 * 0.025, 0.074 * leg_scale, 0.074 * leg_scale, segs=28)
            # Underslung chrome hydraulic piston
            p_off = Vector((0.0, 0.0, -0.068))
            asm.add_hydraulic_piston(b1, "brass", "steel", h1 + p_off * 0.65, t1 + p_off * 0.55, 0.036 * leg_scale)

            # High Knee Joint: Spoked Brass Cogwheel + Swept Razor Knee-Horn + Gleaming Chrome Axle Cap
            asm.add_spoked_cogwheel(
                b2, "brass", "steel", h2, lat,
                0.044, 0.096 * leg_scale, 0.132 * leg_scale, 0.052, teeth=14, spokes=5
            )
            asm.add_curved_scythe_blade(
                b1, "steel",
                t1, t1 + Vector((side_sgn * 0.06, 0.0, 0.22 * leg_scale)),
                Vector((side_sgn, 0.0, 0.0)), base_width=0.072, thickness=0.022, curve_bow=0.11
            )

            # Flanged Armored Tibia Cylinder + Parallel Copper Pressure Tube (leg_*_2)
            asm.add_cylinder(b2, "iron", h2, t2, 0.060 * leg_scale, 0.046 * leg_scale, segs=28)
            asm.add_riveted_strap(
                b2, "brass", "steel",
                h2 + u2 * (L2 * 0.18), h2 + u2 * (L2 * 0.34),
                0.069 * leg_scale, rivet_count=10, rivet_r=0.009
            )
            asm.add_cylinder(
                b2, "copper",
                h2 + lat * 0.048, t2 + lat * 0.038,
                0.016 * leg_scale, 0.014 * leg_scale, segs=18
            )

            # Machined Bronze Ankle Ball-Socket + Hollow-Ground Mirror-Steel Mantis Scythe Blade (leg_*_3)
            asm.add_sphere(b3, "brass", h3, (0.064, 0.064, 0.064), subdiv=2)
            asm.add_cylinder(b3, "iron", h3 - u3 * 0.01, h3 + u3 * (L3 * 0.16), 0.056 * leg_scale, 0.048 * leg_scale, segs=24)
            outward = Vector((side_sgn, -0.35 if idx_let in ("a", "b") else 0.35, 0.0))
            asm.add_curved_scythe_blade(
                b3, "steel",
                h3, h3 + (t3 - h3) * 0.94,
                outward,
                base_width=0.128 * leg_scale,
                thickness=0.032 * leg_scale,
                curve_bow=0.16,
                overshoot=1.0,
            )

    mesh_obj = asm.build_mesh_object("ReaperArachnidMk2")

    arm.scale = (0.52, 0.52, 0.52)
    bpy.context.view_layer.update()

    clips = attach_animations(arm, [
        ("spider/animation-spider-idle.blend", "Stand", False),
        ("spider/animation-spider-walk.blend", "Walk", False),
        ("spider/animation-spider-attack.blend", "Attack", False),
        ("spider/animation-spider-bite.blend", "AttackLow", False),
        ("spider/animation-spider-hit.blend", "Stunned", False),
        ("spider/animation-spider-death.blend", "FallDown", False),
        ("spider/animation-spider-death.blend", "GetUp", True),
        ("spider/animation-spider-threat-display.blend", "ConcealFidget", False),
        ("spider/animation-spider-death-2.blend", "BlownOut", False),
    ])

    blend_out = os.path.join(OUT_DIR, "reaper-arachnid-mk2.blend")
    glb_out = os.path.join(OUT_DIR, "reaper-arachnid-mk2.glb")
    bpy.ops.wm.save_as_mainfile(filepath=blend_out)

    for o in bpy.context.scene.objects:
        o.select_set(o in (arm, mesh_obj))
    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = max(end for _, _, end in clips)
    bpy.ops.export_scene.gltf(
        filepath=glb_out,
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_nla_strips=False,
        export_anim_single_armature=False,
        export_apply=True,
        export_yup=True,
        export_def_bones=True,
        export_frame_range=True,
    )
    print("Built ReaperArachnidMk2:", blend_out, clips)


# ---------------------------------------------------------------------------
# 2. Build DREADNOUGHT AUTOMATON Mk.II (AutomatonMk2)
# ---------------------------------------------------------------------------

def build_dreadnought_automaton():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(M2M_RIGS, "rig-human.blend"))
    arm = bpy.data.objects["Armature"]

    for obj in list(bpy.data.objects):
        if obj.type == "MESH":
            if obj.name.startswith("shape_"):
                obj.hide_render = True
            else:
                bpy.data.objects.remove(obj, do_unlink=True)

    palette = create_steampunk_palette()
    asm = RigidConstructAssembler(arm, palette)

    # --- A. Signature Horizontal Hydraulic Pelvis Bar & Articulated Piston Waist ---
    # Direct evolution of vanilla Automaton's iconic gleaming horizontal brass pelvis cylinder!
    asm.add_cylinder("pelvis", "iron", Vector((0, 0.02, 0.86)), Vector((0, 0.02, 1.03)), 0.175, 0.195, segs=36)
    asm.add_riveted_strap(
        "pelvis", "brass", "steel",
        Vector((-0.25, -0.04, 0.90)), Vector((0.25, -0.04, 0.90)),
        0.082, rivet_count=14, rivet_r=0.011
    )
    asm.add_cylinder("pelvis", "steel", Vector((-0.32, -0.04, 0.90)), Vector((0.32, -0.04, 0.90)), 0.052, 0.052, segs=28)
    for sgn in (-1.0, 1.0):
        asm.add_sphere("pelvis", "brass", Vector((sgn * 0.31, -0.02, 0.90)), (0.085, 0.095, 0.095), subdiv=2)
        # Dual abdominal hydraulic torso stabilizers bridging pelvis -> chest
        asm.add_hydraulic_piston(
            "spine_01", "brass", "steel",
            Vector((sgn * 0.15, -0.10, 0.93)), Vector((sgn * 0.19, -0.12, 1.15)), 0.036
        )
    asm.add_cylinder("spine_01", "dark_iron", Vector((0, 0.02, 0.99)), Vector((0, 0.02, 1.16)), 0.19, 0.235, segs=40)

    # --- B. Smooth 48-Seg Horizontal Boiler Barrel Torso, Cooling Ribs, Porthole Gauge & Recessed Coal Furnace ---
    asm.add_cylinder("spine_03", "dark_iron", Vector((-0.38, 0.02, 1.29)), Vector((0.38, 0.02, 1.29)), 0.255, 0.255, segs=48)
    asm.add_cylinder("spine_02", "iron", Vector((0, 0.02, 1.12)), Vector((0, 0.02, 1.44)), 0.235, 0.255, segs=44)

    # 4 Thick Riveted Antique-Bronze Boiler Straps (`22` gleaming steel rivets each!)
    for x_band in (-0.33, -0.155, 0.155, 0.33):
        asm.add_riveted_strap(
            "spine_03", "brass", "steel",
            Vector((x_band - 0.025, 0.02, 1.29)), Vector((x_band + 0.025, 0.02, 1.29)),
            0.270, rivet_count=22, rivet_r=0.013
        )

    # Front Chest Cooling Fins (homage to vanilla Automaton's ribbed horizontal chest vents!) on left/right flanks of furnace
    for sgn in (-1.0, 1.0):
        for z_rib in (1.21, 1.26, 1.31, 1.36):
            asm.add_box("spine_03", "brass", Vector((sgn * 0.24, -0.215, z_rib)), (0.14, 0.055, 0.024), (0.0, 0.0, sgn * 0.08))
        # Copper steam bypass pipe curving from chest flank up to dorsal boiler
        asm.add_cylinder(
            "spine_03", "copper",
            Vector((sgn * 0.26, -0.16, 1.40)), Vector((sgn * 0.24, 0.16, 1.49)),
            0.026, 0.026, segs=22
        )

    # Deeply Recessed Molten Coal Firebox behind Beveled Bronze Arch-Frame & Iron Rib-Grate
    asm.add_box("spine_03", "brass", Vector((0.0, -0.228, 1.29)), (0.27, 0.075, 0.22), bevel_frac=0.14)
    asm.add_rivet_ring("spine_03", "steel", Vector((0.0, -0.266, 1.29)), Vector((0, -1, 0)), 0.132, 0.009, count=12)
    asm.add_box("spine_03", "furnace", Vector((0.0, -0.248, 1.29)), (0.20, 0.036, 0.16))
    for gx in (-0.072, -0.024, 0.024, 0.072):
        asm.add_cylinder("spine_03", "dark_iron", Vector((gx, -0.274, 1.195)), Vector((gx, -0.274, 1.385)), 0.013, 0.013, segs=18)
    for gz in (1.245, 1.335):
        asm.add_cylinder("spine_03", "brass", Vector((-0.11, -0.276, gz)), Vector((0.11, -0.276, gz)), 0.011, 0.011, segs=18)

    # Dorsal Clockwork Gearbox + Spoked Flywheel + Fluted V-Splayed Steam Stacks
    asm.add_box("spine_03", "dark_iron", Vector((0.0, 0.24, 1.31)), (0.36, 0.16, 0.26), bevel_frac=0.14)
    asm.add_spoked_cogwheel(
        "spine_03", "brass", "steel",
        Vector((0.0, 0.34, 1.31)), Vector((0, 1, 0)),
        0.075, 0.205, 0.255, 0.052, teeth=18, spokes=6
    )
    for sgn in (-1.0, 1.0):
        c_bot = Vector((sgn * 0.17, 0.23, 1.42))
        c_top = Vector((sgn * 0.34, 0.35, 1.72))
        u_ch = (c_top - c_bot).normalized()
        asm.add_sphere("spine_03", "iron", c_bot, (0.082, 0.082, 0.072), subdiv=2)
        asm.add_cylinder("spine_03", "brass", c_bot, c_top, 0.068, 0.055, segs=32)
        for rt in (0.30, 0.58):
            rp = c_bot.lerp(c_top, rt)
            asm.add_cylinder("spine_03", "iron", rp - u_ch * 0.014, rp + u_ch * 0.014, 0.074, 0.074, segs=28)
        asm.add_cylinder("spine_03", "dark_iron", c_top - u_ch * 0.045, c_top + u_ch * 0.055, 0.084, 0.098, segs=32)
        asm.add_rivet_ring("spine_03", "steel", c_top + u_ch * 0.01, u_ch, 0.090, 0.009, count=10)
        asm.add_sphere("spine_03", "furnace", c_top + u_ch * 0.035, (0.048, 0.048, 0.024), subdiv=2)

    # --- C. High-Detail Smooth-Domed Riveted War-Helm (Zero Faceted Triangles!) ---
    # Ribbed flexible steel neck Rings + Riveted Bronze Gorget Collar
    asm.add_riveted_strap(
        "neck_01", "brass", "steel",
        Vector((0, -0.02, 1.48)), Vector((0, -0.02, 1.54)),
        0.178, rivet_count=16, rivet_r=0.011
    )
    for nz in (1.555, 1.585, 1.615):
        asm.add_cylinder("neck_01", "iron", Vector((0, -0.03, nz - 0.01)), Vector((0, -0.03, nz + 0.01)), 0.142, 0.142, segs=32)

    # Smooth 36-seg Riveted Gunmetal & Burnished-Bronze Cranial Dome + V-Prow Armored Faceplate
    asm.add_cylinder("head", "dark_iron", Vector((0, -0.04, 1.61)), Vector((0, -0.04, 1.81)), 0.156, 0.148, segs=40)
    asm.add_sphere("head", "brass", Vector((0, -0.04, 1.81)), (0.152, 0.162, 0.138), subdiv=3)
    asm.add_rivet_ring("head", "steel", Vector((0, -0.04, 1.80)), Vector((0, 0, 1)), 0.150, 0.010, count=16)

    # Angled two-piece V-prow armored jaw guard with vertical breather grille slits
    for sgn in (-1.0, 1.0):
        asm.add_box(
            "head", "iron",
            Vector((sgn * 0.068, -0.145, 1.675)), (0.135, 0.125, 0.125),
            (0.0, 0.0, -sgn * 0.28), bevel_frac=0.16
        )
    for vx in (-0.045, -0.015, 0.015, 0.045):
        asm.add_cylinder("head", "brass", Vector((vx, -0.212, 1.635)), Vector((vx, -0.212, 1.705)), 0.008, 0.008, segs=14)

    # Heavy overhanging beveled bronze brow-visor hood framing recessed crimson optic slit
    asm.add_box("head", "brass", Vector((0.0, -0.155, 1.785)), (0.245, 0.12, 0.045), (0.14, 0.0, 0.0), bevel_frac=0.18)
    asm.add_box("head", "dark_iron", Vector((0.0, -0.175, 1.750)), (0.215, 0.06, 0.055), bevel_frac=0.15)
    asm.add_box("head", "crimson", Vector((0.0, -0.192, 1.750)), (0.175, 0.032, 0.032))
    for sgn in (-1.0, 1.0):
        asm.add_sphere("head", "crimson", Vector((sgn * 0.058, -0.205, 1.750)), (0.024, 0.018, 0.024), subdiv=2)

    # Sweeping Hollow-Ground Riveted Sagittal Crest Fin (signature Automaton crest!)
    asm.add_curved_scythe_blade(
        "head", "brass",
        Vector((0, -0.19, 1.80)), Vector((0, 0.13, 1.99)),
        Vector((0, -1, 0.5)), base_width=0.118, thickness=0.036, curve_bow=0.16
    )

    # --- D. Iconic Vertical Boiler-End Spoked Sawtooth Cogwheels + Double-Strut Hydraulic Upper Arms ---
    # Mounted vertically on the left & right flanks of the horizontal chest boiler drum (spine_03),
    # directly honoring and upgrading Troika's iconic Steam Automaton silhouette!
    for sgn in (-1.0, 1.0):
        asm.add_spoked_cogwheel(
            "spine_03", "brass", "steel",
            Vector((sgn * 0.405, 0.02, 1.30)), Vector((sgn, 0.0, 0.06)),
            inner_r=0.115, outer_r=0.285, tooth_r=0.385, thickness=0.070, teeth=22, spokes=6
        )
        asm.add_spoked_cogwheel(
            "spine_03", "dark_iron", "brass",
            Vector((sgn * 0.455, 0.02, 1.30)), Vector((sgn, 0.0, 0.06)),
            inner_r=0.088, outer_r=0.205, tooth_r=0.265, thickness=0.046, teeth=16, spokes=6
        )

    for sgn, ch in ((1.0, "l"), (-1.0, "r")):
        b_up = f"upperarm_{ch}"
        h_u, t_u, u_u, L_u = asm.bone_endpoints(b_up)
        out_off = Vector((sgn * 0.19, 0.0, 0.0))

        # Armored bronze & gunmetal shoulder-socket hub emerging cleanly out of the vertical shoulder cogwheel axle
        asm.add_sphere(b_up, "brass", h_u + out_off * 0.92, (0.125, 0.135, 0.125), subdiv=3)

        # Open Twin-Strut Blued-Steel Upper Arm + Chrome Hydraulic Piston + Circular Riveted Elbow Pivot Disc!
        p_sh = h_u + out_off * 0.85
        p_el = t_u + out_off * 1.12
        for fb in (-0.036, 0.036):
            asm.add_cylinder(b_up, "dark_iron", p_sh + Vector((0, fb, 0)), p_el + Vector((0, fb, 0)), 0.046, 0.042, segs=24)
        asm.add_hydraulic_piston(b_up, "brass", "steel", p_sh + Vector((sgn * 0.045, 0, 0.03)), p_el + Vector((sgn * 0.04, 0, 0.02)), 0.038)
        # Signature large circular bronze elbow joint disc with steel axle dome (just like vanilla Automaton!)
        asm.add_cylinder(b_up, "brass", p_el - Vector((sgn * 0.055, 0, 0)), p_el + Vector((sgn * 0.055, 0, 0)), 0.098, 0.098, segs=32)
        asm.add_rivet_ring(b_up, "steel", p_el + Vector((sgn * 0.056, 0, 0)), Vector((sgn, 0, 0)), 0.072, 0.009, count=8)
        asm.add_sphere(b_up, "steel", p_el + Vector((sgn * 0.062, 0, 0)), (0.035, 0.042, 0.042), subdiv=2)

    # --- E1. RIGHT ARM WEAPON: 24-Tooth Spoked Twin Circular Steam Buzzsaw + Riveted Motor Housing ---
    r_off = Vector((-0.21, 0.0, 0.0))
    h_fr, t_fr, u_fr, L_fr = asm.bone_endpoints("lowerarm_r")
    asm.add_cylinder("lowerarm_r", "dark_iron", h_fr + r_off, t_fr + r_off, 0.102, 0.118, segs=36)
    asm.add_riveted_strap(
        "lowerarm_r", "brass", "steel",
        h_fr + r_off + u_fr * (L_fr * 0.22), h_fr + r_off + u_fr * (L_fr * 0.42),
        0.124, rivet_count=14, rivet_r=0.010
    )
    asm.add_riveted_strap(
        "lowerarm_r", "brass", "steel",
        h_fr + r_off + u_fr * (L_fr * 0.64), h_fr + r_off + u_fr * (L_fr * 0.84),
        0.128, rivet_count=14, rivet_r=0.010
    )
    asm.add_hydraulic_piston(
        "lowerarm_r", "copper", "steel",
        h_fr + r_off + Vector((-0.09, -0.04, 0)), t_fr + r_off + Vector((-0.09, -0.04, 0)), 0.034
    )
    saw_center = t_fr + r_off + u_fr * 0.19
    for y_off in (-0.038, 0.038):
        asm.add_spoked_cogwheel(
            "hand_r", "steel", "steel",
            saw_center + Vector((0.0, y_off, 0.0)), Vector((0.0, 1.0, 0.25)),
            inner_r=0.088, outer_r=0.235, tooth_r=0.345, thickness=0.022, teeth=24, spokes=6
        )
    # Protective beveled brass fork-shroud & glowing steam-turbine hub
    asm.add_box("hand_r", "brass", t_fr + r_off + u_fr * 0.05, (0.14, 0.14, 0.16), bevel_frac=0.16)
    asm.add_cylinder(
        "hand_r", "brass",
        saw_center - Vector((0, 0.06, 0)), saw_center + Vector((0, 0.06, 0)),
        0.095, 0.095, segs=32
    )
    asm.add_sphere("hand_r", "furnace", saw_center, (0.068, 0.076, 0.068), subdiv=2)

    # --- E2. LEFT ARM WEAPON: Articulated 3-Talon Hydraulic Siege Pincer with Individual Chrome Rams ---
    l_off = Vector((0.21, 0.0, 0.0))
    h_fl, t_fl, u_fl, L_fl = asm.bone_endpoints("lowerarm_l")
    asm.add_cylinder("lowerarm_l", "dark_iron", h_fl + l_off, t_fl + l_off, 0.105, 0.124, segs=36)
    asm.add_riveted_strap(
        "lowerarm_l", "brass", "steel",
        h_fl + l_off + u_fl * (L_fl * 0.22), h_fl + l_off + u_fl * (L_fl * 0.76),
        0.132, rivet_count=16, rivet_r=0.011
    )
    claw_hub = t_fl + l_off + u_fl * 0.06
    asm.add_cylinder("hand_l", "brass", claw_hub - u_fl * 0.05, claw_hub + u_fl * 0.05, 0.135, 0.120, segs=36)
    asm.add_sphere("hand_l", "iron", claw_hub + u_fl * 0.04, (0.105, 0.105, 0.105), subdiv=3)
    asm.add_sphere("hand_l", "crimson", claw_hub + u_fl * 0.09, (0.048, 0.048, 0.048), subdiv=2)
    for ang_deg in (-35.0, 95.0, 215.0):
        ang = math.radians(ang_deg)
        rad_v = Vector((0.0, math.cos(ang), math.sin(ang)))
        c_start = claw_hub + rad_v * 0.102
        c_end = claw_hub + u_fl * 0.35 + rad_v * 0.038
        asm.add_sphere("hand_l", "brass", c_start, (0.042, 0.042, 0.042), subdiv=2)
        # Individual chrome hydraulic ram driving each siege talon!
        asm.add_hydraulic_piston(
            "hand_l", "copper", "steel",
            claw_hub - u_fl * 0.08 + rad_v * 0.125,
            c_start.lerp(c_end, 0.38) + rad_v * 0.045,
            0.024, add_coils=False
        )
        asm.add_curved_scythe_blade(
            "hand_l", "steel",
            c_start, c_end, -rad_v,
            base_width=0.108, thickness=0.038, curve_bow=0.24
        )

    # --- F. Double-Strut Hydraulic Pistons, Riveted Circular Knee Discs & 3-Toed Tripod Juggernaut Talons ---
    for sgn, ch in ((1.0, "l"), (-1.0, "r")):
        b_th = f"thigh_{ch}"
        b_ca = f"calf_{ch}"
        b_ft = f"foot_{ch}"

        h_t, t_t, u_t, L_t = asm.bone_endpoints(b_th)
        h_c, t_c, u_c, L_c = asm.bone_endpoints(b_ca)
        h_f, _, _, _ = asm.bone_endpoints(b_ft)

        leg_x = sgn * 0.10
        p_hip = h_t + Vector((leg_x, 0, 0))
        p_kn = t_t + Vector((leg_x * 1.15, 0, 0))

        # Circular riveted brass hip housing + open double-rod gunmetal thigh + front chrome hydraulic ram
        asm.add_sphere(b_th, "brass", p_hip, (0.118, 0.118, 0.118), subdiv=3)
        for fb in (-0.042, 0.042):
            asm.add_cylinder(b_th, "dark_iron", p_hip + Vector((0, fb, 0)), p_kn + Vector((0, fb, 0)), 0.056, 0.050, segs=28)
        asm.add_riveted_strap(
            b_th, "brass", "steel",
            p_hip.lerp(p_kn, 0.36), p_hip.lerp(p_kn, 0.56),
            0.108, rivet_count=14, rivet_r=0.010
        )
        asm.add_hydraulic_piston(
            b_th, "brass", "steel",
            p_hip + Vector((sgn * 0.055, -0.055, -0.03)),
            p_kn + Vector((sgn * 0.050, -0.055, 0.04)),
            0.044
        )

        # Signature Circular Riveted Knee Pivot Disc + Spoked Knee Gear + Beveled Bronze Shin Greave
        p_ank = t_c + Vector((leg_x * 1.25, 0, 0))
        asm.add_spoked_cogwheel(
            b_ca, "brass", "steel",
            h_c + Vector((leg_x * 1.15, -0.01, 0)), Vector((1, 0, 0)),
            0.058, 0.122, 0.162, 0.088, teeth=14, spokes=5
        )
        asm.add_cylinder(b_ca, "iron", h_c + Vector((leg_x * 1.15, 0, 0)), p_ank, 0.096, 0.078, segs=32)
        # Layered beveled front bronze shin armor plate with rivets + rear calf hydraulic actuator
        greave_c = 0.5 * (h_c + Vector((leg_x * 1.15, 0, 0)) + p_ank) + Vector((0.0, -0.082, 0.025))
        asm.add_box(b_ca, "brass", greave_c, (0.148, 0.068, 0.255), (0.12, 0, 0), bevel_frac=0.18)
        asm.add_hydraulic_piston(
            b_ca, "copper", "steel",
            h_c + Vector((leg_x * 1.15, 0.085, -0.02)),
            p_ank + Vector((0.0, 0.075, 0.03)),
            0.036
        )

        # Articulated 3-Toed Tripod Mechanical Talons with Toe Pistons & Beveled Claws
        ankle = h_f + Vector((leg_x * 1.25, 0.0, 0.02))
        asm.add_sphere(b_ft, "brass", ankle, (0.098, 0.098, 0.084), subdiv=3)
        for toe_dx, toe_dy, toe_mat in [
            (-0.115 + sgn * 0.02, -0.255, "steel"),
            (0.115 + sgn * 0.05, -0.255, "steel"),
            (sgn * 0.03, 0.205, "brass"),
        ]:
            tip = Vector((ankle.x + toe_dx, ankle.y + toe_dy, 0.022))
            knuckle = ankle.lerp(tip, 0.52) + Vector((0, 0, 0.035))
            asm.add_cylinder(b_ft, "dark_iron", ankle, knuckle, 0.044, 0.036, segs=22)
            asm.add_sphere(b_ft, "brass", knuckle, (0.044, 0.044, 0.044), subdiv=2)
            asm.add_cylinder(b_ft, "iron", knuckle, tip, 0.036, 0.028, segs=22)
            asm.add_hydraulic_piston(b_ft, "brass", "steel", ankle + Vector((0, 0, 0.055)), knuckle + Vector((0, 0, 0.015)), 0.020, add_coils=False)
            asm.add_box(b_ft, toe_mat, tip, (0.076, 0.098, 0.038), bevel_frac=0.20)

    mesh_obj = asm.build_mesh_object("DreadnoughtAutomatonMk2")

    arm.scale = (1.02, 1.02, 1.02)
    bpy.context.view_layer.update()

    clips = attach_animations(arm, [
        ("human/idles/animation-human-idle-subtle.blend", "Stand", False),
        ("human/locomotion/animation-human-walk-large.blend", "Walk", False),
        ("human/zombie/animation-human-zombie-run.blend", "Run", False),
        ("human/combat/melee/animation-human-two-handed-overhead-slam.blend", "Attack", False),
        ("human/combat/reactions/animation-human-dizzy.blend", "Stunned", False),
        ("human/combat/reactions/animation-human-death-B.blend", "FallDown", False),
        ("human/combat/reactions/animation-human-laytoidle.blend", "GetUp", False),
        ("human/combat/reactions/animation-human-death-A.blend", "BlownOut", False),
    ])

    for act_name, arm_spread, arm_fwd, arm_lift, foot_spread in [
        ("Stand", 0.24, -0.16, 0.10, 0.08),
        ("Walk", 0.16, -0.06, 0.05, 0.06),
        ("Stunned", 0.16, -0.08, 0.06, 0.06),
    ]:
        act = bpy.data.actions.get(act_name)
        if not act:
            continue
        for layer in act.layers:
            for strip in layer.strips:
                for cb in strip.channelbags:
                    for fc in cb.fcurves:
                        if 'pose.bones["CTRL_Arm_L"].location' == fc.data_path:
                            delta = arm_spread if fc.array_index == 0 else (arm_fwd if fc.array_index == 1 else arm_lift)
                            for kp in fc.keyframe_points:
                                kp.co.y += delta
                            fc.update()
                        elif 'pose.bones["CTRL_Arm_R"].location' == fc.data_path:
                            delta = -arm_spread if fc.array_index == 0 else (arm_fwd if fc.array_index == 1 else arm_lift)
                            for kp in fc.keyframe_points:
                                kp.co.y += delta
                            fc.update()
                        elif 'pose.bones["FK_upper_arm_L"].rotation_quaternion' == fc.data_path and fc.array_index == 2:
                            for kp in fc.keyframe_points:
                                kp.co.y -= 0.18
                            fc.update()
                        elif 'pose.bones["FK_upper_arm_R"].rotation_quaternion' == fc.data_path and fc.array_index == 2:
                            for kp in fc.keyframe_points:
                                kp.co.y += 0.18
                            fc.update()
                        elif 'pose.bones["CTRL_ILLEG_L"].location' == fc.data_path and fc.array_index == 0:
                            for kp in fc.keyframe_points:
                                kp.co.y += foot_spread
                            fc.update()
                        elif 'pose.bones["CTRL_ILLEG_R"].location' == fc.data_path and fc.array_index == 0:
                            for kp in fc.keyframe_points:
                                kp.co.y -= foot_spread
                            fc.update()

    blend_out = os.path.join(OUT_DIR, "dreadnought-automaton-mk2.blend")
    glb_out = os.path.join(OUT_DIR, "dreadnought-automaton-mk2.glb")
    bpy.ops.wm.save_as_mainfile(filepath=blend_out)

    for o in bpy.context.scene.objects:
        o.select_set(o in (arm, mesh_obj))
    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = max(end for _, _, end in clips)
    bpy.ops.export_scene.gltf(
        filepath=glb_out,
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_nla_strips=False,
        export_anim_single_armature=False,
        export_apply=True,
        export_yup=True,
        export_def_bones=True,
        export_frame_range=True,
    )
    print("Built DreadnoughtAutomatonMk2:", blend_out, clips)


if __name__ == "__main__":
    build_reaper_arachnid()
    build_dreadnought_automaton()

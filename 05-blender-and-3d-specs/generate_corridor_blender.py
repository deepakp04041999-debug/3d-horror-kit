"""
Ghost-Series: The Unlit Floor — Procedural Blender 3D Horror Corridor Builder
Run inside Blender 3.6+ / 4.x via:
  blender --background --python generate_corridor_blender.py -- --out unlit_floor.blend
or open inside Blender's Scripting workspace and click Run Script.
"""

import argparse
import math
import sys

try:
    import bpy
except ImportError:
    print("This script must be run inside Blender (bpy module not found).")
    sys.exit(0)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(name, base_color, roughness=0.7, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        elif "Emission" in bsdf.inputs:
            bsdf.inputs["Emission"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_box(name, location, scale, material):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(material)
    return obj


def build_corridor():
    clear_scene()
    half_w = 2.25
    ceil_h = 3.35
    length = 46.0
    mid_y = length * 0.5 - 3.5

    mat_wall = make_material("Plaster_SeaGreen", (0.14, 0.21, 0.19), roughness=0.82)
    mat_floor = make_material("Wet_Linoleum", (0.09, 0.11, 0.10), roughness=0.18)
    mat_ceil = make_material("Acoustic_Ceiling", (0.08, 0.09, 0.08), roughness=0.9)
    mat_metal = make_material("Rusted_Pipe", (0.19, 0.12, 0.09), roughness=0.58, metallic=0.75)
    mat_door = make_material("Aged_Wood_Door", (0.14, 0.09, 0.06), roughness=0.72)
    mat_fluoro = make_material("Tube_Cold", (0.64, 0.88, 0.86), roughness=0.2, emission=(0.64, 0.88, 0.86), emission_strength=9.0)
    mat_sodium = make_material("Tube_Amber", (0.98, 0.68, 0.36), roughness=0.2, emission=(0.98, 0.68, 0.36), emission_strength=11.0)

    # Note: Blender uses Z-up, +Y forward down the corridor
    add_box("Floor", (0, mid_y, -0.05), (half_w * 2, length, 0.1), mat_floor)
    add_box("Ceiling", (0, mid_y, ceil_h + 0.05), (half_w * 2, length, 0.1), mat_ceil)
    add_box("Wall_Left", (-half_w - 0.05, mid_y, ceil_h * 0.5), (0.1, length, ceil_h), mat_wall)
    add_box("Wall_Right", (half_w + 0.05, mid_y, ceil_h * 0.5), (0.1, length, ceil_h), mat_wall)
    add_box("Wall_End", (0, length - 3.5, ceil_h * 0.5), (half_w * 2, 0.1, ceil_h), mat_wall)

    # Structural pilasters & ceiling ribs
    for y in [1.5, 8.0, 14.5, 21.0, 27.5, 34.0, 40.5]:
        add_box(f"Pilaster_L_{y}", (-half_w + 0.12, y, ceil_h * 0.5), (0.24, 0.34, ceil_h), mat_wall)
        add_box(f"Pilaster_R_{y}", (half_w - 0.12, y, ceil_h * 0.5), (0.24, 0.34, ceil_h), mat_wall)
        add_box(f"Beam_{y}", (0, y, ceil_h - 0.12), (half_w * 2, 0.28, 0.22), mat_metal)

    # Ceiling pipes
    add_box("Pipe_L1", (-half_w + 0.36, mid_y, ceil_h - 0.26), (0.1, length, 0.1), mat_metal)
    add_box("Pipe_R1", (half_w - 0.38, mid_y, ceil_h - 0.24), (0.09, length, 0.09), mat_metal)

    # Doors (Room 404 slightly ajar!)
    doors = [
        ("401", -half_w + 0.04, 5.2, 0.0),
        ("402", half_w - 0.04, 11.8, 0.0),
        ("403", -half_w + 0.04, 17.4, 0.0),
        ("404", half_w - 0.04, 26.5, math.radians(-20.0)),
        ("405", -half_w + 0.04, 30.0, 0.0),
        ("406", half_w - 0.04, 36.0, 0.0),
    ]
    for label, x, y, rot_z in doors:
        door = add_box(f"Door_{label}", (x, y, 1.19), (0.08, 1.14, 2.38), mat_door)
        door.rotation_euler[2] = rot_z

    # Overhead lights with animated flicker keyframes (120 frames @ 24fps)
    fixtures = [
        (2.0, (0.98, 0.72, 0.44), 110.0, mat_sodium),
        (10.5, (0.64, 0.88, 0.86), 95.0, mat_fluoro),
        (19.0, (0.60, 0.86, 0.84), 85.0, mat_fluoro),
        (27.5, (0.96, 0.64, 0.34), 130.0, mat_sodium),
        (36.5, (0.58, 0.82, 0.84), 75.0, mat_fluoro),
    ]
    for idx, (y, col, power, mat_emit) in enumerate(fixtures):
        add_box(f"Fixture_{idx}", (0, y, ceil_h - 0.34), (1.38, 0.22, 0.07), mat_metal)
        add_box(f"Bulb_{idx}", (0, y, ceil_h - 0.40), (1.24, 0.09, 0.05), mat_emit)
        bpy.ops.object.light_add(type="AREA", location=(0, y, ceil_h - 0.48))
        lt = bpy.context.active_object
        lt.name = f"AreaLight_{idx}"
        lt.data.energy = power
        lt.data.color = col
        lt.data.shape = "RECTANGLE"
        lt.data.size = 1.2
        lt.data.size_y = 0.14
        # Basic flicker keyframes on frames 1..120
        for f in (1, 34, 38, 42, 76, 80, 120):
            lt.data.energy = power * (0.12 if f in (38, 76) else 1.0)
            lt.data.keyframe_insert(data_path="energy", frame=f)

    # Volumetric fog world
    world = bpy.data.worlds.new("UnlitFloor_World")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.015, 0.025, 0.026, 1.0)
    bg.inputs["Strength"].default_value = 0.25
    vol = nt.nodes.new("ShaderNodeVolumeScatter")
    vol.inputs["Color"].default_value = (0.35, 0.48, 0.49, 1.0)
    vol.inputs["Density"].default_value = 0.042
    vol.inputs["Anisotropy"].default_value = 0.55
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    nt.links.new(vol.outputs["Volume"], out.inputs["Volume"])

    # Establishing 24mm camera
    bpy.ops.object.camera_add(location=(0.0, -0.8, 1.56), rotation=(math.radians(89.2), 0.0, 0.0))
    cam = bpy.context.active_object
    cam.name = "Camera_Establishing"
    cam.data.lens = 24.0
    bpy.context.scene.camera = cam

    scene = bpy.context.scene
    scene.render.resolution_x = 1920
    scene.render.resolution_y = 1080
    scene.frame_end = 120
    scene.render.engine = "CYCLES" if bpy.app.version >= (3, 0, 0) else "BLENDER_EEVEE"


def main():
    build_corridor()
    out_path = "unlit_floor.blend"
    if "--" in sys.argv:
        parser = argparse.ArgumentParser()
        parser.add_argument("--out", default=out_path)
        args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
        out_path = args.out
    bpy.ops.wm.save_as_mainfile(filepath=out_path)
    print(f"Saved Blender horror corridor scene to {out_path}")


if __name__ == "__main__":
    main()

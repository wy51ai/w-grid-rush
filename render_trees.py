"""Render two side views from each Poly Haven tree for the offline circuit.
Run with Blender on the source 1K blend and its textures, from the project directory.
"""
import bpy as b
from mathutils import Vector
from pathlib import Path
from math import sin,cos

key=Path(b.data.filepath).stem
obj=b.data.objects[key+'_LOD0']
s=b.data.scenes.new('Foliage')
s.collection.objects.link(obj)
obj.hide_render=False
world=s.world=b.data.worlds.new('Skylight')
world.use_nodes=True
world.node_tree.nodes.get('Background').inputs[0].default_value=(.56,.73,1,1)
world.node_tree.nodes.get('Background').inputs[1].default_value=1.1
s.render.engine='CYCLES'
s.cycles.samples=8
s.cycles.use_denoising=True
s.cycles.transparent_max_bounces=14
s.render.film_transparent=True
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGBA'
s.render.resolution_percentage=100
s.render.resolution_x=s.render.resolution_y=800
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.view_settings.exposure=.7
cam=b.data.objects.new('Camera',b.data.cameras.new('Tree portrait'))
s.collection.objects.link(cam)
s.camera=cam
cam.data.type='ORTHO'
cam.data.ortho_scale=max(obj.dimensions)*1.125
sun=b.data.objects.new('Sun',b.data.lights.new('Sun','SUN'))
sun.data.energy=6
sun.data.angle=.1
s.collection.objects.link(sun)
target=obj.matrix_world @ (sum((Vector(c) for c in obj.bound_box),Vector())/8)
for i,a in enumerate([0,1.94]):
 cam.location=target+Vector((sin(a),-cos(a),.023))*15
 cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
 sun.rotation_euler=Vector((-sin(a-.86),cos(a-.86),-1.02)).to_track_quat('-Z','Y').to_euler()
 s.render.filepath=str((Path.cwd()/'assets'/(key+'_'+str(i)+'.png')).resolve())
 b.ops.render.render(scene=s.name,write_still=True)

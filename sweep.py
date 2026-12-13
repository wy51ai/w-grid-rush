"""Blend the distant visible floor into a continuous studio background."""
import bpy as b,os
from mathutils import Vector
s=b.data.scenes['01 • Studio'];mat=b.data.materials['Graphite'];w=s.world
bg=(.022,.025,.032,1)
next(n for n in w.node_tree.nodes if n.type=="MIX_RGB").inputs[2].default_value=bg
nt=mat.node_tree;nodes=nt.nodes;link=nt.links.new
bs=nodes['Principled BSDF'];out=nodes['Material Output'];out.location=(1041,197)
cam=nodes.new('ShaderNodeCameraData');cam.location=(-43,560)
fade=nodes.new('ShaderNodeMapRange');fade.location=(173,650);fade.interpolation_type='SMOOTHSTEP'
fade.inputs['From Min'].default_value=16.4;fade.inputs['From Max'].default_value=33
link(cam.outputs['View Distance'],fade.inputs['Value'])
ray=nodes.new('ShaderNodeLightPath');ray.location=(170,950)
fact=nodes.new('ShaderNodeMath');fact.operation='MULTIPLY';fact.location=(435,670)
link(ray.outputs['Is Camera Ray'],fact.inputs[0]);link(fade.outputs[0],fact.inputs[1])
lit=nodes.new('ShaderNodeEmission');lit.location=(452,394);lit.inputs[0].default_value=bg
mix=nodes.new('ShaderNodeMixShader');mix.location=(761,273)
link(fact.outputs[0],mix.inputs[0]);link(bs.outputs[0],mix.inputs[1]);link(lit.outputs[0],mix.inputs[2]);link(mix.outputs[0],out.inputs[0])
s.render.filepath='//studio.png';b.data.scenes['02 • Circuit'].render.filepath='//circuit.png'
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('vq07.blend'))
cam=s.camera
for name,p,t,lens in [('low',(6.57,-9.65,.748),(0,-.36,.391),78),('wheel',(2.764,-2.604,.651),(.828,-1.764,.359),55),('rear',(-6.73,9.79,1.83),(0,.41,.414),79),('studio',(9.58,-8.38,2.201),(0,-.327,.438),80)]:
 cam.location=p;cam.data.lens=lens;cam.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();cam.data.dof.focus_distance=(Vector(p)-Vector(t)).length-.075;cam.data.dof.aperture_fstop=17 if lens<70 else 12
 if name=='studio':
  s.render.resolution_x=2000;s.render.resolution_y=900;s.render.resolution_percentage=145;s.cycles.samples=22;cam.data.dof.focus_distance=12.23;cam.data.dof.aperture_fstop=15
 else:
  s.render.resolution_percentage=100;s.render.resolution_x=1800;s.render.resolution_y=1000;s.cycles.samples=15
 s.render.filepath=os.path.abspath(name+'.png');b.ops.render.render(scene=s.name,write_still=True)

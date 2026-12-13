import bpy as b,os
from mathutils import Vector
S=b.context.scene;cam=S.camera;S.cycles.samples=int(os.getenv('CLAY_SAMPLES','8'));S.render.resolution_percentage=100;S.render.resolution_x=1320;S.render.resolution_y=748
a=b.data.materials.new('Prototype');a.diffuse_color=(.262,.278,.308,1);a.use_nodes=True
sh=a.node_tree.nodes['Principled BSDF'];sh.inputs['Base Color'].default_value=a.diffuse_color;sh.inputs['Roughness'].default_value=.41
for o in S.objects:
 if o.type=='MESH' and o.name!='Ground':
  if o.active_material.name in ['Ivory','Yellow','Green'] or o.name.startswith('Livery'):o.hide_render=True
  elif o.active_material.name not in ['Intake','Slick','Sidewall','Exhaust titanium','Machined aluminium','Titanium','Chrome','Radiator matrix','Ceramic']:o.active_material=a
cam.data.dof.use_dof=False
for title,p,target,lens,hidden in [('aero',(1.67,-4.32,.911),(0,-2.26,.227),50,None),('duct',(2.97,-2.84,1.01),(.51,-.2,.366),74,None),('upright',(2,-2.82,1.046),(.44,-1.788,.334),66,'FrontR')]:
 for o in S.objects:
  if o.parent and o.parent.type=='EMPTY' and o.parent.name in ['FrontL','FrontR','RearL','RearR']:o.hide_render=o.parent.name==hidden or o.active_material.name in ['Ivory','Yellow','Green','Titanium']
 cam.location=p;cam.rotation_euler=(Vector(target)-Vector(p)).to_track_quat('-Z','Y').to_euler();cam.data.lens=lens
 S.render.filepath=os.path.abspath('clay_'+title+'.png');b.ops.render.render(write_still=True)

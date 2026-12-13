"""Save a lower complexity GLB for AI cars; keep the main asset unmodified."""
import bpy as b,os
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.import_scene.gltf(filepath=os.path.abspath('vq07.glb'))
b.context.view_layer.update()
for o in list(b.context.scene.objects):
 if o.type!='MESH':continue
 if o.name.split('.')[0]=='WY':
  b.data.objects.remove(o,do_unlink=True);continue
 size=o.dimensions.length
 key=o.active_material.name
 important=key in ('Ivory','Yellow','Rosso','Corsa','Slick','Sidewall') or o.name.startswith(('Helmet','DRS_'))
 if size<(.077 if important else .163) or o.name.startswith(('Mould','Seat','Trim.','Caliper','Rim catch','Duct splitter')):
  b.data.objects.remove(o,do_unlink=True);continue
 if len(o.data.polygons)>90 and key not in ['Ivory','Yellow']:
  d=o.modifiers.new('Distance mesh','DECIMATE')
  d.ratio=max(32/len(o.data.polygons),.155 if key=='Slick' else .117)
  d.use_collapse_triangulate=True
b.ops.export_scene.gltf(filepath=os.path.abspath('assets/rivals.glb'),export_apply=True,export_texcoords=False)

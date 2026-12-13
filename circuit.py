"""Add a second, independently lit, linked scene to the studio model."""
import bpy as b,os,math,random
from mathutils import Vector
from math import radians
src=b.context.scene
# Dark camera-visible continuation of the floor beyond the studio horizon.
wn=src.world;wn.use_nodes=True
nodes=wn.node_tree.nodes;link=wn.node_tree.links.new;bg=nodes['Background']
ray=nodes.new('ShaderNodeLightPath');mix=nodes.new('ShaderNodeMixRGB')
ray.location=(-740,40);mix.location=(-445,40)
mix.inputs[1].default_value=(.257,.276,.329,1);mix.inputs[2].default_value=(.0039,.0042,.0051,1)
link(ray.outputs['Is Camera Ray'],mix.inputs[0]);link(mix.outputs[0],bg.inputs['Color'])
src.name='01 • Studio'
for other in list(b.data.scenes):
 if other!=src and other.name.startswith('02 • Circuit'):b.data.scenes.remove(other)
S=b.data.scenes.new('02 • Circuit')
for o in list(src.collection.objects):S.collection.objects.link(o)
S.render.engine='CYCLES';S.cycles.samples=int(os.getenv('ROAD_SAMPLES','24'));S.cycles.use_denoising=True;S.cycles.max_bounces=5;S.cycles.sample_clamp_indirect=6
S.render.resolution_x=2280;S.render.resolution_y=1100;S.render.resolution_percentage=int(os.getenv('ROAD_SCALE','100'))
S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
S.world=b.data.worlds.new('Zwartkops • afternoon');S.world.use_nodes=True;world=S.world.node_tree
def image(path):
 im=b.data.images.load(os.path.abspath(path),check_existing=True)
 if not im.packed_file:im.pack()
 return im
env=world.nodes.new('ShaderNodeTexEnvironment');env.image=image(os.getenv('PANO','zwartkops_start_afternoon_4k.hdr'));env.location=(-465,200)
mapnode=world.nodes.new('ShaderNodeMapping');mapnode.location=(-710,195)
coords=world.nodes.new('ShaderNodeTexCoord');coords.location=(-920,200)
world.links.new(coords.outputs['Generated'],mapnode.inputs[0]);world.links.new(mapnode.outputs[0],env.inputs[0]);world.links.new(env.outputs[0],world.nodes['Background'].inputs[0]);world.nodes['Background'].inputs[1].default_value=1.12
mapnode.inputs['Rotation'].default_value[2]=radians(float(os.getenv('PHI','-109')))
def material(name,rgb,rough):
 m=b.data.materials.new(name);m.use_nodes=True;bs=m.node_tree.nodes['Principled BSDF'];bs.inputs['Base Color'].default_value=(*rgb,1);bs.inputs['Roughness'].default_value=rough
 return m
tar=material('Asphalt • Zwartkops',(.09,.097,.097),.72)
white=material('Grid paint',(.56,.535,.466),.86)
crumb=material('Rubber pickup',(.011,.01,.009),.83)
marks=material('Race line',(.022,.021,.02),.75)
nt=tar.node_tree;n=nt.nodes;bs=n['Principled BSDF'];coord=n.new('ShaderNodeTexCoord');coord.location=(-1240,180);mp=n.new('ShaderNodeVectorMath');mp.operation='SCALE';mp.inputs['Scale'].default_value=.23;mp.location=(-1030,140);nt.links.new(coord.outputs['Object'],mp.inputs[0])
for i,name in enumerate(['asphalt_02_diff_2k','asphalt_02_nor_gl_2k','asphalt_02_rough_1k']):
 t=n.new('ShaderNodeTexImage');t.location=(-810,400-i*337);t.image=image('assets/'+name+'.jpg');nt.links.new(mp.outputs[0],t.inputs[0])
 if i:t.image.colorspace_settings.name='Non-Color'
 if i==0:
  mix=n.new('ShaderNodeVectorMath');mix.location=(-427,454);mix.operation='SCALE';mix.inputs['Scale'].default_value=.365;nt.links.new(t.outputs[0],mix.inputs[0]);nt.links.new(mix.outputs[0],bs.inputs['Base Color'])
 if i==1:
  nm=n.new('ShaderNodeNormalMap');nm.location=(-359,-108);nm.inputs[0].default_value=.25;nt.links.new(t.outputs[0],nm.inputs['Color']);nt.links.new(nm.outputs[0],bs.inputs['Normal'])
 if i==2:nt.links.new(t.outputs[0],bs.inputs['Roughness'])
def mesh(name,vs,fs,m):
 d=b.data.meshes.new(name);d.from_pydata(vs,[],fs);d.update();o=b.data.objects.new(name,d);S.collection.objects.link(o);d.materials.append(m);return o
def patch(x,y,w,h,z,m):
 o=mesh(m.name,[(x+i*w/2,y+j*h/2,z) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]],[(0,1,2,3)],m)
 uv=o.data.uv_layers.new()
 for k,p in enumerate([(0,0),(1,0),(1,1),(0,1)]):uv.data[k].uv=p
 return o
patch(0,0,52,110,-.0002,tar)
for i in [-1,1]:
 patch(i*6.4,0,.125,107,.0001,white)
 for j in range(-4,5):
  x=j%2*4.75;y=j*9.8
  patch(x+i*1.42,y-2.44,.086,1.15,.00025,white)
  if i==1:patch(x,y-3.01,2.92,.085,.0003,white)
# Separate roadside infrastructure, with restrained highlights and contact shadows
rail=material('Guardrail',(.194,.204,.216),.48)
rail.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=.72
post=material('Stanchions',(.095,.113,.123),.52)
ochre=material('Kerb • carmine',(.362,.017,.021),.756)
grass=material('Infield',(.048,.078,.029),.952)
patch(-12,0,9.83,109,.0002,grass)
for i in range(-25,26):patch(-6.79,i*1.499,.622,1.495,.004,white if i%2 else ochre)
def beam(x,y,z,dx,dy,dz,m):
 vs=[(x+i*dx,y+j*dy,z+k*dz) for i,j,k in [(0,0,0),(1,0,0),(1,1,0),(0,1,0),(0,0,1),(1,0,1),(1,1,1),(0,1,1)]]
 return mesh('Rail frame',vs,[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(3,2,1,0)],m)
for i in range(3):
 z0=.013+.29*i;vs=[]
 for dx,dz in [(0,0),(.057,.028),(.063,.092),(.007,.14),(.005,.17),(.059,.212),(.06,.261),(0,.294)]:
  vs.extend([(-11.6+dx,y,z0+dz) for y in [-54,54]])
 mesh('Armco',vs,[(k,k+1,k+3,k+2) for k in range(0,14,2)],rail)
for i in range(-17,18):
 y=i*2.83
 beam(-11.74,y,0,.14,.124,.92,post)
 if i%2==0:beam(-11.82,y,.57,.064,.05,2.1,post)
for z in [.99,1.78,2.63]:beam(-11.8,-54,z,.014,108,.012,post)
for j in range(-230,232):
 y=0.187*j
 for s in [1,-1]:
  mesh('Fence wire',[(-11.795,y+dy+s*dz,.92+dz) for dy,dz in [(0,0),(.004,0),(.004,1.72),(0,1.72)]],[(0,1,2,3)],post)

rng=random.Random(832)
verts=[];faces=[]
for i in range(1320):
 x=rng.choice([-1,1])*rng.uniform(1.21,6.7);y=rng.uniform(-10,9);w=rng.uniform(.0014,.008);j=len(verts)
 verts.extend([(x-w,y-w,0),(x+w,y,0),(x,y+1.9*w,0),(x+.12*w,y+.69*w,w*.58)])
 faces.extend([(j,j+1,j+3),(j+1,j+2,j+3),(j+2,j,j+3)])
mesh('Rubber marbles',verts,faces,crumb)
cam=b.data.cameras.new('Pit straight 75 mm');ob=b.data.objects.new('Low track camera',cam);S.collection.objects.link(ob);S.camera=ob
ob.location=(8.48,-8.66,1.019);target=Vector((0,-.398,.422));ob.rotation_euler=(target-ob.location).to_track_quat('-Z','Y').to_euler()
cam.lens=75;cam.dof.use_dof=True;cam.dof.aperture_fstop=9;cam.dof.focus_distance=(target-ob.location).length-.48
S.render.filepath=os.path.abspath('circuit.png')
if os.getenv('COMMIT_SCENE'):b.ops.wm.save_as_mainfile(filepath=os.path.abspath('vq07.blend'))
b.ops.render.render(scene=S.name,write_still=True)
if os.getenv('COMMIT_SCENE'):
 cam=src.camera
 src.render.resolution_percentage=100;src.render.resolution_x=1800;src.render.resolution_y=1000;src.cycles.samples=17
 for name,p,t,lens in [('rear',(-6.73,9.79,1.83),(0,.41,.414),79),('wheel',(2.764,-2.604,.651),(.828,-1.764,.359),55),('low',(6.57,-9.65,.748),(0,-.36,.391),78)]:
  cam.location=p;cam.data.lens=lens;cam.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();cam.data.dof.focus_distance=(Vector(p)-Vector(t)).length-.075;cam.data.dof.aperture_fstop=17 if lens<70 else 11
  src.render.filepath=os.path.abspath(name+'.png');b.ops.render.render(scene=src.name,write_still=True)

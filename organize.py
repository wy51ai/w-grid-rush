"""Group the two scenes' shared objects, preserving their world transforms."""
import bpy as b, os
from mathutils import Vector
A,B=b.data.scenes['01 • Studio'],b.data.scenes['02 • Circuit']
def folder(name,*parents):
 c=b.data.collections.new(name)
 for p in parents:p.children.link(c)
 return c
root=folder('VQ-07 • 赛车',A.collection,B.collection)
names=['01  鼻锥与单体壳','02  前翼与调节器','03  前悬挂和制动','04  侧箱与进气道','05  座舱与 Halo','06  引擎盖与冷却','07  底板和扩散器','08  后悬挂和制动','09  尾翼与 DRS','10  排气与雨灯','11  左前轮','12  右前轮','13  左后轮','14  右后轮','15  头盔 • 游戏']
groups=[folder(n,root) for n in names]
def category(o):
 n=o.name.lower();base=o.parent or o
 if base.name in ['FrontL','FrontR','RearL','RearR']:return 10+['FrontL','FrontR','RearL','RearR'].index(base.name)
 if 'helmet' in n:return 14
 if 'drs' in n or 'drs' in base.name.lower() or any(k in n for k in ['rear endplate','endplate light','beam wing']):return 8
 if 'exhaust' in n or 'pipe' in n or 'rain light' in n:return 9
 if 'nose' in n or 'pitot' in n:return 0
 if any(k in n for k in ['floor','tunnel','diffuser','venturi']):return 6
 if any(k in n for k in ['halo','seat','paddle','cockpit','bolster','padding','harness','mirror']):return 4
 if 'shoulder' in n and 'rear' in n:return 8
 if any(k in n for k in ['inlet','intake liner','radiator','downwash','heat exchanger']):return 3
 v=o.matrix_world @ (sum([Vector(q) for q in o.bound_box],Vector())*.125);x,y,z=abs(v.x),v.y,v.z
 if 'wishbone' in n or 'scoop' in n or 'upright' in n:return 2 if y<0 else 7
 if y<-2.06 and (z<.263 or x>.31):return 1
 if y<-1.29 and (x>.18 or z<.3):return 2
 if y<-.779:return 0
 if y>2.17 and z>.296:return 8
 if y>2.23 and z<.296:return 9
 if y>1.38 and x>.27 and z>.099:return 7
 if z<.182:return 6
 if y<.333 and x<.344:return 4
 if x>.37 and y<1.48:return 3
 return 5
for o in list(A.collection.objects):
 if o.name not in B.collection.objects:continue
 groups[category(o)].objects.link(o)
 for sc in [A,B]:sc.collection.objects.unlink(o)
road=folder('Zwartkops • circuit set',B.collection)
for obj in list(B.collection.objects):
 if obj.type=='CAMERA':continue
 road.objects.link(obj);B.collection.objects.unlink(obj)
# Existing detail framings can be recalled by assigning a camera in Scene Properties.
for name,p,t,lens in [('Tail',(0,7.17,1.86),(0,1.39,.519),83),('Rear',(-6.73,9.79,1.83),(0,.41,.414),79),('Sidepod',(3.31,-2.75,1.43),(.386,.07,.438),82),('Front wing',(2.086,-4.69,1.083),(0,-2.202,.271),50),('Cockpit',(-.47,.566,1.723),(0,-.127,.476),58),('Wheel',(2.764,-2.604,.651),(.828,-1.764,.359),55),('Low',(6.57,-9.65,.748),(0,-.36,.391),78)]:
 cam=A.camera.copy();cam.data=A.camera.data.copy();cam.name='Detail • '+name;cam.data.lens=lens
 cam.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();cam.location=p
 cam.data.dof.focus_distance=(Vector(p)-Vector(t)).length-.075;cam.data.dof.aperture_fstop=17 if lens<70 else 12
 b.data.collections['Studio • F12'].objects.link(cam)
for group in groups:print(group.name,len(group.objects))
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('vq07.blend'))

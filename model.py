import bpy as b, math, os
from math import *
from mathutils import Vector,Matrix
b.ops.wm.read_factory_settings(use_empty=True)
def mat(name,c,m=0,r=.4):
 a=b.data.materials.new(name);a.diffuse_color=(*[x/255 for x in bytes.fromhex(c)],1);a.metallic=m;a.roughness=r
 a.use_nodes=True;bs=a.node_tree.nodes.get("Principled BSDF");bs.inputs["Base Color"].default_value=a.diffuse_color;bs.inputs["Metallic"].default_value=m;bs.inputs["Roughness"].default_value=r
 return a
R=mat('Rosso','ad0102',.32,.225);C=mat('Carbon','050609',.55,.31);K=mat('Intake','000000');T=mat('Slick','040405',.04,.61);Y=mat('Yellow','ffab03');W=mat('Ivory','fffafa');M=mat('Titanium','474954',.78,.25);B=mat('Visor','020615',.75,.12);G=mat('Green','018632')
parent=None
def finish(o,a,name):
 o.name=name;o.data.materials.append(a)
 if parent:o.parent=parent
 return o
def mesh(n,v,f,a,s=True):
 d=b.data.meshes.new(n);d.from_pydata(v,[],f);d.update();o=b.data.objects.new(n,d);b.context.collection.objects.link(o)
 for p in d.polygons:p.use_smooth=s
 return finish(o,a,n)
def grid(n,rows,a,cap=True):
 k=len(rows[0]);l=len(rows);f=[(j+i*k,(j+1)%k+i*k,(j+1)%k+i*k+k,j+i*k+k) for i in range(l-1) for j in range(k)]
 if cap:f.extend([tuple(reversed(range(k))),tuple(range((l-1)*k,l*k))])
 o=mesh(n,sum(rows,[]),f,a)
 import bmesh
 bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(o.data);bm.free()
 return o
def box(p,d,a,r=.01,n='Panel'):
 b.ops.mesh.primitive_cube_add(size=1,location=p);o=b.context.object
 for v in o.data.vertices:v.co=Vector([v.co[i]*d[i] for i in range(3)])
 if r:
  h=o.modifiers.new('Edge','BEVEL');h.width=r;h.segments=5;h.harden_normals=True
 return finish(o,a,n)
def ball(p,d,a):
 b.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,location=p);o=b.context.object;o.scale=d
 for t in o.data.polygons:t.use_smooth=True
 return finish(o,a,'Fairing')
def rod(p,q,r,a=C):
 v=Vector(q)-Vector(p);b.ops.mesh.primitive_cylinder_add(vertices=16,radius=r,depth=v.length,location=Vector(p)+v/2);o=b.context.object;o.rotation_euler=v.to_track_quat('Z','Y').to_euler();return finish(o,a,'Strut')
def tube(ps,r,a=C,n="Trim",loop=False):
 curve=b.data.curves.new(n,'CURVE');curve.dimensions='3D';curve.bevel_depth=r;curve.bevel_resolution=2;curve.use_fill_caps=True
 spline=curve.splines.new('POLY');spline.points.add(len(ps)-1)
 for p,v in zip(spline.points,ps):p.co=(*v,1)
 spline.use_cyclic_u=loop
 o=b.data.objects.new(n,curve);b.context.collection.objects.link(o);return finish(o,a,n)
font=b.data.fonts.load('/System/Library/Fonts/Supplemental/Arial Bold Italic.ttf')
import bmesh
from mathutils.bvhtree import BVHTree
gold=mat('Magnesium','9b5610',.88,.24);black=mat('Satin','010102',.38,.38);rubber=mat('Sidewall','030304',.01,.47)
red=mat('Corsa','950102',.25,.24); silver=mat('Chrome','909294',.92,.16)
visor=mat('Iridium','030712',.85,.09)
ceramic=mat('Ceramic','15161a',.66,.52);glow=mat('Tail LED','ff0701',.2,.17)
bold=b.data.fonts.load('/System/Library/Fonts/Supplemental/Arial Black.ttf')
def smooth(rows,N=5):
 q=[]
 for i in range(len(rows)-1):
  a,h,k,d=rows[max(0,i-1)],rows[i],rows[i+1],rows[min(i+2,len(rows)-1)]
  for j in range(N):
   t=j/N
   q.append(tuple(u+.5*t*(v-x+t*(2*x-5*u+4*v-y+t*(3*(u-v)+y-x))) for x,u,v,y in zip(a,h,k,d)))
 return q+[rows[-1]]
def sp(x,e):return copysign(abs(x)**e,x)
def oval(w,h,e=.68,N=48):return [(w*sp(cos(2*pi*i/N),e),h*sp(sin(2*pi*i/N),e)) for i in range(N)]
def loft(n,sections,a,e=.65,N=5):
 return grid(n,[[(x+u,y,z+v) for u,v in oval(w,h,e)] for y,x,w,z,h in smooth(sections,N)],a)
def plate(n,ps,s,x,t,a,r=.004):
 o=grid(n,[[(s*u,y,z) for y,z in ps] for u in [x,x+t]],a)
 for p in o.data.polygons:p.use_smooth=False
 if r:
  m=o.modifiers.new('Radius','BEVEL');m.width=r;m.segments=3;m.harden_normals=True
 return o
def side(o,axis=0,s=1):
 tree=BVHTree.FromPolygons([v.co for v in o.data.vertices],[p.vertices[:] for p in o.data.polygons])
 def face(u,v,extra=.0013):
  p=Vector((s*2,s*u,v) if axis==0 else (u,v,2));d=Vector((-s,0,0) if axis==0 else (0,0,-1))
  q=tree.ray_cast(p,d)[0]
  if q is None:raise ValueError(str((o.name,u,v)))
  return q-extra*d
 return face
def flat(p,x=(1,0,0),z=(0,1,0)):
 return lambda u,v,e=.001:Vector(p)+Vector(x)*u+Vector(z)*v+Vector(x).cross(Vector(z))*e
def apply(o,f,u,v,w,h,angle=0,offset=.0016):
 vs=o.data.vertices;xs=[p.co.x for p in vs];ys=[p.co.y for p in vs]
 cx=(max(xs)+min(xs))/2;cy=(max(ys)+min(ys))/2
 for p in vs:
  a=w*(p.co.x-cx)/(max(xs)-min(xs));c=h*(p.co.y-cy)/(max(ys)-min(ys));p.co=(u+a*cos(angle)-c*sin(angle),v+a*sin(angle)+c*cos(angle),0)
 bm=bmesh.new();bm.from_mesh(o.data)
 for ax,width,center in [(0,w,u),(1,h,v)]:
  for i in range(1,ceil(width/.022)):
   bmesh.ops.bisect_plane(bm,geom=bm.edges[:]+bm.faces[:],dist=.000001,plane_co=(center+width*(i/ceil(width/.022)-.5),)*3,plane_no=((1,0,0),(0,1,0))[ax])
 for p in bm.verts:p.co=f(p.co.x,p.co.y,offset)
 bm.to_mesh(o.data);bm.free()
 return o
def text(f,txt,u,v,w,h,a=W,style=font,angle=0,offset=.0016):
 t=b.data.curves.new(txt,'FONT');t.body=txt;t.font=style;t.resolution_u=4
 ob=b.data.objects.new(txt,t);b.context.collection.objects.link(ob)
 tmp=b.data.meshes.new_from_object(ob);b.data.objects.remove(ob,do_unlink=True);b.data.curves.remove(t)
 o=b.data.objects.new(txt,tmp);b.context.collection.objects.link(o);finish(o,a,txt)
 return apply(o,f,u,v,w,h,angle,offset)
def decal(f,poly,u,v,w,h,a,d=.002):
 o=mesh('Livery',[(x,y,0) for x,y in poly],[tuple(range(len(poly)))],a,False)
 return apply(o,f,u,v,w,h,offset=d)
volt=mat('Volt','a0ff0c',.08,.32)
def badge(f,x,y,w):
 # Split W, in the same 53 x 26 coordinates as the menu mark (Y up).
 tile=[(-.5,-.5),(.28,-.5),(.5,0),(.5,.5),(-.28,.5),(-.5,0)]
 decal(f,tile,x,y,w,w*.81,black)
 unit=w*.76/53
 left=[(0,26),(10,26),(13,10),(22,26),(30,26),(15,0),(4,0)]
 right=[(26,14),(31,23),(34,10),(43,26),(53,26),(38,0),(29,0)]
 decal(f,left,x-11.5*unit,y,30*unit,26*unit,volt,.0035)
 decal(f,right,x+13*unit,y,27*unit,26*unit,W,.0035)
# Longitudinal axis Y; front is negative. All coordinates are metres.
Al=mat('Machined aluminium','767980',1,.32)
Ti=mat('Exhaust titanium','615451',1,.36)
bronze=mat('Heat • straw','88532d',1,.34)
violet=mat('Heat • indigo','32314c',1,.33)
suede=mat('Alcantara','030405',0,.86)
trim=mat('Kevlar webbing','5f0102',.01,.65)
core=mat('Radiator matrix','15171c',.77,.46)
dim=mat('Shadow carbon','020203',.12,.55)
wingInk=mat('Wing ivory','fffafa',0,.43)
def bsdf(a):return a.node_tree.nodes.get('Principled BSDF')
def tune(a,m,r,coat):
 a.metallic=m;a.roughness=r
 for key,val in [('Metallic',m),('Roughness',r),('Coat Weight',coat),('Coat Roughness',.215)]:bsdf(a).inputs[key].default_value=val
bsdf(dim).inputs['Specular IOR Level'].default_value=.15
bsdf(wingInk).inputs['Emission Color'].default_value=(1,.98,.96,1)
bsdf(wingInk).inputs['Emission Strength'].default_value=.17
for m in [R,red]:tune(m,.15,.302,.60)
for m in [C,black]:tune(m,.10,.35,.30)
for m in [T,rubber]:tune(m,0,.738,0)
for m in [W,Y,G]:tune(m,0,.354,.30)
tune(M,1,.35,0)
bsdf(K).inputs['Specular IOR Level'].default_value=.035
def spin(n,p,q,r,a,N=16):
 p,q=Vector(p),Vector(q);axis=(q-p).normalized()
 ex=axis.orthogonal().normalized();ez=axis.cross(ex)
 o=grid(n,[[v+r*(ex*cos(t*tau/N)+ez*sin(t*tau/N)) for t in range(N)] for v in [p,q]],a)
 for f in o.data.polygons:f.use_smooth=f.loop_total==4 and N>8
 return o
def bolt(p,axis,r=.006):
 v=Vector(axis).normalized();p=Vector(p)
 spin('Countersink',p-.0018*v,p+.0008*v,r*1.33,black,12)
 spin('Quarter turn',p,p+.0016*v,r,Al,12)
 spin('Hex recess',p+.0015*v,p+.0019*v,r*.53,K,6)
def aero(p,q,w,t,a=C,n='Aero link',basis=(0,1,0)):
 p,q=Vector(p),Vector(q);d=(q-p).normalized();z=d.cross(Vector(basis)).normalized();x=z.cross(d)
 profile=[(-1,0),(-.961,-.43),(-.786,-.827),(-.442,-1),(.019,-.88),(.74,-.32),(.986,-.098),(1,0),(.986,.098),(.74,.32),(.019,.88),(-.442,1),(-.786,.827),(-.961,.43)]
 return grid(n,[[p.lerp(q,k)+u*w*l*x+v*t*l*z for u,v in profile] for k,l in [(0,.62),(.034,.79),(.146,1),(.847,1),(.974,.72),(1,.63)]],a)
def seam(ps,r=.0009):tube(ps,r,black,'Parting line')
def flowTube(n,stations,a=C):
 # Parallel sectional frame with independent width and height
 ps=smooth(stations,5);rings=[]
 for j,(x,y,z,w,h) in enumerate(ps):
  d=(Vector(ps[min(len(ps)-1,j+1)][:3])-Vector(ps[max(j-1,0)][:3])).normalized()
  u=d.cross(Vector((0,0,1))).normalized();v=u.cross(d)
  rings.append([Vector((x,y,z))+q*u+r*v for q,r in oval(w,h,.79,24)])
 return grid(n,rings,a)
def surface(n,rows,a,thick=0):
 k=len(rows[0]);o=mesh(n,sum(rows,[]),[(j,j+1,j+k+1,j+k) for i in range(len(rows)-1) for j in range(i*k,(i+1)*k-1)],a)
 if thick:
  h=o.modifiers.new('Gauge','SOLIDIFY');h.thickness=thick;h.offset=0
  m=o.modifiers.new('Edge break','BEVEL');m.width=thick*.34;m.segments=3;m.limit_method='ANGLE'
 return o
def cutout(part,tool):
 mod=part.modifiers.new('Opening','BOOLEAN');mod.operation='DIFFERENCE';mod.solver='EXACT';mod.object=tool
 b.context.view_layer.objects.active=part;b.ops.object.modifier_apply(modifier=mod.name);b.data.objects.remove(tool,do_unlink=True)
def wingProfile(t,chord,thick):
 # Rounded leading edge, half-millimetre trailing radius
 return thick*(.010+1.45*sqrt(max(0,t))*(1-t)*(1.6-.65*t))+.00046
def element(name,fn,stations,a):
 angles=[.5-.5*cos(pi*i/18) for i in range(19)]
 return grid(name,[[fn(x,t,sg) for sg,vals in [(1,angles),(-1,angles[::-1])] for t in vals] for x in stations],a)
nose=loft('01 • Nose and tub',[(y,0,w,z,h) for y,w,z,h in [(-2.735,.043,.106,.014),(-2.725,.079,.115,.026),(-2.684,.1,.133,.042),(-2.59,.113,.179,.063),(-2.42,.123,.245,.071),(-2.22,.131,.305,.082),(-1.85,.148,.386,.094),(-1.26,.184,.438,.121),(-.82,.245,.447,.15),(-.49,.31,.405,.193),(.31,.346,.312,.149),(.68,.332,.293,.157),(1.32,.23,.32,.16),(2,.125,.32,.1)]],R,.56)
nt=side(nose,2)
text(nt,'07',0,-1.646,.22,.29,W,bold)
badge(nt,0,-1.978,.169);badge(nt,0,-1.23,.124)
for name,y,w,h in [('WEDULAB',-2.161,.201,.044),('ZYNTIQ',-2.25,.129,.049),('ORKYNE',-2.34,.091,.047),('NEVYQ',-2.428,.143,.042)]:text(nt,name,0,y,w,h)
for y in [-1.413,-.906]:
 tube([nt(.164*i/18,y,.0006) for i in range(-18,19)],.00135,C)
for x,y,h in [(0,-1.018,.159),(.046,-.95,.097)]:
 p=nt(x,y);rod(p,p+Vector((0,.009,h)),.0033,silver);ball(p,(.013,.018,.006),C)
floor=loft('02 • Venturi tunnels',[(y,0,w,z,h) for y,w,z,h in [(-1.8,.127,.26,.051),(-1.16,.19,.198,.088),(-.878,.37,.153,.11),(-.772,.702,.107,.062),(-.5,.848,.078,.038),(.45,.84,.076,.037),(1.14,.795,.075,.036),(1.4,.562,.079,.036),(1.529,.448,.078,.031),(1.595,.414,.084,.026)]],C,.33,3)
engine=loft('03 • Power unit',[(y,0,w,z,h) for y,w,z,h in [(.285,.208,.494,.166),(.405,.29,.549,.202),(.536,.301,.565,.296),(.69,.268,.573,.289),(1.076,.218,.536,.244),(1.49,.183,.469,.183),(1.92,.125,.414,.132),(2.15,.088,.36,.084)]],R)
fin=plate('Shark fin',[(.48,.83),(.53,.889),(.702,.892),(1.898,.724),(1.98,.533),(1.76,.469),(.61,.581)],1,-.012,.024,R)
loft('Airbox',[(.321,0,.102,.809,.093),(.343,0,.115,.81,.106),(.543,0,.119,.809,.104),(.744,0,.079,.785,.068)],R,.58)
grille=loft('Ram intake',[(.312,0,.094,.81,.084),(.332,0,.091,.81,.081)],K,.57)
for p in grille.data.polygons:p.use_smooth=False
tube([(u,.314,.81+v) for u,v in oval(.094,.083,.57)],.006,C,loop=True)
for s in [-1,1]:
 rod((s*.036,.51,.881),(s*.036,.51,.946),.013);rod((s*.025,.54,.961),(s*.025,.54,.98),.0035,M)
box((0,.51,.941),(.302,.086,.036),C,.017)
for s in [-1,1]:
 box((s*.145,.51,.941),(.013,.082,.03),M,.006)
# Hollow the tub and line it with a separate carbon seat insert.
def bowl(name,rows,a):
 return grid(name,[[(u,v+y,z) for u,v in oval(w,h,.78,72)] for w,h,y,z in rows],a)
tool=bowl('Recess',[(.186,.268,-.078,.267),(.223,.362,-.096,.418),(.236,.398,-.096,.606),(.238,.402,-.096,.884)],black)
cut=nose.modifiers.new('Seat well','BOOLEAN');cut.object=tool;cut.operation='DIFFERENCE';cut.solver='EXACT'
b.context.view_layer.objects.active=nose;b.ops.object.modifier_apply(modifier=cut.name);b.data.objects.remove(tool,do_unlink=True)
rows=[(.007,.007,0,.278),(.161,.245,-.07,.288),(.212,.359,-.09,.416),(.226,.388,-.096,.562),(.233,.397,-.096,.598),(.245,.409,-.096,.592),(.251,.417,-.096,.538),(.23,.37,-.096,.39),(.189,.274,-.078,.263)]
bowl('Seat shell',rows,C)
tube([(u,v-.096,.591+.005*sin(v*9)) for u,v in oval(.244,.411,.78,80)],.012,R,loop=True)
box((0,.177,.469),(.279,.095,.354),black,.045,'Headrest').rotation_euler.x=-.22
box((0,.115,.562),(.241,.045,.101),suede,.019,'Padding')
box((0,-.019,.329),(.269,.244,.079),suede,.031,'Seat pan')
for s in [-1,1]:
 box((s*.166,.079,.42),(.052,.246,.178),suede,.024,'Bolster')
 surface('Six-point harness',[[(s*(x+dx),y,z) for dx in [-.021,.021]] for x,y,z in smooth([(.071,.117,.523),(.059,.088,.423),(.047,.03,.378),(.032,-.082,.374)])],trim,.005)
 box((s*.056,.077,.45),(.054,.024,.061),M,.006).rotation_euler.x=-.27
 box((s*.056,.063,.45),(.038,.008,.046),black,.002).rotation_euler.x=-.27
rod((0,-.081,.36),(0,-.081,.398),.034,M)
rod((0,-.08,.395),(0,-.08,.402),.024,R)
rod((0,-.463,.44),(0,-.274,.548),.032,M)
box((0,-.29,.551),(.219,.039,.15),C,.019,'Steering wheel')
box((0,-.265,.56),(.131,.011,.077),B,.004)
screen=flat((0,-.257,.56),(-1,0,0),(0,0,1))
text(screen,'N',0,0,.024,.042,G,bold)
text(screen,'000',-.042,.011,.033,.013,W,bold)
text(screen,'KM/H',-.042,-.009,.029,.008)
text(screen,'PIT',.042,.008,.023,.012,Y,bold)
for i in range(15):ball(((i-7)*.009,-.265,.613),(.0036,.004,.0036),[G,Y,glow][i//5])
for s in [-1,1]:
 tube(smooth([(s*.083,-.287,.608),(s*.121,-.29,.607),(s*.127,-.29,.559),(s*.124,-.29,.497),(s*.081,-.289,.491)]),.016,rubber)
 for j in range(3):
  rod((s*.09,-.28,.546+j*.028),(s*.09,-.259,.546+j*.028),.011,black)
  rod((s*.09,-.263,.546+j*.028),(s*.09,-.255,.546+j*.028),.008,[Y,G,R][j])
for i in range(-2,3):
 x=i*.036
 rod((x,-.272,.503),(x,-.259,.503),.015,[silver,Y,red,G,M][i+2])
 rod((x,-.259,.503),(x,-.253,.503),.011,black)
 box((x,-.25,.504),(.003,.004,.015),W,.001).rotation_euler.y=i*.5
drivers=[]
def helmet(p,d,a):
 o=ball(p,d,a);o.name='Helmet';drivers.append(o)
helmet((0,.03,.641),(.146,.165,.153),R)
helmet((0,-.007,.653),(.148,.15,.103),W)
helmet((0,-.039,.654),(.149,.14,.083),black)
helmet((0,-.045,.654),(.15,.14,.066),visor)
helmet((0,.022,.732),(.119,.131,.066),R)
# Laminated fairing wrapped around the three structural Halo mounts.
flowTube('Halo • forward pillar',[(0,-.56,.579,.042,.045),(0,-.541,.609,.024,.039),(0,-.513,.671,.015,.038),(0,-.474,.737,.016,.034),(0,-.454,.76,.041,.031)])
grid('Halo • faired hoop',[[((.294+u)*cos(t),.124-(.58+u)*sin(t),.728+.036*sin(t)+v+.13*u) for u,v in oval(.037+.016*sin(t)**8,.021+.004*cos(t)**6,.8,28)] for t in [pi*i/100 for i in range(101)]],C)
surface('Halo • lip',[[((.294+r)*cos(t),.124-(.58+r)*sin(t),.749+.036*sin(t)+z) for r,z in [(-.02,.002),(.012,.005),(.04,.005),(.054,.001)]] for t in [pi*i/80 for i in range(81)]],C,.0022)
for i in [-1,1]:
 bolt((i*.021,-.558,.607),(0,-.8,.6),.004)
for s in [-1,1]:
 X=(0,s,0);Z=(0,0,1)
 flowTube('Halo • rear foot',[(s*.294,.101,.731,.036,.025),(s*.296,.163,.721,.038,.032),(s*.289,.205,.694,.042,.036),(s*.278,.258,.644,.043,.04),(s*.264,.299,.602,.052,.044)])
 box((s*.271,.287,.617),(.118,.14,.046),C,.02,'Halo • mounting shoe')
 for x in [.234,.308]:bolt((s*x,.245,.64),(0,0,1),.0055)
 box((s*.183,.122,.564),(.082,.249,.109),suede,.038,'Head restraint')
 for j in [-1,1]:
  box((s*.084,-.316,.554+j*.038),(.073,.011,.05),C,.005,'Shift paddle').rotation_euler.y=s*.21
  spin('Paddle pin',(s*.055,-.322,.55+j*.035),(s*.055,-.301,.55+j*.035),.006,M)
 for t in range(3):
  bolt((s*.074,-.27,.535+t*.028),(0,1,0),.002)
 for x in [.047,.083]:tube([(s*x,.116,.52),(s*x,.089,.43),(s*(x-.011),.032,.381)],.00076,black)
 loft('Cockpit shoulder',[(y,s*x,w,z,h) for y,x,w,z,h in [(-.61,.213,.057,.545,.039),(-.359,.265,.073,.533,.073),(.122,.266,.078,.536,.077),(.333,.228,.126,.549,.115),(.61,.172,.147,.53,.117)]],R)
 # Station controls for the shoulder, outer wall and stepped undercut.
 section=[(-.558,.251,.746,.389,.544,.027),(-.496,.238,.772,.367,.554,.071),(-.338,.214,.815,.309,.56,.17),(-.124,.185,.838,.218,.564,.198),(.11,.164,.843,.176,.553,.146),(.389,.153,.834,.159,.521,.101),(.674,.144,.779,.157,.486,.093),(.887,.126,.694,.151,.432,.086),(1.08,.104,.549,.163,.378,.061),(1.327,.105,.431,.202,.352,.037),(1.617,.091,.319,.256,.354,.019),(1.852,.089,.251,.291,.343,.008)]
 def podring(y,l,r,bottom,top,recess):
  w=r-l;h=top-bottom
  ctrl=[(l+.09*w,top-.04*h),(l+.33*w,top-.018*h),(l+.63*w,top-.045*h),(l+.854*w,top-.041*h),(r-.036*w,top-.083*h),(r,top-.204*h),(r-.009*w,top-.41*h),(r-.038*w,top-.60*h),(r-recess*.38,top-.744*h),(r-recess,top-.842*h),(r-recess-.152*w,bottom+.028*h),(l+.274*w,bottom),(l+.057*w,bottom+.097*h),(l,bottom+.322*h),(l,bottom+.772*h),(l+.024*w,top-.096*h)]
  return [(s*x,y,z) for x,z in smooth([ctrl[-1]]+ctrl+ctrl[:2],4)[4:-5]]
 outer=[podring(*row) for row in smooth(section,5)]
 pod=grid('04 • Downwash ramp',outer,R,False)
 mesh('Pod tail',outer[-1],[tuple(range(64))],C)
 # Reverse the outer skin into the return lip, throat and radiator plenum
 lip=[outer[0]]
 for y,k,zc in [(-.568,.99,.467),(-.573,.954,.467),(-.572,.917,.467),(-.566,.893,.466),(-.547,.881,.466)]:
  lip.append([(s*.497+(x-s*.497)*k,y,zc+(z-.466)*k**2) for x,_,z in outer[0]])
 grid('Inlet • return flange',lip,R,False)
 duct=[lip[-1]]
 for y,k,dz in [(-.488,.946,-.005),(-.392,.916,-.018),(-.274,.866,-.038)]:
  duct.append([(s*.497+(x-s*.497)*k,y,z+dz) for x,_,z in lip[-1]])
 grid('Intake liner',duct,C,False)
 mesh('Heat exchanger',duct[-1],[tuple(range(64))],K,False)
 for i in range(33):box((s*(.338+.0096*i),-.28,.429),(.0019,.008,.091),core,0,'Radiator fin')
 for i in range(4):box((s*.49,-.286,.396+.022*i),(.313,.004,.002),core,0,'Radiator rail')
 loft('Extended inlet shelf',[(y,s*x,w,z,h) for y,x,w,z,h in [(-.766,.49,.178,.393,.003),(-.741,.495,.217,.392,.006),(-.63,.494,.244,.39,.011),(-.558,.483,.235,.39,.013),(-.474,.465,.19,.382,.012)]],R,.48)
 for x in [.38,.632]:
  aero((s*x,-.565,.411),(s*x,-.503,.527),.028,.003,C,'Duct rib',(1,0,0))
 flowTube('Mirror stay',[(s*.269,-.436,.57,.029,.012),(s*.344,-.468,.617,.025,.01),(s*.482,-.509,.619,.024,.008),(s*.544,-.512,.63,.021,.009)])
 loft('Mirror housing',[(y,s*.533,w,.648,h) for y,w,h in [(-.565,.043,.012),(-.55,.085,.025),(-.512,.099,.032),(-.48,.098,.032),(-.468,.091,.028)]],R,.55)
 tube([(s*.533+u,-.466,.648+v) for u,v in oval(.086,.024,.42)],.003,C,loop=True)
 box((s*.533,-.465,.648),(.163,.005,.043),silver,.002,'Mirror glass')
 flowTube('Mirror winglet',[(s*.321,-.513,.557,.024,.006),(s*.385,-.567,.594,.029,.004),(s*.585,-.564,.595,.031,.004),(s*.641,-.531,.612,.021,.004),(s*.629,-.506,.66,.014,.004)],R)
 for y in [-.067,.396,.81]:
  for x in [.44,.59]:
   g=side(pod,2)
   bolt(g(s*x,y),(0,0,1),.004)
 f=side(pod,0,s)
 # Driver signature on the inlet cheek, ahead of the sidepod seam.
 text(f,'WY',-s*.323,.458,.254,.093,W,font,offset=.0022)
 badge(f,s*.084,.385,.254)
 text(f,'ZYNTIQ',s*.372,.377,.253,.067)
 text(f,'D Y N A M I C S',s*.372,.316,.192,.021)
 text(f,'KELVIXA',s*.704,.322,.329,.075,W,font,s*.14)
 for yc in [-.157,.521]:
  tube([f(s*yc,.266+i*.0062,.0004) for i in range(34)],.0011,black)
 shoulder=loft('Coke bottle',[(y,s*x,w,z,h) for y,x,w,z,h in [(.28,.222,.111,.551,.069),(.466,.255,.132,.542,.102),(.941,.231,.122,.519,.094),(1.405,.184,.1,.481,.088),(1.822,.142,.083,.459,.079),(1.94,.139,.081,.446,.061)]],R,.59)
 shoulderface=side(shoulder,0,s)
 text(shoulderface,'WEDULAB',s*1.405,.495,.566,.074,W,font,-s*.06)
 # Slots milled into a separate engine cover shoulder.
 for j in range(8):
  y=.611+j*.059;z=.570-.0046*j
  lip=abs(shoulderface(s*y,z).x)
  tool=box((s*lip,y,z),(.139,.026,.084),K,.006,'Mill')
  tool.rotation_euler.x=.394
  cutout(shoulder,tool)
  # Follow the curved shoulder down the slot. Keep the liner behind the cut.
  def blade(v,dy,depth):
   u=y-.416*v+dy
   p=shoulderface(s*u,z+v)
   return (p.x-s*depth,p.y,p.z)
  surface('Louvre return',[[blade(v,k,d) for k,d in [(-.011,.001),(-.007,-.001),(0,.008),(.011,.022)]] for v in [.033*i/6 for i in range(-6,7)]],dim,.002)
  surface('Vent lining',[[blade(v,k,.031) for k in [-.018,.018]] for v in [.037*i/6 for i in range(-6,7)]],K,.001)
 for y in [.568,1.081]:
  seam([shoulderface(s*y,.482+.006*i,.0007) for i in range(17)])
 for y in [.703,.885,1.136]:
  bolt(shoulderface(s*y,.49),(s,0,0),.0042)
 ff=flat((s*.012,0,0),X,Z)
 text(ff,'07',s*1.689,.661,.279,.124,W,bold,-s*.06)
 fs=side(nose,0,s)
 badge(fs,-s*.829,.488,.104)
 text(fs,'ORKYNE',-s*1.328,.457,.448,.054,W,bold,angle=.063*s)
 loft('Venturi shoulder',[(y,s*x,w,z,h) for y,x,w,z,h in [(-.801,.34,.154,.161,.068),(-.636,.263,.143,.14,.056),(-.364,.294,.147,.153,.079),(.118,.326,.209,.132,.051),(.584,.417,.294,.151,.083),(1.023,.32,.253,.144,.079),(1.425,.259,.176,.124,.053)]],C,.53)
 # Edge wing and its separate brackets over the stepped floor
 edge=[(-.816,.634,.143,.061),(-.75,.757,.163,.09),(-.57,.862,.124,.11),(-.34,.885,.083,.078),(-.11,.889,.077,.066),(.022,.879,.083,.06),(.217,.882,.096,.058),(.42,.885,.096,.054),(.811,.862,.103,.053),(1.12,.82,.125,.065),(1.308,.659,.143,.079)]
 def rail(y,x,z,w):
  return [(s*(x+u*w),y,z+v) for u,v in [(-1,.003),(-.84,-.001),(-.34,-.002),(.02,.006),(.09,.014),(.13,.023)]]
 surface('Floor • curled wing',[rail(*r) for r in smooth(edge)],C,.004)
 for i in range(3):
  surface('Floor • laminated edge',[[(s*(x+.005*u),y,z-.011+.003*i-.003*u) for u in [-1,0,1]] for y,x,z,w in smooth(edge,3)],C if i!=1 else ceramic,.0011)
 for i in [1,2,3,5,6,7,8,9]:
  y,x,z,w=edge[i];a=(s*(x-w*.38),y,z+.001)
  aero((s*(x-.158),y-.045,.089),a,.016,.0029,Al,'Floor bridge')
  bolt(a,(0,0,1),.004)
 for j in range(4):
  x=.339+j*.103
  surface('Venturi guide',[[ (s*(x+u),y,z) for z in [.041,h*.83,h]] for y,u,h in smooth([(-.849,.001,.073),(-.78,.028,.173),(-.624,.073,.158),(-.397,.116,.082)])],C,.005)
 tube([(s*.342,.811,.231),(s*.841,1.077,.083)],.004,M)
 plate('Floor sponsor strip',[(-.397,.088),(-.359,.153),(.704,.153),(.819,.089),(.44,.081)],s,.851,.009,C,.003)
 for name,y in [('NEVYQ',-.223),('ZYNTIQ',.012),('WEDULAB RACING',.336),('ORKYNE',.64)]:
  text(flat((s*.861,0,0),(0,s,0),(0,0,1)),name,s*y,.132,.172 if y!=.336 else .327,.023)
 # Double wishbones, rack, pushrod at front / pullrod at rear.
 for y in [-1.77,1.83]:
  front=y<0;hub=.687 if front else .588
  def point(x,dy,z):return Vector((s*x,y+dy,z))
  def link(p,q,w,h,n):
   aero(p,q,w,h,C if front else dim,n)
   d=(q-p).normalized()
   for u,v in [(p,d),(q,-d)]:
    spin('Bonded lug',u-v*.005,u+v*.041,h*1.34,black)
    spin('Rod end',u-v*.001,u+v*.013,h*1.12,M,12)
    spin('Bearing',u-Vector((0,0,.014)),u+Vector((0,0,.014)),h*1.24,Al)
    bolt(u+Vector((0,0,.014)),(0,0,1),.005)
  for i,z in enumerate([.219,.458]):
   q=point(hub-.04,0,z)
   for d in [-1,1]:
    x=(.117 if d<0 else .163) if front else (.164 if d<0 else .094)
    height=([.249,.288],[.358,.399])[i][int(d>0)] if front else ([.18,.245],[.424,.372])[i][int(d>0)]
    p=point(x,d*(.355 if front else .32),height)
    root=point(.058,d*(.355 if front else .32),height)
    aero(root,p+(q-p).normalized()*.066,.064,.026,black,'Chassis aperture')
    link(p,q,.043-i*.006,.011,'Wishbone • '+('upper' if i else 'lower'))
  link(point(.132,-.132,.354),point(hub-.066,-.11,.346),.027,.008,'Track rod')
  if front:link(point(.101,.101,.463),point(hub-.036,.031,.196),.031,.011,'Pushrod')
  else:link(point(.116,.1,.201),point(hub-.038,.03,.475),.028,.01,'Pullrod')
  if not front:
   spin('Half shaft',point(.032,0,.36),point(hub,0,.36),.021,ceramic)
   for j in range(6):spin('CV boot',point(hub-.23+j*.016,0,.36),point(hub-.219+j*.016,0,.36),.046-.003*j,black)
  plate('Upright',[(y-.122,.347),(y-.042,.196),(y+.04,.185),(y+.062,.305),(y+.035,.483),(y-.031,.476)],s,hub-.074,.062,C,.008)
  for dx,d2,r,a in [(-.093,.04,.05,C),(.04,.078,.029,Ti),(-.112,-.091,.051,M),(-.121,-.108,.026,Al),(-.042,.013,.176,ceramic),(-.051,-.041,.136,C),(-.056,-.051,.101,M)]:
   spin('Disc and bell',point(hub+dx,0,.36),point(hub+d2,0,.36),r,a,64)
  # Outboard brake bell, vented sandwich and splined wheel drive
  def revolved(n,pr,a,N=56):
   grid(n,[[tuple(point(hub+dx,r*sin(tau*j/N),.36+r*cos(tau*j/N))) for j in range(N)] for dx,r in pr],a,False)
  revolved('Carbon rotor • friction annulus',[(.013,.131),(.014,.138),(.014,.173),(.011,.176)],ceramic)
  revolved('Radial disc vanes',[(.015,.097),(.026,.103),(.026,.129),(.014,.137),(.014,.097)],black)
  revolved('Hub flange',[(.012,.103),(.028,.104),(.038,.086),(.042,.064),(.04,.039),(.029,.036)],Al)
  for j in range(16):
   a=tau*j/16
   if j%2==0:bolt(point(hub+.04,.074*sin(a),.36+.074*cos(a)),(s,0,0),.006)
   spin('Drive dog',point(hub+.026,.116*sin(a),.36+.116*cos(a)),point(hub+.034,.116*sin(a),.36+.116*cos(a)),.0065,Ti,8)
   for k in range(3):
    r=.145+k*.010;ay=a+k*.066
    spin('Radial perforation',point(hub+.013,r*sin(ay),.36+r*cos(ay)),point(hub+.015,r*sin(ay),.36+r*cos(ay)),.003,K,8)
  for j in range(4):revolved('Axle thread',[(.061+j*.004,.029),(.063+j*.004,.031),(.065+j*.004,.029)],M,32)
  revolved('Hollow spindle',[(.079,.029),(.081,.028),(.081,.02),(.079,.019)],M,32)
  spin('Axle bore',point(hub+.077,0,.36),point(hub+.079,0,.36),.019,K)
  for i in range(28):
   t=tau*i/28
   spin('Disc vent',point(hub-.043,.154*sin(t),.36+.154*cos(t)),point(hub-.044,.154*sin(t),.36+.154*cos(t)),.006,K,8)
  for i in range(8):
   t=tau*i/8
   bolt(point(hub-.056,.088*sin(t),.36+.088*cos(t)),(-s,0,0),.006)
  box(point(hub-.026,.137,.357),(.098,.081,.151),ceramic,.025,'Monobloc caliper')
  for i in [-1,0,1]:
   spin('Caliper piston',point(hub-.076,.14,.36+.045*i),point(hub-.083,.14,.36+.045*i),.018,Al)
  tube([point(hub-.081,.14,.409),point(hub-.097,.11,.448),point(hub-.081,.048,.453),point(hub-.12,0,.452)],.0038,black)
  # Bore through the composite brake scoop
  def scoop(t,dx,w,z,h):return [tuple(point(hub+dx+u,t,z+v)) for u,v in oval(w,h,.52,32)]
  rings=[scoop(*row) for row in [(-.018,-.06,.038,.375,.115),(-.139,-.089,.039,.39,.084),(-.191,-.089,.044,.397,.059),(-.2,-.089,.042,.398,.056),(-.199,-.089,.036,.398,.05),(-.182,-.089,.034,.398,.051),(-.133,-.087,.03,.392,.066)]]
  grid('Brake scoop • rolled lip',rings,C,False)
  mesh('Duct throat',rings[-1],[tuple(range(32))],K,False)
  for z in [.369,.398,.427]:box(point(hub-.09,-.175,z),(.067,.04,.002),C,.0008,'Duct splitter')
  for j in range(3):
   aero(point(hub-.038,.044,.243-j*.024),point(hub-.154,.052,.256-j*.023),.069,.003,C,'Brake cascade')
 # Span-dependent chords, twist and three independent slots.
 def blade(i,x,t,sg=1):
  wash=sin(pi*x)**2;end=x**5
  y0=-2.815+.123*x**1.7+.017*wash
  chord=[.182,.138,.114,.103][i]
  y=y0+[0,.164,.284,.383][i]+chord*t+(i*.005)*wash
  z=.058-.009*cos(x*2*pi)+.019*end+.014*wash
  z+=[0,.052,.102,.154][i]+wash*[0,.01,.028,.052][i]-end*i*.009
  z+=([.027,.026,.028,.037][i]+wash*(.011+.006*i)-end*.014)*t-.009*sin(pi*t)
  z+=sg*wingProfile(t,chord,[.008,.0065,.005,.004][i])
  return Vector((s*x,y,z))
 for i in range(4):
  start=[0,.058,.091,.104][i]
  element('05 • '+['Mainplane','Secondary','Trim flap','Adjustable flap'][i],lambda x,t,k:blade(i,x,t,k),[start+(.982-start)*t/52 for t in range(53)],R if i==1 else C)
  if i<3:
   for x in [.25,.572,.858]:
    a=blade(i,x,.91);d=blade(i+1,x,.13,-1)
    mid=a.lerp(d,.49)
    plate('Slot gap separator',[(a.y-.017,a.z-.004),(a.y+.006,a.z-.005),(d.y+.015,d.z+.003),(d.y-.012,d.z+.004)],s,x-.0036,.0072,C,.002)
    spin('Pivot sleeve',mid-Vector((.006,0,0)),mid+Vector((.006,0,0)),.005,Al)
  if i in (0,1):
   def foil(u,v,d):
    x=abs(u);return blade(i,x,.48+v/[.182,.138][i])+Vector((0,0,d))
   text(foil,'NEVYQ' if i==0 else 'WEDULAB',s*.633,0,.348,.06 if i==0 else .05)
  if i==3:
   for x in [.317,.73]:
    p=blade(2,x,.763);q=blade(3,x,.61)
    spin('Adjuster pedestal',p,p+Vector((0,.007,.019)),.009,C)
    spin('FIA adjuster',p+Vector((0,.007,.016)),q,.0031,silver)
    spin('Lock collar',p.lerp(q,.46),p.lerp(q,.69),.0053,Al,6)
    bolt(q,(0,-.31,1),.0045)
   seam([blade(i,.744,t/12)+Vector((0,0,.0003)) for t in range(13)])
  # Transition into the endplate foot
  surface('Upturned tip',[[tuple(blade(i,.937+.037*j/8,t/16)+Vector((0,0,.027*(j/8)**3))) for t in range(17)] for j in range(9)],C,.0028)
 loft('Nose saddle',[(y,s*x,w,z,h) for y,x,w,z,h in [(-2.707,.057,.012,.092,.014),(-2.663,.074,.027,.114,.039),(-2.569,.087,.023,.136,.052),(-2.51,.096,.016,.162,.021)]],R,.53)
 for y in [-2.628,-2.534]:
  bolt(nt(s*.058,y),(.21*s,-.25,1),.005)
 plate('05 • Scrolled endplate',[(-2.692,.059),(-2.699,.093),(-2.68,.152),(-2.641,.222),(-2.596,.292),(-2.545,.336),(-2.499,.351),(-2.416,.36),(-2.071,.383),(-2.075,.141),(-2.11,.112),(-2.21,.099),(-2.354,.097),(-2.499,.082),(-2.59,.063)],s,.969,.018,C,.006)
 for i in range(3):
  p=blade(i,.978,.38)
  bolt((s*.987,p.y,p.z+.013),(s,0,0),.004)
 face=flat((s*.988,0,0),X,Z)
 decal(face,[(s*-1,-.62),(s*-.79,.29),(s*-.59,.6),(s*.98,.79),(s*.98,-.29)],-s*2.317,.247,.48,.204,R,.001)
 badge(face,-s*2.317,.252,.178)
 text(flat((s*.968,0,0),(0,-s,0),Z),'ORKYNE',s*2.318,.274,.281,.082)

 # The pillars lean out at the foot, then sweep inboard behind the heat shield.
 grid('DRS • forged swan neck',[
  [(s*(x+dx),y+dy,z) for dx,dy in oval(w,d,.77,20)]
  for x,y,z,w,d in smooth([(.155,2.065,.301,.031,.148),(.147,2.162,.362,.025,.167),(.139,2.248,.452,.019,.083),(.124,2.297,.55,.013,.046),(.121,2.335,.618,.014,.053),(.124,2.356,.66,.019,.058),(.126,2.363,.674,.019,.038)])],C)
 plate('Rear endplate',[(2.149,.674),(2.158,.717),(2.182,.752),(2.232,.778),(2.408,.798),(2.519,.813),(2.606,.856),(2.692,.921),(2.736,.958),(2.768,.969),(2.795,.962),(2.8,.94),(2.8,.596),(2.783,.564),(2.731,.532),(2.662,.512),(2.603,.505),(2.55,.515),(2.343,.593),(2.192,.642)],s,.602,.021,C,.006)
 plate('Rear endplate • colour sweep',[(2.224,.704),(2.542,.794),(2.67,.84),(2.776,.892),(2.776,.621),(2.666,.564),(2.607,.553),(2.562,.558)],s,.623,.003,R,.001)
 text(flat((s*.628,0,0),X,Z),'NEVYQ',s*2.592,.708,.313,.059,W,font,s*.161)
 plate('Rear endplate • lower reveal',[(2.409,.603),(2.58,.543),(2.625,.538),(2.758,.582),(2.656,.535),(2.602,.526),(2.565,.532)],s,.623,.002,black,.0006)
 spin('DRS bearing',(s*.582,2.746,.91),(s*.628,2.746,.91),.016,Al)
 bolt((s*.628,2.746,.91),(s,0,0),.009)
 # Inset LED cartridges sit between the return and the coloured trailing cap.
 box((s*.61,2.79,.702),(.036,.037,.213),black,.012,'Endplate light • carrier')
 box((s*.61,2.808,.703),(.018,.009,.164),K,.004,'Endplate light • seal')
 for j in range(8):
  box((s*.61,2.813,.64+j*.018),(.012,.004,.011),glow,.0017,'Endplate light • diode')
 for z in [.612,.794]:bolt((s*.61,2.809,z),(0,1,0),.004)
 for z,h in [(.877,.138),(.588,.018)]:
  box((s*.61,2.8,z),(.022,.009,h),R,.004,'Rear endplate • trailing cap')
 # wheels
 for y,w in [(-1.77,.305),(1.83,.405)]:
  parent=b.data.objects.new(('Front' if y<0 else 'Rear')+('L' if s<0 else 'R'),None);b.context.collection.objects.link(parent);parent.location=(s*(1-w/2),y,.36)
  u=w/2
  def lathe(n,profile,a,N=88):
   return grid(n,[[(s*x,r*sin(j*2*pi/N),r*cos(j*2*pi/N)) for j in range(N)] for x,r in profile],a,False)
  # Rim and locknut. The game applies load deformation after rotation.
  lathe('KELVIXA',[(-u+.012,.223),(-u+.002,.244),(-u,.279),(-u+.002,.308),(-u+.006,.327),(-u+.012,.341),(-u+.022,.35),(-u+.034,.356),(-u+.052,.359),(-u+.071,.36),(0,.36),(u-.071,.36),(u-.052,.359),(u-.034,.356),(u-.022,.35),(u-.012,.341),(u-.006,.327),(u-.002,.308),(u,.279),(u-.002,.244),(u-.013,.223),(-u+.012,.223)],T,128)
  lathe('Sidewall',[(u-.007,.326),(u-.001,.313),(u+.002,.303),(u+.003,.278),(u+.001,.253),(u,.238),(u-.003,.228)],rubber,112)
  lathe('Aero disc',[(-u,.001),(-u,.232),(u,.232),(u+.006,.228),(u+.007,.216),(u-.003,.212),(u-.008,.201),(u-.009,.177),(u-.017,.147),(u-.018,.101),(u-.007,.089),(u-.005,.084),(u-.032,.066),(u-.042,.041),(u-.043,.001)],C)
  for j in range(6):
   x=(j-2.5)*(u-.073)/2.5
   lathe('Mould line',[(x-.00024,.35996),(x,.36013),(x+.00024,.35996)],rubber,128)
  for j in range(12):
   angle=j*pi/6
   def radial(r,dx):return (s*(u+dx),r*sin(angle),r*cos(angle))
   spin('Rim catch',radial(.2,-.009),radial(.2,-.006),.0038,black,8)
  lathe('Bead retainer',[(u,.23),(u+.003,.233),(u+.002,.237),(u,.239)],black)
  lathe('Concentric • forged rim',[(u-.004,.207),(u,.211),(u-.004,.214)],M)
  for r,a,bx,t in [(.229,black,.006,.002),(.213,M,.002,.0013),(.192,rubber,-.008,.001),(.087,M,-.005,.002),(.081,Y,-.007,.003),(.238,black,.003,.0017),(.321,rubber,.001,.0017)]:
   lathe('Lip',[(u+bx,r-t),(u+bx+.001,r),(u+bx,r+t)],a)
  for i in [-1,1]:
   for start,end in [(-44,-37),(-34,-30),(-27,31),(34,44)]:
    mesh('KELVIXA • stripe',[(s*(u+.005),i*r*cos(j*.024),r*sin(j*.024)) for j in range(start,end+1) for r in [.286,.299]],[(k,k+1,k+3,k+2) for k in range(0,2*(end-start),2)],volt,False)
  def arc(x,v,d):
   r=.293+v
   return (s*(u+.004+d),s*r*sin(x/.293),r*cos(x/.293))
  text(arc,'KELVIXA',0,0,.245,.04,volt,font)
  for i in [-1,1]:
   text(arc,'305 / 720 R18' if y<0 else '405 / 720 R18',i*.356,-.038,.122,.012,M,font)
  text(arc,'KX  /  07',pi*.293,0,.218,.035,volt,bold,pi)
  for i in range(5):
   a=i*pi*2/5;rod((s*(u-.041),.054*cos(a),.054*sin(a)),(s*(u-.029),.054*cos(a),.054*sin(a)),.007,M)
  for dx,r,a,N in [(-.018,.045,black,48),(-.014,.038,M,36),(-.009,.033,Ti,12),(-.004,.030,gold,12),(.001,.026,Al,6),(.003,.018,K,24),(.005,.011,gold,16)]:spin('Centre lock',(s*(u-.046),0,0),(s*(u+dx),0,0),r,a,N)
  for j in range(12):
   ang=tau*j/12;d=.03*sin(ang);v=.03*cos(ang)
   spin('Torque spline',(s*(u-.012),d,v),(s*(u-.004),d,v),.0036,gold,6)
  parent=None
# A deeper spoon at mid-span and a steeper, bowed flap present a
# legible face from the chase camera while retaining a moving slot.
def rearplane(i,x,t,sg):
 u=abs(x)/.606;tip=u**5
 if i==0:
  y=2.142+.375*t+.027*tip
  z=.621+.064*t-.031*sin(pi*t)+.115*tip+.012*u*u
 elif i==1:
  y=2.534+.245*t+.011*tip
  z=.699+.245*t-.012*sin(pi*t)+(.118-.109*t)*tip+.009*u*u
 else:
  y=(2.105 if i==2 else 2.218)+(.263 if i==2 else .223)*t+.066*u*u
  z=(.302 if i==2 else .377)+(.062 if i==2 else .056)*t-.014*sin(pi*t)
  z+=.062*u**3-.043*exp(-((u-.28)/.25)**2)+.008*exp(-(u/.13)**2)
 thickness=sg*wingProfile(t,.24,[.017,.012,.009,.006][i])
 return Vector((x,y-(.61 if i==1 else .15)*thickness,z+thickness))
for i in [0,2,3,1]:
 span=.599 if i==1 else .608 if i==0 else .555
 main=element(['Main wing • spoon','DRS_flap','Beam wing • lower','Beam wing • upper'][i],lambda x,t,sg:rearplane(i,x,t,sg),[span*j/64 for j in range(-64,65)],C)
 if i==0:
  for s in [-1,1]:
   # Return the airfoil underside into the endplate on a quarter arc.
   surface('Rolled rear shoulder',[[tuple(rearplane(0,s*(.5+.104*sin(a)),t,-1)+Vector((0,0,-.112*(1-cos(a))))) for t in [i/26 for i in range(27)]] for a in [pi*j/36 for j in range(19)]],C,.005)
   surface('Rear endplate • shoulder paint',[[tuple(rearplane(0,s*x,t,-1)+Vector((0,.001,-.002))) for x in [.24+.355*i/42 for i in range(43)]] for t in [.85,.908]],R)
 if i in [2,3]:
  for s in [-1,1]:
   surface('Beam wing • upturned tip',[[tuple(rearplane(i,s*(.532+.024*sin(a)),t,1)+Vector((s*.05*(1-cos(a)),.145*(1-cos(a)),(.18 if i==2 else .119)*(1-cos(a))))) for t in [j/16 for j in range(17)]] for a in [pi*j/26 for j in range(14)]],C,.004)
def top(x,y,d):return rearplane(1,x,.5+y/.245,1)+Vector((0,-d,d))
logo=text(top,'WEDULAB',0,0,.813,.123,W,font);logo.name='DRS_script'
def underside(x,y,d):return rearplane(1,-x,.552+y/.245,-1)+Vector((0,d,-d))
backlogo=text(underside,'WEDULAB',0,0,.813,.112,wingInk,font,offset=.002);backlogo.name='DRS_rear'
# The coloured tips, piping and Gurney lip all rotate with the flap.
drsParts=[main,logo,backlogo]
for s in [-1,1]:
 for start,end,a in [(.446,.455,W),(.473,.596,R)]:
  def edge(x,k):
   t=.045+(.922*k)
   return tuple(rearplane(1,s*(x-.018*(1-k)),t,-1)+Vector((0,.0014,-.0014)))
  drsParts.append(surface('DRS_tip',[[edge(start+(end-start)*j/14,k) for j in range(15)] for k in [i/19 for i in range(20)]],a))
drsParts.append(surface('DRS_lip',[[tuple(rearplane(1,x,1,1)+Vector((0,.001*j,.008*j))) for x in [.595*i/64 for i in range(-64,65)]] for j in [0,1]],black,.002))
for flap in drsParts:
 pivot=Vector((0,2.746,.91))
 for v in flap.data.vertices:v.co-=pivot
 flap.location=pivot
 flap['open_angle_deg']=-26
for s in [-1,1]:
 plate('DRS lever',[(2.435,.69),(2.47,.716),(2.553,.77),(2.604,.78),(2.599,.755),(2.554,.739),(2.485,.683)],s,.014,.006,C)
 spin('DRS clevis',(s*.01,2.567,.757),(s*.025,2.567,.757),.009,M)
loft('Hydraulic shroud',[(2.16,0,.014,.688,.015),(2.28,0,.032,.695,.04),(2.395,0,.028,.709,.038),(2.459,0,.021,.739,.022)],C)
spin('Actuator ram',(0,2.417,.723),(0,2.567,.757),.0085,silver)
spin('DRS rocker pin',(-.026,2.567,.757),(.026,2.567,.757),.007,M)
# Rising paired tunnels with outboard kick-up. Keep the rear face
# recessed behind the exit and shadow its interior separately in game.
def roof(x,t):
 u=abs(x)/.548
 return .096+.193*t*t+.022*t*(1-u)-.036*exp(-((u-.38)/.223)**2)*t+.011*t*u**7
def outlet(x,t):
 return 1.482+(.833-.052*(abs(x)/.548)**2)*t
def ceiling(x,t):
 return (x*(.752+.248*t),outlet(x,t),roof(x,t))
surface('Venturi • arched diffuser roof',[[ceiling(.548*i/55,t) for i in range(-55,56)] for t in [i/32 for i in range(33)]],C,.016)
# A deep, faceted central spine closes the former gap around the lamp.
loft('Diffuser • crash spine',[(1.82,0,.165,.25,.119),(2.06,0,.143,.246,.141),(2.253,0,.098,.208,.134),(2.281,0,.08,.19,.117)],C,.47)
for s in [-1,1]:
 surface('Diffuser • vaulted lip',[[tuple(Vector(ceiling(s*(.078+.469*i/47),1))+Vector((0,y,z))) for i in range(48)] for y,z in [(-.018,.009),(-.002,.012),(.006,.007),(.01,-.002),(.009,-.014)]],C,.003)
 surface('Diffuser • exit radius',[[tuple(Vector(ceiling(s*(.087+.461*i/46),1))+Vector((0,.01,z))) for i in range(47)] for z in [-.009,-.013]],ceramic)
 for x,w,rise in [(.086,.014,.019),(.253,.009,.048),(.419,.01,.034),(.542,.016,.039)]:
  # Swept trailing edges keep the fins tucked up under the outer lip.
  rows=[]
  for t in [i/28 for i in range(29)]:
   y=outlet(x,t);z=roof(x,t);u=x*(.752+.248*t)
   bottom=.047+rise*t**5
   rows.append([(s*(u+dx),y-back*t**4,h) for dx,back,h in [(-.012,.105,bottom+.007),(-.004,.075,bottom),(.002,.052,bottom+.009),(.004,.013,z*.7),(.004,0,z-.003)]])
  surface('Diffuser • swept channel',rows,dim,w)
  tube([p[-1] for p in rows],.007,C,'Diffuser • fillet')
  tube(rows[-1],w*.51,C,'Diffuser • rolled edge')
 # Recessed black throat with the inner channel turning away from the camera.
 surface('Diffuser • tunnel shade',[[tuple(Vector(ceiling(s*x,t))+Vector((0,0,-roof(x,t)+z))) for x in [.084+.462*i/26 for i in range(27)]] for t,z in [(.54,.04),(.61,.126),(.685,.2),(.716,.223)]],K)
 surface('Diffuser • tunnel return',[[tuple(Vector(ceiling(s*x,t))+Vector((0,0,-.012))) for x in [.084+.458*i/26 for i in range(27)]] for t in [.61,.73,.84,.94,.99]],dim)
 for z in [.084,.135,.176]:
  surface('Diffuser • outer cascade',[[ (s*(.54+.044*t),y,z+.03*t+.055*(y-2.13)) for y in [1.949,2.168,2.24]] for t in [0,.44,.69,.89,1]],C,.005)
# Separate the gearbox and the pipe with a tucked, heat-shielded yoke.
loft('Gearbox • carbon tail',[(1.56,0,.183,.334,.124),(1.91,0,.157,.365,.133),(2.13,0,.146,.365,.114),(2.254,0,.098,.343,.077),(2.28,0,.06,.332,.046)],dim,.58)
for s in [-1,1]:
 loft('Exhaust • cooling shoulder',[(1.77,s*.149,.075,.446,.084),(1.906,s*.145,.073,.445,.079),(2.039,s*.121,.051,.445,.07),(2.084,s*.118,.038,.445,.061)],R,.55)
 loft('Exhaust • cooling exit',[(2.071,s*.118,.035,.445,.055),(2.087,s*.118,.033,.445,.054)],K,.55)
 for j in range(3):
  box((s*.118,2.088,.425+.018*j),(.052,.004,.002),ceramic,.0006,'Exhaust • cooling vane')
# Heat-stained titanium outlet with a rolled wall and a closed, recessed bore.
def pipe(y,r):return [(r*cos(j*tau/64),y,.506+.034*(y-2.09)+r*sin(j*tau/64)) for j in range(64)]
grid('Exhaust • shroud',[pipe(y,r) for y,r in [(1.884,.087),(2.027,.112),(2.128,.109),(2.156,.102),(2.159,.097),(2.141,.085)]],C,False)
for a,u,v,r in [(Ti,1.903,2.121,.079),(bronze,2.121,2.176,.079),(violet,2.176,2.24,.079),(Ti,2.24,2.382,.078)]:
 grid('Exhaust sleeve',[pipe(u,r),pipe(v,r)],a,False)
grid('Rolled exhaust lip',[pipe(2.369,.078),pipe(2.382,.079),pipe(2.385,.077),pipe(2.385,.073),pipe(2.382,.071),pipe(2.354,.07)],M,False)
grid('Pipe bore',[pipe(2.377,.071),pipe(2.315,.069),pipe(2.22,.066)],dim,False)
spin('Exhaust throat',(0,2.256,.512),(0,2.26,.512),.069,K,64)
for y,r,a in [(2.167,.079,bronze),(2.232,.079,violet),(2.336,.078,bronze),(2.349,.078,Ti),(2.36,.07,ceramic)]:tube(pipe(y,r),.0016,a,'Exhaust • weld',True)
# Recess the lamp face in a bevelled surround, with a team colour ID.
box((0,2.271,.185),(.157,.055,.221),C,.021,'Rain light • nacelle')
box((0,2.293,.185),(.118,.026,.182),black,.012,'Rain light • lens seal')
box((0,2.302,.185),(.096,.011,.16),K,.005,'Rain light • backplate')
for i,a in enumerate([volt,black,volt]):
 box((.031*(i-1),2.3,.283),(.031,.004,.011),a,.001,'Rain light • ID strip')
for s in [-1,1]:
 for z in [.107,.264]:bolt((s*.065,2.299,z),(0,1,0),.004)
for i in range(3):
 for j in range(6):spin('Rain light • lens',(.03*(i-1),2.306,.12+j*.026),(.03*(i-1),2.309,.12+j*.026),.0095,glow)
# Service panels, pitot, fasteners and FOM camera.
for s in [-1,1]:
 for y in [-.908,-1.413]:
  bolt(nt(s*.128,y+.025),(.06*s,0,1),.0047)
 for y in [-2.24,-2.015]:
  bolt(nt(s*.087,y),(.07*s,-.21,1),.0032)
 ef=side(engine,0,s)
 for y in [.794,1.129,1.426]:
  p=ef(s*y,.62)
  bolt(p,(s,0,.38),.0047)
 seam([ef(s*.808,z,.0006) for z in [.612+.007*i for i in range(31)]])
 spin('T-Cam barrel',(s*.106,.491,.941),(s*.106,.46,.941),.016,C)
 spin('Camera • front element',(s*.106,.458,.941),(s*.106,.461,.941),.011,visor)
 spin('Camera • aperture',(s*.106,.456,.941),(s*.106,.46,.941),.006,B)
 box((s*.148,.51,.943),(.01,.061,.018),Y,.004,'T-Cam ID')
p=nt(0,-1.018)+Vector((0,.009,.159))
spin('Pitot',p-Vector((0,.067,0)),p+Vector((0,.009,0)),.0035,Al)
spin('Pitot • port',p-Vector((0,.068,0)),p-Vector((0,.066,0)),.002,K)
# Separate resting shape for the sidewall; contact patch follows road in game.
b.ops.object.select_all(action='DESELECT')
for o in b.context.scene.objects:
 if o.type=='CURVE':o.select_set(True);b.context.view_layer.objects.active=o
b.ops.object.convert(target='MESH')
b.ops.object.select_all(action='DESELECT')
b.ops.export_scene.gltf(filepath=os.path.abspath('vq07.glb'),export_apply=True,export_texcoords=False)
for obj in drivers:obj.hide_set(True);obj.hide_render=True
# Studio lighting and procedural microstructure for Cycles
scene=b.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=int(os.getenv('SAMPLES','20'));scene.cycles.use_denoising=True;scene.cycles.max_bounces=5;scene.cycles.sample_clamp_indirect=4
scene.render.resolution_x=2000;scene.render.resolution_y=900;scene.render.resolution_percentage=int(os.getenv('SCALE','100'))
scene.world=b.data.worlds.new('Softbox');scene.world.color=(.257,.276,.329)
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
def micro(a,scale,strength,dist):
 nodes=a.node_tree.nodes;link=a.node_tree.links.new
 noise=nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=scale;noise.inputs['Detail'].default_value=3
 coord=nodes.new('ShaderNodeTexCoord');link(coord.outputs['Object'],noise.inputs[0])
 bump=nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=strength;bump.inputs['Distance'].default_value=dist
 link(noise.outputs[0],bump.inputs['Height']);bs=nodes.get('Principled BSDF');link(bump.outputs[0],bs.inputs['Normal'])
 coord.location=(-980,220);noise.location=(-780,220);bump.location=(-510,240)
# Packed microstructure shared by Blender and WebGL. Blender adds local AO.
def composite(m,name,scale,amplitude,strength,aniso,occ):
 nodes=m.node_tree.nodes;link=m.node_tree.links.new;principled=bsdf(m)
 def node(t,x,y):
  n=nodes.new('ShaderNode'+t);n.location=(x,y);return n
 coord=node('TexCoord',-1470,110);size=node('VectorMath',-1270,110);size.operation='SCALE';size.inputs['Scale'].default_value=scale;link(coord.outputs['Object'],size.inputs[0])
 tex=node('TexImage',-1050,135);tex.image=b.data.images.load(os.path.abspath('assets/'+name+'.jpg'),check_existing=True);tex.image.colorspace_settings.name='Non-Color'
 if not tex.image.packed_file:tex.image.pack()
 tex.projection='BOX';tex.projection_blend=.29
 link(size.outputs[0],tex.inputs[0]);split=node('SeparateColor',-730,35);link(tex.outputs['Color'],split.inputs[0])
 bump=node('Bump',-296,-183);bump.inputs['Strength'].default_value=strength;bump.inputs['Distance'].default_value=amplitude
 link(split.outputs[0],bump.inputs['Height']);link(bump.outputs[0],principled.inputs['Normal'])
 link(split.outputs[1],principled.inputs['Roughness'])
 ao=node('AmbientOcclusion',-754,419);ao.inputs['Distance'].default_value=.083;ao.samples=4
 atten=node('Math',-534,414);atten.operation='MULTIPLY_ADD';atten.inputs[1].default_value=occ;atten.inputs[2].default_value=1-occ
 link(ao.outputs['AO'],atten.inputs[0]);base=node('VectorMath',-490,125);base.operation='SCALE';base.inputs[0].default_value=m.diffuse_color[:3];link(split.outputs[2],base.inputs['Scale'])
 mix=node('VectorMath',-251,330);mix.operation='SCALE';link(base.outputs[0],mix.inputs[0]);link(atten.outputs[0],mix.inputs['Scale']);link(mix.outputs[0],principled.inputs['Base Color'])
 if 'Anisotropic IOR Level' in principled.inputs:
  principled.inputs['Anisotropic IOR Level'].default_value=aniso
  if aniso:
   tangent=node('Tangent',-444,-448);tangent.direction_type='RADIAL';tangent.axis='X' if name=='rubber_2k' else 'Z';link(tangent.outputs[0],principled.inputs['Tangent'])
for a in [R,red]:composite(a,'paint_4k',1.22,.000056,.28,0,.34)
for a in [C,black,dim]:composite(a,'twill_2k',3.79,.000074,.27,.28,.42)
for a in [T,rubber]:composite(a,'rubber_2k',1.58,.00046,.51,.11,.28)
for a in [M,Al,Ti,bronze,violet]:composite(a,'brush_2k',4,.000109,.27,.43,.21)
for a in [trim,suede]:
 micro(a,945,.69,.00026);bsdf(a).inputs['Sheen Weight'].default_value=.32
bsdf(glow).inputs['Emission Color'].default_value=(1,.013,.001,1);bsdf(glow).inputs['Emission Strength'].default_value=.62
# Loaded slick at rest. Game GLB keeps round geometry for shader deflection.
for part in b.context.scene.objects:
 if part.parent and part.type=='MESH' and part.name.startswith(('KELVIXA','Mould line','Sidewall')):
  for v in part.data.vertices:
   load=max(0,min(1,(-v.co.z-.267)/.083))
   v.co.x*=1+.019*load**2
   v.co.z=max(v.co.z,-.351)
# Move suspension and chassis down together by the static compression.
for part in b.context.scene.objects:
 if part.parent is None:part.location.z-=.009
studio=b.data.collections.new('Studio • F12');scene.collection.children.link(studio)
def studio_obj(o):
 for c in o.users_collection:c.objects.unlink(o)
 studio.objects.link(o);return o
def aim(o,p,target=(0,0,.39)):
 o.location=p;o.rotation_euler=(Vector(target)-Vector(p)).to_track_quat('-Z','Y').to_euler()
def area(p,w,h,power,col):
 l=b.data.lights.new('Stripbox','AREA');l.shape='RECTANGLE';l.size=w;l.size_y=h;l.energy=power;l.color=col
 o=b.data.objects.new('Softbox',l);studio.objects.link(o);aim(o,p)
# Broad overhead diffusion, vertical edge strips and warm front fill
area((2.8,-2.4,4.45),5.9,3.15,372,(.985,.972,1))
area((-2.9,1.49,3.7),5.28,.73,272,(.71,.82,1))
area((4.74,2.92,1.44),4.72,.82,111,(1,.878,.754))
area((-.45,-5,1.44),3.7,1.3,112,(.89,.94,1))
area((-1.1,-.31,5.2),2,4.82,117,(.81,.89,1))
area((.5,5.37,1.31),3.6,1.12,88,(.81,.876,1))
ground=mat('Graphite','0a0b0e',.036,.575);micro(ground,74,.18,.00062)
studio_obj(box((0,0,-.063),(1500,1500,.125),ground,0,'Ground'))
cam=b.data.cameras.new('VQ-07 • studio');o=b.data.objects.new('Front three-quarter',cam);studio.objects.link(o);scene.camera=o;cam.lens=80
aim(o,(9.58,-8.38,2.201),(0,-.327,.438))
cam.dof.use_dof=True;cam.dof.aperture_fstop=15;cam.dof.focus_distance=12.23
studio.hide_select=True;studio.hide_viewport=True
# DRS rig for inspection. The neutral game mesh was exported above.
drs=b.data.objects.new('DRS • open angle',None);scene.collection.objects.link(drs)
drs.location=(0,2.746,.91);drs.empty_display_size=.135;drs['angle']=0.
drs.id_properties_ui('angle').update(min=0.,max=26.,description='Inspection opening in degrees')
for f in drsParts:
 f.parent=drs;f.location=(0,0,0)
drv=drs.driver_add('rotation_euler',0).driver
var=drv.variables.new();var.name='angle';var.type='SINGLE_PROP';var.targets[0].id=drs;var.targets[0].data_path='["angle"]';drv.expression='-angle*0.01745329252'
for area in b.context.screen.areas:
 if area.type=='VIEW_3D':
  view=area.spaces.active
  view.shading.color_type='MATERIAL'
  view.shading.show_cavity=True
  view.overlay.show_overlays=False;view.shading.light='STUDIO'
  view.region_3d.view_location=(0,0,.41)
  view.region_3d.view_distance=6.3
  view.region_3d.view_rotation=Vector((-5,4,-2)).to_track_quat('-Z','Y')
  view.region_3d.view_perspective='PERSP'
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('vq07.blend'))
scene.render.filepath=os.path.abspath('studio.png');b.ops.render.render(write_still=True)
if os.getenv('EXTRA'):
 scene.render.resolution_percentage=100;scene.render.resolution_x=1800;scene.render.resolution_y=1000;scene.cycles.samples=int(os.getenv('DETAIL_SAMPLES','19'))
 for name,p,t,lens in [('rear',(-6.73,9.79,1.83),(0,.41,.414),79),('detail',(3.31,-2.75,1.43),(.386,.07,.438),82),('wing',(2.086,-4.69,1.083),(0,-2.202,.271),50),('cockpit',(-.47,.566,1.723),(0,-.127,.476),58),('wheel',(2.764,-2.604,.651),(.828,-1.764,.359),55),('low',(6.57,-9.65,.748),(0,-.36,.391),78)]:
  cam.lens=lens;aim(o,p,t);cam.dof.focus_distance=(Vector(p)-Vector(t)).length-.075;cam.dof.aperture_fstop=17 if lens<70 else 11
  scene.render.filepath=os.path.abspath(name+'.png');b.ops.render.render(write_still=True)

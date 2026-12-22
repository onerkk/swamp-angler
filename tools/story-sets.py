"""Blender 4.3. Rebuild the boathouse, quay braces and sluice machinery.
blender -b -t 2 -P tools/story-sets.py
Coordinates below are game metres, +Y up. Textures are assigned at runtime.
"""
import bpy, math, random, bmesh
from mathutils import Vector, Matrix
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'models'/'story'
out.mkdir(exist_ok=True)
R=random.Random(39383)
mats={}
def mat(name,rgb,metal=0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*rgb,1)
    m.roughness=.52 if metal else .83
    m.metallic=metal
    mats[name]=m
mat('Cedar',(.63,.53,.39))
mat('Pitch',(.19,.15,.12))
mat('Slate',(.23,.27,.27),.32)
mat('Tin',(.16,.19,.17),.56)
mat('Bronze',(.36,.192,.079),.45)
mat('Braid',(.38,.256,.117))
mat('WarmGlass',(1,.51,.12))
mat('Enamel',(.22,.065,.031),.25)
mat('Jet',(.042,.04,.046))
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def v(p):
    return Vector((p[0],-p[2],p[1]))
def begin():
    global bm,tags
    bm=bmesh.new()
    tags=[]
def solid(m,p,d,q=None,n=0,bevel=0):
    g=bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=False,segments=n,radius1=1,radius2=1,depth=2)['verts'] if n else bmesh.ops.create_cube(bm,size=2)['verts']
    tf=Matrix.Translation(v(p)) @ (q or Matrix.Identity(4)) @ Matrix.Diagonal((d[0]/2,d[2]/2,d[1]/2,1))
    bmesh.ops.transform(bm,matrix=tf,verts=g)
    edges={e for x in g for e in x.link_edges}
    if bevel:
        res=bmesh.ops.bevel(bm,geom=list(edges),offset=bevel,segments=1,affect='EDGES',clamp_overlap=True)
        g=[x for x in g if x.is_valid]+list(res['verts'])
    if m not in tags: tags.append(m)
    for x in g:
        for f in x.link_faces: f.material_index=tags.index(m)
def strut(m,a,b,d,n=8):
    ab=v(b)-v(a)
    q=Vector((0,0,1)).rotation_difference(ab.normalized()).to_matrix().to_4x4()
    solid(m,[(x+y)/2 for x,y in zip(a,b)],(d,ab.length,d),q,n)
def cord(m,p,d,n=6):
    for a,b in zip(p,p[1:]):strut(m,a,b,d,n)
def ring(m,x,y,z,r,d,normal=1):
    points=[]
    for j in range(25):
        h=j*math.pi/12
        a,b=r*math.sin(h),r*math.cos(h)
        points.append((x+a,y,z+b) if normal==1 else (x+a,y+b,z))
    cord(m,points,d)
def finish(name):
    bm.normal_update()
    uv=bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        n=f.normal
        axes=[(0,1),(0,2),(1,2)][max(range(3),key=lambda i:abs(n[2-i]))]
        for l in f.loops:l[uv].uv=[l.vert.co[i]*.56 for i in axes]
    mesh=bpy.data.meshes.new(name)
    bm.to_mesh(mesh);bm.free()
    obj=bpy.data.objects.new(name,mesh)
    for m in tags: mesh.materials.append(mats[m])
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),use_selection=True,export_format='GLB',export_yup=True,export_animations=False,export_cameras=False,export_lights=False)
    print(name,len(mesh.vertices),len(mesh.polygons))
    obj.select_set(False)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
# A salt-weathered timber boathouse on stone feet, front gable towards the lake.
begin()
for i in range(28):
    solid('Cedar',(0,.78,-.91+.194*i),(5.68,.112,.19),bevel=.007)
for x in [-2.6,-1.29,0,1.29,2.6]:
    solid('Pitch',(x,.62,1.7),(.15,.22,5.55))
    for z in [-.82,1.5,4.25]:solid('Pitch',(x,-.05,z),(.23,1.65,.23),n=9)
for side in [-1,1]:
    for z in [-.89,.02,2.13,4.19]:
        solid('Pitch',(2.38*side,2.04,z),(.158,2.52,.158),bevel=.009)
    for i in range(24):
        solid('Cedar',(side*2.346,2,.12+i*.173),(.084,2.35,.167))
    for z in [-1.12,.06,1.1,2.1,3.14,4.34]:
        strut('Pitch',(side*2.84,3.06,z),(0,4.43,z),.15,0)
    for i in range(19):
        x=(i+.5)*.149
        solid('Slate' if i%3 else 'Tin',(side*x,4.54-x*.489,1.57),(.18,.096,5.94+R.uniform(-.05,.05)),Matrix.Rotation(-side*.455,4,'Y'))
        solid('Tin',(side*(x-.079),4.63-x*.489,1.57),(.025,.05,5.96))
    for z in [-.93,.01]:
        strut('Pitch',(side*2.36,2.51,z),(side*1.62,3.18,z),.116,0)
    solid('Pitch',(2.46*side,3.14,1.65),(.147,.165,5.93))
    solid('Tin',(2.87*side,3.1,1.67),(.115,.11,5.95))
    # framed side windows and protective slats
    for z in [.98,2.92]:
        solid('WarmGlass',(side*2.4,2.24,z),(.022,.9,1.32))
        for i in range(-3,4):solid('Pitch',(side*2.43,2.24,z+i*.22),(.048,.95,.04))
        for i in [-1,0,1]:solid('Cedar',(side*2.43,2.24+i*.45,z),(.061,.052,1.38))
for z in [.04,4.19]:
    for i in range(-13,14):
        h=3.51-abs(i)*.085
        solid('Cedar' if R.random()>.17 else 'Pitch',(i*.172,.82+h/2,z),(.166,h,.082))
for z in [-1.14,-.05,4.31]:
    solid('Pitch',(0,3.18,z),(4.98,.161,.184))
    strut('Pitch',(0,3.18,z),(0,4.45,z),.14,0)
for x in [-1.46,1.46,0]:
    y=2.18 if x else 1.89
    solid('Pitch',(x,y,-.045),(1.2,1.43 if x else 2.13,.09),bevel=.02)
    solid('WarmGlass',(x,2.22,-.102),(1.05 if x else .87,1.04,.023))
    for j in [-2,-1,0,1,2]:solid('Cedar',(x+j*(.264 if x else .22),2.22,-.129),(.047,1.09,.054))
    for j in [-1,0,1]:solid('Cedar',(x,2.22+j*.52,-.127),(1.12,.052,.054))
    solid('Pitch',(x,1.65,-.135),(1.28,.09,.165))
    if x:
        for i in range(6):solid('Pitch',(x,1.79+i*.17,-.172),(1.05,.055,.034))
solid('Bronze',(.411,1.56,-.15),(.065,.09,.065),n=10)
solid('Tin',(1.6,4.16,2),(.293,2.19,.293),n=12)
solid('Pitch',(1.6,5.28,2),(.44,.134,.44),n=12)
for i in range(6):
    x=-2.35+i*.94
    h=2.89-.3*math.sin(i*math.pi/5)
    if i: strut('Jet',(x-.94,last,-.974),(x,h,-.974),.014,5)
    last=h
    solid('WarmGlass',(x,h-.1,-.974),(.088,.144,.088),n=9)
    solid('Tin',(x,h-.014,-.974),(.17,.027,.17),n=9)
# lifering and coiled ropes
ring('Enamel',-1.73,1.28,-.82,.311,.095,2)
for j in range(3):ring('Braid',1.83,.88+j*.038,-.33,.292+j*.021,.04)
finish('inlet')
# Quay framing: knee braces, salt-rusted fittings, hawser above the splash line.
begin()
for s in [-1,1]:
    for z in [-3.1,-.4,2.3,5.0]:
        x=s*1.18
        for y in [.59,.94]:solid('Tin',(x,y,z),(.243,.059,.243),n=12)
        solid('Cedar',(x,1.007,z),(.211,.022,.211),n=12)
        for i in range(3):ring('Braid',x,.863+i*.03,z,.12,.033)
        strut('Pitch',(x,.07,z),(.57*s,.688,z),.135,0)
        for dz in [-1,1]:
            if -3.2<z+dz<5.3:strut('Pitch',(x,.1,z),(x,.68,z+dz*.91),.141,0)
    for z in [-3.1,-.4,2.3]:
        cord('Braid',[(s*1.26,.887-.205*math.sin(i*math.pi/16),z+2.7*i/16) for i in range(17)],.032)
    for i in range(46):solid('Tin',(s*.963,.833,-3.2+i*.205),(.026,.008,.026),n=6)
for z in [-3.1,-.4,2.3,5.]:
    solid('Cedar',(0,.61,z),(2.568,.188,.161),bevel=.012)
    for x in [-1,-.53,.53,1]:strut('Bronze',(x,.61,z-.08),(x,.61,z-.117),.061)
finish('quay')
# Paired vertical sluice hoists, chain falls, service ladders and hooded work lamps.
begin()
for s in [-1,1]:
    x=4.31*s
    for dx in [-.68,.68]:
        for z in [-.68,1.33]:
            solid('Tin',(x+dx,4.74,z),(.125,2.43,.16),bevel=.015)
            solid('Bronze',(x+dx,3.72,z),(.24,.22,.28))
        strut('Tin',(x+dx,3.69,-.68),(x+dx,5.82,1.33),.077,0)
        strut('Tin',(x+dx,5.83,-.68),(x+dx,3.69,1.33),.077,0)
    solid('Slate',(x,5.96,.27),(1.79,.24,2.51),bevel=.039)
    for i in range(4):solid('Bronze',(x,5.21,.19+i*.18),(.58,.58,.15),Matrix.Rotation(math.pi/2,4,'X'),12)
    for j in [-1,1]:
        strut('Jet',(x+j*.19,5.23,1.36),(x+j*.21,.03,2),.045,6)
        solid('Tin',(s*5.88+j*.29,2.5,1.98),(.058,4.2,.063))
    for y in range(13):solid('Bronze',(s*5.88,.53+.323*y,1.99),(.58,.038,.09))
    solid('WarmGlass',(x,5.63,1.46),(.38,.15,.18),bevel=.021)
    solid('Tin',(x,5.74,1.47),(.53,.093,.297))
    cord('Jet',[(x+s*(.5+5*i/22),5.84-1.16*math.sin(math.pi*i/22),.93) for i in range(23)],.043)
    solid('Tin',(s*9.81,4.7,.93),(.11,2.45,.13))
    for i in range(16):solid('Enamel' if i%2 else 'Cedar',(s*3.88, .17+.186*i,1.648),(.171,.182,.091))
finish('hoist')

"""主角（第三人稱）：微軟 Rocketbox 人物庫 Male_Adult_05（MIT 授權）＋人物庫的真人動作捕捉。
用法：python3 tools/angler/build.py <Microsoft-Rocketbox 資料夾> <輸出.glb> [預覽資料夾]
需要 pip 的 bpy（Blender）。做的事：
  1. 表情骨頭只留五根（下巴、兩片上眼皮、兩顆眼球），其餘併進頭部；這五根不帶動作，由遊戲驅動說話、眨眼和視線。
  2. 動作只取旋轉與骨盆高低，前進量去掉（遊戲自己移動），每秒 15 格。
  3. 頭上戴遊戲原有的漁夫帽；身體與臉的貼圖縮到 1024，粗糙度由高光圖換算。"""
import bpy,sys,os,math
from mathutils import Matrix,Vector,Quaternion
import numpy as np
RB,OUT=sys.argv[1],sys.argv[2];PRE=sys.argv[3] if len(sys.argv)>3 else ''
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
AV=RB+'/Assets/Avatars/Adults/Male_Adult_05/';AN=RB+'/Assets/Animations/all_animations_max_motextr_'
CLIPS=dict(idle='static/m_idle_neutral_01',look='static/m_idle_look_around_01',walk='xy/m_walk_fast_01',run='xy/m_run_neutral_01',sit='static/m_sit_chair_idle_neutral_01',cheer='static/m_cheer_01')
LIMIT=dict(sit=(0,150),cheer=(0,75))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=AV+'Export/Male_Adult_05.fbx')
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE');body=next(o for o in bpy.data.objects if o.type=='MESH')
for o in list(bpy.data.objects):
    if o.type=='EMPTY':bpy.data.objects.remove(o)
arm.animation_data_clear()
# ---- 表情骨頭併進頭部
FACE=['REye','LEye','MJaw','MBottomLip','MTongue','LMouthBottom','RMouthBottom','RMasseter','LMasseter','MUpperLip','RCaninus','LCaninus','REyeBlinkBottom','LEyeBlinkBottom','RUpperlip','LUpperlip','RMouthCorner','LMouthCorner','RCheek','LCheek','REyeBlinkTop','LEyeBlinkTop','RInnerEyebrow','LInnerEyebrow','MMiddleEyebrow','ROuterEyebrow','LOuterEyebrow','MNose']
KEEP={'MJaw','REyeBlinkTop','LEyeBlinkTop','REye','LEye'};JAW={'MBottomLip','MTongue','LMouthBottom','RMouthBottom'}   # 下唇、舌頭、嘴角下緣跟著下巴走
names={'Bip01 '+n for n in FACE if n not in KEEP}
def put_to(obj,src,dst):
    g=obj.vertex_groups.get(dst) or obj.vertex_groups.new(name=dst)
    ids={v.index for v in obj.vertex_groups if v.name in src}
    for v in obj.data.vertices:
        w=sum(e.weight for e in v.groups if e.group in ids)
        if w>0:g.add([v.index],w,'ADD')
    for v in [v for v in obj.vertex_groups if v.name in src]:obj.vertex_groups.remove(v)
put_to(body,{'Bip01 '+n for n in JAW},'Bip01 MJaw');put_to(body,{n for n in names if n[6:] not in JAW},'Bip01 Head')
bpy.context.view_layer.objects.active=arm;arm.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for n in names:
    b=arm.data.edit_bones.get(n)
    if b:arm.data.edit_bones.remove(b)
bpy.ops.object.mode_set(mode='OBJECT')
print('骨頭',len(arm.data.bones))
# ---- 動作
fps=15;keep={b.name for b in arm.data.bones if b.name[6:] not in KEEP}
def bags(act):
    for lay in act.layers:
        for st in lay.strips:
            for cb in st.channelbags:yield cb
clips={}
for name,f in CLIPS.items():
    before=set(bpy.data.objects);old=set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=AN+f+'.max.fbx')
    new=[o for o in bpy.data.objects if o not in before];src=next(o for o in new if o.type=='ARMATURE')
    act=src.animation_data.action;a,b=act.frame_range;n=max(2,int(round((b-a)/30*fps)))
    rows=[]
    for k in range(n+1):
        fr=a+(b-a)*k/n;bpy.context.scene.frame_set(int(fr),subframe=fr-int(fr))
        row={}
        # 兩邊的靜止姿勢不同，不能直接抄關節角度：比對每根骨頭在空間裡的實際朝向，再換算回主角自己的關節
        W=src.matrix_world.to_quaternion();Q={pb.name:W@pb.matrix.to_quaternion() for pb in src.pose.bones if pb.name in keep}
        A=arm.matrix_world.to_quaternion().inverted()
        for n0,q in Q.items():
            b0=arm.data.bones[n0];pa=b0.parent
            q=A@q;rest0=b0.matrix_local.to_quaternion()
            if pa and pa.name in Q:q=(A@Q[pa.name]).inverted()@q;rest0=pa.matrix_local.to_quaternion().inverted()@rest0
            row[n0]=[rest0.inverted()@q,Vector()]
        pel=src.pose.bones['Bip01 Pelvis'];row['Bip01 Pelvis'][1]=src.matrix_world@pel.head
        rows.append(row)
    if name in LIMIT:rows=rows[LIMIT[name][0]:LIMIT[name][1]]
    clips[name]=(rows,(b-a)/30);
    print(name,'秒',round((b-a)/30,2),'格',len(rows))
    for o in new:bpy.data.objects.remove(o)
    for x in set(bpy.data.actions)-old:bpy.data.actions.remove(x)
MAIN=[b.name for b in arm.data.bones if b.name in keep]
for pb in arm.pose.bones:pb.rotation_mode='QUATERNION'
arm.animation_data_create()
for name,(rows,sec) in clips.items():
    act=bpy.data.actions.new(name);act.use_fake_user=True;arm.animation_data.action=act
    last=len(rows)-1
    prev={}
    for k,row in enumerate(rows):
        # 收尾三分之一秒混回第一格，循環時不跳
        t=max(0,(k-(last-5))/5) if name in('idle','look','sit') else 0
        for n0 in MAIN:
            if n0 not in row:continue
            q,l=row[n0]
            if t:q=q.slerp(rows[0][n0][0],t)
            if n0 in prev and prev[n0].dot(q)<0:q=-q
            prev[n0]=q;pb=arm.pose.bones[n0];pb.rotation_quaternion=q
            pb.keyframe_insert('rotation_quaternion',frame=k*2,group=n0)
        # 骨盆：保留上下與左右晃動，去掉整段位移
        p=rows[k]['Bip01 Pelvis'][1].copy();s=rows[0]['Bip01 Pelvis'][1];e=rows[last]['Bip01 Pelvis'][1]
        d=(e-s)*(k/last);p.x-=d.x+s.x;p.y-=d.y+s.y                      # 世界座標（公尺）：只留晃動和高低
        rest=arm.matrix_world@arm.data.bones['Bip01 Pelvis'].head_local;p.x+=rest.x;p.y+=rest.y
        pb0=arm.data.bones['Bip01 Pelvis'];p=pb0.matrix_local.inverted()@(arm.matrix_world.inverted()@p)
        pb=arm.pose.bones['Bip01 Pelvis'];pb.location=p;pb.keyframe_insert('location',frame=k*2,group='Bip01 Pelvis')
bpy.context.scene.render.fps=30
# ---- 材質
os.makedirs('/tmp/angler',exist_ok=True)
from PIL import Image
def tex(n,size,mode='color'):
    im=Image.open(AV+'Textures/m009_'+n+'.tga')
    if mode=='rough':
        s=np.asarray(im.convert('L').resize((size,size),Image.LANCZOS)).astype(np.float32)/255
        r=np.clip(.92-s*.75,.28,.95);o=np.zeros((size,size,3),np.uint8);o[...,0]=255;o[...,1]=(r*255).astype(np.uint8);im=Image.fromarray(o)
    else:im=im.convert('RGBA' if n.startswith('opacity') else 'RGB').resize((size,size),Image.LANCZOS)
    p='/tmp/angler/%s_%s.png'%(n,mode);im.save(p);i=bpy.data.images.load(p)
    if mode!='color':i.colorspace_settings.name='Non-Color'
    return i
for m in body.data.materials:
    kind=m.name.split('_')[-1];m.use_nodes=True;nt=m.node_tree;nt.nodes.clear()
    out=nt.nodes.new('ShaderNodeOutputMaterial');bs=nt.nodes.new('ShaderNodeBsdfPrincipled');nt.links.new(bs.outputs[0],out.inputs[0])
    c=nt.nodes.new('ShaderNodeTexImage');c.image=tex(kind+'_color',1024 if kind in('body','head') else 512);nt.links.new(c.outputs[0],bs.inputs['Base Color'])
    if kind=='opacity':
        nt.links.new(c.outputs[1],bs.inputs['Alpha']);bs.inputs['Roughness'].default_value=.7;continue
    r=nt.nodes.new('ShaderNodeTexImage');r.image=tex(kind+'_specular',512,'rough');sp=nt.nodes.new('ShaderNodeSeparateColor');nt.links.new(r.outputs[0],sp.inputs[0]);nt.links.new(sp.outputs[1],bs.inputs['Roughness'])
    nn=nt.nodes.new('ShaderNodeTexImage');nn.image=tex(kind+'_normal',1024 if kind in('body','head') else 512,'normal');nm=nt.nodes.new('ShaderNodeNormalMap');nt.links.new(nn.outputs[0],nm.inputs[1]);nt.links.new(nm.outputs[0],bs.inputs['Normal'])
# ---- 背包與肩帶：貼圖直接取自主角身上的布料與皮革，和身體同一張圖、同一次繪製
import bmesh
UVN=body.data.uv_layers.active.name
from mathutils.bvhtree import BVHTree
arm.data.pose_position='REST';bpy.context.view_layer.update()
def region(x0,y0,x1,y1):return(x0/1024,1-y1/1024,x1/1024,1-y0/1024)
GREEN,BROWN,TAN,METAL,SOLE=region(70,520,225,740),region(20,150,118,370),region(420,60,600,230),region(6,780,40,812),region(262,770,300,850)
inv=body.matrix_world.inverted()
dg=bpy.context.evaluated_depsgraph_get();bv=BVHTree.FromObject(body,dg)
def near(p):
    q,n,_,_=bv.find_nearest(inv@Vector(p));return body.matrix_world@q,(body.matrix_world.to_3x3()@n).normalized()
gear=[]
def solid(name,verts_faces,reg,bone,scale=1.0,bevel=.02,sub=2,shape=None,mat=0):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1)
    c,sz=verts_faces
    for v in bm.verts:v.co=Vector((v.co.x*sz[0],v.co.y*sz[1],v.co.z*sz[2]))
    if bevel:bmesh.ops.bevel(bm,geom=list(bm.edges),offset=bevel,segments=2,profile=.6,affect='EDGES')
    if sub:bmesh.ops.subdivide_edges(bm,edges=list(bm.edges),cuts=sub,use_grid_fill=True)
    for v in bm.verts:
        if shape:v.co=shape(v.co.copy(),sz)
        v.co+=Vector(c)
    bm.normal_update();uv=bm.loops.layers.uv.new(UVN);xs=[v.co for v in bm.verts];lo=Vector((min(p.x for p in xs),min(p.y for p in xs),min(p.z for p in xs)));hi=Vector((max(p.x for p in xs),max(p.y for p in xs),max(p.z for p in xs)));d=hi-lo
    for f in bm.faces:
        f.smooth=True;n=f.normal
        for l in f.loops:
            p=l.vert.co-lo
            if abs(n.y)>=max(abs(n.x),abs(n.z)):u,w=p.x/d.x,p.z/d.z
            elif abs(n.x)>=abs(n.z):u,w=.05+.4*p.y/max(d.y,.01),p.z/d.z
            else:u,w=p.x/d.x,.05+.4*p.y/max(d.y,.01)
            l[uv].uv=(reg[0]+(reg[2]-reg[0])*u,reg[1]+(reg[3]-reg[1])*w)
    add(name,bm,bone)
def add(name,bm,bone):
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);me.materials.append(next(m for m in body.data.materials if m.name.endswith('body')))
    if bone:o.vertex_groups.new(name=bone).add(range(len(me.vertices)),1,'REPLACE')
    else:
        kd=body.data.vertices;names_={g.index:g.name for g in body.vertex_groups};from mathutils.kdtree import KDTree
        t=KDTree(len(kd));[t.insert(body.matrix_world@v.co,v.index) for v in kd];t.balance()
        for v in me.vertices:
            for g in kd[t.find(v.co)[1]].groups:
                nm=names_[g.group];(o.vertex_groups.get(nm) or o.vertex_groups.new(name=nm)).add([v.index],g.weight,'REPLACE')
    gear.append(o)
back=near((0,.3,1.28))[0].y
def sack(p,s):
    k=p.z/s[2];p.x*=1+.10*math.cos(k*2.6)-.07*max(0,k);p.y+=(.018*math.cos(p.x/s[0]*3)*(1 if p.y>0 else 0))*math.cos(k*2.4)+.006*math.sin(p.x*60+p.z*38);p.x+=.004*math.sin(p.z*55+p.y*40);return p
S2='Bip01 Spine2'
solid('bag',((0,back+.085,1.235),(.29,.15,.37)),GREEN,S2,bevel=.035,sub=3,shape=sack)
solid('pocket',((0,back+.178,1.150),(.215,.055,.17)),GREEN,S2,bevel=.02,sub=3,shape=sack)
def lid(p,s):
    u=p.y/s[1];p.z-=max(0,u+.05)**2*.18;p.x*=1.0+.03*math.sin(u*3);return p
solid('lid',((0,back+.105,1.430),(.302,.205,.032)),BROWN,S2,bevel=.012,sub=4,shape=lid)
solid('flap',((0,back+.206,1.215),(.222,.012,.062)),BROWN,S2,bevel=.005,sub=2,shape=lambda p,s:p)
for x in(-.075,.075):
    solid('strap%g'%x,((x,back+.184,1.31),(.026,.008,.20)),SOLE,S2,bevel=.002,sub=1)
    solid('buckle%g'%x,((x,back+.190,1.262),(.034,.007,.026)),METAL,S2,bevel=.003,sub=0)
    solid('rollstrap%g'%x,((x*1.35,back+.080,1.000),(.022,.112,.112)),SOLE,S2,bevel=.045,sub=1)
def roll(name,c,r,half,reg):
    bm=bmesh.new();uv=bm.loops.layers.uv.new(UVN);N=22;rows=[]
    for i in range(9):
        t=i/8*2-1;k=r*(1-.10*abs(t)**6)*(1+.03*math.sin(i*2.3));rows.append([bm.verts.new((c[0]+t*half,c[1]+math.cos(a*2*math.pi/N)*k*(1+.02*math.sin(a*1.7+i)),c[2]+math.sin(a*2*math.pi/N)*k)) for a in range(N)])
    for i in range(8):
        for a in range(N):
            f=bm.faces.new((rows[i][a],rows[i+1][a],rows[i+1][(a+1)%N],rows[i][(a+1)%N]));f.smooth=True
            for l,(uu,vv) in zip(f.loops,((i,a),(i+1,a),(i+1,a+1),(i,a+1))):l[uv].uv=(reg[0]+(reg[2]-reg[0])*uu/8,reg[1]+(reg[3]-reg[1])*abs(((vv/N)*2)%2-1))
    for i,e in((0,-1),(8,1)):
        ring=rows[i]
        for k,q in((.62,.2),(.25,.5)):
            nxt=[bm.verts.new((v.co.x-e*.004*(1 if k<.5 else -1),c[1]+(v.co.y-c[1])*k/(1 if k>.5 else .62),c[2]+(v.co.z-c[2])*k/(1 if k>.5 else .62))) for v in ring]
            for a in range(N):
                vs=(ring[a],ring[(a+1)%N],nxt[(a+1)%N],nxt[a]);f=bm.faces.new(vs if e<0 else vs[::-1]);f.smooth=True
                for l in f.loops:l[uv].uv=(reg[0]+(reg[2]-reg[0])*(.5+.45*(l.vert.co.y-c[1])/r),reg[1]+(reg[3]-reg[1])*(.5+.45*(l.vert.co.z-c[2])/r))
            ring=nxt
        f=bm.faces.new(ring if e<0 else ring[::-1])
        for l in f.loops:l[uv].uv=(reg[0]+.02,reg[1]+.02)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));add(name,bm,S2)
roll('mat',(0,back+.080,1.000),.050,.185,TAN)
def strap(sd):
    path=[(.085*sd,back+.01,1.40),(.100*sd,.045,1.52),(.108*sd,-.02,1.53),(.112*sd,-.10,1.46),(.120*sd,-.16,1.36),(.130*sd,-.16,1.24),(.155*sd,-.10,1.12),(.168*sd,.0,1.07),(.150*sd,back,1.07)]
    P=[Vector(p) for p in path];pts=[]
    for i in range(len(P)-1):
        for k in range(4):pts.append(P[i].lerp(P[i+1],k/4))
    pts.append(P[-1]);C=[]
    for p in pts:
        q,n=near(p);C.append((q+n*.012,n))
    for _ in range(3):C=[C[0]]+[((C[i-1][0]+C[i][0]*2+C[i+1][0])/4,C[i][1]) for i in range(1,len(C)-1)]+[C[-1]]
    bm=bmesh.new();uv=bm.loops.layers.uv.new(UVN);rows=[]
    for i,(q,n) in enumerate(C):
        t=(C[min(i+1,len(C)-1)][0]-C[max(i-1,0)][0]).normalized();w=t.cross(n).normalized();h=.023 if 1<i<22 else .014;rows.append([bm.verts.new(q+w*a*h+n*b) for a,b in((-1,-.003),(-1,.006),(0,.009),(1,.006),(1,-.003))])
    for i in range(len(rows)-1):
        for a in range(4):
            f=bm.faces.new((rows[i][a],rows[i][a+1],rows[i+1][a+1],rows[i+1][a]));f.smooth=True
            for l,(uu,vv) in zip(f.loops,((a,i),(a+1,i),(a+1,i+1),(a,i+1))):l[uv].uv=(BROWN[0]+(BROWN[2]-BROWN[0])*(.2+.12*uu),BROWN[1]+(BROWN[3]-BROWN[1])*vv/len(rows))
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));add('shoulder%d'%sd,bm,None)
for sd in(-1,1):strap(sd)
# ---- 帽子：遊戲原有的漁夫帽掃描
before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath='/tmp/angler/hat.glb')
hat=next(o for o in bpy.data.objects if o not in before and o.type=='MESH')
for o in list(bpy.data.objects):o.select_set(o==hat)
bpy.context.view_layer.objects.active=hat;bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
hat.location=(0,.012,1.735);hat.rotation_mode='XYZ';hat.rotation_euler=(hat.rotation_euler.x if False else math.radians(-7),0,math.radians(12));hat.scale=(.94,.98,1.0)
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
m=hat.modifiers.new('d','DECIMATE');m.ratio=.28;bpy.ops.object.modifier_apply(modifier='d')
hat.data.uv_layers.active.name=UVN
hat.vertex_groups.new(name='Bip01 Head').add(range(len(hat.data.vertices)),1,'REPLACE')
for im in bpy.data.images:
    if im.name.startswith('fishermans'):im.scale(512,512)
# ---- 接到同一副骨架
print('裝備面數',sum(len(o.data.polygons) for o in gear),'帽子',len(hat.data.polygons))
bpy.context.view_layer.update()
# 骨架與身體先換算成公尺，再合併
for o in bpy.data.objects:o.select_set(False)
for o in gear+[hat]:
    o.parent=None;o.data.transform(inv@o.matrix_world);o.matrix_world=body.matrix_world
for o in gear+[hat,body]:o.select_set(True)
bpy.context.view_layer.objects.active=body;bpy.ops.object.join()
arm.data.pose_position='POSE'
# 頭髮片藏在帽子裡，只留睫毛以外的部分會穿出來：整組拿掉
op=[i for i,mt in enumerate(body.data.materials) if mt.name.endswith('opacity')]
bm=bmesh.new();bm.from_mesh(body.data);bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index in op],context='FACES');bm.to_mesh(body.data);bm.free()
print('總面數',len(body.data.polygons),[mt.name for mt in body.data.materials])
# ---- 縮放寫進骨架，單位公尺
for o in bpy.data.objects:o.select_set(o in(arm,body))
bpy.context.view_layer.objects.active=arm
print('高度',[round(v,3) for v in body.dimensions])
if PRE:
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=24;sc.cycles.use_denoising=False;sc.render.resolution_x=420;sc.render.resolution_y=760
    w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.65,.8,1);w.node_tree.nodes['Background'].inputs[1].default_value=.8
    su=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN'));su.data.energy=3.2;su.rotation_euler=(.8,.2,.7);sc.collection.objects.link(su)
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));sc.collection.objects.link(cam);sc.camera=cam;cam.data.lens=50
    for tag,clip,fr,ang in(('front','idle',10,0),('back','idle',10,math.pi*.9),('walk','walk',8,math.pi*.65),('sit','sit',10,math.pi*.3)):
        arm.animation_data.action=bpy.data.actions[clip];sc.frame_set(fr)
        cam.location=(math.sin(ang)*3.4,-math.cos(ang)*3.4,1.25);cam.rotation_euler=(math.radians(84),0,ang);sc.render.filepath=PRE+'/'+tag+'.png';bpy.ops.render.render(write_still=True)
arm.animation_data.action=None
for t in list(arm.animation_data.nla_tracks):arm.animation_data.nla_tracks.remove(t)
for m in list(body.data.materials):
    if m.name.endswith('opacity'):body.data.materials.pop(index=list(body.data.materials).index(m))
for o in bpy.data.objects:o.select_set(o in(arm,body))
bpy.ops.export_scene.gltf(filepath='/tmp/angler/raw.glb',export_format='GLB',use_selection=True,export_animation_mode='ACTIONS',export_force_sampling=False,export_optimize_animation_size=True,export_yup=True,export_skins=True,export_image_format='AUTO',export_materials='EXPORT',export_apply=False)
bpy.ops.wm.save_as_mainfile(filepath='/tmp/angler/angler.blend')

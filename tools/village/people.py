"""村民與動物：微軟 Rocketbox（MIT 授權）＋真人動作捕捉。
用法：python3 tools/village/people.py <Microsoft-Rocketbox 資料夾> <角色> <輸出.glb>　角色見 CAST；之後跑 tools/village/people_pack.mjs"""
import bpy,sys,os
from mathutils import Vector
import numpy as np
from PIL import Image
RB,WHO,OUT=sys.argv[1:4];AN=RB+'/Assets/Animations/all_animations_max_motextr_'
CAST=dict(
 man=('Avatars/Professions/Business_Female_03',dict(idle='static/f_idle_neutral_03',work='static/f_work_mid',talk='static/f_gestic_talk_neutral_02')),
 mei=('Avatars/Professions/Sports_Female_02',dict(idle='static/f_idle_neutral_05',talk='static/f_gestic_talk_relaxed_01',wave='static/f_wave_01')),
 hai=('Avatars/Professions/Gardener_Male_01',dict(idle='static/m_idle_neutral_04',work='static/m_work_mid',talk='static/m_gestic_talk_neutral_02')),
 fu=('Avatars/Adults/Male_Adult_03',dict(idle='static/m_sit_chair_idle_relaxed_01',talk='static/m_sit_chair_gestic_thoughtful')),
 chao=('Avatars/Children/Male_Child_01',dict(idle='static/m_crouch_idle',talk='static/m_crouch_gestic',cheer='static/m_cheer_03')),
 beagle=('Animals/Dog_Beagle_01',{}),chicken=('Animals/Bird_Chicken_Brown_01',{}),duck=('Animals/Bird_Duck_Male_01',{}))
path,CLIPS=CAST[WHO];AV=RB+'/Assets/'+path+'/';nm=path.split('/')[-1];MAX=7.5
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.fbx(filepath=AV+'Export/'+nm+'.fbx')
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE');body=max((o for o in bpy.data.objects if o.type=='MESH'),key=lambda o:len(o.data.vertices))
print(WHO,'骨頭',len(arm.data.bones),'面',sum(len(p.vertices)-2 for p in body.data.polygons),'材質',[m.name for m in body.data.materials],'動作',[a.name for a in bpy.data.actions],'其他',[o.name for o in bpy.data.objects if o not in(arm,body)][:6])
for o in list(bpy.data.objects):
    if o.type=='EMPTY' or (o.type=='MESH' and o is not body):bpy.data.objects.remove(o)
arm.animation_data_clear()
for b in arm.data.bones:b.name=b.name.replace('Bip02','Bip01')   # 小孩的骨架編號不同
if path.startswith('Avatars'):
    FACE='REye LEye MJaw MBottomLip MTongue LMouthBottom RMouthBottom RMasseter LMasseter MUpperLip RCaninus LCaninus REyeBlinkBottom LEyeBlinkBottom RUpperlip LUpperlip RMouthCorner LMouthCorner RCheek LCheek REyeBlinkTop LEyeBlinkTop RInnerEyebrow LInnerEyebrow MMiddleEyebrow ROuterEyebrow LOuterEyebrow MNose'.split()
    # 留五根：下巴（說話）、左右上眼皮（眨眼）、左右眼球（看著你）。下唇、舌頭、嘴角下緣跟著下巴走，其餘臉部骨頭併回頭骨
    JAW={'MBottomLip','MTongue','LMouthBottom','RMouthBottom'};KEEP={'MJaw','REyeBlinkTop','LEyeBlinkTop','REye','LEye'}
    names={b.name for b in arm.data.bones if b.name.replace('Bip01 ','') in FACE}|{b.name for b in arm.data.bones if b.parent and 'Head' in b.parent.name and b.name not in('Bip01 Head',)}
    names={n for n in names if n.replace('Bip01 ','') not in KEEP};jaw=body.vertex_groups.get('Bip01 MJaw');jid={v.index for v in body.vertex_groups if v.name.replace('Bip01 ','') in JAW}
    g=body.vertex_groups.get('Bip01 Head') or body.vertex_groups.new(name='Bip01 Head');ids={v.index for v in body.vertex_groups if v.name in names}
    for v in body.data.vertices:
        if jaw:
            w=sum(e.weight for e in v.groups if e.group in jid)
            if w>0:jaw.add([v.index],w,'ADD')
        w=sum(e.weight for e in v.groups if e.group in ids and e.group not in jid)
        if w>0:g.add([v.index],w,'ADD')
    for v in [v for v in body.vertex_groups if v.name in names]:body.vertex_groups.remove(v)
    bpy.context.view_layer.objects.active=arm;arm.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
    for n in names:
        b=arm.data.edit_bones.get(n)
        if b:arm.data.edit_bones.remove(b)
    bpy.ops.object.mode_set(mode='OBJECT')
fps=10;keep={b.name for b in arm.data.bones if b.name.replace('Bip01 ','') not in ('MJaw','REyeBlinkTop','LEyeBlinkTop','REye','LEye')};clips={}
for name,f in CLIPS.items():
    before=set(bpy.data.objects);old=set(bpy.data.actions);bpy.ops.import_scene.fbx(filepath=AN+f+'.max.fbx')
    new=[o for o in bpy.data.objects if o not in before];src=next(o for o in new if o.type=='ARMATURE');a,b=src.animation_data.action.frame_range;b=min(b,a+MAX*30);n=max(2,int(round((b-a)/30*fps)));rows=[]
    for k in range(n+1):
        fr=a+(b-a)*k/n;bpy.context.scene.frame_set(int(fr),subframe=fr-int(fr));row={};W=src.matrix_world.to_quaternion();Q={pb.name:W@pb.matrix.to_quaternion() for pb in src.pose.bones if pb.name in keep};A=arm.matrix_world.to_quaternion().inverted()
        for n0,q in Q.items():
            b0=arm.data.bones[n0];pa=b0.parent;q=A@q;rest0=b0.matrix_local.to_quaternion()
            if pa and pa.name in Q:q=(A@Q[pa.name]).inverted()@q;rest0=pa.matrix_local.to_quaternion().inverted()@rest0
            row[n0]=[rest0.inverted()@q,Vector()]
        row['Bip01 Pelvis'][1]=src.matrix_world@src.pose.bones['Bip01 Pelvis'].head;rows.append(row)
    H=(src.matrix_world@src.data.bones['Bip01 Pelvis'].head_local).z;clips[name]=(rows,H);print(name,round((b-a)/30,1),'秒')
    for o in new:bpy.data.objects.remove(o)
    for x in set(bpy.data.actions)-old:bpy.data.actions.remove(x)
for pb in arm.pose.bones:pb.rotation_mode='QUATERNION'
arm.animation_data_create();mine=(arm.matrix_world@arm.data.bones['Bip01 Pelvis'].head_local).z if clips else 1
for name,(rows,H) in clips.items():
    act=bpy.data.actions.new(name);act.use_fake_user=True;arm.animation_data.action=act;last=len(rows)-1;prev={}
    for k,row in enumerate(rows):
        t=max(0,(k-(last-7))/7)                                                  # 收尾混回第一格，循環不跳
        for n0 in row:
            q=row[n0][0]
            if t:q=q.slerp(rows[0][n0][0],t)
            if n0 in prev and prev[n0].dot(q)<0:q=-q
            prev[n0]=q;pb=arm.pose.bones[n0];pb.rotation_quaternion=q;pb.keyframe_insert('rotation_quaternion',frame=k*3,group=n0)
        p=row['Bip01 Pelvis'][1].lerp(rows[0]['Bip01 Pelvis'][1],t) if t else row['Bip01 Pelvis'][1].copy();s=rows[0]['Bip01 Pelvis'][1];b0=arm.data.bones['Bip01 Pelvis'];rest=arm.matrix_world@b0.head_local
        w=Vector((rest.x+(p.x-s.x),rest.y+(p.y-s.y),p.z*mine/H));pb=arm.pose.bones['Bip01 Pelvis'];pb.location=b0.matrix_local.inverted()@(arm.matrix_world.inverted()@w);pb.keyframe_insert('location',frame=k*3,group='Bip01 Pelvis')
bpy.context.scene.render.fps=30;TMP='/tmp/people_'+WHO;os.makedirs(TMP,exist_ok=True);T=sorted(os.listdir(AV+'Textures'));animal=path.startswith('Animals')
def tex(kind,what,size,mode='color'):
    c=[f for f in T if ('_'+what in f) and (animal or '_'+kind+'_' in f)]
    if not c:return None
    im=Image.open(AV+'Textures/'+c[0])
    if mode=='rough':
        s=np.asarray(im.convert('L').resize((size,size),Image.LANCZOS)).astype(np.float32)/255;r=np.clip(.92-s*.7,.3,.95);o=np.zeros((size,size,3),np.uint8);o[...,0]=255;o[...,1]=(r*255).astype(np.uint8);im=Image.fromarray(o)
    elif mode=='bump':
        h=np.asarray(im.convert('L').resize((size,size),Image.LANCZOS)).astype(np.float32)/255*2.2;gx=np.roll(h,1,1)-np.roll(h,-1,1);gy=np.roll(h,-1,0)-np.roll(h,1,0);n=np.stack([gx*2,gy*2,np.ones_like(h)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);im=Image.fromarray(((n*.5+.5)*255).astype(np.uint8))
    else:im=im.convert('RGBA' if kind=='opacity' else 'RGB').resize((size,size),Image.LANCZOS)
    if WHO=='man' and mode=='color' and kind in('head','opacity'):     # 五十八歲：髮絲間夾著白髮
        d=np.asarray(im).astype(np.float32)/255;h,w0=d.shape[:2];g=np.random.default_rng(3).random(w0);g=np.convolve(g,[.25,.5,.25],'same');st=np.clip((g-.50)*4.2,0,1)[None,:]*(.65+.35*np.random.default_rng(4).random((h,1)));l=d[...,:3].mean(-1);dark=np.clip((.30-l)/.14,0,1);k=(dark*(.30+.62*st))[...,None];d[...,:3]=d[...,:3]*(1-k)+np.array([.60,.58,.56])*k*(.55+1.6*l[...,None]);
        if kind=='head':                                                        # 不擦大紅口紅，臉上多一點日曬
            m0=np.clip((d[...,0]-d[...,1]-.20)/.10,0,1)[...,None];d[...,:3]=d[...,:3]*(1-.55*m0)+np.array([.62,.40,.34])*(.55+.9*l[...,None])*.55*m0;d[...,:3]*=np.array([1.0,.95,.88])
        im=Image.fromarray((np.clip(d,0,1)*255).astype(np.uint8),im.mode)
    if WHO=='man' and mode=='color' and kind=='body':                              # 套裝換成洗舊的靛青工作服
        d=np.asarray(im).astype(np.float32)/255;l=d.mean(-1,keepdims=True);cl=np.clip(1-np.abs(d[...,:1]-d[...,2:3]-.05)/.09,0,1);d=d*(1-cl)+l*np.array([.62,.86,1.22])*1.05*cl;im=Image.fromarray((np.clip(d,0,1)*255).astype(np.uint8))
    p=TMP+'/%s_%s_%s.png'%(kind,what,mode);im.save(p);i=bpy.data.images.load(p)
    if mode!='color':i.colorspace_settings.name='Non-Color'
    return i
for m in body.data.materials:
    kind='body' if animal else next((k for k in('body','head','opacity') if k in m.name.lower()),'body');m.use_nodes=True;nt=m.node_tree;nt.nodes.clear();out=nt.nodes.new('ShaderNodeOutputMaterial');bs=nt.nodes.new('ShaderNodeBsdfPrincipled');nt.links.new(bs.outputs[0],out.inputs[0])
    c=nt.nodes.new('ShaderNodeTexImage');c.image=tex(kind,'color',1024 if kind=='head' else 512);nt.links.new(c.outputs[0],bs.inputs['Base Color'])
    if kind=='opacity':nt.links.new(c.outputs[1],bs.inputs['Alpha']);bs.inputs['Roughness'].default_value=.7;continue
    bs.inputs['Roughness'].default_value=.82;ni=tex(kind,'bump' if animal else 'normal',512,'bump' if animal else 'normal')
    if ni:nn=nt.nodes.new('ShaderNodeTexImage');nn.image=ni;nmp=nt.nodes.new('ShaderNodeNormalMap');nt.links.new(nn.outputs[0],nmp.inputs[1]);nt.links.new(nmp.outputs[0],bs.inputs['Normal'])
    m.name=WHO+'_'+kind
# ---- 衣服 ----
extra=[]
bz=lambda n:(arm.matrix_world@arm.data.bones['Bip01 '+n].head_local)
if WHO in('mei','man'):neck,hip,sh,knee,front_y=bz('Neck').z,bz('Pelvis').z,abs(bz('L UpperArm').x),bz('L Calf').z,bz('Spine1').y
if WHO=='man':
    # 圍裙：一整片布從正面垂下來。對身體前緣做射線，再把凹處拉平，所以邊是直的、布是順的
    from mathutils.bvhtree import BVHTree
    from mathutils.kdtree import KDTree
    P=[body.matrix_world@v.co for v in body.data.vertices];gi={g.index:g.name for g in body.vertex_groups};isarm=lambda i:any(k in gi[i] for k in('UpperArm','Forearm','Hand','Finger'))
    armw=[sum(e.weight for e in v.groups if isarm(e.group)) for v in body.data.vertices];F=[tuple(q.vertices) for q in body.data.polygons if max(armw[i] for i in q.vertices)<.4]
    bvh=BVHTree.FromPolygons(P,F);kd=KDTree(len(P));[kd.insert(q,i) for i,q in enumerate(P)];kd.balance()
    def blur(a,n):
        for _ in range(n):b=np.pad(a,1,'edge');a=(b[1:-1,1:-1]*2+b[:-2,1:-1]+b[2:,1:-1]+b[1:-1,:-2]+b[1:-1,2:])/6
        return a
    def drape(name,color,mid,half,z0,z1,push,nx,nz,soft=10):
        X=np.zeros((nz+1,nx+1));Z=X.copy();Y=np.full(X.shape,np.nan)
        for a in range(nz+1):
            t=a/nz;z=z0+(z1-z0)*t
            for b in range(nx+1):
                x=mid(t)+half(t)*(b/nx*2-1);X[a,b],Z[a,b]=x,z;h=bvh.ray_cast(Vector((x,-1.2,z)),Vector((0,1,0)),2)
                if h[0] is not None:Y[a,b]=h[0].y
        m=np.nanmedian(Y);Y=np.where(np.isnan(Y),np.nanmax(Y) if np.isfinite(m) else front_y,Y)
        for _ in range(soft):Y=np.minimum(Y,blur(Y,2))                                   # 布不會陷進領口和衣襬的凹處
        Y=blur(Y,3)-push;V,Fc,UV=[],[],[]
        for lay in(0,1):
            for a in range(nz+1):
                for b in range(nx+1):V.append((X[a,b],Y[a,b]+lay*push*.8,Z[a,b]));UV.append((X[a,b]*3.2+.5,Z[a,b]*3.2))
        q=(nx+1)*(nz+1);I=lambda a,b,l=0:a*(nx+1)+b+l*q
        for a in range(nz):
            for b in range(nx):Fc.append((I(a,b),I(a,b+1),I(a+1,b+1),I(a+1,b)))
        for a in range(nz):Fc+=[(I(a,0),I(a+1,0),I(a+1,0,1),I(a,0,1)),(I(a,nx),I(a,nx,1),I(a+1,nx,1),I(a+1,nx))]
        for b in range(nx):Fc+=[(I(0,b),I(0,b,1),I(0,b+1,1),I(0,b+1)),(I(nz,b),I(nz,b+1),I(nz,b+1,1),I(nz,b,1))]
        me=bpy.data.meshes.new(name);inv=body.matrix_world.inverted();me.from_pydata([inv@Vector(v) for v in V],[],Fc);u=me.uv_layers.new(name=body.data.uv_layers[0].name)
        for l in me.loops:u.data[l.index].uv=UV[l.vertex_index]
        for f in me.polygons:f.use_smooth=True
        o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);o.parent=body.parent;o.matrix_parent_inverse=body.matrix_parent_inverse.copy();o.matrix_basis=body.matrix_basis.copy()
        for g in body.vertex_groups:o.vertex_groups.new(name=g.name)
        for k,v in enumerate(V):
            w={}
            for _,ix,_d in kd.find_n(Vector(v),6):
                for e in body.data.vertices[ix].groups:
                    if not isarm(e.group):w[e.group]=w.get(e.group,0)+e.weight
            t=sum(w.values()) or 1;[o.vertex_groups[g].add([k],x/t,'REPLACE') for g,x in w.items()]
        rng=np.random.default_rng(5);n=256;yy,xx=np.mgrid[0:n,0:n];c=.92+.04*np.sin(xx*np.pi/2)*np.sin(yy*np.pi/2)+.04*rng.random((n,n));im=(np.clip(np.array(color)[None,None]*c[...,None],0,1)*255).astype(np.uint8);q=TMP+'/'+name+'.png';Image.fromarray(im).save(q)
        m=bpy.data.materials.new(WHO+'_'+name);m.use_nodes=True;nt=m.node_tree;bs=nt.nodes['Principled BSDF'];c=nt.nodes.new('ShaderNodeTexImage');c.image=bpy.data.images.load(q);nt.links.new(c.outputs[0],bs.inputs['Base Color']);bs.inputs['Roughness'].default_value=.9;me.materials.append(m)
        o.modifiers.new('a','ARMATURE').object=arm;o['tone']=color;extra.append(o)
    linen,trim=(.80,.76,.67),(.36,.43,.50);bib=neck-.125;k=lambda v:(lambda t:v)
    drape('apron',linen,k(0),lambda t:.205-.02*t,knee+.06,hip+.115,.016,18,18);drape('bib',linen,k(0),lambda t:.135-.025*t,hip+.09,bib,.022,12,12)
    drape('pocket',trim,k(0),k(.085),hip-.10,hip+.03,.023,8,6);drape('belt',trim,k(0),k(.20),hip+.088,hip+.122,.026,18,2);drape('hem',trim,k(0),lambda t:.112,bib-.022,bib+.002,.026,12,2)
    for s0 in(-1,1):drape('strap%d'%s0,trim,lambda t,s0=s0:s0*(.098-.030*t),k(.013),bib-.012,neck+.012,.018,2,14,3)
if WHO=='mei':
    # 上衣直接照身體的位置畫：每個貼圖點換算回三維座標，再決定是布還是皮膚，所以領口和袖口是乾淨的弧線
    mt=next(m for m in body.data.materials if m.name.endswith('_body'));idx=list(body.data.materials).index(mt);node=next(n for n in mt.node_tree.nodes if n.type=='TEX_IMAGE' and '_color_' in n.image.filepath);src=Image.open(node.image.filepath).convert('RGB').resize((1024,1024),Image.LANCZOS);A=np.asarray(src).astype(np.float32)/255;H0,W0=A.shape[:2]
    pos=np.zeros((H0,W0,3),np.float32);has=np.zeros((H0,W0),bool);uvl=body.data.uv_layers[0].data;co=[body.matrix_world@v.co for v in body.data.vertices]
    for f in body.data.polygons:
        if f.material_index!=idx:continue
        L=list(f.loop_indices);
        for t in range(1,len(L)-1):
            tri=[L[0],L[t],L[t+1]];q=np.array([[uvl[l].uv[0]%1*W0,(1-uvl[l].uv[1]%1)*H0] for l in tri]);c=np.array([co[body.data.loops[l].vertex_index] for l in tri]);lo=np.floor(q.min(0)-1.5).astype(int);hi=np.ceil(q.max(0)+1.5).astype(int);lo=np.maximum(lo,0);hi=np.minimum(hi,[W0,H0])
            if (hi<=lo).any():continue
            yy,xx=np.mgrid[lo[1]:hi[1],lo[0]:hi[0]];d=(q[1,1]-q[2,1])*(q[0,0]-q[2,0])+(q[2,0]-q[1,0])*(q[0,1]-q[2,1])
            if abs(d)<1e-9:continue
            a=((q[1,1]-q[2,1])*(xx+.5-q[2,0])+(q[2,0]-q[1,0])*(yy+.5-q[2,1]))/d;b=((q[2,1]-q[0,1])*(xx+.5-q[2,0])+(q[0,0]-q[2,0])*(yy+.5-q[2,1]))/d;m=(a>-.18)&(b>-.18)&(a+b<1.18);w=(a[...,None]*c[0]+b[...,None]*c[1]+(1-a-b)[...,None]*c[2])[m];ys,xs=yy[m],xx[m];pos[ys,xs]=w;has[ys,xs]=True
    X,Y,Z=pos[...,0],pos[...,1],pos[...,2];lum=A.mean(-1);sleeve=np.full(X.shape,9.,np.float32);inarm=np.zeros(X.shape,bool)
    for n in('L','R'):
        a,b=np.array(bz(n+' UpperArm')),np.array(bz(n+' Forearm'));d=b-a;ln=np.linalg.norm(d);t=((pos-a)@d)/ln/ln;r=np.linalg.norm(pos-a-t[...,None]*d,axis=-1);k=(t>.02)&(r<.10)&(np.abs(X)>sh*.92);sleeve=np.where(k,t,sleeve);inarm|=k|(np.abs(X)>sh*1.25)
    dip=np.where(Y<front_y,.092*np.exp(-(X/.062)**2),.040*np.exp(-(X/.07)**2));line=neck+.050-dip;pants=(lum<.22)&(Z<hip+.10)
    d1=np.where(inarm,.50-sleeve,np.minimum((line-Z)*9,(Z-(hip-.02))*9));cloth=has&(d1>0)&~pants;fold=np.where((lum>.30)&~inarm&(np.abs(A[...,0]-A[...,2])<.10),np.clip(lum/.62,.72,1.12),1)
    axis=np.where(inarm,sleeve*.27,Z);band=np.clip((np.abs((axis/.030)%1-.5)-.27)*14,0,1)[...,None];col=np.array([.13,.19,.30])*band+np.array([.83,.82,.78])*(1-band);rim=(d1<.055)[...,None];col=np.where(rim,np.array([.13,.19,.30]),col)*fold[...,None]*(.95+.05*np.random.default_rng(2).random(X.shape))[...,None]
    shade=np.clip(1+np.minimum(d1,0)*0-np.clip(1-(-d1)/.10,0,1)*.30*(d1<=0),0,1);out=np.where(cloth[...,None],col,A*np.where(has&~pants&(lum>.25),shade,1)[...,None]);q=TMP+'/body_shirt.png';Image.fromarray((np.clip(out,0,1)*255).astype(np.uint8)).save(q);node.image=bpy.data.images.load(q)
    for v in body.data.vertices:                                                  # 布有厚度：上衣範圍往外推幾公釐
        c=co[v.index];x=abs(c.x);t=0
        if x>sh*.92:a,b=bz(('L' if c.x>0 else 'R')+' UpperArm'),bz(('L' if c.x>0 else 'R')+' Forearm');t=(c-a).dot(b-a)/(b-a).length_squared;on=t<.52 and c.z>hip+.12
        else:on=hip+.08<c.z<neck-.01
        if on:v.co+=body.matrix_world.inverted().to_3x3()@((body.matrix_world.to_3x3()@v.normal).normalized()*.0045)
# 同色的合成一塊，少幾次繪製
by={}
for o in extra:by.setdefault(tuple(o['tone']),[]).append(o)
extra=[]
for L in by.values():
    bpy.ops.object.select_all(action='DESELECT');[o.select_set(True) for o in L];bpy.context.view_layer.objects.active=L[0]
    for o in L[1:]:o.data.materials[0]=L[0].data.materials[0]
    if len(L)>1:bpy.ops.object.join()
    extra.append(L[0])
arm.animation_data.action=None
bpy.ops.object.select_all(action='DESELECT');arm.select_set(True);body.select_set(True);[o.select_set(True) for o in extra]
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',use_selection=True,export_animations=bool(clips),export_animation_mode='ACTIONS',export_force_sampling=False,export_image_format='AUTO',export_yup=True,export_skins=True,export_morph=False)
print(OUT,os.path.getsize(OUT)>>10,'KB')

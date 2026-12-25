"""村民與動物：微軟 Rocketbox（MIT 授權）＋真人動作捕捉。
用法：python3 tools/village/people.py <Microsoft-Rocketbox 資料夾> <角色> <輸出.glb>　角色見 CAST；之後跑 tools/village/people_pack.mjs"""
import bpy,sys,os
from mathutils import Vector
import numpy as np
from PIL import Image
RB,WHO,OUT=sys.argv[1:4];AN=RB+'/Assets/Animations/all_animations_max_motextr_'
CAST=dict(
 man=('Avatars/Professions/Chef_Female_01',dict(idle='static/f_idle_neutral_03',work='static/f_work_mid',talk='static/f_gestic_talk_neutral_02')),
 mei=('Avatars/Adults/Female_Adult_04',dict(idle='static/f_idle_neutral_05',talk='static/f_gestic_talk_relaxed_01',wave='static/f_wave_01')),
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
    names={b.name for b in arm.data.bones if b.name.replace('Bip01 ','') in FACE}|{b.name for b in arm.data.bones if b.parent and 'Head' in b.parent.name and b.name not in('Bip01 Head',)}
    g=body.vertex_groups.get('Bip01 Head') or body.vertex_groups.new(name='Bip01 Head');ids={v.index for v in body.vertex_groups if v.name in names}
    for v in body.data.vertices:
        w=sum(e.weight for e in v.groups if e.group in ids)
        if w>0:g.add([v.index],w,'ADD')
    for v in [v for v in body.vertex_groups if v.name in names]:body.vertex_groups.remove(v)
    bpy.context.view_layer.objects.active=arm;arm.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
    for n in names:
        b=arm.data.edit_bones.get(n)
        if b:arm.data.edit_bones.remove(b)
    bpy.ops.object.mode_set(mode='OBJECT')
fps=10;keep={b.name for b in arm.data.bones};clips={}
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
    p=TMP+'/%s_%s_%s.png'%(kind,what,mode);im.save(p);i=bpy.data.images.load(p)
    if mode!='color':i.colorspace_settings.name='Non-Color'
    return i
for m in body.data.materials:
    kind='body' if animal else next((k for k in('body','head','opacity') if k in m.name.lower()),'body');m.use_nodes=True;nt=m.node_tree;nt.nodes.clear();out=nt.nodes.new('ShaderNodeOutputMaterial');bs=nt.nodes.new('ShaderNodeBsdfPrincipled');nt.links.new(bs.outputs[0],out.inputs[0])
    c=nt.nodes.new('ShaderNodeTexImage');c.image=tex(kind,'color',512);nt.links.new(c.outputs[0],bs.inputs['Base Color'])
    if kind=='opacity':nt.links.new(c.outputs[1],bs.inputs['Alpha']);bs.inputs['Roughness'].default_value=.7;continue
    bs.inputs['Roughness'].default_value=.82;ni=tex(kind,'bump' if animal else 'normal',512,'bump' if animal else 'normal')
    if ni:nn=nt.nodes.new('ShaderNodeTexImage');nn.image=ni;nmp=nt.nodes.new('ShaderNodeNormalMap');nt.links.new(nn.outputs[0],nmp.inputs[1]);nt.links.new(nmp.outputs[0],bs.inputs['Normal'])
    m.name=WHO+'_'+kind
arm.animation_data.action=None
bpy.ops.object.select_all(action='DESELECT');arm.select_set(True);body.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',use_selection=True,export_animations=bool(clips),export_animation_mode='ACTIONS',export_force_sampling=False,export_image_format='AUTO',export_yup=True,export_skins=True,export_morph=False)
print(OUT,os.path.getsize(OUT)>>10,'KB')

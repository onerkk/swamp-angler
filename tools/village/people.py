"""村民與動物：微軟 Rocketbox（MIT 授權）＋真人動作捕捉。
用法：python3 tools/village/people.py <Microsoft-Rocketbox 資料夾> <角色> <輸出.glb>　角色見 CAST；之後跑 tools/village/people_pack.mjs"""
import bpy,sys,os,math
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
 # 劇情動畫裡的兩個人：林秋月生前（十歲，三十年前的打扮）、老漁人
 lin=('Avatars/Children/Female_Child_01',dict(idle='static/f_idle_neutral_02',walk='xy/f_walk_slow_01',talk='static/f_gestic_talk_relaxed_01',sit='static/f_sit_chair_idle_look_around')),
 lao=('Avatars/Adults/Male_Adult_14',dict(idle='static/m_idle_neutral_01',walk='xy/m_walk_slow_01',sit='static/m_sit_chair_idle_relaxed_01',talk='static/m_sit_chair_gestic_thoughtful')),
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
        p=row['Bip01 Pelvis'][1].lerp(rows[0]['Bip01 Pelvis'][1],t) if t and name!='walk' else row['Bip01 Pelvis'][1].copy();s=rows[0]['Bip01 Pelvis'][1];b0=arm.data.bones['Bip01 Pelvis'];rest=arm.matrix_world@b0.head_local
        if name=='walk':                                                          # 走路留在原地：前進由劇情控制，不然會先衝出去再跳回來
            e_=rows[-1]['Bip01 Pelvis'][1];u_=k/last;p.x-=(e_.x-s.x)*u_;p.y-=(e_.y-s.y)*u_
        w=Vector((rest.x+(p.x-s.x),rest.y+(p.y-s.y),p.z*mine/H));pb=arm.pose.bones['Bip01 Pelvis'];pb.location=b0.matrix_local.inverted()@(arm.matrix_world.inverted()@w);pb.keyframe_insert('location',frame=k*3,group='Bip01 Pelvis')
bpy.context.scene.render.fps=30;TMP='/tmp/people_'+WHO;os.makedirs(TMP,exist_ok=True);T=sorted(os.listdir(AV+'Textures'));animal=path.startswith('Animals')
def recolor(im,kind):
    """林秋月：金髮→黑髮、桃紅上衣→洗白的棉布衫、紫鞋→白布鞋、眼珠深褐；老漁人：頭髮花白、日曬的皮膚、灰襯衫洗成淡靛"""
    import cv2
    d=np.asarray(im).astype(np.float32)/255;a=d[...,3:];d=d[...,:3];h=cv2.cvtColor(d,cv2.COLOR_RGB2HSV);H,S,V=h[...,0],h[...,1],h[...,2];l=d@np.array([.3,.59,.11],np.float32);sm=lambda p,q,x:np.clip((x-p)/(q-p),0,1)**2*(3-2*np.clip((x-p)/(q-p),0,1));n=d.shape[0];y,x=np.mgrid[0:n,0:n]/n;mix=lambda p,q,t:p*(1-t[...,None])+q*t[...,None]
    if WHO=='lin':
        if kind in('head','opacity'):
            m=sm(26,31,H)*sm(.17,.27,S)*(H<60);m=cv2.GaussianBlur(np.maximum(m,(l<.33)*(y<.30)*1.),(0,0),n/700);tail=(y>np.maximum(.655,.82-(x-.5)*.52))*(x>.53)*(H>22)*(S>.12)*1.;line=np.where(x>.5,.10+(x-.5)*.76,.10+(.5-x)*1.62);top=(1-sm(-.016,.012,y-line))*(y<.30);m=np.maximum(m,cv2.GaussianBlur((top*.97).astype(np.float32),(0,0),n/260));m=np.maximum(m,cv2.GaussianBlur(tail.astype(np.float32),(0,0),1));m*=1-((x<.40)&(y>.60));t=np.clip((l-.10)/.75,0,1);d=mix(d,np.stack([.030+.30*t**1.7,.026+.27*t**1.7,.026+.27*t**1.7],-1),m)
            br=((np.abs(y-.245)<.020)&(np.abs(x-.5)<.135))*sm(.52,.36,l);d=mix(d,d*np.array([.42,.38,.38]),br*.9)
            if kind=='head':ey=((x>.18)&(x<.36)&(y>.86))*sm(.10,.03,S)*0+((np.hypot(x-.262,y-.935)<.022)*1.);d=mix(d,(l[...,None]*np.array([.62,.40,.28])),ey*.9);d=mix(d,d*np.array([.985,.985,.965]),(1-m)*.8)
        else:
            m=np.maximum(sm(270,290,H)*sm(.35,.6,S),sm(250,268,H)*sm(.10,.22,S))*(V>.06);shirt=m*((x>.32)&(x<.68));d=mix(d,(.42+.62*np.clip(l/.30,0,1.5))[...,None]*np.array([.86,.83,.75]),shirt);d=mix(d,(.36+1.1*l)[...,None]*np.array([.84,.82,.78]),m*(1-((x>.32)&(x<.68))));logo=((np.abs(x-.61)<.03)&(np.abs(y-.725)<.02));d=mix(d,np.array([.80,.77,.70])*np.ones_like(d),logo*1.);je=((y>.60)&(np.abs(x-.5)>.18));d=mix(d,d*np.array([.62,.64,.70]),je*1.)
    elif WHO=='lao':
        if kind in('head','opacity'):
            m=sm(.33,.20,l)*((y<.42))*(1-((np.abs(x-.5)<.17)&(y>.10)));m=cv2.GaussianBlur(m.astype(np.float32),(0,0),n/500);g=np.random.default_rng(3).random(n);g=np.convolve(g,[.25,.5,.25],'same');st=(.70+.55*g)[None,:];t=np.clip(l/.30,0,1)**.7;d=mix(d,(t*st*.58+.10)[...,None]*np.array([1.,.985,.96]),m*.92);g2=(d@np.array([.3,.59,.11],np.float32))[...,None];d=mix(d,((d*.80+g2*.20)-.5)*1.06+.49,(1-m));d=mix(d,d*np.array([.93,.89,.83]),(1-m)*(1-((x<.40)&(y>.60))))
        else:
            sh=((np.abs(x-.5)<.22)|((y>.42)&(y<.86)))*(S<.16);d=mix(d,l[...,None]*np.array([.86,1.02,1.22])*.95,sh*1.);hd=(S>.20)&(H<30)&(y>.80);g2=(d@np.array([.3,.59,.11],np.float32))[...,None];d=mix(d,(d*.80+g2*.20)*np.array([.93,.89,.83]),hd*1.)
    d=np.clip(d,0,1);return Image.fromarray((np.concatenate([d,a],-1)*255).astype(np.uint8),im.mode)
def fbm(n,f,seed,oct=4):
    import cv2
    r=np.random.default_rng(seed);o=np.zeros((n,n),np.float32);k=1.;t=0
    for i in range(oct):q=r.random((max(2,int(f*2**i)),)*2).astype(np.float32);o+=cv2.resize(q,(n,n),interpolation=cv2.INTER_CUBIC)*k;t+=k;k*=.55
    return o/t
def wear(im,kind):
    import cv2
    d=np.asarray(im).astype(np.float32)/255;a=d[...,3:];d=d[...,:3].copy();n=d.shape[0];y,x=np.mgrid[0:n,0:n]/n;l=d@np.array([.3,.59,.11],np.float32);hsv=cv2.cvtColor(d.astype(np.float32),cv2.COLOR_RGB2HSV);H,S=hsv[...,0],hsv[...,1];sm=lambda p,q,v:np.clip((v-p)/(q-p),0,1)**2*(3-2*np.clip((v-p)/(q-p),0,1));mix=lambda p,q,t:p*(1-t[...,None])+q*t[...,None]
    if WHO=='lin' and kind=='head':
        # 額頭上緣殘留的淺色髮根：先補成乾淨的皮膚，再畫一排細細的胎毛
        z=((x>.500)&(x<.70)&(y>.095)&(y<.262)).astype(np.float32);edge=np.where(x>.5,.112+(x-.5)*.90,0);gap=((y-edge)>.004)&((y-edge)<.085)&(l<.62)&(x<.66)&(y<.225);m=cv2.dilate((gap&(z>0)).astype(np.uint8),np.ones((5,5),np.uint8));d8=cv2.inpaint((np.clip(d,0,1)*255).astype(np.uint8),m*255,7,cv2.INPAINT_TELEA).astype(np.float32)/255;d=mix(d,d8,cv2.GaussianBlur(m.astype(np.float32),(0,0),1.6))
        import cairocffi as cairo
        sf=cairo.ImageSurface(cairo.FORMAT_ARGB32,n,n);c=cairo.Context(sf);r=np.random.default_rng(5);c.scale(n,n)
        ed=np.where(x>.5,.112+(x-.5)*.90,.112+(.5-x)*1.42);nz_=fbm(n,70,8,3);near=(1-sm(-.004,.013,y-ed+(nz_-.5)*.022))*(y<.27)*(np.abs(x-.5)<.17)*(y>ed-.05);d=mix(d,np.array([.050,.040,.038])*(.7+.9*nz_)[...,None],cv2.GaussianBlur(near.astype(np.float32),(0,0),1.2)*.96)
        for i in range(420):
            u=r.random();right=r.random()<.55;x0=.505+u*.160 if right else .495-u*.120;y0=(.112+(x0-.5)*.90 if right else .112+(.5-x0)*1.42)-.004+r.normal(0,.003);ln=.006+.022*r.random()**2;an=(.75 if right else math.pi-.95)+r.normal(0,.30);c.set_source_rgba(.045,.036,.034,.14+.34*r.random());c.set_line_width(.0006+.0007*r.random());c.move_to(x0,y0);c.curve_to(x0+ln*.4*math.cos(an),y0+ln*.4*math.sin(an),x0+ln*.8*math.cos(an),y0+ln*.7*math.sin(an)+.001,x0+ln*math.cos(an),y0+ln*math.sin(an)+.002);c.stroke()
        q=np.ndarray((n,n,4),np.uint8,sf.get_data()).astype(np.float32)/255;d=d*(1-q[...,3:])+q[...,2::-1]
    if WHO=='lin' and kind=='body':
        # 整件白棉布洋裝：長袖也是同一塊布；牛仔褲的部分換成膚色（小腿）與白襪
        cot=np.array([.90,.885,.84]);sl=(((x<.33)|(x>.67))&(y>.25)&(y<.545)&(S<.12)&(l>.12));d=mix(d,np.clip(l/.70,.45,1.12)[...,None]*cot,cv2.GaussianBlur(sl.astype(np.float32),(0,0),1.));tee=(np.abs(x-.5)<.172)&(y<.88)&(l>.25);d=mix(d,np.clip(l/np.median(l[tee]),.55,1.10)[...,None]*cot,cv2.GaussianBlur(tee.astype(np.float32),(0,0),1.));lg=(y>.545)&(np.abs(x-.5)>.17);fo=np.clip(l/np.median(l[lg&(l>.1)]),.75,1.2);skin=np.array([.80,.60,.48]);d=mix(d,fo[...,None]**.5*skin,lg*1.);d=mix(d,fo[...,None]**.5*np.array([.88,.87,.84]),(lg&(y>.86))*1.)
    if WHO=='lao' and kind=='head':
        n1,n2=fbm(n,9,3),fbm(n,60,4,3);face=(y<.80)*1.;d=mix(d,d*np.array([.86,.76,.66]),face*(.62+.30*n1)*(1-sm(.02,.10,np.abs(H-215)<60)*0));d=mix(d,d*np.array([.72,.60,.52]),sm(.66,.80,n2)*sm(.45,.70,n1)*.45*face)                    # 日曬、老人斑
        jaw=np.exp(-((np.abs(x-.5)/.155)**4))*sm(.330,.375,y)*(1-sm(.505,.560,y))*(1-np.exp(-(((x-.5)/.052)**2+((y-.408)/.013)**2)));r=np.random.default_rng(7).random((n,n)).astype(np.float32);r=cv2.GaussianBlur(r,(0,0),.7);st=sm(.50,.64,r);d=mix(d,d*np.array([.74,.76,.80]),jaw*.55);d=mix(d,np.ones(3)*np.array([.62,.60,.58]),jaw*st*.34)   # 花白鬍渣
        ey=np.hypot(x-.262,y-.935);d=mix(d,(l[...,None]*np.array([.60,.38,.26])),(ey<.024)*.92)
    if WHO=='lao' and kind=='body':
        n1,n2,n3=fbm(n,5,3),fbm(n,24,4),fbm(n,90,6,2);blue=(H>190)&(H<240)&(S>.12);kh=(H>25)&(H<60)&(S>.14)&(y<.47)&(np.abs(x-.5)>.18);sh=((y>.72)&(np.abs(x-.5)>.13)&(np.abs(x-.5)<.30)&(l<.42)&(H<40))
        d=mix(d,(l*1.02)[...,None]*np.array([.98,1.0,1.02])*(.70+.38*n1)[...,None],blue*.86);d=mix(d,d*np.array([.66,.60,.50]),blue*sm(.60,.78,n2)*.55)          # 洗到發白、沾了水漬的工作衫
        up=sm(.30,.455,y)*0;d=mix(d,(l*.60)[...,None]*np.array([.92,.93,.90])*(.75+.4*n1)[...,None],kh*1.);d=mix(d,np.array([.30,.255,.20])*(.6+.6*n3)[...,None],kh*sm(.27,.43,y+.05*n2)*.75)                        # 深色舊褲，褲腳全是泥
        d=mix(d,(.045+.16*l)[...,None]*np.array([1.,1.,1.02]),cv2.GaussianBlur(sh.astype(np.float32),(0,0),1.))                                                   # 黑膠鞋
    d=np.clip(d,0,1);return Image.fromarray((np.concatenate([d,a],-1)*255).astype(np.uint8),im.mode)
def tex(kind,what,size,mode='color'):
    c=[f for f in T if ('_'+what in f) and (animal or '_'+kind+'_' in f)]
    if not c:return None
    im=Image.open(AV+'Textures/'+c[0])
    if mode=='rough':
        s=np.asarray(im.convert('L').resize((size,size),Image.LANCZOS)).astype(np.float32)/255;r=np.clip(.92-s*.7,.3,.95);o=np.zeros((size,size,3),np.uint8);o[...,0]=255;o[...,1]=(r*255).astype(np.uint8);im=Image.fromarray(o)
    elif mode=='bump':
        h=np.asarray(im.convert('L').resize((size,size),Image.LANCZOS)).astype(np.float32)/255*2.2;gx=np.roll(h,1,1)-np.roll(h,-1,1);gy=np.roll(h,-1,0)-np.roll(h,1,0);n=np.stack([gx*2,gy*2,np.ones_like(h)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);im=Image.fromarray(((n*.5+.5)*255).astype(np.uint8))
    else:im=im.convert('RGBA' if kind=='opacity' else 'RGB').resize((size,size),Image.LANCZOS)
    if WHO in('lin','lao') and mode=='color':im=wear(recolor(im,kind),kind)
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
if WHO=='lin':
    # 白洋裝的長裙：從腰間抓皺往下放寬，前後兩側跟著大腿、小腿動
    from mathutils.kdtree import KDTree
    P=[np.array(body.matrix_world@v.co) for v in body.data.vertices];hipz,kn,an=bz('Pelvis').z,bz('L Calf').z,bz('L Foot').z;top,bot=hipz+.135,an+.075;na,nr=64,24;rng=np.random.default_rng(4);fa=np.cumsum(rng.random(9)+.4);hand=[any(e.weight>.25 and any(k in body.vertex_groups[e.group].name for k in('Hand','Forearm','Finger','UpperArm')) for e in v.groups) for v in body.data.vertices];A=np.array([p for p,h_ in zip(P,hand) if abs(p[0])<.24 and not h_]);V,Fc,UV=[],[],[]
    for i in range(nr+1):
        t=i/nr;z=top+(bot-top)*t;near=A[np.abs(A[:,2]-max(z,hipz-.05))<.030];cx,cy=0.,near[:,1].mean();rx,ry=np.percentile(np.abs(near[:,0]),97)+.008,(np.percentile(near[:,1],98)-np.percentile(near[:,1],2))/2+.008
        for j in range(na):
            th=j/na*math.tau;fold=sum(math.sin(th*(11+3*k)+fa[k])*(.5 if k else 1) for k in range(4))/2.2;g=t**.8;pf=.007*min(1,t*7);rr=np.array([rx+pf+.078*g+fold*(.0025+.020*g),ry+pf+.108*g+fold*(.0025+.020*g)]);V.append((cx+rr[0]*math.sin(th),cy-rr[1]*math.cos(th)-.004*g,z+.006*fold*g));UV.append((j/na*4,t*3))
    for i in range(nr):
        for j in range(na):q=(j+1)%na;Fc.append((i*na+j,(i+1)*na+j,(i+1)*na+q,i*na+q))
    # 腰帶
    near=A[np.abs(A[:,2]-top)<.030];cy=near[:,1].mean();rx,ry=np.percentile(np.abs(near[:,0]),97)+.012,(np.percentile(near[:,1],98)-np.percentile(near[:,1],2))/2+.012;b0_=len(V)
    for i,(dz,dr) in enumerate([(-.020,-.004),(-.018,.003),(0,.005),(.018,.003),(.020,-.004)]):
        for j in range(na):th=j/na*math.tau;V.append(((rx+dr)*math.sin(th),cy-(ry+dr)*math.cos(th),top+dz));UV.append((j/na*4,3.2+i*.05))
    for i in range(4):
        for j in range(na):q=(j+1)%na;Fc.append((b0_+(i+1)*na+j,b0_+i*na+j,b0_+i*na+q,b0_+(i+1)*na+q))
    inv=body.matrix_world.inverted();me=bpy.data.meshes.new('skirt');me.from_pydata([inv@Vector(v) for v in V],[],Fc);u=me.uv_layers.new(name=body.data.uv_layers[0].name)
    for f in me.polygons:
        f.use_smooth=True;j0=min(me.loops[l].vertex_index%na for l in f.loop_indices);wrap=any(me.loops[l].vertex_index%na==na-1 for l in f.loop_indices) and j0==0
        for l in f.loop_indices:k=me.loops[l].vertex_index;uu=UV[k];u.data[l].uv=(uu[0]+(4 if wrap and k%na==0 else 0),uu[1])
    o=bpy.data.objects.new('skirt',me);bpy.context.collection.objects.link(o);o.parent=body.parent;o.matrix_parent_inverse=body.matrix_parent_inverse.copy();o.matrix_basis=body.matrix_basis.copy()
    for g in body.vertex_groups:o.vertex_groups.new(name=g.name)
    ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-a)/(b-a))))
    for k,v in enumerate(V):
        leg=ss(hipz+.03,hipz-.13,v[2]);cal=ss(kn+.10,kn-.10,v[2]);L_=ss(-.11,.11,v[0]);w={'Pelvis':1-leg,'L Thigh':leg*(1-cal)*L_,'R Thigh':leg*(1-cal)*(1-L_),'L Calf':leg*cal*L_,'R Calf':leg*cal*(1-L_)};[o.vertex_groups['Bip01 '+b].add([k],x,'REPLACE') for b,x in w.items() if x>.004]
    n=256;c=.94+.03*fbm(n,20,2)+.03*np.random.default_rng(5).random((n,n));im=(np.clip(np.array([.90,.885,.84])[None,None]*c[...,None],0,1)*255).astype(np.uint8);q=TMP+'/skirt.png';Image.fromarray(im).save(q);m=bpy.data.materials.new('lin_skirt');m.use_nodes=True;nt=m.node_tree;bs=nt.nodes['Principled BSDF'];c=nt.nodes.new('ShaderNodeTexImage');c.image=bpy.data.images.load(q);nt.links.new(c.outputs[0],bs.inputs['Base Color']);bs.inputs['Roughness'].default_value=.88;m.use_backface_culling=False;me.materials.append(m);o.modifiers.new('a','ARMATURE').object=arm;o['tone']=(1,1,1);extra.append(o)
    # 裡面的腿縮細，走路時才不會戳出裙子
    for v in body.data.vertices:
        c=np.array(body.matrix_world@v.co)
        if hipz-.10<=c[2]<top and abs(c[0])<rx+.03 and not any(e.weight>.3 and any(k in body.vertex_groups[e.group].name for k in('Hand','Forearm','Finger')) for e in v.groups):
            k_=1-.16*ss(top,top-.05,c[2]);v.co=inv@Vector((c[0]*k_,cy+(c[1]-cy)*k_,c[2]))
        if c[2]<hipz-.10 and c[2]>an+.02 and abs(c[0])<.25:
            s_='L' if c[0]>0 else 'R';a_,b_=np.array(bz(s_+' Thigh')),np.array(bz(s_+' Calf'));f_=np.array(bz(s_+' Foot'));a_,b_=(a_,b_) if c[2]>b_[2] else (b_,f_);d_=b_-a_;t=np.clip(((c-a_)@d_)/(d_@d_),0,1);ax=a_+d_*t;c=ax+(c-ax)*.70;v.co=inv@Vector(c)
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

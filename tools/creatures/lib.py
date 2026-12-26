"""古生物模型共用：Blender（pip install bpy）＋numpy。拉直身體、減面、烘貼圖、算骨架權重、輸出 glb"""
import bpy,sys,os,math,json,struct,numpy as np
from mathutils import Vector
SRC=os.environ.get('CREATURE_SRC','/home/claude/work/obj/glb/');TMP=os.environ.get('CREATURE_TMP','/home/claude/work/obj/tmp/');os.makedirs(TMP,exist_ok=True)
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../models/creatures/')
def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=1;return s
def load(uid):
    old=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=SRC+uid+'.glb');return [o for o in bpy.data.objects if o not in old]
def co(o,world=True):
    a=np.empty(len(o.data.vertices)*3,np.float32);o.data.vertices.foreach_get('co',a);a=a.reshape(-1,3)
    if world:M=np.array(o.matrix_world);a=a@M[:3,:3].T+M[:3,3]
    return a.astype(np.float64)
def setco(o,P):o.data.vertices.foreach_set('co',np.asarray(P,np.float32).ravel());o.data.update()
def pick(o):
    bpy.ops.object.select_all(action='DESELECT');bpy.context.view_layer.objects.active=None
    for q in (o if isinstance(o,(list,tuple)) else [o]):q.select_set(True)
    bpy.context.view_layer.objects.active=o[0] if isinstance(o,(list,tuple)) else o
def bake_world(o):
    """去掉父物件與骨架修改器，把世界座標寫進頂點"""
    P=co(o);o.parent=None
    for m in list(o.modifiers):o.modifiers.remove(m)
    if o.data.users>1:o.data=o.data.copy()
    o.matrix_world.identity();setco(o,P);return P
def join(L,name):
    for o in L:bake_world(o)
    pick(L)
    if len(L)>1:bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active;o.name=name;o.vertex_groups.clear();return o
def weld(o,d):
    pick(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=d);bpy.ops.mesh.delete_loose();bpy.ops.object.mode_set(mode='OBJECT');return o
def smooth(o):
    pick(o);bpy.ops.object.shade_smooth()
    if o.data.has_custom_normals:bpy.ops.mesh.customdata_custom_splitnormals_clear()
def keep(o,mask):
    """只留下 mask 為真的頂點"""
    pick(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='DESELECT');bpy.ops.object.mode_set(mode='OBJECT');o.data.vertices.foreach_set('select',~np.asarray(mask,bool));bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_mode(type='VERT');bpy.ops.object.mode_set(mode='OBJECT');o.data.vertices.foreach_set('select',~np.asarray(mask,bool));bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.delete(type='VERT');bpy.ops.object.mode_set(mode='OBJECT');return o
def tris(o):o.data.calc_loop_triangles();return len(o.data.loop_triangles)
def decimate(o,n,group=None):
    t=tris(o)
    if t<=n:return o
    m=o.modifiers.new('d','DECIMATE');m.ratio=n/t;m.use_collapse_triangulate=True
    if group:m.vertex_group=group;m.vertex_group_factor=1.
    pick(o);bpy.ops.object.modifier_apply(modifier='d');return o
def copy(o,name):
    q=o.copy();q.data=o.data.copy();q.name=name;bpy.context.scene.collection.objects.link(q);return q
def image(name,n,color=(.5,.5,1,1),data=False):
    im=bpy.data.images.new(name,n,n,alpha=False,float_buffer=False);im.generated_color=color
    if data:im.colorspace_settings.name='Non-Color'
    return im
def bake(low,highs,kind,im,cage,margin=12):
    """把高模的顏色或起伏烘到低模的貼圖"""
    m=bpy.data.materials.new('bk_'+im.name);m.use_nodes=True;n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=im;m.node_tree.nodes.active=n;old=list(low.data.materials);low.data.materials.clear();low.data.materials.append(m);low.data.polygons.foreach_set('material_index',np.zeros(len(low.data.polygons),np.int32))
    s=bpy.context.scene;s.render.bake.use_selected_to_active=bool(highs);s.render.bake.cage_extrusion=cage;s.render.bake.max_ray_distance=cage*2.2;s.render.bake.margin=margin;s.render.bake.use_pass_direct=False;s.render.bake.use_pass_indirect=False;s.render.bake.use_pass_color=True
    bpy.ops.object.select_all(action='DESELECT')
    for h in highs:h.hide_render=False;h.select_set(True)
    low.select_set(True);bpy.context.view_layer.objects.active=low;bpy.ops.object.bake(type=kind,use_selected_to_active=bool(highs),margin=margin,use_clear=True);return im
def pixels(im):
    a=np.empty(im.size[0]*im.size[1]*im.channels,np.float32);im.pixels.foreach_get(a);return a.reshape(im.size[1],im.size[0],im.channels)[::-1]
def save_np(a,path,q=88):
    from PIL import Image;Image.fromarray((np.clip(a[...,:3],0,1)*255+.5).astype(np.uint8)).save(path,quality=q)
def ss(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def centerline(P,lo,hi,n=60,top=.30,s=3.):
    """身體中線：只看背側（鰭在下面不會干擾），回傳每一段的 x 中心與高度中心"""
    from scipy.ndimage import gaussian_filter1d as g
    e=np.linspace(lo,hi,n+1);Y=(e[:-1]+e[1:])/2;X=[];Z=[];w=(hi-lo)/n
    for y in Y:
        q=P[np.abs(P[:,1]-y)<w*.9]
        if len(q)<4:X.append(np.nan);Z.append(np.nan);continue
        a,b=q[:,2].min(),q[:,2].max();t=q[q[:,2]>b-(b-a)*top];X.append((t[:,0].min()+t[:,0].max())/2);Z.append((a+b)/2)
    X,Z=np.array(X),np.array(Z);k=~np.isnan(X);X=np.interp(Y,Y[k],X[k]);Z=np.interp(Y,Y[k],Z[k]);return Y,g(X,s,mode='nearest'),g(Z,s,mode='nearest')
def straighten(P,Y,X):
    """沿著左右彎的中線拉直：回傳 (左右, 沿身長, 高)"""
    d=np.gradient(X,Y);L=np.r_[0,np.cumsum(np.hypot(np.diff(X),np.diff(Y)))];C=np.stack([X,Y],1);T=np.stack([d,np.ones_like(d)],1);T/=np.linalg.norm(T,axis=1,keepdims=True)
    from scipy.spatial import cKDTree
    f=np.linspace(0,len(Y)-1,len(Y)*8);i=np.arange(len(Y));Cf=np.stack([np.interp(f,i,C[:,0]),np.interp(f,i,C[:,1])],1);Tf=np.stack([np.interp(f,i,T[:,0]),np.interp(f,i,T[:,1])],1);Tf/=np.linalg.norm(Tf,axis=1,keepdims=True);Lf=np.interp(f,i,L)
    _,j=cKDTree(Cf).query(P[:,:2]);r=P[:,:2]-Cf[j];s=Lf[j]+(r*Tf[j]).sum(1);u=r[:,0]*Tf[j,1]-r[:,1]*Tf[j,0];return np.stack([u,s,P[:,2]],1)
def rig(name,J,W,meshes):
    """J：[(名字, 父, 頭座標)]；W：{物件名: (頂點數, 骨數) 權重}。骨頭都朝 -Y（頭的方向），輸出後方向一致"""
    A=bpy.data.armatures.new(name);R=bpy.data.objects.new(name,A);bpy.context.scene.collection.objects.link(R);pick(R);bpy.ops.object.mode_set(mode='EDIT')
    for n,p,h in J:
        b=A.edit_bones.new(n);b.head=Vector(h);b.tail=Vector(h)+Vector((0,-.25,0));b.roll=0
        if p:b.parent=A.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in meshes:
        w=W[o.name];o.vertex_groups.clear();top=np.argsort(-w,1)[:,:4];k=np.zeros_like(w);r=np.arange(len(w))[:,None];k[r,top]=w[r,top];k/=np.maximum(k.sum(1,keepdims=True),1e-9)
        for i,(n,_,_) in enumerate(J):
            g=o.vertex_groups.new(name=n);v=np.where(k[:,i]>.004)[0]
            for a in np.unique(np.round(k[v,i],3)):g.add(v[np.round(k[v,i],3)==a].tolist(),float(a),'REPLACE')
        o.parent=R;m=o.modifiers.new('a','ARMATURE');m.object=R
    return R
def mat(o,name,col,nor=None,rough=.55):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=rough
    if col:n=t.nodes.new('ShaderNodeTexImage');n.image=bpy.data.images.load(col);t.links.new(n.outputs[0],b.inputs['Base Color'])
    if nor:
        n=t.nodes.new('ShaderNodeTexImage');n.image=bpy.data.images.load(nor);n.image.colorspace_settings.name='Non-Color';k=t.nodes.new('ShaderNodeNormalMap');t.links.new(n.outputs[0],k.inputs['Color']);t.links.new(k.outputs[0],b.inputs['Normal'])
    o.data.materials.clear();o.data.materials.append(m);o.data.polygons.foreach_set('material_index',np.zeros(len(o.data.polygons),np.int32));return m
def export(path,objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0];bpy.ops.export_scene.gltf(filepath=path,export_format='GLB',use_selection=True,export_animations=False,export_skins=True,export_yup=True,export_tangents=False,export_image_format='AUTO',export_apply=False,export_morph=False,export_def_bones=False,export_vertex_color='ACTIVE',export_all_vertex_colors=False);print('  寫出',os.path.basename(path),os.path.getsize(path)//1024,'KB')

def chain(y,joints,soft=.35):
    """沿身長的骨鏈權重：joints＝由前到後的關節位置；每個關節前後各留一段混合"""
    J=np.asarray(joints,float);n=len(J);assert (np.diff(J)>0).all(),"關節要由前到後";W=np.zeros((len(y),n));seg=np.diff(J)
    c=np.zeros((len(y),n+1));c[:,0]=1
    for i in range(1,n):
        d=min(seg[i-1],seg[i] if i<n-1 else seg[i-1])*soft;c[:,i]=ss(J[i]-d,J[i]+d,y)
    for i in range(n):W[:,i]=c[:,i]-c[:,i+1]
    return W
def hull(P,Y,top=.5):
    """不算鰭的身體斷面：每一段的中心高、半寬、半高（鰭長在下半身，半寬只看上半身）"""
    from scipy.ndimage import gaussian_filter1d as g
    w=(Y[1]-Y[0])*.9;zc=[];rx=[];rz=[]
    for y in Y:
        q=P[np.abs(P[:,1]-y)<w]
        if len(q)<6:zc.append(np.nan);rx.append(np.nan);rz.append(np.nan);continue
        b=q[:,2].max();m=np.median(q[:,2]);core=q[np.abs(q[:,0])<np.percentile(np.abs(q[q[:,2]>m][:,0]),98)*1.05+1e-3];a=core[:,2].min();c=(a+b)/2;zc.append(c);rx.append(np.abs(q[q[:,2]>c][:,0]).max());rz.append((b-a)/2)
    o=[]
    for v in(zc,rx,rz):v=np.array(v);k=~np.isnan(v);o.append(g(np.interp(Y,Y[k],v[k]),1.5,mode='nearest'))
    return o
def vcol(o,c):
    """頂點色（線性），輸出時是 COLOR_0"""
    for a in list(o.data.color_attributes):o.data.color_attributes.remove(a)
    a=o.data.color_attributes.new('Color','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.concatenate([np.clip(c,0,1),np.ones((len(c),1))],1).astype(np.float32).ravel());o.data.color_attributes.active_color=a;o.data.color_attributes.render_color_index=0
def uvs(o):
    """每個頂點的一組貼圖座標（取第一個角）"""
    n=len(o.data.loops);v=np.empty(n,np.int32);o.data.loops.foreach_get('vertex_index',v);u=np.empty(n*2,np.float32);o.data.uv_layers.active.data.foreach_get('uv',u);u=u.reshape(-1,2);r=np.zeros((len(o.data.vertices),2),np.float32);r[v[::-1]]=u[::-1];return r
def sample(img,uv,r):
    """貼圖顏色（線性），先模糊半徑 r 像素"""
    import cv2;a=np.clip(img[...,:3],0,1).astype(np.float32);a=np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4).astype(np.float32);a=cv2.GaussianBlur(a,(0,0),r) if r else a;h,w=a.shape[:2];x=np.clip((uv[:,0]%1)*w,0,w-1).astype(int);y=np.clip((1-uv[:,1]%1)*h,0,h-1).astype(int);return a[y,x]

def outward(o):
    """面的朝向統一往外，烘貼圖才不會打到對面"""
    pick(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');return o

def base_image(m):
    """材質的底色貼圖：接到 Base Color／Color 的那一張，找不到就取第一張一般色彩的貼圖"""
    I=[n for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image]
    for n in I:
        q=[l.to_node for o in n.outputs for l in o.links];seen=0
        while q and seen<40:
            k=q.pop();seen+=1
            for l in [l for o in k.outputs for l in o.links]:
                if l.to_socket.name in('Base Color','Color') and l.to_node.type in('BSDF_PRINCIPLED','BSDF_DIFFUSE','EMISSION','BACKGROUND'):return n.image
                q.append(l.to_node)
        for o in n.outputs:
            for l in o.links:
                if l.to_socket.name in('Base Color','Color') and l.to_node.type in('BSDF_PRINCIPLED','BSDF_DIFFUSE','EMISSION','BACKGROUND'):return n.image
    for n in I:
        if n.image.colorspace_settings.name=='sRGB':return n.image
    return I[0].image
def skin_color(o,r):
    """每個頂點原本貼圖的顏色（線性、先模糊），支援多材質"""
    uv=uvs(o);mi=np.empty(len(o.data.polygons),np.int32);o.data.polygons.foreach_get('material_index',mi);lt=np.empty(len(o.data.polygons),np.int32);o.data.polygons.foreach_get('loop_total',lt);v=np.empty(len(o.data.loops),np.int32);o.data.loops.foreach_get('vertex_index',v);vm=np.zeros(len(o.data.vertices),np.int32);vm[v]=np.repeat(mi,lt);c=np.zeros((len(uv),3))
    for i,m in enumerate(o.data.materials):
        k=vm==i
        if k.any():c[k]=sample(pixels(base_image(m)),uv[k],r)
    return c
def plain(m,rough,name):
    """只留底色貼圖，粗糙度給固定值（原本的光澤圖太亮，像塑膠）"""
    im=base_image(m);m.name=name;t=m.node_tree;t.nodes.clear();b=t.nodes.new('ShaderNodeBsdfPrincipled');o=t.nodes.new('ShaderNodeOutputMaterial');t.links.new(b.outputs[0],o.inputs[0]);n=t.nodes.new('ShaderNodeTexImage');n.image=im;t.links.new(n.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=0
def parts(o):
    """相連的一塊一塊（一顆牙齒一塊）"""
    from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
    e=np.empty(len(o.data.edges)*2,np.int32);o.data.edges.foreach_get('vertices',e);e=e.reshape(-1,2);n=len(o.data.vertices);return cc(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)),False)[1]

def freeze(objs,name):
    """把骨架目前的姿勢寫死成網格（材質、貼圖座標都留著），多個合成一個"""
    dg=bpy.context.evaluated_depsgraph_get();N=[]
    for o in objs:
        e=o.evaluated_get(dg);m=bpy.data.meshes.new_from_object(e,preserve_all_data_layers=True,depsgraph=dg);q=bpy.data.objects.new(name+'_',m);q.matrix_world=o.matrix_world.copy();bpy.context.scene.collection.objects.link(q);N.append(q)
    r=join(N,name)
    for q in list(bpy.data.objects):
        if q is not r:bpy.data.objects.remove(q)
    return r
def atlas(o,slots,path,W,H,tone=None):
    """把幾個材質的貼圖排進同一張：slots＝{材質名片段:(x,y,寬,高)}，改寫貼圖座標，只剩一個材質（一次繪製）"""
    import cv2;A=np.zeros((H,W,3),np.float32)+.2;mi=np.empty(len(o.data.polygons),np.int32);o.data.polygons.foreach_get('material_index',mi);lt=np.empty(len(o.data.polygons),np.int32);o.data.polygons.foreach_get('loop_total',lt);lm=np.repeat(mi,lt);u=np.empty(len(lm)*2,np.float32);L=o.data.uv_layers.active;L.data.foreach_get('uv',u);u=u.reshape(-1,2);out=u.copy()
    for i,m in enumerate(o.data.materials):
        k=next((k for k in slots if k in m.name),None);assert k,m.name;x,y,w,h=slots[k];a=pixels(base_image(m))[...,:3].copy();a=tone(k,a) if tone else a;A[y:y+h,x:x+w]=cv2.resize(a.astype(np.float32),(w,h),interpolation=cv2.INTER_AREA);q=lm==i;v=np.clip(u[q]-np.floor(np.clip(u[q],None,.99999)),.003,.997);out[q,0]=(x+v[:,0]*w)/W;out[q,1]=1-(y+(1-v[:,1])*h)/H
    L.data.foreach_set('uv',out.astype(np.float32).ravel());save_np(A,path,90)

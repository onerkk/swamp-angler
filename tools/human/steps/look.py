"""python3 look.py gh|mer 表情=量,… 輸出 w h 方位,… 中心z 高度 [夜]：貼好圖的樣子"""
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.dirname(HERE),HERE];WORK=os.environ.get('HUMAN_WORK','./');HEAD=os.environ.get('HUMAN_HEAD','./head_src/')
import sys,math,pickle,bpy,numpy as np;pass
import rn
def mat(name,col,nr=None,rough=.4,sss=0,spec=.5,emi=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;N=m.node_tree;b=N.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=rough;b.inputs['Specular IOR Level'].default_value=spec
    if isinstance(col,str):t=N.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(col);N.links.new(t.outputs[0],b.inputs['Base Color'])
    else:b.inputs['Base Color'].default_value=(*col,1)
    if nr:
        t=N.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(nr);t.image.colorspace_settings.name='Non-Color';sp=N.nodes.new('ShaderNodeSeparateColor');N.links.new(t.outputs[0],sp.inputs[0]);N.links.new(sp.outputs[2],b.inputs['Roughness']);cb=N.nodes.new('ShaderNodeCombineColor');cb.inputs[2].default_value=1;N.links.new(sp.outputs[0],cb.inputs[0]);N.links.new(sp.outputs[1],cb.inputs[1]);nm=N.nodes.new('ShaderNodeNormalMap');N.links.new(cb.outputs[0],nm.inputs[1]);N.links.new(nm.outputs[0],b.inputs['Normal'])
    if sss:b.inputs['Subsurface Weight'].default_value=sss;b.inputs['Subsurface Radius'].default_value=(1,.35,.2);b.inputs['Subsurface Scale'].default_value=.006
    return m
def mesh(s,v,f,uv,m,name='m'):
    me=bpy.data.meshes.new(name);me.from_pydata(np.asarray(v).tolist(),[],np.asarray(f).tolist());me.update();l=me.uv_layers.new();q=uv.reshape(-1,2).copy();q[:,1]=1-q[:,1];l.data.foreach_set('uv',q.ravel());me.materials.append(m);o=bpy.data.objects.new(name,me);s.collection.objects.link(o)
    for p in me.polygons:p.use_smooth=True
    return o
def person(s,w,ex,eyes=None):
    R=pickle.load(open(f'{w}_join.pkl','rb'));U=np.load(f'{w}_uv.npz');P=R['v'].copy();jaw=0
    for k,a in ex.items():P=P+(R['morph'][k]*a if k in R['morph'] else 0)
    D=WORK+'';h=R['part']==0;S=.25 if w=='gh' else .35
    o1=mesh(s,P,R['f'][h],U['uvh'],mat('h',D+w+'_head_c.png',D+w+'_head_n.png',sss=S));o2=mesh(s,P,R['f'][U['mb']],U['uvb'],mat('b',D+w+'_body_c.png',D+w+'_body_n.png',sss=S))
    T=HEAD+''
    for q in R['inner']:
        v=q['v']+q['jaw']*ex.get('jaw',0)+q['scream']*ex.get('scream',0);f=D+w+'_mouth.png';import os;mesh(s,v,q['f'],q['uv'],mat(q['name'],f if os.path.exists(f) else T+'2.png',rough=.2))
    f=D+w+'_eye.png';em=mat('e',f if os.path.exists(f) else T+'4.png',rough=.04)
    for q in R['eyes']:mesh(s,q['v'],q['f'],q['uv'],em)
    return R
if __name__=='__main__':
    w,ex,out,W,H,az,cz,hh=sys.argv[1],{k.split('=')[0]:float(k.split('=')[1]) for k in sys.argv[2].split(',') if '=' in k},sys.argv[3],int(sys.argv[4]),int(sys.argv[5]),[float(x) for x in sys.argv[6].split(',')],float(sys.argv[7]),float(sys.argv[8]);night=len(sys.argv)>9
    s=rn.scene(W,H,24);R=person(s,w,ex);z=R['v'][:,2].max()-.12
    if night:s.world.node_tree.nodes['Background'].inputs[0].default_value=(.05,.08,.13,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.5;rn.light(s,(-.6,-.5,1.2),9,.25,(0,-.05,z),(.62,.78,1));rn.light(s,(.5,-.9,-.35),2.2,.12,(0,-.05,z),(1,.72,.42))
    else:rn.light(s,(-.6,-.8,.6),14,.5,(0,-.1,z),(1,.96,.9));rn.light(s,(.8,-.4,.1),4,.6,(0,-.1,z),(.75,.85,1));rn.light(s,(.3,.7,.5),7,.4,(0,0,z))
    rn.shots(s,out,cz,hh,az,fov=20,cy=-.04)

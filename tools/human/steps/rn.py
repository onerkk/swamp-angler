"""python3 rn.py out.jpg w h 中心z 高度 方位,… 檔案.npz …：素模渲染"""
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.dirname(HERE),HERE];WORK=os.environ.get('HUMAN_WORK','./');HEAD=os.environ.get('HUMAN_HEAD','./head_src/')
import bpy,sys,math,numpy as np
from mathutils import Vector
def scene(w,h,spp=16):
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=spp;s.cycles.use_denoising=True;s.render.resolution_x=w;s.render.resolution_y=h;s.render.image_settings.file_format='JPEG';s.view_settings.view_transform='AgX'
    W=bpy.data.worlds.new('w');s.world=W;W.use_nodes=True;W.node_tree.nodes['Background'].inputs[0].default_value=(.4,.45,.52,1);W.node_tree.nodes['Background'].inputs[1].default_value=.6;return s
def light(s,p,e,sz,at=(0,0,1),col=(1,1,1)):
    l=bpy.data.lights.new('l','AREA');l.energy=e;l.size=sz;l.color=col;o=bpy.data.objects.new('l',l);o.location=Vector(at)+Vector(p);o.rotation_euler=(-Vector(p)).to_track_quat('-Z','Y').to_euler();s.collection.objects.link(o)
def add(s,v,f,name='m',col=(.62,.5,.44),rough=.5):
    me=bpy.data.meshes.new(name);me.from_pydata(np.asarray(v).tolist(),[],[list(map(int,q)) for q in f]);me.update();o=bpy.data.objects.new(name,me);s.collection.objects.link(o)
    for p in me.polygons:p.use_smooth=True
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;me.materials.append(m);return o
def shots(s,out,cz,H,az,cx=0,cy=0,el=2,fov=20):
    from PIL import Image;ims=[]
    for i,a in enumerate(az):
        C=bpy.data.cameras.new('c');C.angle=math.radians(fov);o=bpy.data.objects.new('c',C);A,E=math.radians(a),math.radians(el);n=Vector((math.sin(A)*math.cos(E),-math.cos(A)*math.cos(E),math.sin(E)));asp=s.render.resolution_x/s.render.resolution_y;d=H/2/math.tan(math.radians(fov/2))*(1 if asp>1 else 1)/(1 if asp<=1 else 1/asp)
        o.location=Vector((cx,cy,cz))+n*d;o.rotation_euler=(-n).to_track_quat('-Z','Y').to_euler();s.collection.objects.link(o);s.camera=o;s.render.filepath='/tmp/_rn.jpg';bpy.ops.render.render(write_still=True);ims.append(Image.open('/tmp/_rn.jpg').copy())
    W=Image.new('RGB',(sum(i.width for i in ims),ims[0].height));x=0
    for i in ims:W.paste(i,(x,0));x+=i.width
    W.save(out,quality=88)
if __name__=='__main__':
    out,w,h,cz,H,az=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),float(sys.argv[4]),float(sys.argv[5]),[float(x) for x in sys.argv[6].split(',')]
    s=scene(w,h);light(s,(-1.6,-2,1.6),90,1.2);light(s,(2,-1,.4),25,1.6,col=(.75,.85,1));light(s,(1,2,1),50,.8)
    for i,F in enumerate(sys.argv[7:]):
        d=np.load(F);add(s,d['v'],d['f'])
    shots(s,out,cz,H,az)

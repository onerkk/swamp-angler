import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.dirname(HERE),HERE];WORK=os.environ.get('HUMAN_WORK','./');HEAD=os.environ.get('HUMAN_HEAD','./head_src/')
import bpy,json,sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=os.environ.get('ROCKETBOX','./rocketbox')+'/Assets/Avatars/Adults/Female_Adult_04/Export/Female_Adult_04.fbx')
a=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
print(a.matrix_world, a.scale[:])
out={}
for b in a.data.bones:
    h=a.matrix_world@b.head_local;out[b.name]=dict(p=b.parent.name if b.parent else None,h=[round(x,4) for x in h],m=[[round(x,5) for x in r] for r in (a.matrix_world@b.matrix_local)])
json.dump(out,open('rb_rest.json','w'))
for k,v in out.items():
    if not any(s in k for s in('Eye','Brow','Lip','Cheek','Mouth','Nose','Jaw','Tongue','Lid','Masseter')):print(k,v['p'],v['h'])
for o in bpy.data.objects:
    if o.type=='MESH':print(o.name,len(o.data.vertices),[m.name for m in o.data.materials],[g.name for g in o.vertex_groups][:6])

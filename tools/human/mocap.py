"""動作庫（微軟 Rocketbox，MIT）的真人動作 → 每格每根骨頭在空間裡的朝向。python3 mocap.py 輸出.npz 名稱=檔名 …"""
import bpy,sys,os,urllib.request,numpy as np
RB='https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets/Animations/all_animations_max_motextr_';D=os.environ.get('MOCAP','./mocap')
def get(f):
    o=D+f.replace('/','_')+'.fbx'
    if not os.path.exists(o):os.makedirs(D,exist_ok=True);urllib.request.urlretrieve(RB+urllib.request.quote(f)+'.max.fbx',o)
    return o
if __name__=='__main__':
    out={};fps=20
    for a in sys.argv[2:]:
        k,f=a.split('=');f,*r=f.split(':');bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.fbx(filepath=get(f));s=next(o for o in bpy.data.objects if o.type=='ARMATURE');act=s.animation_data.action;a0,b0=act.frame_range;t0,t1=(float(x) for x in r[0].split('-')) if r else (0,(b0-a0)/30);n=int(round((t1-t0)*fps));sc=bpy.context.scene;Q={};P=[]
        for i in range(n+1):
            fr=a0+(t0+i/fps)*30;sc.frame_set(int(fr),subframe=fr-int(fr));W=s.matrix_world.to_quaternion()
            for b in s.pose.bones:q=W@b.matrix.to_quaternion();Q.setdefault(b.name,[]).append((q.x,q.y,q.z,q.w))
            P.append(tuple(s.matrix_world@s.pose.bones['Bip01 Pelvis'].head))
        for b,q in Q.items():out[k+'|'+b]=np.array(q,np.float32)
        out[k+'|pel']=np.array(P,np.float32);print(k,f,'秒',round((b0-a0)/30,2),'取',n+1,'骨盆',np.round(P[0],2),np.round(P[-1],2),flush=True)
    np.savez(sys.argv[1],fps=fps,**out)

"""水鬼的衣服：泡了三十年的白色長洋裝。先貼著身體長出一件，再用布料模擬讓它垂下、起皺、貼在身上，最後減面並把皺褶烘焙成法線"""
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.dirname(HERE),HERE];WORK=os.environ.get('HUMAN_WORK','./');HEAD=os.environ.get('HUMAN_HEAD','./head_src/')
import sys,pickle,numpy as np,bpy;pass
from head import loopcut,SM
from merge import ring
from hair import vnormals,nz
def garment(R):
    v,f=R['v'],R['f'];b=list(R['bones']);J=dict(zip(b,R['head']));W=R['W'];pz=J['Bip01 Pelvis'][2];nk=J['Bip01 Neck'];n=vnormals(v,f);w=lambda k:W[:,b.index('Bip01 '+k)]
    # 留下軀幹與手臂（到前臂中段）
    P,F=v+n*.007,f;A=np.zeros((len(F),3,1));body=R['part'][:]==2;F=F[body];A=A[body]
    def cut(P,F,nn,d):q,g,a,u,s=loopcut(P,F,np.zeros((len(F),3,1)),np.array(nn,float),d);return q,g
    P,F=cut(P,F,(0,0,1),pz-.035)                                     # 臀部以下另外做裙子
    P,F=cut(P,F,(0,-.62,-.78),-(nk[2]-.030)*.78-.62*(nk[1]-.030))    # 領口：前低後高，蓋住肩膀
    for s,k in((1,'L'),(-1,'R')):
        a,c=J[f'Bip01 {k} Forearm'],J[f'Bip01 {k} Hand'];d=(c-a)/np.linalg.norm(c-a);m=a+(c-a)*.80;side=P[F].mean(1)[:,0]*s>.18
        q,g=cut(P,F[side],-d,-(d@m));o=F[~side];F=np.concatenate([o,g+len(P)]);P=np.concatenate([P,q])
    k=np.round(P/1e-5).astype(np.int64);_,i,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);F=inv.ravel()[F];P=P[i];F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])];u=np.unique(F);mp=-np.ones(len(P),int);mp[u]=np.arange(len(u));P,F=P[u],mp[F]
    # 細分一次：皺褶才折得出來
    from trimesh.remesh import subdivide;P,F=subdivide(P,F)
    # 裙子：從臀圍那一圈往下，稍微散開
    L=[l for l in ring(P,F) if P[l][:,2].max()<pz+.02];L=max(L,key=len);L=np.array(L);c=P[L].mean(0);a=np.arctan2(P[L][:,1]-c[1],P[L][:,0]-c[0]);o=np.argsort(a);L=L[o];hem=.30;rows=54;z0=P[L][:,2].mean();base=P[L];off=base-c;off[:,2]=0;prev=L;rng=np.random.default_rng(4);G=[F]
    for r in range(1,rows+1):
        t=r/rows;q=c+off*(1+.55*t**.8)+nz(off)*(.026*np.sin(np.arange(len(L))*2*np.pi*13/len(L)+t*1.4)*SM(0,.4,t))[:,None];q[:,2]=z0+(hem-z0)*t;i0=len(P);P=np.concatenate([P,q]);cur=np.arange(i0,i0+len(L));nx=np.roll(np.arange(len(L)),-1);G+=[np.stack([prev,cur,cur[nx]],1),np.stack([prev,cur[nx],prev[nx]],1)];prev=cur
    F=np.concatenate(G);nn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);tq=P[F].mean(1);out=((tq-np.array([0,c[1],0]))*[1,1,0]*nn).sum(1);sk=tq[:,2]<z0
    if (out[sk]>0).mean()<.5:F[sk]=F[sk][:,[0,2,1]]
    return P,F,z0
def simulate(R,P,F,z0,frames=55):
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
    def obj(name,v,f):
        me=bpy.data.meshes.new(name);me.from_pydata(v.tolist(),[],f.tolist());me.update();o=bpy.data.objects.new(name,me);s.collection.objects.link(o);return o
    B=obj('body',R['v'],R['f']);bpy.context.view_layer.objects.active=B;m=B.modifiers.new('c','COLLISION');B.collision.thickness_outer=.004;B.collision.cloth_friction=18
    D=obj('dress',P,F);bpy.context.view_layer.objects.active=D;D.select_set(True)
    J=dict(zip(R['bones'],R['head']));nk=J['Bip01 Neck'];g=D.vertex_groups.new(name='pin');edge={i for l in ring(P,F) for i in l if P[l][:,2].mean()>nk[2]-.12}
    for i in range(len(P)):
        w=1. if i in edge else float(SM(nk[2]-.065,nk[2]-.040,P[i,2])*(abs(P[i,0])<.15))*.9
        if w>.01:g.add([i],w,'REPLACE')
    c=D.modifiers.new('cloth','CLOTH');q=c.settings;q.quality=6;q.mass=.35;q.air_damping=1.2;q.tension_stiffness=22;q.compression_stiffness=18;q.shear_stiffness=6;q.bending_stiffness=.06;q.vertex_group_mass='pin';q.pin_stiffness=1;q.shrink_min=-.16;c.collision_settings.collision_quality=3;c.collision_settings.distance_min=.004;c.point_cache.frame_end=frames
    s.frame_end=frames;s.gravity=(0,0,-9.81)
    for k in range(1,frames+1):s.frame_set(k)
    e=D.evaluated_get(bpy.context.evaluated_depsgraph_get());me=e.to_mesh();out=np.array([v.co for v in me.vertices]);return out
if __name__=='__main__':
    import time,rn;R=pickle.load(open('gh_join.pkl','rb'));P,F,z0=garment(R);print('布料',len(P),len(F),flush=True);t=time.time();Q=simulate(R,P,F,z0);print('模擬秒',round(time.time()-t),'裙襬',np.round(Q[:,2].min(),2));np.savez('gh_dress_hi.npz',v=Q,f=F,rest=P,z0=z0)
    s=rn.scene(420,640,14);rn.light(s,(-1.6,-2,1.6),90,1.2);rn.light(s,(2,-1,.4),25,1.6,col=(.75,.85,1));rn.light(s,(1,2,1),50,.8);rn.add(s,R['v'],R['f'],'b');rn.add(s,Q,F,'d',(.75,.74,.7),.6);rn.shots(s,'/tmp/gd.jpg',.80,1.68,[0,50,180])

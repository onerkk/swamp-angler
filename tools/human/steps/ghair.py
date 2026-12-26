"""水鬼的頭髮：及腰的濕黑髮，中分，前面一大片垂下來蓋住臉，只從縫裡露出左眼"""
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.dirname(HERE),HERE];WORK=os.environ.get('HUMAN_WORK','./');HEAD=os.environ.get('HUMAN_HEAD','./head_src/')
import sys,pickle,numpy as np;pass
from hair import *
def build(seed=11):
    rng=np.random.default_rng(seed);R=pickle.load(open('gh_join.pkl','rb'));v,f=R['v'],R['f'];n=vnormals(v,f);org=np.nan_to_num(R['org'],nan=-99);isH=np.zeros(len(v),bool);isH[np.unique(f[R['part']==0])]=1
    m=isH&scalp_mask(org)&(org[:,2]>10);idx=np.where(m)[0];B=Body(v,f);hc=np.array([0,R['eyec'][0][1]+.07,R['eyec'][0][2]+.03]);zt=v[:,2].max()
    mid=idx[(np.abs(org[idx,0])<2.6)];pk=np.r_[idx[sample(v[idx],185,rng)],mid[sample(v[mid],34,rng)]];
    # 分線兩側各鋪一排，濕髮才會從正中間往兩邊倒，不露頭皮
    import trimesh;from scipy.spatial import cKDTree;tm=trimesh.Trimesh(v,f[R['part']==0],process=False);sc_=R['scale'];T_=R['T'];ln=np.array([[s_*(.0014+.0012*rng.random()),y_*sc_+T_[1],2.2] for s_ in(1,-1) for y_ in np.linspace(-11.2,7.5,42)]);loc,_,_=tm.ray.intersects_location(ln,np.repeat([[0,0,-1.]],len(ln),0),multiple_hits=False);kv=idx[cKDTree(v[idx]).query(loc)[1]]
    root=np.concatenate([v[pk],loc]);nor=np.concatenate([n[pk],n[kv]]);o=np.concatenate([org[pk],np.c_[(loc[:,0]-T_[0])/sc_,(loc[:,1]-T_[1])/sc_,(loc[:,2]-T_[2])/sc_]]);x,y,z=o[:,0],o[:,1],o[:,2];side=np.where(np.abs(x)<.7,np.where(x>0,1.,-1.),np.where(x+rng.normal(0,.4,len(x))>0.15,1.,-1.))
    # 前面這一圈有一半往臉前垂
    frontish=SM(-9.0,-12.5,y)*SM(33,35.5,z);face=(rng.random(len(x))<frontish*1.15);L=np.where(face,.50+.12*rng.random(len(x)),.66+.12*rng.random(len(x)))*np.where(z<24,.86,1.)
    drift=np.where(face,rng.normal(0,.10,len(x)),0)
    def comb(p,t):
        r=p-hc;d=np.zeros_like(p);top=SM(.02,.10,r[:,2])
        d[:,0]=side*(.9*top+.10);d[:,1]=.55*top;d[:,2]=-.35-.8*(1-top)
        ff=np.stack([.16*np.sign(r[:,0])*(np.abs(r[:,0])<.05)+drift+side*.10*top,-.9*top-.05,-.55-.7*(1-top)],1);return np.where(face[:,None],ff,d)
    grav=lambda t:np.clip(np.full(len(x),.10+1.05*t),0,.93);lay=rng.random(len(x))
    off=lambda t:(.0035+.010*lay)*(.45+.55*SM(.0,.22,t))+np.where(face,.012,.003)*SM(.02,.2,t)
    # 濕成一撮一撮
    cl=sample(root,46,rng);c=np.argmin(((root[:,None]-root[cl][None])**2).sum(-1)+(face[:,None]!=face[cl][None])*1.,1)
    P,N=grow(root,nor,comb,L,24,B,off,grav,(.0035,2.2),rng,(c,.50),None,.0004)
    # 露一隻眼：擋在左眼前面的幾束往旁邊撥
    E=R['eyec'][0]
    def slit(P):
        q=P-E;lim=np.interp(q[...,2],[-.115,-.07,-.03,.0,.022,.045,.066],[0,.010,.020,.0235,.021,.012,0])*(q[...,1]<.035);d=np.maximum(0,lim-np.abs(q[...,0]-.001));P[...,0]+=np.where(q[...,0]>.001,1,-1)*d;return P
    P=slit(P)
    for _ in range(9):P[:,1:-1]+=.5*(.5*(P[:,:-2]+P[:,2:])-P[:,1:-1])
    sh=P.shape;P=B.out(P.reshape(-1,3),.0035)[0].reshape(sh)
    for _ in range(3):P[:,1:-1]+=.4*(.5*(P[:,:-2]+P[:,2:])-P[:,1:-1])
    # 磨順之後會切進頭皮：最後再推出來一次
    P=slit(P)
    for _ in range(2):P[:,1:-1]+=.35*(.5*(P[:,:-2]+P[:,2:])-P[:,1:-1])
    P=slit(P)
    for _ in range(2):P[:,1:]=B.out(P[:,1:].reshape(-1,3),.0042)[0].reshape(P[:,1:].shape)
    w=lambda t,i:(.022+.012*lay[i])*(.52+.48*SM(0,.13,t))*(1-.70*SM(.35,1.,t))*(1.15 if not face[i] else .95)
    k=8;st=[((s+.02)/k,(s+.98)/k) for s in range(k)];pick=[st[int(rng.integers(0,6))] if lay[i]<.86 else st[int(rng.integers(6,8))] for i in range(len(x))]
    V,NN,U,TA,F,T,ID=ribbons(P,N,w,pick,rng,cross=.12,twist=.18)
    J,own,ow=chains(P,9,4,rng);return dict(v=V,n=NN,uv=U,tan=TA,f=F,t=T,id=ID,J=J,own=own,ow=ow,face=face,P=P)
if __name__=='__main__':
    import bpy,look,rn
    H=build();pickle.dump(H,open('gh_hair.pkl','wb'));print('髮片',len(H['own']),'面',len(H['f']),'蓋臉',int(H['face'].sum()),'鏈長',np.round(np.linalg.norm(H['J'][:,-1]-H['J'][:,0],axis=1),2))
    s=rn.scene(520,620,20);ex={} if len(sys.argv)<2 else {k.split('=')[0]:float(k.split('=')[1]) for k in sys.argv[1].split(',')};R=look.person(s,'gh',ex);z=R['v'][:,2].max()-.12
    m=look.mat('hair',(.012,.011,.013),rough=.28);N_=m.node_tree;b=N_.nodes['Principled BSDF'];t=N_.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(WORK+'hair_wet.png');N_.links.new(t.outputs[1],b.inputs['Alpha']);look.mesh(s,H['v'],H['f'],H['uv'][H['f']],m,'hair')
    if len(sys.argv)>2:
        s.world.node_tree.nodes['Background'].inputs[0].default_value=(.05,.08,.13,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.5;rn.light(s,(-.6,-.5,1.2),9,.25,(0,-.05,z),(.62,.78,1));rn.light(s,(.5,-.9,-.35),2.2,.12,(0,-.05,z),(1,.72,.42))
    else:rn.light(s,(-.6,-.8,.6),14,.5,(0,-.1,z),(1,.96,.9));rn.light(s,(.8,-.4,.1),4,.6,(0,-.1,z),(.75,.85,1));rn.light(s,(.3,.7,.5),7,.4,(0,0,z))
    rn.shots(s,'/tmp/gh.jpg',z-.14,.78,[0,45,180],fov=20,cy=-.02)

"""霜汐的頭髮：及臀的銀白長髮，中分、大波浪，左右各有一束披到胸前，其餘散在背後"""
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.dirname(HERE),HERE];WORK=os.environ.get('HUMAN_WORK','./');HEAD=os.environ.get('HUMAN_HEAD','./head_src/')
import sys,pickle,numpy as np;pass
from hair import *
def build(seed=7,n=330):
    rng=np.random.default_rng(seed);R=pickle.load(open('mer_join.pkl','rb'));v,f=R['v'],R['f'];nv=vnormals(v,f);org=np.nan_to_num(R['org'],nan=-99);isH=np.zeros(len(v),bool);isH[np.unique(f[R['part']==0])]=1
    m=isH&scalp_mask(org)&(org[:,2]>10);idx=np.where(m)[0];cf=np.abs(v[f]).mean(1)[:,0];B=Body(v,f[~((cf>.175)&(v[f].mean(1)[:,2]<v[:,2].max()-.27))]);   # 手臂不算：遊戲裡手臂會動，頭髮由擺動鏈推到手臂前面或後面
    hc=np.array([0,R['eyec'][0][1]+.075,R['eyec'][0][2]+.03])
    top=idx[org[idx,2]>31];pk=np.r_[idx[sample(v[idx],n-100,rng)],top[sample(v[top],30,rng)]];pk=pk[~((np.abs(org[pk,0])<1.0)&(org[pk,1]<2))]
    # 分線：兩排髮根貼著中線，縫只有幾公釐寬
    import trimesh;from scipy.spatial import cKDTree;tm=trimesh.Trimesh(v,f[R['part']==0],process=False);sc_=R['scale'];T_=R['T'];ln=np.array([[s_*(.0012+.0008*rng.random()),y_*sc_+T_[1],2.] for s_ in(1,-1) for y_ in np.linspace(-14.6,6.5,72)]);loc,ir,_=tm.ray.intersects_location(ln,np.repeat([[0,0,-1.]],len(ln),0),multiple_hits=False);kv=idx[cKDTree(v[idx]).query(loc)[1]]
    root=np.concatenate([v[pk],loc]);nor=np.concatenate([nv[pk],nv[kv]]);o=np.concatenate([org[pk],np.c_[(loc[:,0]-T_[0])/sc_,(loc[:,1]-T_[1])/sc_,(loc[:,2]-T_[2])/sc_]]);x,y,z=o[:,0],o[:,1],o[:,2];N0=len(x);sink=np.r_[np.full(len(pk),.002),np.full(len(loc),-.0007)];side=np.where(np.abs(x)<.6,np.sign(x),np.where(x+rng.normal(0,.25,N0)>.0,1.,-1.))
    lay=rng.random(N0);lay[len(pk):]*=.16;front=SM(-3.,-9.,y)                       # 耳朵前面的髮根
    chest=(rng.random(N0)<front*.62)                              # 這些披到胸前
    L=(np.where(chest,.60,.74)+.10*rng.random(N0))*np.where(z<24,.86,1.)
    fr=SM(-11.5,-14.0,y)                                          # 額前這一排先往上再往兩側撥，臉才乾淨
    def comb(p,t):
        r=p-hc;d=np.zeros_like(p);topk=SM(.00,.10,r[:,2]);face=np.exp(-(r[:,0]/.075)**2)*(r[:,1]<-.02)
        bk=SM(6.,-1.,y);d[:,0]=side*((1.05*topk+.12)*(.12+.88*bk)+.75*face*(1-topk));d[:,1]=np.where(chest,.34,.92)*topk+np.where(chest,-.10,.30)*(1-topk)+.55*face;d[:,2]=.16*fr*SM(.18,0,t)-.18-.95*(1-topk);return d
    grav=lambda t:np.clip(np.full(N0,-.02+1.25*t),0,.90)
    nearp=np.exp(-(x/1.6)**2)*(z>30)
    off=lambda t:(.005+.017*lay)*((.35-.29*nearp)+(.65+.29*nearp)*SM(0,.16,t))*np.where(chest,.85,1.)
    cl=sample(root,62,rng);c=np.argmin(((root[:,None]-root[cl][None])**2).sum(-1)+(chest[:,None]!=chest[cl][None])*1.,1)
    P,N=grow(root,nor,comb,L,30,B,off,grav,None,rng,(c,.34),lambda t:.62*SM(.34,.16,t),sink)
    for _ in range(6):P[:,1:-1]+=.5*(.5*(P[:,:-2]+P[:,2:])-P[:,1:-1])
    # 臉要乾淨：眉眼、臉頰前面的髮絲往兩側撥
    ez=R['eyec'][0][2];ey=R['eyec'][0][1]
    def clear(P,side=side):
        z=P[...,2]-ez;lim=np.interp(z,[-.16,-.10,-.05,0,.018,.032,.046,.060,.072],[0,.052,.066,.071,.067,.054,.036,.014,0]);fr_=SM(ey+.062,ey+.030,P[...,1]);sx=np.where(np.abs(P[...,0])<.004,side[:,None] if P.ndim==3 else 1,np.sign(P[...,0]));d=np.maximum(0,lim-np.abs(P[...,0]))*fr_;P[...,0]+=sx*d;return P
    P=clear(P)
    for _ in range(4):P[:,1:-1]+=.4*(.5*(P[:,:-2]+P[:,2:])-P[:,1:-1])
    P=clear(P)
    # 肩膀外側：頭髮會滑到肩膀前面或後面，不會像披肩一樣撐在肩頭外
    shz=v[:,2].max()-.24
    def tuck(P):k=SM(shz+.09,shz-.03,P[...,2]);a=np.abs(P[...,0]);lim=np.where(chest[:,None],.105,.135)[:,:1];b_=np.where(a>lim,lim+.22*(a-lim),a);P[...,0]=np.sign(P[...,0])*(a+(b_-a)*k);return P
    P=tuck(P);P=B.out(P.reshape(-1,3),.006)[0].reshape(P.shape)
    for _ in range(5):P[:,1:-1]+=.4*(.5*(P[:,:-2]+P[:,2:])-P[:,1:-1])
    # 大波浪：同一撮的相位接近，從耳朵以下開始，越往下捲度越大
    t=np.linspace(0,1,P.shape[1]);ph=(rng.random(c.max()+1)*6.283)[c]+rng.normal(0,.35,N0);fq=(2.6+.8*rng.random(c.max()+1))[c];T=nz(np.gradient(P,axis=1));Bn=nz(np.cross(T,N));am=(.0125+.008*rng.random(N0))[:,None]*SM(.22,.62,t)[None];w=np.sin(fq[:,None]*t[None]*6.283+ph[:,None]);u=np.cos(fq[:,None]*t[None]*6.283+ph[:,None])
    P=P+Bn*(am*w)[...,None]+N*(am*.8*(u+.55))[...,None]
    sh=P.shape;P=clear(B.out(P.reshape(-1,3),.0045)[0].reshape(sh));P[:,1:-1]+=.35*(.5*(P[:,:-2]+P[:,2:])-P[:,1:-1])
    W=lambda t,i:(.021+.012*lay[i])*(.42+.58*SM(0,.10,t))*(1-.62*SM(.45,1.,t))
    k=8;st=[((s+.02)/k,(s+.98)/k) for s in range(k)];pick=[st[int(rng.integers(0,6))] if lay[i]<.80 else st[int(rng.integers(6,8))] for i in range(N0)]
    J,own,ow=chains(P,10,5,rng)
    # 貼著頭皮的底層：從分線往兩側密密鋪一層短髮束，頭頂才不會露出一條條頭皮
    cr=idx[(org[idx,2]>29.5)&(np.abs(org[idx,0])>.12)];ck=cr[sample(v[cr],150,rng)];rt2,nr2,oc=v[ck],nv[ck],org[ck];sd2=np.where(oc[:,0]>.0,1.,-1.);N2=len(ck);yy=oc[:,1]
    def comb2(p,t):r=p-hc;d=np.zeros_like(p);tk=SM(.00,.10,r[:,2]);bk=SM(6.,-1.,yy);d[:,0]=sd2*((1.05*tk+.12)*(.12+.88*bk));d[:,1]=.80*tk+.25*(1-tk);d[:,2]=-.18-.95*(1-tk);return d
    P2,N2_=grow(rt2,nr2,comb2,np.full(N2,.15)+.05*rng.random(N2),12,B,lambda t:.0026+.003*rng.random(N2),lambda t:np.zeros(N2),None,rng,None,lambda t:.85,.0006)
    P2=clear(P2,sd2);P2[:,1:-1]+=.4*(.5*(P2[:,:-2]+P2[:,2:])-P2[:,1:-1]);P2=clear(P2,sd2);pr=st[0:6];Va,Na,Ua,Ta,Fa,Tt,Ia=ribbons(P2,N2_,lambda t,i:.030*(.55+.45*SM(0,.15,t))*(1-.35*SM(.6,1,t)),[pr[int(rng.integers(0,6))] for _ in range(N2)],rng,cross=.05,twist=.05);Ua[:,1]=.50+.50*Ua[:,1];Tt=Tt*.22
    V,NN,U,TA,F,TT,ID=ribbons(P,N,W,pick,rng,cross=.16,twist=.22);d2=((P2[:,-1][:,None]-J[None,:,1])**2).sum(-1);o2=np.argsort(d2,1)[:,:2];F=np.concatenate([F,Fa+len(V)]);V=np.concatenate([V,Va]);NN=np.concatenate([NN,Na]);U=np.concatenate([U,Ua]);TA=np.concatenate([TA,Ta]);TT=np.concatenate([TT,Tt]);ID=np.concatenate([ID,Ia+len(own)]);own=np.concatenate([own,o2]);ow=np.concatenate([ow,np.full((N2,2),.5)]);return dict(v=V,n=NN,uv=U,tan=TA,f=F,t=TT,id=ID,J=J,own=own,ow=ow,P=P,chest=chest)
if __name__=='__main__':
    import os,bpy,look,rn,cv2
    if not os.path.exists('hair_dry.png') or 'tex' in sys.argv:
        T_=strand_tex(1024,8,9,False,84);cv2.imwrite('hair_dry.png',cv2.cvtColor((np.clip(T_,0,1)*255+.5).astype(np.uint8),cv2.COLOR_RGBA2BGRA))
    H=build();pickle.dump(H,open('mer_hair.pkl','wb'));print('髮片',len(H['own']),'面',len(H['f']),'胸前',int(H['chest'].sum()),'鏈長',np.round(np.linalg.norm(H['J'][:,-1]-H['J'][:,0],axis=1),2))
    if 'show' not in sys.argv:sys.exit()
    s=rn.scene(520,760,16);R=pickle.load(open('mer_join.pkl','rb'));Q=pickle.load(open('mer_tail.pkl','rb'));z=R['v'][:,2].max()-.12
    from hair import vnormals;import tail as TL;vv=R['v'].copy();nn_=vnormals(vv,R['f']);th=np.arctan2(vv[:,0],-(vv[:,1]+.02));vv-=nn_*(.007*SM(.002,.016,TL.edge(th)-vv[:,2])*(np.abs(vv[:,0])<.25))[:,None];rn.add(s,vv,R['f'],'b',(.78,.6,.52),.45)
    for q in R['eyes']:rn.add(s,q['v'],q['f'],'e',(.25,.35,.4),.1)
    for k,c_ in(('tube',(.12,.42,.46)),('shell',(.8,.7,.68)),('pearl',(.9,.88,.86))):rn.add(s,Q[k]['v'],Q[k]['f'],k,c_,.25)
    m=look.mat('hair',(.80,.78,.80),rough=.34);N_=m.node_tree;b=N_.nodes['Principled BSDF'];t=N_.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(WORK+'hair_dry.png');N_.links.new(t.outputs[1],b.inputs['Alpha']);mx=N_.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=.75;mx.inputs[6].default_value=(.86,.84,.86,1);sp=N_.nodes.new('ShaderNodeSeparateColor');N_.links.new(t.outputs[0],sp.inputs[0]);N_.links.new(sp.outputs[0],mx.inputs[7]);N_.links.new(mx.outputs[2],b.inputs['Base Color']);look.mesh(s,H['v'],H['f'],H['uv'][H['f']],m,'hair')
    rn.light(s,(-.6,-.8,.6),16,.5,(0,-.1,z),(1,.96,.9));rn.light(s,(.8,-.4,.1),5,.6,(0,-.1,z),(.75,.85,1));rn.light(s,(.3,.7,.5),9,.4,(0,0,z));rn.shots(s,'/tmp/mh.jpg',1.29,.98,[0,45,180],fov=20,cy=-.02)

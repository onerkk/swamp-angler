"""水鬼：頭、身體、濕髮、洋裝、眼睛、牙齒合成一個 glb，附骨架、表情、頭髮與裙襬的擺動鏈、真人動作"""
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.dirname(HERE),HERE];WORK=os.environ.get('HUMAN_WORK','./');HEAD=os.environ.get('HUMAN_HEAD','./head_src/')
import sys,pickle,numpy as np;pass
from gltf import *
from hair import vnormals,nz,SM
from merge import ring
from scipy.spatial import cKDTree
OUT=sys.argv[1] if len(sys.argv)>1 else 'ghost_raw.glb'
R=pickle.load(open('gh_join.pkl','rb'));U=np.load('gh_uv.npz');H=pickle.load(open('gh_hair.pkl','rb'));D=np.load('gh_dress.npz');MC=np.load('gh_mocap.npz')
v,f,W=R['v'],R['f'],R['W'];B=list(R['bones']);par=[p or None for p in R['par']];hd=B.index('Bip01 Head');nv=vnormals(v,f)
# ---- 裙襬的擺動鏈
dv,df,duv,z0=D['v'],D['f'],D['uv'],float(D['z0']);K,J=8,3;hem=dv[:,2].min()+.02;sk=dv[:,2]<z0;ang=np.linspace(-np.pi,np.pi,K,endpoint=False);SJ=np.zeros((K,J+1,3))
pel=R['head'][B.index('Bip01 Pelvis')];cy=pel[1];th=np.arctan2(dv[:,0],-(dv[:,1]-cy))
for k,a in enumerate(ang):
    for j in range(J+1):
        z=z0+(hem-z0)*j/J;d=np.abs((th-a+np.pi)%(2*np.pi)-np.pi);m=(np.abs(dv[:,2]-z)<.05)&(d<.45);SJ[k,j]=[*np.median(dv[m][:,:2],0),z] if m.any() else [np.sin(a)*.2,cy-np.cos(a)*.2,z]
extra=[('EyeL','Bip01 Head',R['eyec'][0]),('EyeR','Bip01 Head',R['eyec'][1])]
for k in range(len(H['J'])):
    for j in range(H['J'].shape[1]):extra.append((f'h{k}_{j}','Bip01 Head' if j==0 else f'h{k}_{j-1}',H['J'][k,j]))
for k in range(K):
    for j in range(J+1):extra.append((f's{k}_{j}','Bip01 Pelvis' if j==0 else f's{k}_{j-1}',SJ[k,j]))
g=Glb();ix=g.skeleton(B,par,R['head'],R['rot'],extra);nb=len(g.names)
def chainw(u,n):
    """沿著鏈 0～1 → 各節比重（n 節）"""
    c=np.clip(u*n-.5,0,n-1);a=np.floor(c).astype(int);b=np.minimum(a+1,n-1);return a,b,c-a
# ---- 材質
M=dict(head=g.mat('skin_head',g.tex('gh_head_c.png'),g.tex('gh_head_n.png')),body=g.mat('skin_body',g.tex('gh_body_c.png'),g.tex('gh_body_n.png')),mouth=g.mat('mouth',g.tex('gh_mouth.png'),rough=.2),eye=g.mat('eye',g.tex('gh_eye.png'),rough=.05),hair=g.mat('hair',g.tex('hair_wet.png'),alpha=.4,double=True,rough=.3),dress=g.mat('dress',g.tex('gh_dress_c.png'),g.tex('gh_dress_n.png'),double=True))
full=lambda A:np.concatenate([A,np.zeros((len(A),nb-A.shape[1]))],1)
# ---- 頭
h=R['part']==0;F,src,uv,(P,N)=corners(f[h],U['uvh'],v,nv);keep=['jaw','scream','blink','wide','smile','sad','angry'];g.mesh('head',P,F,M['head'],N,uv,top4(full(W[src])),{k:R['morph'][k][src] for k in keep})
# ---- 身體：被衣服蓋住的不要
mb=U['mb'];fb=f[mb];c=v[fb].mean(1);t=cKDTree(dv);_,w1,w2=np.unique(np.round(dv/1e-5).astype(np.int64),axis=0,return_index=True,return_inverse=True);edge=w1[np.array(sorted({i for l in ring(dv[w1],w2.ravel()[df]) for i in l}))];te=cKDTree(dv[edge]) if len(edge) else None
import trimesh
dm=trimesh.Trimesh(dv,df,process=False);fnv=nz(nv[fb].mean(1));hits=np.zeros(len(c),int)
for dx in((0,0,0),(.5,0,0),(-.5,0,0),(0,.5,0),(0,-.5,0)):hits+=dm.ray.intersects_any(c+fnv*.0005,nz(fnv+np.array(dx)))*1
rim=te.query(c)[0]>.045;hide=(hits>=4)&rim&(np.abs(c[:,2]-0)>-1);F,src,uv,(P,N)=corners(fb[~hide],U['uvb'][~hide],v,nv);print('身體面',len(fb),'→',len(F));g.mesh('body',P,F,M['body'],N,uv,top4(full(W[src])))
# ---- 牙齒、牙齦、眼睛
V=[];FF=[];UU=[];jw=[];sc=[];o=0
for q in R['inner']:V.append(q['v']);FF.append(q['f']+o);UU.append(q['uv']);jw.append(q['jaw']);sc.append(q['scream']);o+=len(q['v'])
V,FF,UU,jw,sc=map(np.concatenate,(V,FF,UU,jw,sc));F,src,uv,(P,N)=corners(FF,UU,V,vnormals(V,FF));Wm=np.zeros((len(P),nb));Wm[:,hd]=1;g.mesh('mouth',P,F,M['mouth'],N,uv,top4(Wm),{'jaw':jw[src],'scream':sc[src]})
V=[];FF=[];UU=[];side=[];o=0
for i,q in enumerate(R['eyes']):V.append(q['v']);FF.append(q['f']+o);UU.append(q['uv']);side+=[i]*len(q['v']);o+=len(q['v'])
V,FF,UU=map(np.concatenate,(V,FF,UU));side=np.array(side);F,src,uv,(P,N)=corners(FF,UU,V,vnormals(V,FF));We=np.zeros((len(P),nb));We[np.arange(len(P)),[ix['EyeL'] if side[s]==0 else ix['EyeR'] for s in src]]=1;g.mesh('eyes',P,F,M['eye'],N,uv,top4(We))
# ---- 頭髮
n=len(H['v']);Wh=np.zeros((n,nb));a,b,k=chainw(H['t'],H['J'].shape[1]-1);root=SM(.16,.02,H['t'])
for q in range(2):
    ch=H['own'][H['id'],q];w=H['ow'][H['id'],q]*(1-root)
    for j,kk in((a,1-k),(b,k)):Wh[np.arange(n),[ix[f'h{c_}_{j_}'] for c_,j_ in zip(ch,j)]]+=w*kk
Wh[:,hd]+=root;g.mesh('hair',H['v'],H['f'],M['hair'],H['n'],H['uv'],top4(Wh),None,{'_TAN':np.concatenate([H['tan'],H['t'][:,None]],1)})
# ---- 洋裝
body=R['part']==2;bi=np.unique(f[body]);kb=cKDTree(v[bi]);F,src,uv,(P,N)=corners(df,duv,dv,vnormals(dv,df));d,i=kb.query(P,k=6);w=1/(d+.004);w/=w.sum(1,keepdims=True);Wd=full((W[bi][i]*w[...,None]).sum(1));u=np.clip((z0-P[:,2])/(z0-hem),0,1);a,b,k=chainw(u,J);s=SM(.02,.30,u);thp=np.arctan2(P[:,0],-(P[:,1]-cy));x=(thp+np.pi)/(2*np.pi)*K;i0=np.floor(x).astype(int)%K;i1=(i0+1)%K;fr=x-np.floor(x);Ws=np.zeros_like(Wd)
for q,wq in((i0,1-fr),(i1,fr)):
    for j,kk in((a,1-k),(b,k)):Ws[np.arange(len(P)),[ix[f's{c_}_{j_}'] for c_,j_ in zip(q,j)]]+=wq*kk
g.mesh('dress',P,F,M['dress'],N,uv,top4(Wd*(1-s)[:,None]+Ws*s[:,None]))
# ---- 動作
leg=pel[2]/.923
for name in('idle','walk','stagger','crouch','run','roll','sway'):
    Q={b:MC[f'{name}|{b}'].astype(float) for b in B if f'{name}|{b}' in MC};p=MC[name+'|pel'].astype(float).copy();n=len(p);lin=np.linspace(0,1,n)[:,None];mv=np.linalg.norm(p[-1]-p[0]);p[:,:2]-=p[0,:2]+(p[-1,:2]-p[0,:2])*lin
    if name=='sway':Q={k:q[:240] for k,q in Q.items()};p=p[:240];n=240
    # 收尾混回開頭，循環不跳
    e=min(8,n//3)
    if name not in('walk','stagger','run'):
        for k in range(e):
            t=(k+1)/e;
            for b in Q:
                q1=Q[b][n-e+k];q0=Q[b][0];q0=q0 if (q0*q1).sum()>0 else -q0;m=q1*(1-t)+q0*t;Q[b][n-e+k]=m/np.linalg.norm(m)
            p[n-e+k]=p[n-e+k]*(1-t)+p[0]*t
    p=p*leg;p[:,0]+=pel[0];p[:,1]+=pel[1];g.clip(name,20,Q,p);print(name,n,'步幅',round(mv*leg,2))
g.save(OUT);import os;print(OUT,os.path.getsize(OUT)//1024,'KB 骨頭',nb)

"""洋裝減面、排 uv、把模擬出來的皺褶烘焙成法線，再畫上泡水的布料顏色"""
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.dirname(HERE),HERE];WORK=os.environ.get('HUMAN_WORK','./');HEAD=os.environ.get('HUMAN_HEAD','./head_src/')
import sys,pickle,numpy as np,cv2,xatlas,fast_simplification;pass
import atlas as A
from skin import SM,C,mix,srgb,ridge
from hair import vnormals,nz
from scipy.spatial import cKDTree
D=np.load('gh_dress_hi.npz');v,f=D['v'].astype(np.float32),D['f'];R=pickle.load(open('gh_join.pkl','rb'))
lv,lf=fast_simplification.simplify(v,f.astype(np.uint32),target_reduction=1-7600/len(f),agg=3);lv=lv.astype(np.float64);lf=lf.astype(int);print('減面',len(f),'→',len(lf))
vm,ix,uv=xatlas.parametrize(lv.astype(np.float32),lf.astype(np.uint32));P=lv[vm];F=ix.astype(int);U=uv[F].astype(float);U[...,1]=1-U[...,1]
S=1024;N=vnormals(lv,lf)[vm];X,hit=A.raster(U,np.concatenate([P[F]*1000,N[F]],2),S);q=X[hit];p=np.ascontiguousarray(q[:,:3],np.float32);no=nz(q[:,3:6])
hn=vnormals(v.astype(float),f);t=cKDTree(v*1000);d,i=t.query(p,k=6);w=1/(d+.6);hnn=hn[i];ok=(hnn*no[:,None]).sum(-1)>.1;w=w*ok+1e-6;H=nz((hnn*w[...,None]).sum(1))
# 切線空間
pos=np.zeros((S,S,3),np.float32);pos[hit]=p;Q=A.fill(pos,hit);du=(np.roll(Q,-1,1)-np.roll(Q,1,1))[hit];dv=(np.roll(Q,1,0)-np.roll(Q,-1,0))[hit];T=nz(du-no*(du*no).sum(1,keepdims=True));B=np.cross(no,T);B*=np.sign((B*dv).sum(1,keepdims=True)+1e-9)
ts=np.stack([(H*T).sum(1),(H*B).sum(1),np.maximum(.25,(H*no).sum(1))],1);ts=nz(ts)
# 布紋與濕漬
z=p[:,2];zt=v[:,2].max()*1000;wv=np.sin((p[:,0]*.9+p[:,1]*.4)*6.283/1.5)*.5+np.sin(z*6.283/1.5)*.5;fine=A.fbm(p,1/2.2,3,2);h=wv*.012+fine*.05
wet=SM(.38,.86,A.fbm(p,1/120.,5,3)+.35*SM(700,150,z)+.18*SM(zt-240,zt-20,z));mud=SM(.44,.70,A.fbm(p,1/42.,9,4)+.55*SM(470,120,z)-.10);alg=SM(.56,.74,A.fbm(p,1/30.,15,4)+.18*SM(500,130,z));run=SM(.55,.75,A.fbm((p*[1,1,.10]).astype(np.float32),1/7.,21,3))
c=np.repeat(C(196,194,180)[None],len(p),0);c=mix(c,C(158,152,128),SM(.45,.7,A.fbm(p,1/70.,31,3))*.5);c=mix(c,C(118,112,96),run*.35);c*=(1-.34*wet)[:,None];c=mix(c,C(60,52,36),mud*.82);c=mix(c,C(52,64,36),alg*.55);c*=(.90+.2*fine)[:,None];br=ridge(p,1/40.,41,1.6,3);c=mix(c,C(70,34,30),SM(.93,.99,br)*SM(900,1150,z)*.35)
ao=np.clip((H*no).sum(1),0,1);c*=(.62+.38*SM(.55,.98,ao))[:,None];rough=.86-.46*wet-.06*mud
hm=np.zeros((S,S),np.float32);hm[hit]=h;n1=A.normal(hm,X[...,:3],hit,.8)[hit];fx,fy=ts[:,0]+n1[:,0]*.7,ts[:,1]+n1[:,1]*.7
I=np.zeros((S,S,3),np.float32);I[hit]=np.clip(srgb(c),0,1);M=np.zeros((S,S,3),np.float32);M[hit]=np.stack([np.clip(fx*.5+.5,0,1),np.clip(fy*.5+.5,0,1),rough],1)
cv2.imwrite('gh_dress_c.png',cv2.cvtColor((A.fill(I,hit)*255+.5).astype(np.uint8),cv2.COLOR_RGB2BGR));cv2.imwrite('gh_dress_n.png',cv2.cvtColor((A.fill(M,hit)*255+.5).astype(np.uint8),cv2.COLOR_RGB2BGR));np.savez('gh_dress.npz',v=P,f=F,uv=U,z0=D['z0'])

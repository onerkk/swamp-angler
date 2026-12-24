"""礁灰岩：Poly Haven（CC0）的海岸石灰岩實地掃描 → 從地面上切出一顆顆獨立的岩塊、重新攤平貼圖、烘焙顏色／法線／遮光。
用法：reef.py <掃描資料夾> <工作資料夾> <node_modules 所在資料夾>；輸出 <工作資料夾>/rock_reef.glb（再跑 node pack.mjs）。
水線以下的那一半是上半部的鏡像：岩塊在掃描裡只露出上半，鏡像後沉在水中與沙裡，形狀封閉、不透空。"""
import sys,os,json,subprocess,numpy as np,cv2,xatlas
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scan import load,tex,write_glb,srgb_lab,lab_srgb
P,D,NODE=[a.rstrip('/')+'/' for a in sys.argv[1:4]];HERE=os.path.dirname(os.path.abspath(__file__))
# 每顆岩塊：掃描、切面離附近地面多高、上半部面數、從正上方描出的輪廓（掃描座標 x z，公尺）
PICK=dict(
 A=('coast_rocks_05',.34,3400,[[1.62*np.cos(a),-.2+1.62*np.sin(a)] for a in np.linspace(0,2*np.pi,40)[:-1]]),
 B=('coast_land_rocks_03', 0.1, 2800, [[-3.39, -1.35], [-3.0, -1.37], [-2.68, -1.39], [-2.57, -1.26], [-2.42, -1.02], [-2.32, -0.84], [-2.21, -0.63], [-2.14, -0.49], [-2.12, -0.26], [-2.11, 0.01], [-2.14, 0.27], [-2.24, 0.4], [-2.42, 0.37], [-2.63, 0.28], [-2.95, 0.28], [-3.24, 0.15], [-3.34, 0.01], [-3.37, -0.21], [-3.47, -0.42], [-3.59, -0.57], [-3.61, -0.78], [-3.57, -0.97], [-3.47, -1.13]]),
 C=('coast_land_rocks_03', 0.1, 2400, [[-1.0, -0.81], [-0.76, -0.85], [-0.55, -0.74], [-0.47, -0.55], [-0.43, -0.26], [-0.45, 0.03], [-0.5, 0.32], [-0.61, 0.56], [-0.84, 0.68], [-1.11, 0.72], [-1.37, 0.66], [-1.55, 0.53], [-1.61, 0.43], [-1.59, -0.05], [-1.47, -0.15], [-1.34, -0.39], [-1.21, -0.6]]),
 D=('coast_land_rocks_03', 0.13, 1900, [[1.25, -0.88], [1.56, -0.98], [1.83, -1.01], [1.92, -0.73], [1.97, -0.52], [2.12, -0.43], [2.12, -0.22], [2.04, 0.02], [1.8, 0.18], [1.56, 0.24], [1.32, 0.18], [1.19, 0.02], [1.1, -0.25], [1.03, -0.49], [1.1, -0.73]]),
 E=('coast_land_rocks_02', 0.1, 2200, [[-0.24, -2.07], [0.1, -2.19], [0.52, -2.25], [0.88, -2.25], [0.93, -2.1], [0.92, -1.95], [0.82, -1.74], [0.81, -1.44], [0.7, -1.16], [0.46, -0.89], [0.22, -0.78], [-0.05, -0.86], [-0.3, -1.07], [-0.36, -1.32], [-0.34, -1.62], [-0.33, -1.83]]),
 F=('coast_land_rocks_03', 0.08, 1900, [[3.32, 0.12], [3.5, 0.1], [3.71, 0.27], [3.83, 0.54], [3.94, 0.81], [3.95, 0.96], [3.8, 1.24], [3.62, 1.37], [3.22, 1.36], [2.95, 1.3], [2.89, 1.05], [2.82, 0.84], [2.89, 0.54], [3.1, 0.36], [3.25, 0.21]]),
 G=('coast_land_rocks_03', 0.17, 1900, [[-0.58, 0.9], [-0.39, 0.93], [-0.21, 1.06], [-0.09, 1.32], [-0.13, 1.58], [-0.18, 1.73], [-0.58, 1.83], [-0.84, 1.77], [-1.08, 1.66], [-1.21, 1.54], [-1.05, 1.29], [-0.84, 1.12], [-0.71, 0.98]]))
NOT={'B': [[[-2.76, -2.1], [-1.95, -2.1], [-1.95, -1.05], [-2.26, -1.05], [-2.42, -1.12], [-2.54, -1.25], [-2.61, -1.36], [-2.68, -1.41], [-2.76, -1.41]], [[-2.53, 0.39], [-2.16, 0.43], [-2.05, 0.27], [-1.37, 0.27], [-1.37, 1.32], [-2.68, 1.32], [-2.63, 0.35]]], 'F': [[[2.32, 0.72], [2.78, 0.99], [2.84, 1.15], [2.93, 1.34], [3.04, 1.51], [2.92, 2.08], [2.01, 2.08], [1.95, 1.18]]], 'E': [[[-0.25, -2.98], [-0.24, -2.28], [-0.27, -1.98], [-0.38, -1.59], [-0.41, -1.32], [-0.39, -0.98], [-1.15, -0.98], [-1.15, -2.98]]]}   # 緊貼著的鄰石：不要切進來
SRC={}
def unit(n):
    l=np.linalg.norm(n,axis=1,keepdims=True);return np.where(l>1e-9,n/np.maximum(l,1e-9),[0,1.,0])
def normals(V,F):
    n=np.zeros_like(V);c=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])
    for k in range(3):np.add.at(n,F[:,k],c)
    return unit(n)
def weld(V,F,e=2e-4):
    u,i=np.unique(np.round(V/e).astype(np.int64),axis=0,return_inverse=True);i=i.ravel();W=np.zeros((len(u),3));np.add.at(W,i,V);W/=np.bincount(i)[:,None];G=i[F];G=G[(G[:,0]!=G[:,1])&(G[:,1]!=G[:,2])&(G[:,2]!=G[:,0])];return W,G
def simp(V,F,name,t,lock=False):
    V.astype(np.float32).tofile(D+name+'.v');F.astype(np.uint32).tofile(D+name+'.f');subprocess.run(['node',NODE+'simp.mjs',D,name,','.join(map(str,t))]+(['lock'] if lock else []),check=True)
    return [np.fromfile(D+name+'.%d.o'%i,np.uint32).reshape(-1,3).astype(int) for i in range(len(t))]
def compact(V,F):u,i=np.unique(F,return_inverse=True);return V[u],i.reshape(F.shape)
def cut(scan,h,poly,no):
    Q=np.array(poly,np.float32);cx,cz=Q.mean(0);r=np.hypot(*(Q-[cx,cz]).T).max()
    if scan not in SRC:
        _,V,N,U,F=load(P,scan)[0];SRC[scan]=(V,N,U,F,V[F].mean(1))
    V,N,U,F,C=SRC[scan];d=np.hypot(C[:,0]-cx,C[:,2]-cz);ring=(d>r)&(d<r*1.25);g=np.percentile(C[ring,1],35);c=g+h
    L=((C[:,[0,2]]-[cx,cz])*250+500).round().astype(int);M=np.zeros((1000,1000),np.uint8);cv2.fillPoly(M,[((Q-[cx,cz])*250+500).round().astype(np.int32)],1);M=cv2.dilate(M,np.ones((49,49),np.uint8));[cv2.fillPoly(M,[((np.array(q,np.float32)-[cx,cz])*250+500).round().astype(np.int32)],0) for q in no];f=F[(M[L[:,1].clip(0,999),L[:,0].clip(0,999)]>0)&(V[F][:,:,1]>c-.012).all(1)];A,B=weld(V,f);e=np.r_[B[:,[0,1]],B[:,[1,2]],B[:,[2,0]]];_,l=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(len(A),len(A))),False)
    top=np.argmax(np.where(np.hypot(A[:,0]-cx,A[:,2]-cz)<r*.6,A[:,1],-9));B=B[l[B[:,0]]==l[top]];A,B=compact(A,B);print(scan,'地面',round(g,2),'切面',round(c,2),'高',round(A[:,1].max()-c,2),'寬',np.ptp(A,axis=0).round(2),len(B));return A,B,c
def rim(F):
    e=np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1);u,n=np.unique(e,axis=0,return_counts=True);return u[n==1]
def bake(scan,V,N,F,UV,S,col,nrm,cov):
    """每個貼圖像素 → 找回原始掃描表面上最近的點，取顏色與細節法線"""
    sV,sN,sU,sF,sC=SRC[scan];lo,hi=V.min(0)-.05,V.max(0)+.05;m=((sC>lo)&(sC<hi)).all(1);sF=sF[m];T=cKDTree(sC[m]);Dc=tex(P,scan,'diff','4k');Nm=tex(P,scan,'nor_gl','4k');Ao=tex(P,scan,'arm','4k')[:,:,0];h,w=Dc.shape[:2]
    p=sV[sF];q=sU[sF];e1,e2=p[:,1]-p[:,0],p[:,2]-p[:,0];d1,d2=q[:,1]-q[:,0],q[:,2]-q[:,0];r=d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0];r=np.where(abs(r)<1e-14,1e-14,r);Tg=(e1*d2[:,1:2]-e2*d1[:,1:2])/r[:,None]
    ys,xs,ws,fi=[],[],[],[]
    for i,t in enumerate(UV[F]*S):
        a,b=np.floor(t.min(0)).astype(int)-2,np.ceil(t.max(0)).astype(int)+3;a=a.clip(0,S);b=b.clip(0,S);X,Y=np.meshgrid(np.arange(a[0],b[0]),np.arange(a[1],b[1]));X=X.ravel();Y=Y.ravel();u,v=t[1]-t[0],t[2]-t[0];z=u[0]*v[1]-u[1]*v[0]
        if abs(z)<1e-9:continue
        dx,dy=X+.5-t[0,0],Y+.5-t[0,1];s1=(dx*v[1]-dy*v[0])/z;s2=(u[0]*dy-u[1]*dx)/z;g=1.6/np.sqrt(abs(z));k=(s1>-g)&(s2>-g)&(s1+s2<1+g);s1,s2=s1[k].clip(0,1),s2[k].clip(0,1);ys.append(Y[k]);xs.append(X[k]);ws.append(np.stack([1-s1-s2,s1,s2],1));fi.append(np.full(k.sum(),i))
    ys=np.concatenate(ys);xs=np.concatenate(xs);ws=np.concatenate(ws);fi=np.concatenate(fi);o=np.argsort(-np.abs(ws-1/3).max(1),kind='stable');ys,xs,ws,fi=ys[o],xs[o],ws[o],fi[o]   # 內部像素最後寫，邊緣外擴的先寫
    G=F[fi];pos=(V[G]*ws[:,:,None]).sum(1);n=unit((N[G]*ws[:,:,None]).sum(1))
    away,near=T.query(pos,1,workers=-1);mid=np.array([V[:,0].mean(),V[:,1].min()+.35*np.ptp(V[:,1]),V[:,2].mean()]);bad=away>.022;share=np.bincount(fi,bad,len(F))/np.maximum(np.bincount(fi,minlength=len(F)),1);bad|=share[fi]>.35   # 被鄰石擋住、掃不到的一面：借同一顆石頭轉過去另一側的表面
    good=np.flatnonzero((sC[m][:,1]>V[:,1].min()+.02)&(np.linalg.norm(sC[m]-mid,axis=1)<np.ptp(V[:,[0,2]],axis=0).max()*.75));own=np.unique(near[~bad]);good=np.intersect1d(good,own);d=unit(sC[m][good]-mid);TD=cKDTree(d);best=np.full(len(pos),9.);turn=np.zeros(len(pos))
    if bad.any():
        wd=unit(pos[bad]-mid)
        for a in (2.2,3.3,4.2):
            ca,sa=np.cos(a),np.sin(a);u=np.stack([wd[:,0]*ca+wd[:,2]*sa,wd[:,1],-wd[:,0]*sa+wd[:,2]*ca],1);e,j=TD.query(u,1,workers=-1);k=np.median(e)
            if k<best[0]:best[0]=k;pick=good[j];ta=a
        near[bad]=pick;pos=pos.copy();pos[bad]=sC[m][pick];turn[bad]=ta;print('   借面 %.1f%%'%(bad.mean()*100))
    t=p[near];v0,v1,v2=t[:,1]-t[:,0],t[:,2]-t[:,0],pos-t[:,0];d00=(v0*v0).sum(1);d01=(v0*v1).sum(1);d11=(v1*v1).sum(1);d20=(v2*v0).sum(1);d21=(v2*v1).sum(1);z=d00*d11-d01*d01+1e-18;b1=((d11*d20-d01*d21)/z).clip(0,1);b2=((d00*d21-d01*d20)/z).clip(0,1);k=np.maximum(b1+b2,1);b1/=k;b2/=k;B=np.stack([1-b1-b2,b1,b2],1)
    uv=(q[near]*B[:,:,None]).sum(1);mx=(uv[:,0]%1*w-.5).astype(np.float32);my=(uv[:,1]%1*h-.5).astype(np.float32);L=30000
    def samp(im):return np.vstack([cv2.remap(im,mx[i:i+L][:,None],my[i:i+L][:,None],cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP).reshape(-1,im.shape[2] if im.ndim==3 else 1) for i in range(0,len(mx),L)])
    c=samp(Dc);nt=samp(Nm).astype(float)/127.5-1;ao=samp(Ao);sn=(sN[sF[near]]*B[:,:,None]).sum(1);sn/=np.linalg.norm(sn,axis=1,keepdims=True);tg=Tg[near];tg-=sn*(tg*sn).sum(1,keepdims=True);tg/=np.linalg.norm(tg,axis=1,keepdims=True)+1e-12;bt=np.cross(sn,tg)*np.sign(r[near])[:,None];wn=tg*nt[:,:1]+bt*nt[:,1:2]+sn*nt[:,2:3];wn/=np.linalg.norm(wn,axis=1,keepdims=True)
    dv=wn-sn;ca,sa=np.cos(turn),np.sin(turn);dv=np.stack([dv[:,0]*ca-dv[:,2]*sa,dv[:,1],dv[:,0]*sa+dv[:,2]*ca],1);wn=np.where(turn[:,None]!=0,unit(n+dv),wn)
    # 目標切線（與 three.js 由畫面導數推得的一致：v 軸朝上）
    pq=V[F];uq=UV[F]*[1,-1];a1,a2=pq[:,1]-pq[:,0],pq[:,2]-pq[:,0];c1,c2=uq[:,1]-uq[:,0],uq[:,2]-uq[:,0];r2=c1[:,0]*c2[:,1]-c1[:,1]*c2[:,0];r2=np.where(abs(r2)<1e-14,1e-14,r2);t2=((a1*c2[:,1:2]-a2*c1[:,1:2])/r2[:,None])[fi];t2-=n*(t2*n).sum(1,keepdims=True);t2/=np.linalg.norm(t2,axis=1,keepdims=True)+1e-12;b2_=np.cross(n,t2)*np.sign(r2[fi])[:,None]
    o=np.stack([(wn*t2).sum(1),(wn*b2_).sum(1),(wn*n).sum(1).clip(.15,1)],1);o/=np.linalg.norm(o,axis=1,keepdims=True);col[ys,xs]=np.c_[c,ao];nrm[ys,xs]=o;cov[ys,xs]=1
parts=[];S=2048;atlas=xatlas.Atlas();K=[]
for name,(scan,h,t,poly) in PICK.items():
    A,B,c=cut(scan,h,poly,NOT.get(name,[]));A=A-[0,c,0];f=simp(A,B,name,[t])[0];v,f=compact(A,f);b=np.unique(rim(f));v[b,1]=0;v[:,1]=np.maximum(v[:,1],0);K.append((scan,name,v,f,c));atlas.add_mesh(v.astype(np.float32),f.astype(np.uint32))
po=xatlas.PackOptions();po.resolution=S;po.padding=6;po.bilinear=True;po.rotate_charts=True;co=xatlas.ChartOptions();co.max_iterations=4;co.normal_deviation_weight=1.2;co.max_cost=8;atlas.generate(co,po);print('貼圖集',atlas.width,atlas.height,atlas.atlas_count,'利用率',atlas.utilization)
S2=max(atlas.width,atlas.height);col=np.zeros((S,S,4),np.uint8);nrm=np.zeros((S,S,3));nrm[...,2]=1;cov=np.zeros((S,S),np.uint8);hi={};mid={};far={}
for i,(scan,name,v,f,c) in enumerate(K):
    vm,idx,uv=atlas[i];uv=uv*[atlas.width/S2,atlas.height/S2] if uv.max()<=1.001 else uv/S2;V=v[vm]+[0,c,0];F=idx.astype(int);n=normals(v,f)[vm];bake(scan,V,n,F,uv,S,col,nrm,cov)
    V=V-[0,c,0];q=np.ptp(V,axis=0);C=[(V[:,0].max()+V[:,0].min())/2,0,(V[:,2].max()+V[:,2].min())/2];V=(V-C)/max(q[0],q[2]);n0=n.copy();b=np.unique(rim(f));e=np.isin(vm,b);n0[e,1]=0;n0=unit(n0)
    lv=simp(V,F,name+'u',[int(len(F)*.36),int(len(F)*.18)],True)   # 接縫已拆開：直接用拆開後的索引簡化
    for out,g in((hi,F),(mid,lv[0]),(far,lv[1])):
        M=V*[1.0,-.72,1.0];mn=n0*[1,-1,1];lo=lv[0] if out is hi else g;X=np.vstack([V,M]);Y=np.vstack([n0,mn]);Z=np.vstack([uv,uv]);J=np.vstack([g,lo[:,::-1]+len(V)]);u,j=np.unique(J,return_inverse=True);out['ReefRock'+name]=(X[u],Y[u],Z[u],j.reshape(J.shape))
    print(name,'高／寬',V[:,1].max().round(2),{k:len(o['ReefRock'+name][3]) for k,o in(('hi',hi),('mid',mid),('far',far))})
# 顏色：熱帶礁灰岩長年日曬雨淋——偏冷的灰白，凹孔裡是藻類的深灰；褐土色去掉大半，明暗保留
L=srgb_lab(col[:,:,:3]);m=cov>0;mu=L[m].mean(0);sd=L[m].std(0);print('掃描 Lab',mu.round(1),sd.round(1));ao=col[:,:,3:4].astype(np.float32)/255
G=np.empty_like(L);G[:,:,0]=(L[:,:,0]-mu[0])*1.25+50;G[:,:,1]=(L[:,:,1]-mu[1])*.55+.6;G[:,:,2]=(L[:,:,2]-mu[2])*.55+7.5;G[:,:,0]=G[:,:,0]*(.42+.58*ao[:,:,0]**1.2);rgb=lab_srgb(G)
def bleed(im,m):
    im=im.copy();k=m.copy()
    for _ in range(12):
        d=cv2.dilate(k,np.ones((3,3),np.uint8));w=cv2.blur(k.astype(np.float32),(3,3));b=cv2.blur(im.astype(np.float32)*k[...,None],(3,3))/np.maximum(w,1e-6)[...,None];e=(d>0)&(k==0);im[e]=b[e];k=d
    return im
rgb=bleed(rgb,cov);rgb[cv2.dilate(cov,np.ones((25,25),np.uint8))==0]=rgb[m].mean(0);nn=bleed(((nrm+1)*127.5).round().clip(0,255).astype(np.uint8),cov)
cv2.imwrite(D+'reef_d.png',rgb[:,:,::-1]);cv2.imwrite(D+'reef_n.png',nn[:,:,::-1])
for n,o in(('rock_reef',hi),('rock_reef_lod0',mid),('rock_reef_lod1',far)):write_glb(D+n+'.raw.glb',o)

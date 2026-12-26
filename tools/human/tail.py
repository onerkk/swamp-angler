"""美人魚的下半身與飾品：從骨盆量出真實的臀形，往下接成一條魚尾；尾鰭有分叉的鰭條；貝殼照胸形包覆、珍珠一顆顆串起來。
座標：公尺、z 朝上、臉朝 -y。角度 th：0＝正前方，往 +x 為正"""
import numpy as np,trimesh
from scipy.spatial import ConvexHull,cKDTree
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d,gaussian_filter
from hair import SM,nz,vnormals,Body
ZB=[.86,.74,.62,.50,.38,.26,.14,.03,-.08,-.18]          # 尾巴每一節關節的高度
ROOT=-.285                                              # 尾鰭從這裡長出來
Z0=np.array([-.33,-.27,-.20,-.12,0,.15,.30,.45,.60,.70,.80]);AX=np.array([.070,.047,.034,.037,.050,.068,.089,.113,.139,.156,.168]);BY=np.array([.004,.015,.027,.034,.044,.057,.070,.081,.088,.088,.085]);CY=np.array([0,0,0,0,0,-.004,-.008,-.012,-.018,-.022,-.030])
ax_,by_,cy_=(PchipInterpolator(Z0,q) for q in(AX,BY,CY))
def edge(th):
    """鱗片開始的高度：前面低、兩側順著髂骨往上、後腰又低一點"""
    c=np.cos(th);return .962+.034*(1-c*c)-.010*np.clip(-c,0,1)
def section(m,z):
    s=m.section([0,0,1],[0,0,z]);P=[q[:,:2] for q in s.discrete if abs(q[:,0].mean())<.2];P=np.concatenate(P);h=P[ConvexHull(P).vertices];return h
def radial(h,cy,th):
    """凸包在每個角度的半徑"""
    a=h;b=np.roll(h,-1,0);d=np.stack([np.sin(th),-np.cos(th)],1);o=np.array([0,cy]);e=b-a;r=np.zeros(len(th))
    for k in range(len(th)):
        den=d[k,0]*e[:,1]-d[k,1]*e[:,0];w=a-o;t=(w[:,0]*e[:,1]-w[:,1]*e[:,0])/np.where(np.abs(den)<1e-12,1e-12,den);u=(w[:,0]*d[k,1]-w[:,1]*d[k,0])/np.where(np.abs(den)<1e-12,1e-12,den);ok=(t>0)&(u>=-1e-6)&(u<=1+1e-6);r[k]=t[ok].max()
    return r
def tube(R,NT=72,cols=40,row=.62):
    """尾巴本體：回傳格點座標、法線、uv（u＝幾片鱗、v＝第幾排）、離鱗緣距離"""
    v,f=R['v'],R['f'][R['part']==2];m=trimesh.Trimesh(v,f,process=False);th=np.linspace(-np.pi,np.pi,NT,endpoint=False);zs=np.arange(1.03,.739,-.01);cy=[];rr=[]
    for z in zs:h=section(m,z);c=(h[:,1].min()+h[:,1].max())/2;cy.append(c);rr.append(radial(h,c,th))
    cy=gaussian_filter1d(np.array(cy),2);rr=np.array([radial(section(m,z),c,th) for z,c in zip(zs,cy)]);r0=rr;rr=gaussian_filter(rr,(1.6,1.0),mode=('nearest','wrap'));rr=gaussian_filter(np.maximum(rr,r0),(.8,.6),mode=('nearest','wrap'))
    def prof(z,k):
        """高度 z（每個角度一個）→ 半徑、中心 y"""
        zz=np.clip(z,zs[-1],zs[0]);i=(zs[0]-zz)/.01;a=np.clip(np.floor(i).astype(int),0,len(zs)-2);t=i-a;r1=rr[a,k]*(1-t)+rr[a+1,k]*t+.0014;c1=np.interp(zz,zs[::-1],cy[::-1])
        q=np.clip(z,Z0[0],Z0[-1]);A,B,C=ax_(q),by_(q),cy_(q);n=2.15;r2=(np.abs(np.sin(th[k])/A)**n+np.abs(np.cos(th[k])/B)**n)**(-1/n);w=SM(.86,.60,z);return r1*(1-w)+r2*w,c1*(1-w)+C*w
    # 排：由上往下，間距跟著鱗片大小
    ed=edge(th);nr=96;u=np.linspace(0,1,nr);z=np.zeros((nr,NT));low=Z0[0]
    for j in range(nr):z[j]=ed+(low-ed)*u[j]
    P=np.zeros((nr,NT,3))
    for j in range(nr):
        r,c=prof(z[j],np.arange(NT));P[j,:,0]=np.sin(th)*r;P[j,:,1]=c-np.cos(th)*r;P[j,:,2]=z[j]
    # 沿長度累積「幾排鱗」：鱗片越往尾端越小
    ds=np.linalg.norm(np.diff(P,axis=0),axis=-1).mean(1);circ=np.linalg.norm(P-np.roll(P,1,1),axis=-1).sum(1);sz=np.maximum(circ/cols,.0052);vv=np.r_[0,np.cumsum(ds/((sz[1:]+sz[:-1])/2*row))];dist=np.r_[0,np.cumsum(ds)]
    du=np.roll(P,-1,1)-np.roll(P,1,1);dv=np.gradient(P,axis=0);N=nz(np.cross(dv,du));out=np.stack([np.sin(th),-np.cos(th),0*th],1);N*=np.sign((N*out[None]).sum(-1).mean());ix=np.r_[np.arange(NT),0];uu=np.linspace(0,cols,NT+1)
    P2,N2=P[:,ix],N[:,ix];U=np.stack([np.repeat(uu[None],nr,0),np.repeat(vv[:,None],NT+1,1)],-1);D=np.repeat(dist[:,None],NT+1,1);T=np.repeat(np.r_[th,np.pi][None],nr,0);F=[]
    for j in range(nr-1):
        for k in range(NT):a=j*(NT+1)+k;b=a+NT+1;F+=[(a,b,a+1),(a+1,b,b+1)]
    F=np.array(F);g=np.cross(P2.reshape(-1,3)[F[:,1]]-P2.reshape(-1,3)[F[:,0]],P2.reshape(-1,3)[F[:,2]]-P2.reshape(-1,3)[F[:,0]])
    if (g*N2.reshape(-1,3)[F[:,0]]).sum()<0:F=F[:,[0,2,1]]
    print('尾巴：排',round(vv[-1],1),'鱗寬 cm',np.round(sz[[0,30,60,90]]*100,2));return dict(v=P2.reshape(-1,3),n=N2.reshape(-1,3),uv=U.reshape(-1,2),d=D.ravel(),th=T.ravel(),f=F,rows=vv[-1])
def ray(a,s):
    """尾鰭第 a 條鰭條（0＝外緣、1＝中間缺口），s＝左右。回傳 b∈[0,1]（22 點）的位置"""
    b=np.linspace(0,1,23);L=np.interp(a,[0,.10,.28,.5,.72,.88,1],[.560,.592,.530,.415,.305,.243,.222]);p0=np.radians(70)*(1-a)**.86+np.radians(.35);ph=p0*(1.10-.52*b*(1-a)**.8);h=L/22
    x=.050*(1-a)**1.1+.002+np.r_[0,np.cumsum(np.sin((ph[1:]+ph[:-1])/2)*h)];z=ROOT-.018*a-np.r_[0,np.cumsum(np.cos((ph[1:]+ph[:-1])/2)*h)]
    y=.030*np.sin(b*np.pi*.9)*(1-.5*a)+.011*np.sin(a*15.+s*.9)*b**2+.006*np.sin(a*31+2*s)*b**3;return np.stack([s*x,y,z],1)
def fluke(NA=34):
    """尾鰭：左右兩葉，一條條鰭條撐開的薄膜"""
    V=[];U=[];F=[];o=0;S=[];B=[]
    for s in(1,-1):
        G=np.stack([ray(a,s) for a in np.linspace(0,1,NA)],1);nb=len(G);V.append(G.reshape(-1,3));U.append(np.stack([np.repeat(np.linspace(0,1,NA)[None],nb,0),np.repeat(np.linspace(0,1,nb)[:,None],NA,1)],-1).reshape(-1,2));S.append(np.full(nb*NA,s));B.append(np.repeat(np.linspace(0,1,nb)[:,None],NA,1).ravel())
        for j in range(nb-1):
            for k in range(NA-1):a=o+j*NA+k;b=a+NA;q=[(a,b,a+1),(a+1,b,b+1)];F+=q if s>0 else [(x,z,y) for x,y,z in q]
        o+=nb*NA
    V=np.concatenate(V);F=np.array(F);N=vnormals(V,F)
    if N[:,1].mean()>0:F=F[:,[0,2,1]];N=-N
    return dict(v=V,f=F,n=N,uv=np.concatenate(U),s=np.concatenate(S),b=np.concatenate(B))
def bones():
    """尾巴與尾鰭的骨頭：[(名字, 父, 位置)]"""
    E=[];p='Bip01 Pelvis'
    for k,z in enumerate(ZB):E.append((f't{k}',p,(0,float(cy_(min(z,.8))),z)));p=f't{k}'
    E.append(('fc',p,(0,0,ROOT)))
    for s,n in((1,'L'),(-1,'R')):
        r=ray(.30,s);q='fc'
        for j,i in enumerate((1,8,15)):E.append((f'f{n}{j}',q,tuple(r[i])));q=f'f{n}{j}'
    return E
def chain(z):
    """高度 → (骨盆, t0…t9, fc) 的比重"""
    c=np.r_[.925,[(a+b)/2 for a,b in zip(ZB,ZB[1:]+[ROOT])],ROOT-.05];n=len(c);W=np.zeros((len(z),n));q=np.clip(np.interp(-z,-c,np.arange(n)),0,n-1);a=np.minimum(np.floor(q).astype(int),n-2);t=SM(0,1,q-a);i=np.arange(len(z));W[i,a]=1-t;W[i,a+1]=t;return W
def legless(W,names,z):
    """身體原本跟著大腿的比重，改成跟著尾巴"""
    leg=[i for i,n in enumerate(names) if any(k in n for k in('Thigh','Calf','Foot','Toe'))];pv=names.index('Bip01 Pelvis');w=W[:,leg].sum(1)+W[:,pv];O=W.copy();O[:,leg]=0;O[:,pv]=0;return O,w[:,None]*chain(z)
# ---- 貝殼與珍珠
def cast(m,P,d):
    """從外面往身體打光線，取第一個碰到的點"""
    loc,ir,_=m.ray.intersects_location(P-d*.5,np.repeat(d[None],len(P),0) if d.ndim==1 else d,multiple_hits=False);o=np.full((len(P),3),np.nan);o[ir]=loc;return o
def shells(R,hx=.090,hz=1.146,Rm=.122,na=111,nr=18,ribs=11):
    v,f=R['v'],R['f'][R['part']==2];m=trimesh.Trimesh(v,f,process=False);V=[];F=[];C=[];U=[];E=[];o=0
    for s in(1,-1):
        ph=np.linspace(-1.50,1.50,na);rib=np.abs(np.cos(ph/1.50*np.pi*ribs/2))**.8;R0=Rm*(1-.10*np.abs(ph/1.5)**2)*(1+.050*(rib-.5));rho=np.r_[0.04,np.linspace(.10,1,nr-1)];d=nz(np.array([-s*.20,1,.0]));X=np.zeros((nr,na,3))
        for j,r in enumerate(rho):X[j]=np.stack([s*(hx+r*R0*np.sin(ph+.10)),np.full(na,-.05),hz+r*R0*np.cos(ph+.10)],1)
        H=cast(m,X.reshape(-1,3),d).reshape(nr,na,3)
        for c in range(3):
            q=H[...,c];bad=np.isnan(q)
            if bad.any():q[bad]=np.interp(np.flatnonzero(bad),np.flatnonzero(~bad),q[~bad])
            H[...,c]=gaussian_filter(q,(1.2,2.6),mode='nearest')
        n=nz(np.cross(np.gradient(H,axis=1),np.gradient(H,axis=0)));n*=np.sign(-n[...,1].mean());rr=rho[:,None];lift=.0040+.0030*np.sin(np.clip(rr,0,1)*np.pi*.5)+.0062*(rib[None]-.45)*SM(.03,.55,rr);G=H+n*lift[...,None];rim=G[-1]-n[-1]*.0065;G=np.concatenate([G,rim[None]]);V.append(G.reshape(-1,3));k=nr+1
        U.append(np.stack([np.repeat((ph/3+.5)[None],k,0),np.repeat(np.r_[rho,1.02][:,None],na,1)],-1).reshape(-1,2));C.append(np.repeat(np.r_[rho,1.][:,None],na,1).ravel());E.append(np.concatenate([G[:nr-1,0][::-1][:0],G[nr-1]+n[-1]*.0010,(G[nr-2:0:-1,-1]+n[nr-2:0:-1,-1]*.0002),(G[1:nr-1,0]+n[1:nr-1,0]*.0002)]))
        for j in range(k-1):
            for i in range(na-1):a=o+j*na+i;b=a+na;q=[(a,b,a+1),(a+1,b,b+1)];F+=q
        o+=k*na
    V=np.concatenate(V);F=np.array(F);h=len(F)//2;N=vnormals(V,F)
    for q in(slice(0,h),slice(h,None)):
        g=np.cross(V[F[q,1]]-V[F[q,0]],V[F[q,2]]-V[F[q,0]])
        if g[:,1].mean()>0:F[q]=F[q][:,[0,2,1]]
    return dict(v=V,f=F,n=vnormals(V,F),uv=np.concatenate(U),edge=E)
def even(P,step,closed=False):
    P=np.asarray(P,float);P=np.r_[P,P[:1]] if closed else P;s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];n=max(2,int(round(s[-1]/step)));u=np.linspace(0,s[-1],n+1);u=u[:-1] if closed else u;return np.stack([np.interp(u,s,P[:,k]) for k in range(3)],1)
def drape(B,pts,off,step,it=6):
    """貼著皮膚走的一條線"""
    P=even(pts,.006)
    for _ in range(it):
        P[1:-1]+=.5*(.5*(P[:-2]+P[2:])-P[1:-1]);Q,n,h=B.out(P,off);d=((P-Q)*n).sum(1);P=Q-n*np.maximum(0,h-off)[:,None]*(h<.05)[:,None]
    return even(P,step)
def pearls(L,R):
    """[(中心, 半徑)] → 一個網格；貼著皮膚、看不到的那一面不要"""
    s=trimesh.creation.icosphere(1);sv=nz(s.vertices.view(np.ndarray));sf=s.faces.view(np.ndarray);fc=nz(sv[sf].mean(1));V=[];N=[];F=[];K=[];kt=cKDTree(R['v']);nv=vnormals(R['v'],R['f']);bn=nv[kt.query(np.array([c for c,_ in L]))[1]]
    for i,(c,r) in enumerate(L):V.append(c+sv*r);N.append(sv);F.append(sf[fc@bn[i]>-.30]+i*len(sv));K.append(np.full(len(sv),i))
    return dict(v=np.concatenate(V),n=np.concatenate(N),f=np.concatenate(F),id=np.concatenate(K),c=np.array([c for c,_ in L]))
def jewels(R,S):
    """珍珠：貝殼邊緣、頸後的吊帶、胸下一圈、胸前一小串、額前沿著分線垂下的一串"""
    v,f=R['v'],R['f'];B=Body(v,f);L=[]
    for e in S['edge']:
        for p in even(e,.0098,True):L.append((p,.0050))
    for s,e in zip((1,-1),S['edge']):
        top=e[np.argmin(np.abs(e[:,0]-s*.074)+3*(e[:,2]<1.22))];P=drape(B,[top+[0,-.002,.004],(s*.070,-.105,1.335),(s*.058,-.045,1.392),(s*.052,.005,1.405),(0,.052,1.420)],.0040,.0084)
        for i,p in enumerate(P[1:]):L.append((p,.0041))
    m=trimesh.Trimesh(v,f[R['part']==2],process=False);sec=m.section(nz(np.array([0,.10,1.])),[0,-.1,1.128]);q=max((x for x in sec.discrete if abs(x[:,0].mean())<.05),key=len);c=q.mean(0);n=nz((q-c)*[1,1,0]);q=q+n*.0038;q=gaussian_filter1d(q[:-1],2,axis=0,mode='wrap')
    for p in even(q,.0084,True):L.append((p,.0040))
    # 兩片貝殼中間：一顆大珍珠，下面垂一小串
    q=cast(m,np.array([[0,-.05,z] for z in(1.196,1.18,1.16,1.14,1.12,1.10,1.075)]),np.array([0,1.,0]));mid=drape(B,q,.0045,.0088);L.append((mid[0]+[0,-.004,0],.0088))
    for i,p in enumerate(mid[1:9]):L.append((p,.0044-.0002*i))
    L.append((mid[9]+[0,-.002,-.004],.0072));return L

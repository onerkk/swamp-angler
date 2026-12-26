"""把捏好的頭接到身體的脖子上：兩邊用同一個斜平面切開，切口拉到同一條曲線，中間補一圈面。
輸出一個連續的身體網格（part 0 頭、1 脖子接縫、2 身體），附權重、表情位移、原始 uv"""
import numpy as np
from head import Head,SM,rbf,loopcut,E0
SC=.0081                                               # 頭的原始單位 → 公尺
def lift(h,P):
    """捏臉、做表情以後，眼皮不能陷進眼球：太靠近球心的往外推"""
    P=P.copy()
    for s in(1,-1):
        d=P-E0*[s,1,1];r=np.linalg.norm(d,axis=1);m=(np.abs(d[:,0])<2.7)&(np.abs(d[:,2])<2.4)&(d[:,1]<-.6)&(r<2.80)&(r>1.2);P[m]+=d[m]/r[m][:,None]*(2.80-r[m])[:,None]
    return P
def ring(P,F):
    """唯一一圈開口邊界，照順序"""
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);S={tuple(x) for x in e.tolist()};nx={a:b for a,b in S if (b,a) not in S};L=[]
    left=set(nx)
    while left:
        a=next(iter(left));l=[a];left.discard(a);b=nx[a]
        while b!=a and b in left:l.append(b);left.discard(b);b=nx[b]
        L.append(l)
    return L
def merge(B,shape,cut=(0.0,1.452),tilt=.42,dy=0.,scale=SC,top=None,scream=30,drop=1.3,mix=.5):
    """B＝body.build 的結果；shape(P)→捏臉後的頂點（原始單位）；cut＝切面通過的 (y,z)"""
    h=Head();h.P0=h.P.copy();sh=shape(h.P);M=h.morphs(scream,drop);H=lift(h,h.P+sh);M={k:lift(h,H+q)-H for k,q in M.items()}
    v=B['v'];tri=np.concatenate([B['f'][:,[0,1,2]],B['f'][:,[0,2,3]]]);ftri=np.concatenate([B['fuv'][:,[0,1,2]],B['fuv'][:,[0,2,3]]])
    n=np.array([0,-np.sin(np.arctan(tilt)),np.cos(np.arctan(tilt))]);d=n@np.array([0,cut[0],cut[1]])
    ztop=v[:,2].max() if top is None else top;T=np.array([0,0,ztop-41.71*scale])
    # 前後位置：切面上兩個脖子的中心對齊
    def center(P,F,k=0):
        q,g,_,_,_=loopcut(P,F,np.zeros((len(F),3,1)),n,d);L=max(ring(q,g),key=len);R=q[L];return R,(R.max(0)+R.min(0))/2
    m=h.isl==h.main;X=H*scale+T;_,c1=center(X,h.F[m]);_,c0=center(v,tri);T[1]+=c0[1]-c1[1]+dy;
    X=H*scale+T;_,c1=center(X,h.F[m]);T[1]+=c0[1]-c1[1]+dy;X=H*scale+T
    A=np.concatenate([h.U,np.zeros((len(h.F),3,1))],2)
    P1,F1,A1,u1,s1=loopcut(X,h.F,A,n,d+.002)              # 頭：留平面上方
    keep=np.ones(len(F1),bool)
    P2,F2,A2,u2,s2=loopcut(v,tri,B['uv'][ftri],-n,-d+.002)
    def carry(val,used,src,N,nold):
        o=np.zeros((N,)+val.shape[1:]);old=used<nold;o[old]=val[used[old]]
        for k,(a,b,t) in src.items():o[k]=val[a]*(1-t)+val[b]*t
        return o
    W=carry(B['W'],u2,s2,len(P2),len(v));MM={k:carry(q,u1,s1,len(P1),len(X))*scale for k,q in M.items()};org=carry(h.P0,u1,s1,len(P1),len(X))
    L1=max(ring(P1,F1),key=len);L2=max(ring(P2,F2),key=len);c=(P1[L1].mean(0)+P2[L2].mean(0))/2
    ex=np.array([1.,0,0]);ey=np.cross(n,ex);ang=lambda p:np.arctan2((p-c)@ey,(p-c)@ex);rad=lambda p:np.hypot((p-c)@ey,(p-c)@ex)
    def prof(P,L):
        a=ang(P[L]);r=rad(P[L]);o=np.argsort(a);a,r=a[o],r[o];return lambda t:np.interp(t,np.r_[a-2*np.pi,a,a+2*np.pi],np.r_[r,r,r])
    r1,r2=prof(P1,L1),prof(P2,L2);g=np.linspace(-np.pi,np.pi,181)[:-1];tg=mix*r1(g)+(1-mix)*r2(g);k=np.fft.rfft(tg);k[9:]=0;tg=np.fft.irfft(k,180);target=lambda t:np.interp(t,np.r_[g-2*np.pi,g,g+2*np.pi],np.r_[tg,tg,tg])
    for P,r,sg,far in((P1,r1,1,.050),(P2,r2,-1,.055)):
        dist=np.maximum(0,sg*((P@n)-d));a=ang(P);R=rad(P);w=(1-SM(0,far,dist))*(R<r(a)*1.6)*(R>r(a)*.55);u=(P-c)@ex;q=(P-c)@ey;f=1+w*(target(a)/r(a)-1);P+=((u*(f-1))[:,None]*ex+(q*(f-1))[:,None]*ey)
    # 補一圈：照角度把兩條邊界縫起來
    o1=sorted(L1,key=lambda i:ang(P1[i]));o2=sorted(L2,key=lambda i:ang(P2[i]));N1=len(P1);a1=[ang(P1[i]) for i in o1];a2=[ang(P2[i]) for i in o2];i=j=0;S=[];n1,n2=len(o1),len(o2)
    while i<n1 or j<n2:
        x=a1[(i+1)%n1]+(2*np.pi if i+1>=n1 else 0);y=a2[(j+1)%n2]+(2*np.pi if j+1>=n2 else 0);p,q=o1[i%n1],o2[j%n2]+N1
        if j>=n2 or(i<n1 and x<y):S.append((p,q,o1[(i+1)%n1]));i+=1
        else:S.append((p,q,o2[(j+1)%n2]+N1));j+=1
    S=np.array(S);P=np.concatenate([P1,P2]);F=np.concatenate([F1,S,F2+N1])
    nn=np.cross(P[S[:,1]]-P[S[:,0]],P[S[:,2]]-P[S[:,0]]);out=((nn*(P[S].mean(1)-c)).sum(1)>0).mean()
    if out<.5:F[len(F1):len(F1)+len(S)]=S[:,[0,2,1]]
    part=np.r_[np.zeros(len(F1),int),np.ones(len(S),int),np.full(len(F2),2)]
    # 每角 uv：頭用原 uv、接縫用角度、身體用 MakeHuman 的 uv
    sa=np.stack([np.stack([(np.where(F[len(F1):len(F1)+len(S)][:,k]<N1,[ang(P[x]) for x in F[len(F1):len(F1)+len(S)][:,k]],[ang(P[x]) for x in F[len(F1):len(F1)+len(S)][:,k]])),(F[len(F1):len(F1)+len(S)][:,k]>=N1)*1.0],1) for k in range(3)],1)
    big=(sa[...,0].max(1)-sa[...,0].min(1))>np.pi;sa[...,0]=np.where(big[:,None]&(sa[...,0]<0),sa[...,0]+2*np.pi,sa[...,0]);sa[...,0]=(sa[...,0]+np.pi)/(2*np.pi)
    uv=np.concatenate([A1[...,:2],sa,A2[...,:2]])
    # 頭的權重：上面全跟頭，接近切面漸漸交給身體脖子的權重
    names=list(B['bones']);hd,nk=names.index('Bip01 Head'),names.index('Bip01 Neck');Wm=np.zeros((len(P),len(names)));Wm[N1:]=W
    from scipy.spatial import cKDTree;kt=cKDTree(P2[L2]);near=W[np.array(L2)][kt.query(P1,k=6)[1]].mean(1);dist=(P1@n)-d
    chin=X[:,2][(np.abs(X[:,0])<.004)&(X[:,1]<c[1]-.05)].min();t=SM(0,.075,dist)[:,None];Wh=near*(1-t);Wh[:,hd]+=t[:,0];Wm[:N1]=Wh/Wh.sum(1,keepdims=True)
    # 接縫附近抹平
    import scipy.sparse as sp
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);G=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(len(P),)*2).tocsr();G.data[:]=1;D=np.asarray(G.sum(1)).ravel();sd=np.abs(P@n-d);wt=(1-SM(.004,.020,sd))[:,None]*(rad(P)<.11)[:,None]
    for _ in range(14):P=P+(G@P/D[:,None]-P)*wt*.55
    Mo={k:np.concatenate([q,np.zeros((len(P2),3))]) for k,q in MM.items()}
    inner=[]
    for(Q,f,u,low),nm in zip(h.inner(M),('gum','teeth')):
        t=lambda q:q*scale+T
        inner.append(dict(name=nm,v=t(Q),f=f,uv=u,jaw=h.jaw(Q,low,15)*scale,scream=h.jaw(Q,low,scream,drop)*scale))
    eyes=[dict(v=Q*scale+T,f=f,uv=u) for Q,f,u in h.eye];drip=[dict(v=Q*scale+T,f=f,uv=u) for Q,f,u in h.drip]
    return dict(v=P,f=F,part=part,uv=uv,W=Wm,bones=names,par=B['par'],head=B['head'],rot=B['rot'],morph=Mo,org=np.concatenate([org,np.full((len(P2),3),np.nan)]),inner=inner,eyes=eyes,drip=drip,eyec=[(E0*[s,1,1])*scale+T for s in(1,-1)],T=T,scale=scale,cut=(n,d),lids=h.lid,bag=np.r_[(h.isl==h.bag)[0:0]])

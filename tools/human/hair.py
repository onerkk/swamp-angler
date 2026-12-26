"""頭髮：從頭皮長出一束一束的髮片，順著頭形往下梳，碰到頭、肩膀、胸背會被推開，再受重力垂下。
每片帶髮絲方向（給髮絲光澤用）、沿長度的位置、所屬的擺動鏈；鏈子在遊戲裡即時計算，甩頭、走路、水流都會動。"""
import numpy as np
from scipy.spatial import cKDTree
SM=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
nz=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
def vnormals(v,f):
    n=np.zeros_like(v);q=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    for k in range(3):np.add.at(n,f[:,k],q)
    return nz(n)
def scalp_mask(org):
    """原始單位：髮際線以上。前額中央高一點，太陽穴往後退，耳後到後頸"""
    x,y,z=np.abs(org[:,0]),org[:,1],org[:,2];front=35.2-.05*x*x+.9*SM(3,6,x);side=np.interp(y,[-15,-11,-7,-4,-1,2,5,9],[35.4,33.6,31.0,28.6,24.6,19.5,17.0,16.0]);hl=np.where(y<-11,np.minimum(front,side+2.0),side);return z>hl
def sample(P,n,rng):
    """最遠點取樣：髮根分布均勻"""
    i=[int(rng.integers(len(P)))];d=np.linalg.norm(P-P[i[0]],axis=1)
    while len(i)<n:k=int(np.argmax(d+rng.random(len(P))*.0008));i.append(k);d=np.minimum(d,np.linalg.norm(P-P[k],axis=1))
    return np.array(i)
class Body:
    """碰撞：最近的皮膚表面＋法線"""
    def __init__(s,v,f):
        t=v[f];c=[v,t.mean(1),(t[:,0]+t[:,1])/2,(t[:,1]+t[:,2])/2];n=vnormals(v,f);fn=nz(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]));s.p=np.concatenate(c);s.n=np.concatenate([n,fn,nz(n[f[:,0]]+n[f[:,1]]),nz(n[f[:,1]]+n[f[:,2]])]);s.t=cKDTree(s.p)
    def out(s,p,off):
        d,i=s.t.query(p,k=3);w=1/(d+1e-4);w/=w.sum(-1,keepdims=True);q=(s.p[i]*w[...,None]).sum(-2);n=nz((s.n[i]*w[...,None]).sum(-2));h=((p-q)*n).sum(-1);m=np.maximum(0,off-h)*(d[...,0]<.12);return p+n*m[...,None],n,h
def grow(root,nor,comb,L,ns,body,off,grav,wave,rng,clump=None,hug=None,sink=.003):
    """一次長全部的髮束。comb(p,i,t)＝這一點想梳的方向；grav(t)＝重力比重；off(t)＝離皮膚多遠；wave＝(幅度,頻率) 波浪"""
    n=len(root);P=np.zeros((n,ns+1,3));N=np.zeros((n,ns+1,3));P[:,0]=root-nor*np.reshape(np.broadcast_to(sink,(n,)),(n,1));N[:,0]=nor;   # sink：髮根埋進頭皮多深；分線旁邊要從表面開始，不然會露出一條寬寬的頭皮
    st=L/ns;d=nz(comb(P[:,0],0.)*1.+nor*.25);ph=rng.random(n)*6.283
    for k in range(ns):
        t=(k+1)/ns;g=grav(t);want=nz(comb(P[:,k],t)*(1-g)[...,None]+np.array([0,0,-1.])*g[...,None]) if np.ndim(g) else nz(comb(P[:,k],t)*(1-g)+np.array([0,0,-1.])*g)
        d=nz(d*.45+want*.55);p=P[:,k]+d*st[:,None];
        for _ in range(3):p,nn,h=body.out(p,off(t))
        if hug:p=p-nn*(np.maximum(0,h-off(t))*(h<.10)*hug(t))[:,None]                    # 貼著頭形，不要蓬成一頂帽子
        d=nz(p-P[:,k]);p=P[:,k]+d*st[:,None];P[:,k+1]=p;N[:,k+1]=nz(N[:,k]*.5+nn*.5)
    if clump is not None:
        # 濕髮：鄰近的幾束往同一條中心線靠攏，越到髮尾越黏
        c,amt=clump;
        for k in range(1,ns+1):
            t=k/ns;m=np.stack([np.bincount(c,P[:,k,j],c.max()+1)/np.maximum(np.bincount(c,minlength=c.max()+1),1) for j in range(3)],1)[c];P[:,k]+=(m-P[:,k])*amt*SM(.12,.75,t)
    if wave:
        a,f=wave
        for k in range(1,ns+1):
            t=k/ns;T=nz(P[:,min(ns,k+1)]-P[:,k-1]);B=nz(np.cross(T,N[:,k]));w=np.sin(f*t*6.283+ph)*a*SM(.10,.45,t);u=np.cos(f*t*6.283+ph)*a*.6*SM(.10,.45,t);P[:,k]+=B*w[:,None]+N[:,k]*np.maximum(-.3*a,u)[:,None]
    return P,N
def ribbons(P,N,width,strips,rng,cross=.10,twist=.25,seg=None):
    """髮束 → 髮片（每一段三個點，中間微微隆起）。回傳 v,n,uv,tan,f,t(沿長度),id"""
    n,m,_=P.shape;V=[];NN=[];U=[];TA=[];F=[];TT=[];ID=[];base=0
    for i in range(n):
        p=P[i];T=nz(np.gradient(p,axis=0));t=np.linspace(0,1,m);nn=N[i]-(N[i]*T).sum(1,keepdims=True)*T;nn=nz(nn);b=nz(np.cross(T,nn));a=(rng.random()-.5)*2*twist;ca,sa=np.cos(a),np.sin(a);b,nn=b*ca+nn*sa,nn*ca-b*sa;w=width(t,i)[:,None]
        s=strips[i];u0,u1=s;fl=rng.random()<.5;u0,u1=(u1,u0) if fl else (u0,u1)
        L=p-b*w/2;M=p+nn*w*cross;Rr=p+b*w/2;V+=[np.stack([L,M,Rr],1).reshape(-1,3)];q=nz(nn);NN+=[np.stack([nz(q-b*.55),q,nz(q+b*.55)],1).reshape(-1,3)];U+=[np.stack([np.stack([np.full(m,u),t],1) for u in(u0,(u0+u1)/2,u1)],1).reshape(-1,2)];TA+=[np.repeat(T,3,0)];TT+=[np.repeat(t,3)];ID+=[np.full(m*3,i)]
        for k in range(m-1):
            for c in(0,1):a0=base+k*3+c;F+=[(a0,a0+3,a0+1),(a0+1,a0+3,a0+4)]
        base+=m*3
    return [np.concatenate(x) for x in(V,NN,U,TA)]+[np.array(F),np.concatenate(TT),np.concatenate(ID)]
def chains(P,K,J,rng):
    """擺動鏈：把髮束分成 K 群（用一半長度的位置分），每群取平均線、均分成 J 節。回傳 joints (K,J+1,3) 與每束屬於哪兩條、比重"""
    mid=P[:,P.shape[1]//2]*[1,1,.35];c=mid[sample(mid,K,rng)]
    for _ in range(25):
        l=np.argmin(((mid[:,None]-c[None])**2).sum(-1),1)
        for k in range(K):
            if (l==k).any():c[k]=mid[l==k].mean(0)
    Jn=np.zeros((K,J+1,3));ns=P.shape[1]-1
    for k in range(K):
        q=P[l==k].mean(0);s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];u=np.linspace(0,1,J+1)*s[-1];Jn[k]=np.stack([np.interp(u,s,q[:,j]) for j in range(3)],1)
    d=np.sqrt(((mid[:,None]-c[None])**2).sum(-1));o=np.argsort(d,1)[:,:2];dd=np.take_along_axis(d,o,1);w=1/(dd+.012)**2;w/=w.sum(1,keepdims=True);return Jn,o,w
def strand_tex(S=1024,strips=8,seed=3,wet=True,n=70):
    """髮絲貼圖：每一條由幾十根粗細、深淺不同的髮絲組成，髮尾收成幾撮。R 亮度變化、G 根部到尾端的深淺、B 每根的亂數、A 覆蓋率"""
    import cairocffi as cairo
    rng=np.random.default_rng(seed);W=S;H=S;out=np.zeros((H,W,4),np.float32);sw=W//strips
    for s in range(strips):
        cov=cairo.ImageSurface(cairo.FORMAT_ARGB32,sw,H);c=cairo.Context(cov);nt=rng.integers(2,5) if wet else rng.integers(3,6);tips=(np.arange(nt)+.5+rng.normal(0,.16,nt))/nt*sw*.80+sw*.10;sp=s>=strips-2;N=int(n*(.35 if sp else 1.))
        for i in np.argsort(rng.random(N)):
            x0=sw*(.07+.86*(i+rng.random())/N);k=np.argmin(np.abs(tips-x0+rng.normal(0,sw*.05)));pull=(.62 if wet else .30)*(rng.random()*.5+.5);x1=x0+(tips[k]-x0)*pull;end=H*(1-(.02+.20*rng.random()**2 if not sp else .03+.42*rng.random()));lw=(1.1+1.9*rng.random()**2)*S/1024*(1.25 if wet else 1);w1,w2=rng.normal(0,sw*.030),rng.normal(0,sw*.030);l=.45+.55*rng.random();r=rng.random()
            ys=np.linspace(-6,end,26);u=ys/H;xs=x0+(x1-x0)*SM(.05,.95,u)+w1*np.sin(u*3.3+r*6)*SM(0,.3,u)+w2*np.sin(u*7.1+r*9)*SM(0,.3,u)
            for a in range(25):
                f=1-SM(.55,1.,(a+1)/25);c.set_line_width(max(.5,lw*(.35+.65*f)));c.set_line_cap(cairo.LINE_CAP_ROUND);c.set_source_rgba(l,1-.0*u[a],r,1);c.move_to(xs[a],ys[a]);c.line_to(xs[a+1],ys[a+1]);c.stroke()
        a=np.ndarray((H,sw,4),np.uint8,cov.get_data()).astype(np.float32)/255;al=a[...,3:4];rgb=np.where(al>0,a[...,2::-1]/np.maximum(al,1e-3),0);out[:,s*sw:(s+1)*sw]=np.concatenate([rgb,al],2)
    # 透明處也填顏色，縮小時才不會有白邊
    from scipy.ndimage import distance_transform_edt
    m=out[...,3]>.2;ix=distance_transform_edt(~m,return_distances=False,return_indices=True);out[...,:3]=np.where(m[...,None],out[...,:3],out[ix[0],ix[1],:3]);out[...,1]=np.linspace(1,0,H)[:,None];return out

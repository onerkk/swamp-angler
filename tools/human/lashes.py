"""睫毛：沿著上下眼皮的邊緣長出一排往外、往上翹的細毛，跟著眨眼一起動"""
import numpy as np
from scipy.spatial import cKDTree
from hair import SM,nz,vnormals
from head import E0
def tex(W=1024,H=128,n=58,seed=2):
    import cairocffi as cairo
    rng=np.random.default_rng(seed);c=cairo.ImageSurface(cairo.FORMAT_A8,W,H);x=cairo.Context(c);x.set_line_cap(cairo.LINE_CAP_ROUND)
    for i in range(n):
        u=(i+.5+rng.normal(0,.28))/n;k=np.round(u*17)/17;tip=u+(k-u)*(.35+.4*rng.random());L=.62+.38*rng.random();t=np.linspace(0,1,14);w=6.2+3.0*rng.random()
        for a in range(13):p,q=t[a],t[a+1];x.set_line_width(max(1.2,w*(1-p)**.7));x.move_to((u+(tip-u)*p*p)*W,p*L*H);x.line_to((u+(tip-u)*q*q)*W,q*L*H);x.stroke()
    a=np.ndarray((H,c.get_stride()),np.uint8,c.get_data())[:,:W].copy();g=np.clip(1-np.arange(H)/22.,0,1)[:,None]**1.3*235;a=np.maximum(a,g.astype(np.uint8));o=np.zeros((H,W,4),np.uint8);o[...,3]=a;o[...,:3]=[34,26,28];return o
def rim(org,sd):
    """眼睛睜開時的上下緣：同一直線上的點，角度中間空最大的那一段就是眼睛的開口"""
    Q=org-E0*[sd,1,1];r=np.linalg.norm(Q,axis=1);m=(r<2.96)&(r>2.52)&(Q[:,1]<0);Q=Q[m];ph=np.arctan2(Q[:,2],-Q[:,1]);X=np.linspace(-1.9,2.15,28)*sd;U=[];D=[];K=[]
    for x in X:
        p=np.sort(ph[np.abs(Q[:,0]-x)<.17]);p=p[np.abs(p)<.75];g=np.diff(p) if len(p)>1 else np.zeros(1);i=int(np.argmax(g))
        if len(p)>4 and g[i]>.09:U.append(p[i+1]);D.append(p[i]);K.append(x)
    K,U,D=map(np.array,(K,U,D));o=np.argsort(K);K,U,D=K[o],U[o],D[o];f=lambda q:np.polyval(np.polyfit(K,q,4),K);return K,f(U),f(D)
def build(R,upper=1.05,lower=.42):
    """回傳 v,f,n,uv 與每個表情的位移（公尺）"""
    org,v=R['org'],R['v'];ok=~np.isnan(org[:,0]);O=org[ok];X=v[ok]-(O*R['scale']+R['T']);kt=cKDTree(O);M={k:m[ok] for k,m in R['morph'].items()};V=[];F=[];U=[];S=[];o=0
    def carry(P,A):d,i=kt.query(P,k=5);w=1/(d+.02)**2;w/=w.sum(1,keepdims=True);return (A[i]*w[...,None]).sum(1)
    for e,sd in enumerate((1,-1)):
        xs,u,d=rim(O,sd)
        for ang,Lm,up in((u,upper,1),(d,lower,-1)):
            x=np.linspace(xs[0]-.10,xs[-1]+.10,30);a=np.interp(x,xs,ang);r=np.sqrt(np.maximum(.2,2.80**2-x*x));root=np.stack([x,-r*np.cos(a),r*np.sin(a)],1)+E0*[sd,1,1];er=nz(np.stack([x*.55,-r*np.cos(a),r*np.sin(a)],1));out=x*sd;fan=np.stack([sd*SM(-1.2,2.2,out)*.55-.10*sd,0*x,0*x],1);Ln=Lm*(.55+.45*SM(-1.7,1.2,out))*SM(-2.2,-1.5,out);rows=5
            base=carry(root,X);P=root*R['scale']+R['T']+base;mv={k:carry(root,m) for k,m in M.items()}
            for j in range(rows):
                s=j/(rows-1);curl=np.array([0,0,up*(-.18*s+.95*s*s)]);V.append(P+(er*.92*s+fan*s+curl)*Ln[:,None]*R['scale']);S.append(mv);U.append(np.stack([np.linspace(0,1,30)*(1 if up>0 else .6)+(0 if up>0 else .2),np.full(30,min(.995,s)*(1 if up>0 else .9))],1))
            for j in range(rows-1):
                for i in range(29):q=o+j*30+i;F+=[(q,q+30,q+1),(q+1,q+30,q+31)]
            o+=rows*30
    V=np.concatenate(V);F=np.array(F);return dict(v=V,f=F,n=vnormals(V,F),uv=np.concatenate(U),morph={k:np.concatenate([m[k] for m in S]) for k in R['morph']})

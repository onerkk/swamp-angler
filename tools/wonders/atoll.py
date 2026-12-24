"""翡翠環礁：高度場島嶼、珊瑚礁岩、藍洞水深"""
import json
from build import *
from basalt import nz
from place import q16,pack,thin
rs=np.random.RandomState(8)
def H(x,z):
    a=np.arctan2(z,x);r=np.hypot(x,z);rc=150+16*np.sin(a*2+.6)+9*np.sin(a*5+2)+6*nz(x,z,.02)
    ring=np.exp(-((r-rc)/22)**2);n=nz(x,z,.018,5);h=-2.6+2.25*ring+1.0*n*ring
    for ax,rr,rx,h0 in((-1.75,152,36,2.5),(-.55,150,24,2.1),(.5,150,44,2.7),(1.6,158,20,1.6),(2.55,146,31,2.3),(3.5,156,16,1.3)):
        cx,cz=rr*np.cos(ax),rr*np.sin(ax);t=-(z-cz)*np.sin(ax+1.571)*-1;u=(x-cx)*-np.sin(ax)+(z-cz)*np.cos(ax);v=(x-cx)*np.cos(ax)+(z-cz)*np.sin(ax);q=(u/(rx*1.25))**2+((v+3*nz(x,z,.03))/(rx*.46))**2;h=np.maximum(h,-1.1+(h0+1.1)*np.clip(1-q,-.5,1)**1.0*np.where(q<1,1,1)+.22*nz(x+50,z,.07))
    gap=np.exp(-((a+1.18)/.085)**2);h=h-4.5*gap*ring # 北側水道（−z）
    lag=np.clip(1-r/(rc-24),0,1);h=np.where(r<rc-10,np.maximum(h,-2.4-4.2*lag**.7+.9*nz(x,z,.03)),h);out=np.clip((r-rc-14)/60,0,1);h=h-22*out**1.25
    hole=np.hypot(x-28,z+22);h=np.where(hole<46,np.minimum(h,-1.6-60*np.clip((44-hole)/7,0,1)),h);rim=np.exp(-((hole-46)/3.2)**2);h=np.maximum(h,-9+7.9*rim) if False else np.where(rim>.3,np.maximum(h,-2.2+1.35*rim+.5*nz(x,z,.12)),h)
    return h
S=512;R=512;px=S/R;g=-S/2+(np.arange(R)+.5)*px;X,Z=np.meshgrid(g,g);h=H(X.ravel(),Z.ravel()).reshape(R,R)
# 地形網格：只留水線附近以上
st=1.5;gx=np.arange(-215,215.1,st);GX,GZ=np.meshgrid(gx,gx);hh=H(GX.ravel(),GZ.ravel()).reshape(GX.shape);hh=hh+np.where(hh>.15,.05*nz(GX.ravel(),GZ.ravel(),.35).reshape(GX.shape),0);ins=hh>-.75;idx=-np.ones(GX.shape,int);idx[ins]=np.arange(ins.sum());V=np.stack([GX[ins],hh[ins],GZ[ins]],1)
q=np.stack([idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]],-1).reshape(-1,4);q=q[(q>=0).all(1)];F=np.vstack([q[:,[0,2,1]],q[:,[0,3,2]]]);u=np.zeros(len(V))
# 珊瑚礁岩：SDF 塊
L.set_site(6)
rocks=[]
from build import nets
def rock(cx,cz,r,hy,seed):
    n=26;s=r*2.8/n;ax=(np.arange(n)-n/2)*s;A,B,C_=np.meshgrid(ax,ax,ax,indexing='ij');P=np.stack([A,B,C_],-1);d=np.sqrt((A/r)**2+((B)/(hy))**2+(C_/r)**2)-1+.34*(nz((A+seed*9).ravel(),(C_+B*.7).ravel(),1.1/r*1.3).reshape(A.shape))+.16*nz((A*1+B).ravel(),(C_-B).ravel(),3.4/r).reshape(A.shape)
    d=d*r*.6+.55*np.exp(-((B+hy*.25)/(.3))**2)*.5;gg=np.ascontiguousarray(np.transpose(d,(2,1,0)),np.float32).ravel();v,f=nets(gg,np.array([ax[0]+cx,ax[0]-.2+hy*.25,ax[0]+cz]),s,[n,n,n]);return v,f
pts=[(28+47*math.cos(a),-22+47*math.sin(a),1.6+2.2*rs.rand(),1.0+1.5*rs.rand()) for a in rs.rand(9)*6.28]+[(a,b,2+2.5*rs.rand(),1.2+1.7*rs.rand()) for a,b in((96,-120),(-60,140),(150,40),(-150,-20),(-128,70),(70,132),(20,-160),(-88,-116))]
VV=[V];FF=[F];UU=[u];n0=len(V)
for i,p in enumerate(pts):
    v,f=rock(*p,i);v,f=drop_low(v,f,-1.2);VV.append(v);FF.append(f+n0);UU.append(np.ones(len(v)));n0+=len(v)
V=np.vstack(VV).astype(np.float32);F=np.vstack(FF).astype(np.int32);U=np.concatenate(UU);N=np.zeros_like(V);cr=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])
for k in range(3):np.add.at(N,F[:,k],cr)
N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9;print('面',len(F),N[:,1].min(),N[:n0,1].mean())
l=np.ones((len(V),7),np.float32);l[:,1:4]=(0,1,0);l[:,4]=1;l[:,0]=.99;m=U>.5;l[m,0]=np.clip(.45+.55*N[m,1],.15,1);l[m,5]=np.clip(.5+.5*N[m,1],.2,1);l[:,6]=0
res=(V,N,F,colors(l,np.zeros(len(V))),octa(l[:,1:4]),np.stack([U,U],1));glb(RAW+'atoll.glb',{'near':res,'far':res})
solid=(h>.12)
for (cx,cz,r,hy) in pts:solid|=np.hypot(X-cx,Z-cz)<r*.95
sd=nd.distance_transform_edt(~solid)*px-nd.distance_transform_edt(solid)*px
a=np.stack([u8((nd.gaussian_filter(sd,.7)+8)/32),u8(np.clip(-h,0,20)/20),u8(np.ones_like(h))],2);b=np.stack([u8(np.ones_like(h)),u8(h*0),u8(h*0)],2);Image.fromarray(np.hstack([a,b])).save(OUT+'atoll.png',optimize=True)
# 椰子樹、藏寶點
P=[]
for _ in range(9000):
    x,z=rs.uniform(-200,200,2);y=H(np.array([x]),np.array([z]))[0]
    if y>.95 and rs.rand()<.5*np.clip((y-.8)/.8,0,1):P.append((x,y,z))
P=np.array(P);P=P[thin(P,4.2)][:78];sh=np.array([(x,H(np.array([x]),np.array([z]))[0],z) for x,z in rs.uniform(-200,200,(5000,2))]);sh=sh[sh[:,1]>1.15];sh=sh[thin(sh,3.4)][:90]
d=dict(palms=[[round(float(v),2) for v in p]+[round(5.5+4.5*rs.rand(),2),round(rs.rand()*6.28,2)] for p in P],trees=pack(sh,np.stack([1.3+1.4*rs.rand(len(sh)),rs.choice([1,2],len(sh)).astype(float),np.ones(len(sh))],1)))
sm=[(x,z) for x,z in rs.uniform(-190,190,(9000,2)) if .35<H(np.array([x]),np.array([z]))[0]<1.0];sm=np.array(sm);ds=nd.map_coordinates(sd,[(sm[:,1]+256),(sm[:,0]+256)],order=1);sm=np.c_[sm[:,0],H(sm[:,0],sm[:,1]),sm[:,1]];sm=sm[thin(sm,14)][:26];d['ledge']=[[round(float(v),2) for v in p] for p in sm]
w=np.stack([X[(sd>8)&(h<-1.6)&(np.hypot(X,Z)<170)],Z[(sd>8)&(h<-1.6)&(np.hypot(X,Z)<170)]],1);w=w[rs.permutation(len(w))][:3000];w=w[thin(np.c_[w,np.zeros(len(w))],20)][:26];d['drift']=[[round(float(v),2) for v in p] for p in w]
json.dump(d,open(OUT+'atoll.json','w'),separators=(',',':'));print(len(P),len(sh),len(d['ledge']),len(d['drift']))
v=np.clip((h+12)/15,0,1);Image.fromarray(u8(v)).save(os.path.join(WORK,'atoll.jpg'))

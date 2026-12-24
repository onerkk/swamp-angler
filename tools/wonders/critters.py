"""海龜、鬼蝠魟、企鵝：原創模型。海龜與鬼蝠魟用上下兩面的手繪貼圖，企鵝用頂點色"""
from build import *
from scipy.spatial import cKDTree
rs=np.random.RandomState(2)
def tile(x,z,s,seed,o=4):
    out=np.zeros_like(x);a=.5
    for i in range(o):
        q=rs_=np.random.RandomState(seed+i);n=64;g=q.rand(n,n);u=x*s*2**i+7.3*i;v=z*s*2**i+3.1*i;out+=a*nd.map_coordinates(g,[(v%n).ravel(),(u%n).ravel()],order=1,mode='grid-wrap').reshape(x.shape);a*=.5
    return out/(1-.5**o)
def vor(x,z,n,b,seed,jit=.42):
    k=np.random.RandomState(seed);gx=np.arange(b[0],b[1],n);gz=np.arange(b[2],b[3],n*.866);X,Z=np.meshgrid(gx,gz);X=X+(np.arange(len(gz))[:,None]&1)*n*.5;p=np.stack([X.ravel(),Z.ravel()],1)+k.uniform(-jit,jit,(X.size,2))*n;d,i=cKDTree(p).query(np.stack([x.ravel(),z.ravel()],1),k=2);return ((d[:,1]-d[:,0])/n).reshape(x.shape),i[:,0].reshape(x.shape)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));lerp=lambda a,b,t:a+(b-a)*t[...,None]
def save(top,bot,name):
    im=np.concatenate([np.clip(top,0,1),np.clip(bot,0,1)],0);Image.fromarray((im*255).astype(np.uint8)).save(OUT+'tex/'+name,quality=88);print(name,os.path.getsize(OUT+'tex/'+name)//1024,'KB')
def turtle():
    W,Hh=1024,512;x,z=np.meshgrid((np.arange(W)+.5)/W*2.2-1.1,.92-(np.arange(Hh)+.5)/Hh*1.84);ax=np.abs(x)
    tp=1-.30*ss(.05,.52,-z)-.06*ss(.25,.5,z);e=np.sqrt((ax/tp/.385)**2+((z+.02)/.50)**2)
    C=[(0,.375),(0,.19),(0,-.01),(0,-.21),(0,-.385)]+[(s*a,b) for s in(-1,1) for a,b in((.205,.285),(.235,.085),(.215,-.125),(.165,-.31))];C=np.array(C);w=np.array([1.15,1.,1,1.02,1.15]+[1.]*8)
    D=np.stack([np.hypot((x-a)*1.05,z-b)*q for (a,b),q in zip(C,w)],-1);i=np.argsort(D,-1);d0=np.take_along_axis(D,i[...,:1],-1)[...,0];d1=np.take_along_axis(D,i[...,1:2],-1)[...,0];c=i[...,0];cen=C[c]
    ang=np.arctan2(z-cen[...,1]+.05,x-cen[...,0]);ray=tile(ang*6+c*9,d0*14,1.6,5,3);fl=tile(x*30,z*30,1,9,4);amb=ss(.42,.66,ray*.75+fl*.3);dark=ss(.60,.42,ray+.12*fl)
    col=lerp(np.array([.20,.135,.065]),np.array([.62,.40,.17]),amb);col=lerp(col,np.array([.085,.06,.035]),dark*.85);seam=ss(.016,.004,d1-d0);col=lerp(col,np.array([.52,.44,.28]),seam*.8);col=lerp(col,np.array([.06,.045,.03]),ss(.032,.018,d1-d0)*(1-seam)*.55)
    mar=ss(.845,.86,e);m=np.arctan2(x/.385,(z+.02)/.5)*11.5/np.pi;mm=np.abs(m-np.round(m))*2;mc=lerp(np.array([.17,.12,.06]),np.array([.60,.42,.20]),ss(.45,.7,tile(m*3,e*20,1,3,3)));mc=lerp(mc,np.array([.62,.54,.36]),ss(.10,.02,1-mm)*.9);mc=lerp(mc,np.array([.66,.58,.40]),ss(.965,1.0,e)*.7);col=lerp(col,mc,mar);col=lerp(col,np.array([.55,.47,.30]),ss(.012,.003,np.abs(e-.85)))
    alg=ss(.55,.75,tile(x,z,9,21,4))*.35;col=lerp(col,np.array([.20,.24,.12]),alg)
    v,_=vor(x,z,.034,(-1.2,1.2,-1,1),4);vb,_=vor(x,z,.060,(-1.2,1.2,-1,1),8);head=ss(.50,.56,z);edge=np.where(head>.5,vb,v);sk=lerp(np.array([.66,.60,.44]),np.array([.13,.105,.075]),ss(.05,.26,edge));sk=lerp(sk,np.array([.30,.24,.15]),ss(.4,.8,tile(x,z,12,30,3))*.4);sk=lerp(sk,np.array([.70,.64,.47]),ss(.40,.52,z)*ss(.14,.10,ax)*0+ss(.045,.0,np.abs(z-.50))*.35)
    top=lerp(sk,col,ss(1.012,.995,e));ey=np.hypot(ax-.071,z-.712);top=lerp(top,np.array([.03,.025,.02]),ss(.022,.016,ey))
    vb2,_=vor(x,z,.05,(-1.2,1.2,-1,1),14);bt=lerp(np.array([.80,.74,.54]),np.array([.88,.84,.68]),tile(x,z,8,40,4));cr=ss(.012,.004,np.abs(ax-.004))*(np.abs(z)<.40)+ss(.010,.003,np.min(np.abs(z[...,None]-np.array([.30,.14,-.02,-.18,-.32])),-1))*(ax<.24);bt=lerp(bt,np.array([.55,.46,.30]),np.clip(cr,0,1)*.6*(e<.8));out=(e>.95);bt=np.where(out[...,None],lerp(np.array([.82,.77,.60]),np.array([.36,.31,.23]),ss(.12,.34,vb2)*ss(.95,1.5,e)),bt)
    save(top**.92,bt,'turtle.webp')
    init(30);c=(0,.0155,-1.08,1.08,-.24,.29,-.86,.88);G=grid(c);V,F=nets(*G);V,F=simp(V,F,9000,5);V,N=project(V,.0155);v=(V[:,2]+.92)/1.84;top_=N[:,1]>-.05;U=np.stack([(V[:,0]+1.1)/2.2,np.where(top_,.5+.5*v,.0+.5*v)],1)
    # 上下貼圖交界：跨界三角形的頂點改用同一側
    V2,F2,N2,U2=split(V,F,N,U,top_,lambda s:np.stack([(V[:,0]+1.1)/2.2,np.where(s,.5+.5*v,.5*v)],1));return V2,N2,F2,U2
def split(V,F,N,U,top_,uvf):
    ft=(N[F][:,:,1].mean(1)>-.05);nv=len(V);U1,U0=uvf(np.ones(nv,bool)),uvf(np.zeros(nv,bool));F2=np.where(ft[:,None],F,F+nv);VV=np.vstack([V,V]);NN=np.vstack([N,N]);UU=np.vstack([U1,U0]);u,i=np.unique(F2,return_inverse=True);return VV[u],i.reshape(-1,3).astype(np.int32),NN[u],UU[u]
def manta():
    n,m=72,30;s=np.linspace(-1,1,n);t=np.linspace(0,1,m);P=[]
    a=np.abs(s);span=2.15*np.sign(s)*a**.92;le=.62-.95*a**1.7+.13*np.exp(-((a-.16)/.09)**2);te=-.78+1.0*a**.62-.78*a**2.4;le=np.maximum(le,te+.03);th=.185*np.exp(-(a/.27)**2)+.055*(1-a)**.7+.004
    X=np.tile(span[:,None],(1,m));Zz=le[:,None]+(te-le)[:,None]*t[None]**1.15;prof=np.sqrt(t)*(1-t)**.8*2.1;up=th[:,None]*prof[None]*1.15;dn=-th[:,None]*prof[None]*.75;dro=-.10*a[:,None]**2
    T=np.stack([X,up+dro,Zz],-1).reshape(-1,3);B=np.stack([X,dn+dro,Zz],-1).reshape(-1,3);k=lambda i,j:i*m+j;F=[]
    for i in range(n-1):
        for j in range(m-1):
            q=(k(i,j),k(i+1,j),k(i+1,j+1),k(i,j+1));F+=[[q[0],q[2],q[1]],[q[0],q[3],q[2]]];b=n*m;F+=[[b+q[0],b+q[1],b+q[2]],[b+q[0],b+q[2],b+q[3]]]
    V=[T,B];U=[np.stack([T[:,0]/4.6+.5,.5+.5*(T[:,2]+1.0)/2.0],1),np.stack([B[:,0]/4.6+.5,.5*(B[:,2]+1.0)/2.0],1)];nv=2*n*m
    def tube(path,rad,seg=8,flat=1.):
        nonlocal nv
        p=np.array(path,float);v=[]
        for i,(q,r) in enumerate(zip(p,rad)):
            d=p[min(i+1,len(p)-1)]-p[max(i-1,0)];d/=np.linalg.norm(d);sx=np.cross([0,1,0],d);sx/=np.linalg.norm(sx);uy=np.cross(d,sx)
            for h in range(seg):v.append(q+sx*np.cos(h/seg*6.283)*r+uy*np.sin(h/seg*6.283)*r*flat)
        v=np.array(v);f=[[nv+i*seg+h,nv+i*seg+(h+1)%seg,nv+(i+1)*seg+h] for i in range(len(p)-1) for h in range(seg)]+[[nv+i*seg+(h+1)%seg,nv+(i+1)*seg+(h+1)%seg,nv+(i+1)*seg+h] for i in range(len(p)-1) for h in range(seg)];V.append(v);U.append(np.stack([v[:,0]/4.6+.5,.5+.5*np.clip((v[:,2]+1.)/2.,.02,.98)],1));F.extend([[a_,c_,b_] for a_,b_,c_ in f]);nv+=len(v)
    tube([(0,.05,-.70),(0,.04,-1.0),(0,.02,-1.5),(0,0,-2.05)],[.045,.022,.012,.003])
    for sg in(-1,1):tube([(sg*.27,.0,.60),(sg*.29,-.01,.74),(sg*.25,-.03,.88),(sg*.18,-.04,.95)],[.055,.075,.06,.012],8,.45)
    V=np.vstack(V).astype(np.float32);F=np.array(F,np.int32);N=np.zeros_like(V);cr=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])
    for h in range(3):np.add.at(N,F[:,h],cr)
    N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    if N[:n*m,1].mean()<0:F=F[:,[0,2,1]];N=-N
    W,Hh=1024,512;x,z=np.meshgrid((np.arange(W)+.5)/W*4.6-2.3,1.0-(np.arange(Hh)+.5)/Hh*2.0);ax=np.abs(x);nn=tile(x,z,7,3,5);top=lerp(np.array([.045,.055,.065]),np.array([.115,.125,.135]),nn);ch=ss(.13,.0,np.abs(z-.33+.30*(ax-.30)))*ss(.17,.28,ax)*ss(1.02,.70,ax);top=lerp(top,np.array([.62,.64,.64]),np.clip(ch*(.55+.7*nn),0,1));top=lerp(top,np.array([.30,.32,.33]),ss(1.85,2.15,ax)*.6)
    bt=lerp(np.array([.82,.83,.82]),np.array([.93,.94,.92]),nn);bt=lerp(bt,np.array([.25,.27,.29]),ss(1.35,2.05,ax+.25*(nn-.5))*.9);bt=lerp(bt,np.array([.30,.32,.33]),ss(-.25,-.75,z+.3*(nn-.5))*.8);sp=vor(x,z,.16,(-2.4,2.4,-1.1,1.1),6)[1];r=np.random.RandomState(1).rand(4000);bt=lerp(bt,np.array([.12,.13,.14]),((r[sp%4000]>.86)&(z<.0)&(z>-.45)&(ax<.7)).astype(float)*.8)
    for g in range(5):
        for sg in(-1,1):bt=lerp(bt,np.array([.22,.20,.20]),ss(.016,.006,np.abs(z-(.30-.09*g)-.10*(ax-.2)))*(np.abs(ax-.24)<.10)*.9)
    save(top,bt,'manta.webp');return V,N,F,np.vstack(U)
def penguin():
    init(31);c=(0,.0105,-.24,.24,-.02,.68,-.24,.24);G=grid(c);V,F=nets(*G);V,F=simp(V,F,3400,5);V,N=project(V,.0105);x,y,z=np.abs(V[:,0]),V[:,1],V[:,2];zz=z-.05*np.clip((y-.1)/.5,0,1)
    belly=ss(-.01,.03,zz-.02+.25*0)*ss(.565,.52,y)*(x<.128);wing=(x>.122)&(y>.12)&(y<.47);wh=np.where(wing,(N[:,0]*np.sign(V[:,0])<0)*.9,belly);col=lerp(np.array([.035,.042,.055]),np.array([.90,.90,.87]),wh);head=y>.535;col[head]=[.022,.025,.032];ey=np.sqrt((x-.052)**2+(y-.605)**2+(z-.085)**2);col=lerp(col,np.array([.92,.92,.9]),ss(.022,.017,ey));col=lerp(col,np.array([.01,.01,.01]),ss(.012,.008,ey));beak=(z>.128)&(y>.55);col[beak]=[.16,.07,.045];feet=(y<.036);col[feet]=[.62,.36,.30];return V,N,F,col
def main():
    r={};u8c=lambda c:np.hstack([np.clip(c*255,0,255),np.full((len(c),1),255)]).astype(np.uint8)
    for n,f in(('turtle',turtle),('manta',manta)):
        V,N,F,U=f();r[n]=(V,N,F,np.full((len(V),4),255,np.uint8),U,None);print(n,len(F),V.min(0).round(2),V.max(0).round(2))
    V,N,F,c=penguin();r['penguin']=(V,N,F,u8c(np.sqrt(np.clip(c,0,1))),np.zeros((len(V),2)),None);print('penguin',len(F));glb(RAW+'critters.glb',r)
main()

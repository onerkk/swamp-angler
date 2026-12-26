"""擺設點：樹、鐘乳石、瀑布、藏寶點 → models/wonders/<id>.json"""
import base64,os,json,sys,numpy as np,struct
from scipy.spatial import cKDTree
from build import *
from common import *
R=np.random.RandomState(3)
L.set_site(1)
def load(name):
    """近景岩面（有包真岩壁的用包好的）：位置、法線、三角形、光照色"""
    p=RAW+name+'_clad.glb';p=p if os.path.exists(p) else RAW+name+'.glb';b=open(p,'rb').read();jl=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+jl]);d=b[28+jl:];out=[];o=0
    def a(i):
        A=j['accessors'][i];v=j['bufferViews'][A['bufferView']];t={5126:'<f4',5121:'u1',5125:'<u4'}[A['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[A['type']];return np.frombuffer(d,t,A['count']*n,v['byteOffset']).reshape(-1,n)
    for m in j['meshes']:
        if m['name']=='far' or not m['primitives'][0]['attributes']:continue
        m=m['primitives'][0];q=m['attributes'];P=a(q['POSITION']);out.append((P,a(q['NORMAL']),a(m['indices']).reshape(-1,3).astype(np.int64)+o,a(q['COLOR_0'])/255.));o+=len(P)
    return tuple(np.concatenate([x[k] for x in out]) for k in range(4))
_under={}
def root(name,P,s,wid,rot,sheet,sink=.55):
    """鐘乳石根部要整圈埋進洞頂：在根部範圍內取岩面最高點當根的高度，低的那側自然埋進岩裡。
    洞頂起伏太大、根會露出來的就縮小再試，還是不行就不放。回傳高度、縮放、可不可用"""
    if not os.path.exists(RAW+name+'_clad.glb'):return P[:,1].copy(),s,np.ones(len(P),bool)
    if name not in _under:_under[name]=load(name)[:2]
    V,N=_under[name];V=V[N[:,1]<-.05];t=cKDTree(V[:,[0,2]]);hi=P[:,1].copy();ok=np.zeros(len(P),bool);s=s.copy()
    for i,p in enumerate(P):
        for f in(1.,.72,.5):
            q=s[i]*f;w=wid[i]*q;c=[p[[0,2]]] if not sheet[i] else [p[[0,2]]+np.array([math.cos(rot[i]),-math.sin(rot[i])])*w*k for k in(-.95,-.5,0,.5,.95)];ys=[]
            for e in c:
                j=t.query_ball_point(e,.45 if sheet[i] else max(.35,w*.8));y=V[j,1] if j else np.zeros(0);y=y[np.abs(y-p[1])<2.4]
                if not len(y):break
                ys+=[y.max(),y.min()]
            else:
                if max(ys)-min(ys)<sink*(.5+q*1.3) and q>.2:hi[i]=max(ys);s[i]=q;ok[i]=True;break
    return hi,s,ok
def stick(name,P,up=False,reach=.7,tol=2.6):
    """把懸掛（或站立）的東西貼到真正的岩面高度。回傳新高度與是否貼得到"""
    if not os.path.exists(RAW+name+'_clad.glb'):return P[:,1].copy(),np.ones(len(P),bool)
    if name not in _under:_under[name]=load(name)[:2]
    V,N=_under[name];k=N[:,1]>.45 if up else N[:,1]<-.12;V=V[k];d,i=cKDTree(V[:,[0,2]]).query(P[:,[0,2]],k=8,distance_upper_bound=reach);ok=np.isfinite(d);i=np.where(ok,i,0);dy=np.where(ok,np.abs(V[i,1]-P[:,1:2]),99.);j=dy.argmin(1);r=np.arange(len(P));return V[i[r,j],1],dy[r,j]<tol
def scatter(V,N,F,c,per,cond):
    """每 per 平方公尺一點；回傳位置、法線、色"""
    P=V[F].mean(1);n=N[F].mean(1);col=c[F].mean(1);ar=.5*np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1);k=cond(P,n,col);ar=ar*k;tot=ar.sum();m=int(tot/per)
    if m<1:return P[:0],n[:0],col[:0]
    i=R.choice(len(F),m,p=ar/tot);r=R.rand(m,2);s=np.sqrt(r[:,:1]);w=np.concatenate([1-s,s*(1-r[:,1:]),s*r[:,1:]],1);return (V[F[i]]*w[:,:,None]).sum(1),n[i],col[i]
def thin(P,d):
    t=cKDTree(P);ok=np.ones(len(P),bool)
    for i in range(len(P)):
        if ok[i]:
            for j in t.query_ball_point(P[i],d):
                if j>i:ok[j]=False
    return ok
def pack(P,extra):return q16(np.concatenate([P,extra],1),50)
def trees(name,per,ymin,kinds,smin,smax,ny=.35,d=1.6,cond=None):
    V,N,F,c=load(name);f=lambda P,n,col:(n[:,1]>ny)&(P[:,1]>ymin)&(col[:,2]>.35)&(cond(P) if cond else True);P,n,col=scatter(V,N,F,c,per,f);k=thin(P,d);P,n,col=P[k],n[k],col[k];s=smin+(smax-smin)*R.rand(len(P))**1.6
    return pack(P,np.stack([s,R.choice(kinds,len(P)).astype(float),np.clip(col[:,0]**2*1.1,0,1)],1)),len(P)
def ray_up(P,ymax,step=.1):
    y=P[:,1].copy();hit=np.zeros(len(P),bool);Q=P.copy()
    for _ in range(700):
        Q[:,1]=y;d=ev(Q);go=~hit&(y<ymax);hit|=go&(d<.03);y=np.where(go&(d>=.03),y+np.maximum(d*.7,.03),y)
        if not(go&~hit).any():break
    return y,hit
def spele(name,bounds,n,kinds,dens):
    """洞頂鐘乳石：[x,y,z,縮放,旋轉,種類,亮度]"""
    init(CFG[name][0]);x=R.uniform(bounds[0],bounds[1],n);z=R.uniform(bounds[2],bounds[3],n);P=np.stack([x,np.full(n,.6),z],1).astype(np.float32);ok=ev(P)>.5;P=P[ok];y,h=ray_up(P,40);H=y;k=h&(H>2.6);P=P[k];H=H[k]
    cl=np.array([math.sin(a*.31+2*math.sin(b*.17))+math.sin(b*.29+a*.11) for a,b in zip(P[:,0],P[:,2])]);k=R.rand(len(P))<np.clip(dens*(.35+.5*np.maximum(cl,0)),0,1);P=P[k];H=H[k];P[:,1]=H-.06
    pr=np.array([.30,.33,.17,.20]);kind=R.choice([0,1,2,5],len(P),p=pr);s=np.where(kind==5,.45+.65*R.rand(len(P))**1.5,.45+1.0*R.rand(len(P))**1.4);ln=np.array([3.6,2.7,2.6,0,0,6.4])[kind]*s;lim=np.maximum(H-2.3,.4)*np.where(H>8,.62,.45);s*=np.minimum(1,lim/ln);k=s>.24;P,kind,s=P[k],kind[k],s[k]
    o=np.argsort(-s);P,kind,s=P[o],kind[o],s[o];k=np.ones(len(P),bool);t=cKDTree(P[:,[0,2]])
    for i in range(len(P)):
        if k[i]:
            for j in t.query_ball_point(P[i,[0,2]],.85*s[i]+.18):
                if j>i:k[j]=False
    P,kind,s=P[k],kind[k],s[k];V,N,F,c=load(name);_,ii=cKDTree(V).query(P,k=5);ir=(c[ii,0]**2).mean(1);gl=c[ii,3].mean(1)
    # 只長在洞裡：照得到天光的岩簷不長；石幔順著洞頂起伏的方向轉，兩端都要貼住洞頂，貼不住就縮小
    k=ir<.24;P,s,kind,ir,gl=P[k],s[k],kind[k],ir[k],gl[k];rot=R.rand(len(P))*6.283;ok=np.ones(len(P),bool);wid=np.array([.45,.9,1.9,0,0,1.0])[kind]
    best=np.full(len(P),9.);br=rot.copy()
    for a in np.arange(0,np.pi,np.pi/8):
        e=np.zeros(len(P))
        for sg in(-1,1):
            Q=P.copy();Q[:,1]-=1.6;Q[:,0]+=np.cos(a)*wid*s*sg;Q[:,2]-=np.sin(a)*wid*s*sg;bad=ev(Q.astype(np.float32))<.05;y,h=ray_up(Q.astype(np.float32),45);e=np.maximum(e,np.where(bad|~h,9,np.abs(y-P[:,1])))
        m=e<best;best[m]=e[m];br[m]=a
    rot=np.where(kind==2,br,rot);lift=np.clip(best,0,.5);ok=best<np.where(kind==2,.50,np.where(kind==1,.42,np.where(kind==5,.75,.45)));P[:,1]+=np.where(kind==2,lift*.8,.10*s)
    y,s,on=root(name,P,s,wid,rot,kind==2);P[:,1]=np.where(on,y+.06*s,P[:,1]);ok&=on;return P[ok],s[ok],kind[ok],ir[ok],gl[ok],rot[ok]
def vines(name,n,gap=1.3,smin=1.6,smax=5.):
    """岩簷下緣的藤蔓：頭頂有岩簷、往外一步就是天空的地方，從簷口垂下"""
    c=CFG[name];init(c[0]);x=R.uniform(c[2]+6,c[3]-6,n);z=R.uniform(c[6]+6,c[7]-6,n);out=[]
    for y0 in(.5,5.,11.,18.,27.):
        P=np.stack([x,np.full(n,y0),z],1).astype(np.float32);d=ev(P);k=(d>.25)&(d<3.2);P=P[k]
        if not len(P):continue
        y,h=ray_up(P,y0+13);k=h&(y>y0+1.5);P=P[k];y=y[k];g,_=grad(P,.4);g[:,1]=0;g/=np.linalg.norm(g,axis=1,keepdims=True)+1e-6;Q=P+g*1.3;_,h2=ray_up(Q.astype(np.float32),y0+15);k=~h2;P=P[k];P[:,1]=y[k];out.append(np.c_[P,np.minimum(y[k]-y0+(y0>1)*3,9)])
    P=np.vstack(out);P=P[R.permutation(len(P))];P=P[thin(P[:,:3],gap)];cl=np.array([math.sin(a*.23+2*math.sin(b*.13))+math.sin(b*.21+a*.09) for a,b in zip(P[:,0],P[:,2])]);P=P[R.rand(len(P))<np.clip(.10+.55*np.maximum(cl,0),0,1)];s=np.minimum(smin+(smax-smin)*R.rand(len(P))**1.5,P[:,3]*.8);V,N,F,col=load(name)
    # 根要長在岩面上：移到最近的一塊懸垂或直立岩面、稍微露出表面，不可以掛在半空。那一點底下還要有空間垂下去
    j=np.where((N[:,1]<.30)&(V[:,1]>2.))[0];d,i=cKDTree(V[j]).query(P[:,:3]);q=j[i];P[:,:3]=V[q]+N[q]*.10;ir=col[q,0]**2;_,ii=cKDTree(V).query(P[:,:3],k=6);ir=np.maximum(ir,(col[ii,0]**2).mean(1));t=cKDTree(V);low=P[:,:3]-np.array([0,1,0])*(s*.55)[:,None]+N[q]*.25;dd,_=t.query(low);k=(d<3.2)&(ir>.12)&(s>1.1)&(dd>.18)&(P[:,1]-s*.9>.4)
    return np.c_[P[k,:3],s[k],np.full(k.sum(),5.),np.clip(ir[k]*1.5,0,1)]
def add_vines(b64,V):
    a=np.frombuffer(base64.b64decode(b64),'<i2').reshape(-1,6);return base64.b64encode(np.vstack([a,np.round(V*50).astype('<i2')]).astype('<i2').tobytes()).decode()
def ground(name,bounds,n):
    init(CFG[name][0]);x=R.uniform(bounds[0],bounds[1],n);z=R.uniform(bounds[2],bounds[3],n);P=np.stack([x,np.full(n,3.2),z],1).astype(np.float32);ok=ev(P)>.35;P=P[ok]
    for _ in range(60):
        d=ev(P);P[:,1]-=np.where(d>.03,np.maximum(d*.7,.02),0);
        if (P[:,1]<-1).all():break
    k=(P[:,1]>.12)&(P[:,1]<3)&(ev(P)<.1);P=P[k];Nn,_=grad(P,.3);k=Nn[:,1]>.72;P=P[k];y,on=stick(name,P,True);P[:,1]=y-.04;P=P[on&(y>-.1)];return P[thin(P,.8)]
def falls():
    init(5);out=[]
    for x0,dirx,z0,h0,w in((-16,0,-1,118,8.5),(-1,-1,-118,128,3.4),(-1,-1,-52,140,4.6),(-1,-1,28,112,2.6),(1,1,-160,132,3.8),(1,1,-22,150,5.2),(1,1,74,92,2.8),(1,1,-34,146,2.2),(1,1,-9,144,1.8)):
        if dirx==0:p=np.array([x0,h0,-165.]);d=np.array([0,0,-1.])
        else:p=np.array([26*math.sin(z0*.0085),h0,z0],float);d=np.array([dirx,0,0.])
        for _ in range(900):
            if ev(p[None])[0]<1.2:break
            p=p+d*.6
        else:print('無牆',z0);continue
        path=[];q=p-d*2.0
        for _ in range(400):
            e=ev(q[None])[0]
            g,_g=grad(q[None].astype(np.float32),.8);g=g[0].astype(float);g[1]=0;l=np.linalg.norm(g);g=g/l if l>.05 else -d
            if e<1.0:q=q+g*min(1.6,(1.2-e)*1.1);
            elif e<4 and len(path)>4:pass
            path.append([*q,*(g[[0,2]])]);q=q-np.array([0,1.5,0])
            if q[1]<.2:path.append([q[0],0,q[2],*(g[[0,2]])]);break
        P=np.array(path)
        if os.path.exists(RAW+'fjord_clad.glb'):      # 真岩壁往外凸，瀑布要貼在岩面外側
            V=load('fjord')[0];t=cKDTree(V)
            for r in P:
                g=np.array([r[3],0,r[4]]);nb=V[t.query_ball_point(r[:3],5.)]
                if len(nb):
                    q=nb-r[:3];lat=np.abs(q@np.array([-g[2],0,g[0]]));m=(lat<w*.5+.6)&(np.abs(q[:,1])<2.2)
                    if m.any():r[:3]+=g*max(0,(q[m]@g).max()+.5)
        s=P.copy()
        for k in range(3):s[1:-1]=(s[:-2]+2*s[1:-1]+s[2:])/4
        out.append(dict(w=w,p=[[round(float(v),2) for v in r] for r in s[::3]]+[[round(float(v),2) for v in s[-1]]]))
    return out
def coves(name,n=26):
    """藏寶點：ledge＝伸手可及的平台；drift＝可漂浮的水面"""
    z=np.load(RAW+name+('_nav.npz' if os.path.exists(RAW+name+'_nav.npz') else '.npz'));sd,X,Z=z['sd'],z['X'],z['Z'];V,N,F,c=load(name);P=V[F].mean(1);nn=N[F].mean(1);ar=.5*np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1)
    k=(nn[:,1]>.70)&(P[:,1]>.35)&(P[:,1]<3.4)&(ar>.03);P=P[k];nav=(sd>2.4);w=np.stack([X[nav],Z[nav]],1)
    if len(P):
        d,_=cKDTree(w).query(P[:,[0,2]]);P=P[d<7.5]
        if len(P):P=P[R.permutation(len(P))];P=P[thin(P,9)][:n]
    m=(sd>3.2)&(sd<9);w=np.stack([X[m],Z[m]],1);w=w[R.permutation(len(w))][:4000];w=w[thin(np.c_[w,np.zeros(len(w))],14)][:n]
    return [[round(float(v),2) for v in p] for p in P],[[round(float(v),2) for v in p] for p in w]
def main(only=()):
    for n in only or ('cave','karst','grotto','arch','fjord','berg','volcano','basalt'):
        d={};L_,D_=coves(n);d['ledge'],d['drift']=L_,D_
        if n=='karst':d['trees'],m=trees(n,3.6,4.2,[0,1,2,0,1],3.0,7.2,.10,1.5)
        elif n=='cave':d['trees'],m=trees(n,5,2.6,[0,1,0,1,2,2,3],2.3,8.8,.40,1.9,lambda P:np.sin(P[:,0]*.11+1.7*np.sin(P[:,2]*.07))+np.sin(P[:,2]*.13+P[:,1]*.09)+.8*np.sin(P[:,0]*.31+P[:,2]*.27)>-1.05)   # 樹只長在站得住的坡和岩階上，直立崖面露出岩石；成片成片地長
        elif n=='grotto':d['trees'],m=trees(n,13,5.5,[0,1,2,2],2.4,5.4)
        elif n=='arch':d['trees'],m=trees(n,60,26,[1,2],1.4,3.0,.8,2.5)
        elif n=='fjord':d['trees'],m=trees(n,46,3,[3,3,4],7,15,.22,2.4,lambda P:P[:,1]<132)
        elif n=='basalt':d['trees'],m=trees(n,70,17,[1,2],1.3,2.6,.8,3)
        else:m=0
        if n in('cave','karst','grotto','arch'):vv=vines(n,{'cave':60000,'karst':260000,'grotto':50000,'arch':60000}[n],{'arch':4.5,'cave':3.0}.get(n,1.9),*((.8,1.8) if n=='arch' else (1.3,4.2)));d['trees']=add_vines(d['trees'],vv);m+=len(vv);print('  藤蔓',len(vv))
        if n in('cave','grotto'):
            b=(-36,52,-182,14) if n=='cave' else (-28,28,-38,22);P,s,kd,ir,gl,rt=spele(n,b,60000 if n=='cave' else 9000,None,.42 if n=='cave' else .10);g=ground(n,b,40000 if n=='cave' else 9000);_,ii=cKDTree(P).query(g) if len(P) else (0,0)
            V,N,F,c=load(n);_,jj=cKDTree(V).query(g,k=5);gi=(c[jj,0]**2).mean(1);gg=c[jj,3].mean(1);gk=R.choice([3,3,4],len(g));gs=.3+.75*R.rand(len(g))**1.7;m2=min(len(g),190 if n=='cave' else 24);o=R.permutation(len(g))[:m2]
            A=np.concatenate([P,g[o]]);S=np.concatenate([s,gs[o]]);K=np.concatenate([kd,gk[o]]);I=np.concatenate([ir,gi[o]]);Gl=np.concatenate([gl,gg[o]]);Rt=np.concatenate([rt,R.rand(m2)*6.28])
            d['spel']=pack(A,np.stack([S,Rt,K.astype(float),I,Gl],1));print(n,'鐘乳石',len(P),'石筍',m2)
        if n=='fjord':d['falls']=falls();print('瀑布',[len(f['p']) for f in d['falls']])
        if n=='volcano':
            z=np.load(RAW+'volcano.npz');X,Z,sd=z['X'],z['Z'],z['sd'];lm=np.empty(X.size,np.float32);Q=np.stack([X.ravel()*.985,0*X.ravel(),Z.ravel()*.985],1).astype(np.float32);L.lava_eval(fp(np.ascontiguousarray(Q)),X.size,fp(lm));k=(lm.reshape(X.shape)>.5)&(np.abs(sd)<1.2);d['mouths']=[[round(float(a),1),.4,round(float(b),1)] for a,b in zip(X[k],Z[k])][::3];d['lava']=json.load(open(RAW+'volcano_falls.json'))   # 入海的熔岩瀑布（volcano.py）
        if os.path.exists(RAW+n+'_pvs.json'):d['pvs']=json.load(open(RAW+n+'_pvs.json'))
        print(n,'樹',m,'平台',len(L_),'漂浮',len(D_));json.dump(d,open(OUT+n+'.json','w'),separators=(',',':'))
    if only:return
    # 裝飾單件
    res={};
    for k,(bx,t) in enumerate((((-1.3,1.3,-3.9,.3,-1.3,1.3),1700),((-1.3,1.3,-3,.3,-1.2,1.2),2400),((-2,2,-3.1,.3,-1,1),1700),((-1.6,1.6,-.5,2.9,-1.6,1.6),1500),((-1.6,1.6,-.5,1.5,-1.6,1.6),1100),((-2.4,2.4,-6.8,.3,-2.4,2.4),3000))):
        init(10+k);h=.045 if k<5 else .075;c=(0,h,*bx);G=grid(c);V,F=nets(*G);V,F=islands(V,F,40);v,f=simp(V,F,t,5);v,nn=project(v,h);l=light(G,v,nn,48,1,.6,8);l[:,5]=1;res['s%d'%k]=(v,nn,f,colors(l,np.zeros(len(v))),octa(l[:,1:4]),None)
        v2,f2=simp(V,F,[300,420,320,260,200,460][k],9);n2,_=grad(v2,h*2);l2=light(G,v2,n2.astype(np.float32),32,1,.6,8);l2[:,5]=1;res['s%d'%(k+10)]=(v2,n2,f2,colors(l2,np.zeros(len(v2))),octa(l2[:,1:4]),None);print('單件',k,len(f))
    glb(RAW+'speleo.glb',res)
if __name__=='__main__':main(sys.argv[1:])

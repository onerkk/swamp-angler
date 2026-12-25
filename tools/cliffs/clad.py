"""把掃描的真岩壁包到秘境地形上。
python3 clad.py grotto arch …      讀 <WONDER_WORK>/raw/<id>.glb（tools/wonders/build.py 的輸出），寫出 <id>_clad.glb，並重算航行圖

作法：
1. 地形先抹掉公式雕出來的小起伏，只留大形狀，用細格重新取一張完整密合的岩面。
2. 在岩壁上鋪「岩片」：從中心沿著岩面一步一步捲出去，隧道、洞頂、轉角都貼得住，紋理不拉伸。
3. 岩面每個頂點看有哪些岩片蓋到它，依分數混合掃描高度往外推，紋理用分數最高的那一片。整張岩面始終連在一起，沒有破口。
   岩片捲過急彎會擠在一起或翻面，這些地方扣分，換旁邊沒有變形的岩片。每個三角形另外帶第二名岩片的紋理座標和比重，著色器在交界把兩片真的混起來，看不到接縫。
4. 依遠近簡化，重新烘焙光照（天光、遮蔽、太陽開口），船身碰撞圖用包好的岩面重算。
"""
import os,sys,time,json,subprocess,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,os.path.join(HERE,'../wonders'))
from build import *
from common import *
from scipy.spatial import cKDTree
import place
SH=np.load(os.path.join(os.environ.get('CLIFF_WORK','/home/claude/work/cliff'),'sheets.npz'))
KIND={'lime':0,'bed':1,'joint':2}
# 每個秘境：岩片種類與比例、外牆岩片寬、洞內岩片寬、起伏倍率、三角形預算、包到離水多遠
SITE={
 'grotto':dict(h=.25,soft=1.35,mix={'lime':.90,'bed':.10},wide=14.,tight=10.,amp=.62,tris=205000,reach=95,top=60),
 'arch':dict(h=.36,soft=1.7,mix={'bed':.58,'lime':.42},wide=18.,tight=13.,amp=.9,tris=205000,reach=120,top=110),
 'karst':dict(h=.48,soft=1.9,mix={'lime':.74,'bed':.26},wide=21.,tight=13.,amp=.95,tris=230000,reach=70,top=130),
 'cave':dict(h=.27,soft=1.0,mix={'bed':.55,'lime':.45},wide=14.,tight=9.5,amp=.78,tris=280000,reach=80,top=88),
 'fjord':dict(h=.95,soft=3.0,mix={'joint':1.},wide=44.,tight=34.,amp=.95,tris=210000,reach=150,top=260),
 'volcano':dict(h=.75,soft=2.0,mix={'joint':1.},wide=30.,tight=18.,amp=.9,tris=190000,reach=400,top=200,flat=.985),
 'berg':dict(h=.42,soft=1.0,mix={'joint':.58,'bed':.42},wide=20.,tight=13.,amp=.55,tris=190000,reach=400,top=80,flat=.88),   # 冰崖斷面的裂塊和岩壁節理同一種形狀，表面改用冰的著色
}
R=np.random.RandomState(20261224)
nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
so=os.path.join(os.environ.get('CLIFF_WORK','/home/claude/work/cliff'),'tri.so')
if not os.path.exists(so) or os.path.getmtime(so)<os.path.getmtime(HERE+'/tri.c'):os.system(f'gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC -o {so} {HERE}/tri.c')
Q3=C.CDLL(so);FIELD=None
def sf(P):
    """抹平後的距離場（三線性內插）"""
    g,o,h,n=FIELD;P=np.ascontiguousarray(P,np.float32);out=np.empty(len(P),np.float32);Q3.tri(fp(g),*[C.c_float(float(x)) for x in o],C.c_float(h),*n,fp(P),len(P),fp(out));return out
def sgrad(P,e):
    G_=np.empty_like(P)
    for a in range(3):
        d=np.zeros(3,np.float32);d[a]=e;G_[:,a]=sf(P+d)-sf(P-d)
    return nz(G_).astype(np.float32)
def snap(P,e,it=2):
    for _ in range(it):
        n=sgrad(P,e);d=sf(P);P=P-n*np.clip(d,-e,e)[:,None]*.95
    return P.astype(np.float32),sgrad(P,e)
def roll(C,N,T,W,nu,nv,e):
    """從中心把 nu×nv 的格子沿岩面捲出去。C,N,T：(m,3)；W：(m,) 岩片寬，高是一半"""
    m=len(C);B=nz(np.cross(N,T));P=np.zeros((m,nv,nu,3),np.float32);Q=np.zeros_like(P);cu,cv=nu//2,nv//2;su=W/(nu-1);sv=W*.5/(nv-1)
    def step(p,t,n,ds):
        q,k=snap(p+t*ds,e,1);t=nz(t-k*(t*k).sum(1,keepdims=True));return q,t,k
    # 中軸：上下
    P[:,cv,cu]=C;Q[:,cv,cu]=N;TT=np.zeros((m,nv,3),np.float32);TT[:,cv]=T
    for s in(1,-1):
        p,n,b,t=C,N,B*s,T
        for j in range(1,cv+1 if s<0 else nv-cv):
            p,b,n=step(p,b,n,sv[:,None]);t=nz(t-n*(t*n).sum(1,keepdims=True));k=cv+s*j;P[:,k,cu]=p;Q[:,k,cu]=n;TT[:,k]=t
    # 每一列：左右
    for s in(1,-1):
        p=P[:,:,cu].reshape(-1,3);n=Q[:,:,cu].reshape(-1,3);t=TT.reshape(-1,3)*s;d=np.repeat(su,nv)[:,None]
        for i in range(1,cu+1 if s<0 else nu-cu):
            p,t,n=step(p,t,n,d);P[:,:,cu+s*i]=p.reshape(m,nv,3);Q[:,:,cu+s*i]=n.reshape(m,nv,3)
    return P,Q
def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
HK=[f'{n}{i}' for n in KIND for i in(0,1)];HS=np.stack([nd.gaussian_filter(SH[k],9) for k in HK]).astype(np.float32)   # 只留網格放得下的起伏，更細的交給法線貼圖
def relief(k,u,v):
    h,w=HS.shape[1:];x=np.clip(u*(w-1),0,w-1.001);y=np.clip((1-v)*(h-1),0,h-1.001);i=x.astype(np.int32);j=y.astype(np.int32);a=x-i;b=y-j;return (HS[k,j,i]*(1-a)+HS[k,j,i+1]*a)*(1-b)+(HS[k,j+1,i]*(1-a)+HS[k,j+1,i+1]*a)*b
def noise1(n,k,seed):
    r=np.random.RandomState(seed).rand(k+1);r[-1]=r[0];x=np.linspace(0,k,n);i=np.minimum(x.astype(int),k-1);f=x-i;f=f*f*(3-2*f);return r[i]*(1-f)+r[i+1]*f
def main(name):
    global FIELD
    t0=time.time();S=SITE[name];c=list(CFG[name]);init(c[0]);G=grid(c);cf=list(c);cf[1]=S['h'];g,o,h,n=grid(cf);tm=lambda m:print('  ',m,round(time.time()-t0),'秒',flush=True)
    g=nd.gaussian_filter(np.clip(g.reshape(n[2],n[1],n[0]),-3.5,3.5),S['soft']/h,mode='nearest').ravel().astype(np.float32);FIELD=(g,o,h,n);V,F=nets(g,o,h,n);V,F=islands(V,F,400);V,F=drop_low(V,F,-1.7);tm(f'{name} 岩面 {len(F)}')
    z=np.load(RAW+name+'.npz');sd0=z['sd'];(mx,mz),MS=c[13],c[14];res=sd0.shape[0];wat=nd.distance_transform_edt(~(sd0>1.0))*MS/res;px=lambda P:(np.clip(((P[:,2]-(mz-MS/2))/MS*res).astype(int),0,res-1),np.clip(((P[:,0]-(mx-MS/2))/MS*res).astype(int),0,res-1))
    e=np.float32(max(.6,h*1.4));N=sgrad(V,e);far=wat[px(V)];clear=np.clip(np.minimum(sf(V+N*3.),3.)/3.,0,1);tight=np.minimum(sf(V+N*7.),3.4)<3.1
    want=(far<S['reach'])&(V[:,1]<S['top'])&(V[:,1]>-1.5)&((N[:,1]<S.get('flat',.70))|((V[:,1]<2.2)&(N[:,1]<.88)))
    if name in('cave','grotto'):want|=inside(name,V)&(V[:,1]>-1.2)
    # 鋪岩片：離水近、低處先放，蓋住的點不再放
    I=np.where(want)[0];I=I[R.permutation(len(I))[:min(len(I),90000)]];pt=V[I];pn=N[I];tg=tight[I];pr=far[I]+pt[:,1]*.8+R.rand(len(I))*7
    W=np.where(tg,S['tight'],S['wide'])*(1+.5*smooth(12,60,pt[:,1]))*(.85+.3*R.rand(len(I)));cover=np.zeros(len(I),bool);tree=cKDTree(pt);sel=[]
    for i in np.argsort(pr):
        if cover[i]:continue
        sel.append(i);T=np.cross([0,1,0],pn[i]);T=T/np.linalg.norm(T) if np.linalg.norm(T)>.35 else nz(np.cross(pn[i],[.3,.2,1.]));B=np.cross(pn[i],T);nb=np.array(tree.query_ball_point(pt[i],W[i]*.5));d=pt[nb]-pt[i];cover[nb[(np.abs(d@T)<W[i]*.37)&(np.abs(d@B)<W[i]*.17)&((pn[nb]@pn[i])>.3)]]=True
    sel=np.array(sel);m=len(sel);tm(f'岩片 {m} 平均寬 {W[sel].mean():.1f}');C_=pt[sel];Nn=pn[sel];Wd=W[sel].astype(np.float32);T=np.cross(np.tile([0.,1,0],(m,1)),Nn);bad=np.linalg.norm(T,axis=1)<.35;T[bad]=np.cross(Nn[bad],np.tile([.3,.2,1.],(int(bad.sum()),1)));T=nz(T);a=np.radians(R.randn(m)*np.where(bad,120,5));T=nz(T*np.cos(a)[:,None]+np.cross(Nn,T)*np.sin(a)[:,None])
    nu,nv=45,23;P,Q=roll(C_.astype(np.float32),Nn.astype(np.float32),T.astype(np.float32),Wd,nu,nv,e);tm('捲好')
    names=list(S['mix']);sheet=R.choice(names,m,p=np.array(list(S['mix'].values()))/sum(S['mix'].values()));hk=np.array([KIND[k] for k in sheet])*2+R.randint(0,2,m);mir=R.rand(m)<.5;NT=np.stack([[noise1(64,kk,i*4+j) for j,kk in enumerate((7,7,11,11))] for i in range(m)]).astype(np.float32)
    du=np.gradient(P,axis=2)*(nu-1);dv=np.gradient(P,axis=1)*(nv-1);gu,gv=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv));NU,NV=np.tile(gu.ravel(),m).astype(np.float32),np.tile(gv.ravel(),m).astype(np.float32);PP=P.reshape(-1,3);QQ=Q.reshape(-1,3);DU=du.reshape(-1,3).astype(np.float32);DV=dv.reshape(-1,3).astype(np.float32);pid=np.repeat(np.arange(m),nu*nv);kt=cKDTree(PP)
    fu,fv=[nd.gaussian_filter(np.linalg.norm(a,axis=3)/w[:,None,None],(0,1,1)) for a,w in((du,Wd),(dv,Wd*.5))];ar=nd.gaussian_filter((np.cross(du,dv)*Q).sum(3)/(Wd*Wd*.5)[:,None,None],(0,1,1));ar*=np.sign(np.median(ar));GOOD=(smooth(.30,.72,ar)*(1-smooth(1.45,2.2,fu))*(1-smooth(1.45,2.2,fv))).reshape(-1).astype(np.float32);tm(f'岩片變形的格子 {float((GOOD<.5).mean()):.3f}')
    def disp(i,u,v,cl):
        nt=lambda q,x:NT[i,q,np.clip((x*63).astype(np.int32),0,63)]
        eu=np.minimum(u,1-u)-.055*np.where(u<.5,nt(0,v),nt(1,v));ev_=np.minimum(v,1-v)-.10*np.where(v<.5,nt(2,u),nt(3,u));f=np.minimum(smooth(0,.10,eu),smooth(0,.16,ev_));uu=np.where(mir[i],1-u,u)
        q=relief(hk[i],uu*.985+.0075,v*.93+.03)*Wd[i]*S['amp']*(.45+.55*cl);return q+.10-.30*(1-cl),f+.16*np.clip(q,-1.2,1.2)/(.09*Wd[i])*np.minimum(1,f*3),2.4*np.minimum(eu,ev_)      # 第三個值：離岩片中心多近，讓交界落在兩片正中間、不會整片重疊
    K=20;WI=np.where(want|((V[:,1]>-1.6)&(far<S['reach'])))[0];best=np.zeros(len(V),np.float32);lab=np.full(len(V),-1,np.int32);cp=np.full((len(V),K),-1,np.int32);cf=np.full((len(V),K),-9,np.float32);cu=np.zeros((len(V),K),np.float32);cv=np.zeros((len(V),K),np.float32)
    for q in range(0,len(WI),60000):
        w=WI[q:q+60000];dist,j=kt.query(V[w],k=K,distance_upper_bound=float(Wd.max()/nu*1.6),workers=2);ok=np.isfinite(dist);j=np.where(ok,j,0);of=V[w][:,None]-PP[j];a=(of*DU[j]).sum(2)/np.maximum((DU[j]**2).sum(2),1e-6);b=(of*DV[j]).sum(2)/np.maximum((DV[j]**2).sum(2),1e-6)
        ok&=(np.abs(a)*(nu-1)<1.1)&(np.abs(b)*(nv-1)<1.1)&((QQ[j]*N[w][:,None]).sum(2)>.35);u=np.clip(NU[j]+a,0,1);v=np.clip(NV[j]+b,0,1);d,f,mid=disp(pid[j],u,v,np.repeat(clear[w][:,None],K,1));f=np.where(ok,f-.75*(1-GOOD[j]),-9.);k=f.argmax(1);r=np.arange(len(w));top=f[r,k];on=top>-.72
        wt=np.exp(np.clip((f-top[:,None])*11,-30,0));dd=(d*wt).sum(1)/wt.sum(1);best[w]=np.where(top>-5,dd*smooth(0,.35,top),0);   # 相鄰岩片的起伏平順接起來，紋理交界落在兩片勢均力敵的地方
        lab[w]=np.where(on,pid[j[r,(f+mid).argmax(1)]],-1);cp[w]=np.where(ok&(f>-.95),pid[j],-1);cf[w]=f+mid;cu[w]=u;cv[w]=v
    X=V+N*best[:,None];tm(f'推出浮雕 沒蓋到 {float((lab[I]<0).mean()):.3f}')
    # 每個三角形用同一片岩片的紋理；三個頂點不同片時，選三點都查得到的那一片
    fi=np.ascontiguousarray(F,np.int32);fl=np.empty(len(F),np.int32);uv=np.zeros((len(F),3,2),np.float32);fs=np.empty((len(F),3),np.float32);ip=lambda a:a.ctypes.data_as(C.POINTER(C.c_int));todo=np.where((lab[F]>=0).any(1))[0]
    Q3.pick(ip(fi),len(F),None,ip(cp),fp(cu),fp(cv),fp(cf),K,ip(fl),fp(uv),fp(fs))
    if name=='volcano':
        lm=np.empty(len(V),np.float32);L.lava_eval(fp(np.ascontiguousarray(V,np.float32)),len(V),fp(lm));fl[(lm[F]>.1).any(1)]=-1
    def sheetuv(i,uv):
        k=(i>=0)[:,None];q=np.maximum(i,0);uu=np.where(mir[q][:,None],1-uv[...,0],uv[...,0]);return np.stack([np.where(k,uu*.985+.0075,0),np.where(k,(uv[...,1]*.93+.03)*.5+np.where(hk[q]%2==0,.5,0)[:,None],0)],2).astype(np.float32)
    uv=sheetuv(fl,uv)
    key=(F.astype(np.int64)*(m+1)+(fl[:,None]+1)).ravel();uk,fi,inv=np.unique(key,return_index=True,return_inverse=True);vi=F.ravel()[fi];F2=inv.reshape(-1,3).astype(np.int64);X2=X[vi].astype(np.float32);uv2=uv.reshape(-1,2)[fi];tm(f'接縫拆點 {len(V)}→{len(X2)} 沒有紋理的面 {float((fl[todo]<0).mean()):.4f}')
    fz=far[F].min(1)+np.maximum(0,V[F][:,:,1].min(1)-7)*.8;zone=np.digitize(nd.median_filter(fz,1),[10,36]);cnt=np.array([(zone==q).sum() for q in range(3)],float);sh=np.array([.64,.25,.11]);qt=np.minimum(S['tris']*sh,cnt);lf=S['tris']-qt.sum();qt=np.minimum(cnt,qt+lf*(cnt>qt)*sh/max(1e-9,sh[cnt>qt].sum()))
    p=os.path.join(WORK,'clad_'+name);np.hstack([X2,uv2*Wd.mean()*.25,(fl[F].max(1)*0+0).reshape(-1)[:1].repeat(len(X2)).reshape(-1,1).astype(np.float32)]).astype(np.float32).tofile(p+'.v')
    for q in range(3):F2[zone==q].astype(np.uint32).tofile(f'{p}.{q}.f')
    node=os.environ.get('WONDER_NODE',os.path.join(HERE,'../wonders'));print(subprocess.check_output(['node',os.path.join(node,'simp2.mjs'),p]+[str(int(q)) for q in qt],text=True).strip());t=np.concatenate([np.fromfile(f'{p}.{q}.o',np.uint32).reshape(-1,3) for q in range(3)]).astype(np.int64)
    lb=(uk%(m+1)-1)[t[:,0]];pts=np.unique(t);bv=vi[pts];lp=(V[bv]+N[bv]*np.maximum(best[bv],0)[:,None]).astype(np.float32)
    # 岩面是抹平後的形狀，有些點會落在原本地形裡面，直接算光會是全黑、岩壁上出現一塊塊污漬。先沿法線推到外面再算
    for _ in range(4):q=ev(lp);lp=(lp+N[bv]*np.clip(.45-q,0,1.2)[:,None]).astype(np.float32)
    q=ev(lp);tm(f'光照點仍埋在岩裡 {float((q<.05).mean()):.4f}');L_=light(G,lp,N[bv],c[10],c[11],c[12])
    bad=np.where(q<.05)[0]
    if len(bad):good=np.where(q>=.05)[0];_,gi=cKDTree(V[bv][good]).query(V[bv][bad],k=4);L_[bad]=L_[good][gi].mean(1)
    mask=np.clip(L_[:,6],0,1);tm('光照')
    if name=='grotto':mask=np.sqrt(np.clip(L_[:,6]*1.1,0,1))
    if name=='volcano':mask=np.sqrt(np.clip(L_[:,6]*2.5,0,1))
    if name=='berg':      # 薄的地方透光：往冰裡量厚度
        th=np.zeros(len(bv));pv,pn=V[bv],N[bv]
        for q in(1.,2.,4.,7.):th+=np.clip(-ev((pv-pn*q).astype(np.float32))/q,0,1)*.25
        mask=1-th
    # 第二層：簡化後的三角形各自找第二名岩片，比重＝兩片分數的差
    t0v=np.ascontiguousarray(vi[t],np.int32);lb=lb.astype(np.int32);l2=np.empty(len(t),np.int32);uvb=np.zeros((len(t),3,2),np.float32);sb=np.empty((len(t),3),np.float32);sa=np.empty((len(t),3),np.float32);Q3.pick(ip(t0v),len(t),ip(lb),ip(cp),fp(cu),fp(cv),fp(cf),K,ip(l2),fp(uvb),fp(sb));Q3.score(ip(t0v),len(t),ip(lb),ip(cp),fp(cf),K,fp(sa))
    wb=np.clip(.5+(sb-sa)/.22,0,1);off=(l2<0)|(lb<0)|(wb.max(1)<=.004);l2[off]=-1;wb[off]=0;uvb=sheetuv(l2,uvb);sk=np.array([KIND[k] for k in sheet]);other=(~off)&(sk[np.maximum(l2,0)]!=sk[np.maximum(lb,0)]);uvb[...,1]+=other[:,None];uvb[off]=0;tm(f'兩層混合的面 {float((~off).mean()):.3f}')
    cc=colors(L_,mask);oc=octa(L_[:,1:4]);at=np.zeros(len(X2),np.int64);at[pts]=np.arange(len(pts));out={}
    for n_,sel_ in[('near',lb<0)]+[(k,(lb>=0)&(sheet[np.maximum(lb,0)]==k)) for k in names]:
        f=t[sel_];ky=(f*(m+1)+(l2[sel_][:,None]+1)).ravel();_,a1,iv=np.unique(ky,return_index=True,return_inverse=True);w=f.ravel()[a1];ub=np.concatenate([uvb[sel_].reshape(-1,2),wb[sel_].reshape(-1,1)],1)[a1];A=at[w];u2=uv2[w]
        if n_=='near':u2=np.stack([lm[vi[w]],np.clip(L_[A,6]*3,0,1)],1) if name=='volcano' else np.stack([mask[A],1-mask[A]],1) if name=='berg' else None
        out[n_]=(X2[w],N[vi[w]],iv.reshape(-1,3).astype(np.int32),cc[A],oc[A],u2)+(() if n_=='near' else (ub,));print('    ',n_,len(f),'三角形',len(w),'頂點')
    
    # 遠景直接由包好的岩面再簡化：換級時輪廓、明暗都接得起來
    tt=vi[t];w,i1,iv=np.unique(tt.ravel(),return_index=True,return_inverse=True);A=at[t.ravel()[i1]];np.hstack([X[w].astype(np.float32),np.zeros((len(w),3),np.float32)]).astype(np.float32).tofile(p+'_far.v');iv.astype(np.uint32).tofile(p+'_far.0.f');print(subprocess.check_output(['node',os.path.join(node,'simp2.mjs'),p+'_far',str(c[9])],text=True).strip())
    f=np.fromfile(p+'_far.0.o',np.uint32).reshape(-1,3).astype(np.int64);q=np.unique(f);re=np.zeros(len(w),np.int64);re[q]=np.arange(len(q));B=A[q];ov=w[q];old=place_far(name)
    out['far']=(X[ov].astype(np.float32),N[ov],re[f].astype(np.int32),cc[B],oc[B],np.stack([lm[ov],np.clip(L_[B,6]*3,0,1)],1) if name=='volcano' else np.stack([mask[B],1-mask[B]],1) if name=='berg' else None if old[5] is None else np.zeros((len(q),2),np.float32));print('     far',len(f),'三角形');glb(RAW+name+'_clad.glb',out);nav(name,c,G,X2[pts],N[vi[pts]],z,t0)
def rawmesh(name,node):
    b=open(RAW+name+'.glb','rb').read();jl=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+jl]);d=b[28+jl:]
    def a(i):
        A=j['accessors'][i];v=j['bufferViews'][A['bufferView']];t={5126:'<f4',5121:'u1',5125:'<u4'}[A['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[A['type']];return np.frombuffer(d,t,A['count']*n,v['byteOffset']).reshape(-1,n)
    m=next(m for m in j['meshes'] if m['name']==node)['primitives'][0];q=m['attributes'];return a(q['POSITION']),a(q['NORMAL']),a(m['indices']).reshape(-1,3),a(q['COLOR_0']),a(q['TEXCOORD_0']),(a(q['TEXCOORD_1']) if 'TEXCOORD_1' in q else None)
def place_uv(name):return rawmesh(name,'near')[4]
def place_far(name):return rawmesh(name,'far')
def nav(name,c,G,X,Nb,z,t0):
    """岩片往外凸，船身碰撞圖與洞頂高度跟著改"""
    solid,dep,ce,XX,ZZ=solidmap(c);R_=solid.shape[0];(cx,cz),S=c[13],c[14];ix=np.clip(((X[:,0]-(cx-S/2))/S*R_).astype(int),0,R_-1);iz=np.clip(((X[:,2]-(cz-S/2))/S*R_).astype(int),0,R_-1)
    k=(X[:,1]>-.5)&(X[:,1]<1.9);add=np.zeros_like(solid);add[iz[k],ix[k]]=True;before=(~solid).sum();solid=solid|nd.binary_closing(add,iterations=1)
    lab,_=nd.label(~solid);big=np.argmax(np.bincount(lab.ravel())[1:])+1;solid|=(lab!=big)&(lab>0)&(nd.distance_transform_edt(lab!=big)<4)      # 岩縫裡的小水窪算岩石
    h=(X[:,1]>1.9)&(Nb[:,1]<.1);low=np.full(solid.shape,60.);np.minimum.at(low,(iz[h],ix[h]),X[h,1]);low=nd.minimum_filter(low,3);ce=np.minimum(ce,np.where(ce<59,low,np.where(low<9,low,ce)))
    old=np.asarray(Image.open(OUT+name+'.png').convert('RGB'),np.float32)/255;ex=[old[:,512:,1],old[:,512:,2]]
    sd,X_,Z_,irr=seamap(name,c,G,solid,dep,ce,ex);np.savez_compressed(RAW+name+'_nav.npz',sd=sd,X=X_,Z=Z_,ce=ce,irr=irr);print('  航行圖：水面少了',int(before-(~solid).sum()),'格',round(time.time()-t0))
def nav_only(name):
    c=CFG[name];init(c[0]);V,N,F,_=place.load(name);nav(name,c,grid(c),V.astype(np.float32),N.astype(np.float32),None,time.time())
if __name__=='__main__':
    for n in sys.argv[1:]:
        if n!='--nav':(nav_only if '--nav' in sys.argv else main)(n)

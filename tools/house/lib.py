"""守湖人家的零件庫：沿用眷村那套方料／圓管／球（tools/village/build.py），加上坐墊、車製件、彎管、蕾絲、老家具圖集。
座標＝遊戲座標（x 右、y 上、z 朝門口），單位公尺。"""
import os,sys,math,json,struct,io
HERE=os.path.dirname(os.path.abspath(__file__))+'/';ROOT=os.path.normpath(HERE+'../../')+'/'
_s=open(ROOT+'tools/village/build.py',encoding='utf-8').read();exec(_s[_s.index('import math,sys,json,struct'):_s.index('LAMPS=[]')].replace('if len(sys.argv)>2:','if False:'))
rng=np.random.default_rng(1969)
TEX.update(plaster=1.6,dado=1.7,terrazzo=.93,terra2=.42,rose=.55,oldwood=.80,leather=.55,rush=.50,tile=.40,brick=2.30,paint=.76,tin=2.,plain=1.,steel=1.,decor=1.,atlas=1.,frost=.22,pane=1.,cloth=.62,lace=1.,glow=1.,paper=1.,dark=1.,mirror=1.,curtain=1.,noren=1.,out=1.,ceil=1.6)
C=dict(white='#ded8c8',cream='#d9cfb6',mint='#9dbfa9',teal='#3f7d72',tealdk='#2a5a52',brown='#5b3a26',maroon='#6b2a20',ivory='#e4dcc6',iron='#8f8a7a',grille='#c9d2bf',brass='#a98444',black='#1d1b19',steel='#a9adad',clay='#6e3524',paper='#e2d6b8',red='#a3281e',navy='#22364f',ochre='#b08a3c',green='#3d5c46',bamboo='#b79a5c',pvc='#cfc8b6',rubber='#3a3532',enamel='#3f6b5a')
C={k:K(v) for k,v in C.items()}
def col(c,k=1.):return (C[c] if isinstance(c,str) else np.asarray(c,float))*k
D_=json.load(open(HERE+'decor.json'));RD=D_['reg'];DW,DH=D_['size']
def ruv(k,p=1.5,sub=None):
    x,y,w,h=RD[k]
    if sub:x,y,w,h=x+w*sub[0],y+h*sub[1],w*sub[2],h*sub[3]
    return [((x+p)/DW,1-(y+h-p)/DH),((x+w-p)/DW,1-(y+h-p)/DH),((x+w-p)/DW,1-(y+p)/DH),((x+p)/DW,1-(y+p)/DH)]
def begin():
    global G;G=globals()['G']={};return G
def pic(T,k,x,y,w,h,z=.004,mat='decor',sub=None,cut=.12,tint=1.):quad(X(x,y,z,parent=T),mat,(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0),uv=ruv(k,sub=sub),cut=cut,tint=tint)
def frame(T,x,y,w,h,f=.03,d=.024,mat='rose',tint=1.,z=0.):
    """畫框：w×h 是畫心"""
    for s in(-1,1):box(T,mat,x+s*(w/2+f/2),y,z+d/2,f,h+2*f,d,bev=.005,tint=tint);box(T,mat,x,y+s*(h/2+f/2),z+d/2,w,f,d,bev=.005,tint=tint)
def lathe(T,mat,x,y,z,prof,n=20,tint=1.,wear=0.,uvs=None):
    """車製件：prof＝[(半徑,高)...]，由下往上"""
    p=np.array(prof,float);a=np.linspace(0,2*math.pi,n+1);P=[];N=[];UV=[];I=[];L=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];s=TEX[mat]
    t=np.gradient(p,axis=0);nn=np.stack([t[:,1],-t[:,0]],1);nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-9
    for j,(r,h) in enumerate(p):
        for q in a:P.append((x+math.cos(q)*r,y+h,z+math.sin(q)*r));N.append((math.cos(q)*nn[j,0],nn[j,1],math.sin(q)*nn[j,0]));UV.append((q*max(p[:,0].max(),.01)/s,L[j]/s))
    m=len(p)
    for j in range(m-1):
        for i in range(n):k=j*(n+1)+i;I+=[k,k+n+1,k+1,k+1,k+n+1,k+n+2]
    N=np.array(N);add(mat,T.p(P),T.n(N),UV,I,np.array([tint]*3) if np.ndim(tint)==0 else tint,wear)
def tube(T,mat,pts,r,n=7,tint=1.,wear=0.,caps=True,close=False):
    """彎管：r 可以是每一點的半徑"""
    q=np.asarray(pts,float);m=len(q);r=np.full(m,r) if np.ndim(r)==0 else np.asarray(r,float);t=np.gradient(q,axis=0)
    if close:t[0]=t[-1]=q[1]-q[-2]
    t/=np.linalg.norm(t,axis=1)[:,None];u=np.cross(t[0],[0,1,0]);u=u if np.linalg.norm(u)>.05 else np.cross(t[0],[1,0,0]);P=[];N=[];UV=[];I=[];L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];s=TEX[mat]
    for j in range(m):
        u=u-t[j]*np.dot(u,t[j]);u/=np.linalg.norm(u);v=np.cross(t[j],u)
        for k in range(n+1):a=k*2*math.pi/n;o=math.cos(a)*u+math.sin(a)*v;P.append(q[j]+o*r[j]);N.append(o);UV.append((a*r[j]/s,L[j]/s))
    for j in range(m-1):
        for k in range(n):i=j*(n+1)+k;I+=[i,i+1,i+n+1,i+1,i+n+2,i+n+1]
    P=np.array(P);N=np.array(N);I=np.array(I);f=np.cross(P[I[1]]-P[I[0]],P[I[2]]-P[I[0]])
    if np.dot(f,N[I[0]])<0:I=I.reshape(-1,3)[:,::-1].ravel()
    add(mat,T.p(P),T.n(N),UV,I,np.array([tint]*3) if np.ndim(tint)==0 else tint,wear)
def cushion(T,mat,x,y,z,w,h,d,n=9,k=5.,tint=1.,sag=0.,wr=.0,seed=0,uvr=None,wear=0.):
    """坐墊：超橢球面＋坐塌＋皺褶"""
    r=np.random.default_rng(seed);H=np.array([w,h,d])/2;fr=r.uniform(3,7,(3,3));ph=r.uniform(0,6.3,3);g=np.linspace(-1,1,n+1);g=np.sign(g)*np.abs(g)**.85
    def pos(q):
        l=(np.abs(q)**k).sum(-1)**(1/k);e=q/l[...,None];p=e*H
        if sag:p[...,1]-=sag*np.clip(1-e[...,0]**2,0,1)*np.clip(1-e[...,2]**2,0,1)*(e[...,1]>0)
        if wr:
            for i in range(3):p=p+(wr*np.sin((e*fr[i]).sum(-1)*1.6+ph[i]))[...,None]*e
        return p
    for ax in range(3):
        for sg in(-1,1):
            U,V=np.meshgrid(g,g);q=np.zeros(U.shape+(3,));a,b=[i for i in range(3) if i!=ax];q[...,ax]=sg;q[...,a]=U;q[...,b]=V;p=pos(q);e=1e-3;du=q.copy();du[...,a]+=e;dv=q.copy();dv[...,b]+=e;N=np.cross(pos(du)-p,pos(dv)-p);c=np.sign((N*q).sum(-1).mean());N=N*c;N/=np.linalg.norm(N,axis=-1)[...,None]
            S=TEX[mat];uv=np.stack([p[...,a],p[...,b]],-1)/S
            if uvr:u0,v0=uvr[0];u1,v1=uvr[2];uv=np.stack([u0+(U*.5+.5)*(u1-u0),v0+(V*.5+.5)*(v1-v0)],-1)
            I=[]
            for j in range(n):
                for i in range(n):o=j*(n+1)+i;I+=[o,o+1,o+n+2,o,o+n+2,o+n+1] if c>0 else [o,o+n+2,o+1,o,o+n+1,o+n+2]
            add(mat,T.p(p.reshape(-1,3)+[x,y,z]),T.n(N.reshape(-1,3)),uv.reshape(-1,2),I,np.array([tint]*3) if np.ndim(tint)==0 else tint,wear)
def strip(T,mat,prof,x0,x1,uv,nx=8,tint=1.):
    """沿輪廓蓋下來的布（蕾絲）：prof＝[(y,z)...]，uv＝四角"""
    p=np.array(prof,float);L=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];L/=L[-1];P=[];N=[];UV=[];I=[];t=np.gradient(p,axis=0);q=[np.asarray(k,float) for k in uv]
    for j in range(len(p)):
        n=np.array([0,-t[j,1],t[j,0]]);n/=np.linalg.norm(n)+1e-9
        for i in range(nx+1):u=i/nx;P.append((x0+(x1-x0)*u,p[j,0],p[j,1]));N.append(n);v=L[j];UV.append((q[0]*(1-u)+q[1]*u)*(1-v)+(q[3]*(1-u)+q[2]*u)*v)
    for j in range(len(p)-1):
        for i in range(nx):k=j*(nx+1)+i;I+=[k,k+1,k+nx+2,k,k+nx+2,k+nx+1]
    P=np.array(P);N=np.array(N);f=np.cross(P[I[1]]-P[I[0]],P[I[2]]-P[I[0]]);N=N if np.dot(f,N[0])>0 else -N
    add(mat,T.p(P),T.n(N),UV,I,np.array([tint]*3) if np.ndim(tint)==0 else tint)
# ---------- 老家具圖集（Poly Haven，CC0）：每件一格
from PIL import Image
import trimesh
SRC=LOW=None
BIG='chinese_commode chinese_armchair chinese_tea_table chinese_sofa chinese_cabinet painted_wooden_cabinet television_02 vintage_suitcase_01'.split()
SMALL='chinese_stool modern_ceiling_lamp_01 antique_ceramic_vase_01 jug_01 plastic_thermos alarm_clock_01 wicker_basket_02 fishermans_hat rubber_boots wooden_broom_bristles wooden_broom standing_picture_frame_01 cassette_player_body cassette_player_tape_orangeblue ceramic_pot food_pears_asian_01 wooden_bowl_02 bananas metal_jug brass_pot_02'.split()
AS=2048;TILE={}
for i,n in enumerate(BIG):TILE[n]=((i%4)*512,(i//4)*512,512)
for i,n in enumerate(SMALL):TILE[n]=((i%8)*256,1024+(i//8)*256,256)
def _find(n,k):
    import glob
    f=glob.glob(f'{SRC}/*/textures/{n}_{k}_1k.jpg') or glob.glob(f'{SRC}/*/textures/{n.replace("_orangeblue","")}_{k}_1k.jpg');return f[0] if f else None
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,1e-6,None)**(1/2.4)-.055)
_dk=lambda x:np.clip(x*np.array([2.05,1.80,1.62]),0,.6)                                  # 掃描的老紅木在低反差畫面裡會變成一片黑，提一點
ADJ=dict(chinese_commode=_dk,chinese_armchair=_dk,chinese_tea_table=_dk,chinese_sofa=_dk,chinese_cabinet=_dk,chinese_stool=_dk,painted_wooden_cabinet=lambda x:np.where((x.min(-1,keepdims=True)>.18),x*np.array([.62,.86,.72]),x*np.array([1.,.92,.84])),wooden_bowl_02=lambda x:x*np.array([.75,.72,.62]),plastic_thermos=lambda x:x*.9)
def atlas(out):
    A=np.zeros((AS,AS,4),np.uint8);A[...,3]=200;Nn=np.zeros((AS//2,AS//2,3),np.uint8);Nn[:]=(128,128,255);P=4
    for n,(x,y,s) in TILE.items():
        d=Image.open(_find(n,'diff')).convert('RGB').resize((s-2*P,)*2,Image.LANCZOS);a=np.asarray(d,float)/255;a=srgb(np.clip(ADJ[n](lin(a)),0,1)) if n in ADJ else a;f=_find(n,'arm');r=np.full((s-2*P,)*2,.8)
        if f:q=np.asarray(Image.open(f).convert('RGB').resize((s-2*P,)*2,Image.LANCZOS),float)/255;r=q[...,1];a=srgb(lin(a)*(.45+.55*q[...,0:1]))                    # 掃描附的縫隙陰影乘進顏色
        t=np.dstack([a,.3+.7*np.clip(r,0,1)]);t=np.pad(t,((P,P),(P,P),(0,0)),'edge');A[y:y+s,x:x+s]=(t*255).astype(np.uint8);f=_find(n,'nor_gl')
        if f:m=np.asarray(Image.open(f).convert('RGB').resize((s//2-P,)*2,Image.LANCZOS));Nn[y//2:(y+s)//2,x//2:(x+s)//2]=np.pad(m,((P//2,P//2),(P//2,P//2),(0,0)),'edge')
    Image.fromarray(A,'RGBA').save(out+'atlas.webp',quality=80,alpha_quality=60,method=6);Image.fromarray(Nn).save(out+'atlas_n.webp',quality=80,method=6);print('圖集',os.path.getsize(out+'atlas.webp')//1024,os.path.getsize(out+'atlas_n.webp')//1024,'KB')
_PH={}
def load(n):
    if n in _PH:return _PH[n]
    s=trimesh.load(f'{LOW}/{n}.glb',process=False);L=[]
    for node in s.graph.nodes_geometry:
        M,g=s.graph[node];m=s.geometry[g];p=trimesh.transform_points(m.vertices,M);nn=np.asarray(m.vertex_normals)@np.linalg.inv(M[:3,:3]).T.T if False else np.asarray(m.vertex_normals)@np.linalg.inv(M[:3,:3]);nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-9;f=np.asarray(m.faces)
        if np.linalg.det(M[:3,:3])<0:f=f[:,::-1]
        L.append((node,getattr(m.visual.material,'name','') or n,p,nn,np.asarray(m.visual.uv),f))
    _PH[n]=L;return L
def ph(T,n,x=0,y=0,z=0,s=1.,ry=0.,rx=0.,rz=0.,skip='',only='',tint=1.,mat='atlas',sy=None,remat=None):
    """放一件老家具；貼圖座標換到圖集裡的格子"""
    S=X(x,y,z,ry=ry,rx=rx,rz=rz,parent=T);k=np.array([s,sy or s,s],float)
    for node,m,p,nn,uv,f in load(n):
        if skip and any(q in m for q in skip.split(',')):continue
        if only and not any(q in m for q in only.split(',')):continue
        t=next((q for q in(m,m.replace('_flap','_body'),n) if q in TILE),None) or (n+'_body' if n+'_body' in TILE else None)
        if m=='cassette_player_tape':t='cassette_player_tape_orangeblue'
        if t is None:continue
        tx,ty,ts=TILE[t];P=4.;u=np.clip(uv[:,0]%1.0001,0,1);v=np.clip((1-uv[:,1])%1.0001,0,1);U=np.stack([(tx+P+u*(ts-2*P))/AS,1-(ty+P+v*(ts-2*P))/AS],1)
        nk=nn/k;nk/=np.linalg.norm(nk,axis=1)[:,None];mt=(remat or {}).get(m,mat);add(mt,S.p(p*k),S.n(nk),U,f.ravel(),np.array([tint]*3) if np.ndim(tint)==0 else tint,0.)
def bounds(g=None):
    g=g or G;P=np.vstack([p for v in g.values() for p in v['p']]);return P.min(0),P.max(0)
def arrays(g):return {k:dict(p=np.vstack(v['p']),n=np.vstack(v['n']),uv=np.vstack(v['uv']),c=np.vstack(v['c']),i=np.concatenate(v['i'])) for k,v in g.items()}
# ---------- 切細：光記在頂點上，桌腳這種長條只有兩端有頂點，兩端又埋在地板與桌板裡，整支會變黑
def refine(m,size,rounds=5):
    m={k:(v.copy() if hasattr(v,'copy') else v) for k,v in m.items()};V=[k for k in m if k not in('i','k','name')];F=m['i'].reshape(-1,3)
    for _ in range(rounds):
        P=m['p'];E=np.stack([F,np.roll(F,-1,1)],-1);L=np.linalg.norm(P[E[...,0]]-P[E[...,1]],axis=-1);mk=L>size
        if not mk.any():break
        S=np.sort(E[mk],1);U,inv=np.unique(S,axis=0,return_inverse=True);n0=len(P);mid=np.full(F.shape,-1);mid[mk]=n0+inv.ravel()
        for k in V:a=m[k];q=(a[U[:,0]].astype(float)+a[U[:,1]].astype(float))/2;m[k]=np.concatenate([a,q.astype(a.dtype)])
        l=np.linalg.norm(m['n'][n0:],axis=1)[:,None];m['n'][n0:]/=np.where(l>1e-6,l,1);O_=[F[~mk.any(1)]]
        for f,q in zip(F[mk.any(1)],mid[mk.any(1)]):
            c=int((q>=0).sum())
            if c==3:O_.append(np.array([[f[0],q[0],q[2]],[q[0],f[1],q[1]],[q[2],q[1],f[2]],[q[0],q[1],q[2]]]))
            elif c==1:k=int(np.argmax(q>=0));a,b,d=f[k],f[(k+1)%3],f[(k+2)%3];O_.append(np.array([[a,q[k],d],[q[k],b,d]]))
            else:k=int(np.argmin(q>=0));a,b,d=f[k],f[(k+1)%3],f[(k+2)%3];x,y=q[(k+1)%3],q[(k+2)%3];O_.append(np.array([[x,d,y],[a,b,x],[a,x,y]]))
        F=np.vstack(O_)
    m['i']=F.ravel();return m
# ---------- 日常小物
def book(T,x,y,z,w,h,d,c,ry=0.,rz=0.,lab=None):
    """直放的書：書脊朝 +z。w 厚、h 高、d 深"""
    S=X(x,y,z,ry=ry,rz=rz,parent=T);box(S,'paper',0,h/2,-.002,w-.006,h-.010,d-.008,bev=0,tint=col('paper'));t=.0028
    for s in(-1,1):box(S,'plain',s*(w/2-t/2),h/2,0,t,h,d,bev=.001,tint=c)
    box(S,'plain',0,h/2,d/2-t/2,w,h,t,bev=.001,tint=c);r=rng.uniform()
    if r<.6:box(S,'plain',0,h*.80,d/2+.0006,w*.96,h*.02,.001,bev=0,tint=col('brass'));box(S,'plain',0,h*.22,d/2+.0006,w*.96,h*.02,.001,bev=0,tint=col('brass'))
    if r>.45:box(S,'plain',0,h*.55,d/2+.0007,w*.70,h*.26,.001,bev=0,tint=col('ivory'))
BC=['#5a2a22','#2d3b4e','#3f4a34','#7a5a34','#6b6152','#8a3a2a','#2b2a2c','#9a8a68','#44586a','#5b4634']
def books(T,x0,x1,y,z,seed,hmax=.24,lean=True):
    r=np.random.default_rng(seed);x=x0
    while True:
        w=r.uniform(.016,.040);h=r.uniform(.72,1.)*hmax
        if x+w>x1:break
        book(T,x+w/2,y,z-r.uniform(0,.018),w,h,r.uniform(.14,.17),K(BC[r.integers(len(BC))])*r.uniform(.8,1.25));x+=w+.0008
    if lean and x1-x>.05:book(T,x+.045,y,z,.024,hmax*.86,.15,K(BC[r.integers(len(BC))]),rz=.30)
def pilebook(T,x,y,z,w,d,h,c,ry=0.,lab=None):
    S=X(x,y,z,ry=ry,parent=T);box(S,'paper',.002,h/2,0,w-.010,h-.004,d-.010,bev=0,tint=col('paper'))
    for q in(.0011,h-.0011):box(S,'plain',0,q,0,w,.0022,d,bev=.0008,tint=c)
    box(S,'plain',-w/2+.0012,h/2,0,.0024,h,d,bev=.0008,tint=c)
    if lab:q=X(.01,h+.0009,0,rx=-math.pi/2,parent=S);pic(q,lab,0,0,w*.34,w*.34,z=0.,cut=9)
def tin_(T,x,y,z,r,h,c,lab,ry=0.):
    lathe(T,'steel',x,y,z,[(0,0),(r,0),(r,.004),(r,h),(r*1.02,h),(r*1.02,h+.022),(r*.93,h+.026),(0,h+.026)],n=18,tint=c);n=6;a0=math.pi/2+ry
    for i in range(n):                                                               # 標籤貼在圓罐上
        a=a0+(i-n/2)*.24;b=a+.24;q=ruv(lab);u0=1-i/n;u1=1-(i+1)/n;R=r*1.012;A=(math.cos(a)*R+x,y+h*.16,math.sin(a)*R+z);B=(math.cos(b)*R+x,y+h*.16,math.sin(b)*R+z);up=np.array([0,h*.66,0]);U=lambda u,v:(q[0][0]+(q[1][0]-q[0][0])*u,q[0][1]+(q[3][1]-q[0][1])*v)
        quad(T,'decor',B,A,np.array(A)+up,np.array(B)+up,uv=[U(u1,0),U(u0,0),U(u0,1),U(u1,1)],cut=9)
def teapot(T,x,y,z,s=1.,ry=0.,c='clay'):
    S=X(x,y,z,ry=ry,parent=T);k=lambda P:[(a*s,b*s) for a,b in P];t=col(c)
    lathe(S,'plain',0,0,0,k([(0,.002),(.030,0),(.033,.004),(.046,.018),(.052,.036),(.048,.054),(.036,.066),(.030,.068)]),n=22,tint=t);lathe(S,'plain',0,0,0,k([(.033,.067),(.032,.072),(.020,.079),(.006,.082),(.005,.086),(.0095,.092),(.0085,.099),(0,.101)]),n=20,tint=t*1.08)
    q=[(.044,.026,0),(.060,.031,0),(.072,.043,0),(.081,.060,0),(.086,.066,0)];tube(S,'plain',np.array(q)*s,np.array([.012,.0092,.0068,.0052,.0050])*s,n=9,tint=t)
    a=np.linspace(-1.05,1.15,10);tube(S,'plain',[(-.046*s-math.cos(v)*.026*s,.037*s+math.sin(v)*.026*s,0) for v in a],.0042*s,n=7,tint=t)
def cup(T,x,y,z,s=1.):lathe(T,'plain',x,y,z,[(0,.003*s),(.012*s,0),(.013*s,.004*s),(.021*s,.014*s),(.0265*s,.030*s),(.0245*s,.030*s),(.019*s,.015*s),(0,.008*s)],n=16,tint=col('ivory',1.05));lathe(T,'plain',x,y,z,[(.0205*s,.019*s),(0,.0195*s)],n=14,tint=(.26,.12,.03))
def tray(T,x,y,z,w,d,ry=0.):
    S=X(x,y,z,ry=ry,parent=T);t=col('bamboo')*.72;box(S,'oldwood',0,.008,0,w,.012,d,bev=.003,tint=t*2.4)
    for s in(-1,1):box(S,'oldwood',0,.020,s*(d/2-.006),w,.026,.012,bev=.004,tint=t*2.7);box(S,'oldwood',s*(w/2-.006),.020,0,.012,.026,d-.02,bev=.004,tint=t*2.7)
    for i in range(9):box(S,'oldwood',0,.0165,-d/2+.022+(d-.044)*i/8,w-.026,.005,.011,bev=.001,tint=t*2.5)
def lacepad(T,x,y,z,w,d,ry=0.):
    S=X(x,y,z,ry=ry,parent=T)
    for s in(1,-1):q=ruv('lace');quad(S,'lace',(-w/2,0,s*d/2),(w/2,0,s*d/2),(w/2,0,0),(-w/2,0,0),uv=q,cut=9) if s>0 else quad(S,'lace',(w/2,0,-d/2),(-w/2,0,-d/2),(-w/2,0,0),(w/2,0,0),uv=q,cut=9)
# ---------- 寫成 glb
def write(path,prims,extra=None,name='Scene'):
    """prims＝[(材質名, dict(p,n,uv,c,i, 其他頂點屬性))]"""
    buf=bytearray();views=[];acc=[]
    def put(a,ct,ty,target,norm=False,mm=False):
        while len(buf)%4:buf.append(0)
        b=a.tobytes();views.append(dict(buffer=0,byteOffset=len(buf),byteLength=len(b),target=target));buf.extend(b);d=dict(bufferView=len(views)-1,componentType=ct,count=len(a) if a.ndim>1 else a.size,type=ty)
        if norm:d['normalized']=True
        if mm:d['min']=[float(v) for v in a.min(0)];d['max']=[float(v) for v in a.max(0)]
        acc.append(d);return len(acc)-1
    P=[];M=[]
    for k,m in prims:
        at=dict(POSITION=put(m['p'].astype(np.float32),5126,'VEC3',34962,mm=True),NORMAL=put(m['n'].astype(np.float32),5126,'VEC3',34962),TEXCOORD_0=put(m['uv'].astype(np.float32),5126,'VEC2',34962),COLOR_0=put(np.hstack([np.clip(m['c'][:,:3]/1.4*255,0,255),np.clip(m['c'][:,3:]*255,0,255)]).round().astype(np.uint8),5121,'VEC4',34962,norm=True))
        if 'uv2' in m:at['TEXCOORD_1']=put(m['uv2'].astype(np.float32),5126,'VEC2',34962)
        for q in('L0','L1'):
            if q in m:at['_'+q]=put(np.hstack([m[q],np.full((len(m[q]),1),255,np.uint8)]).astype(np.uint8),5121,'VEC4',34962,norm=True)
        P.append(dict(name=m.get('name',k),prim=dict(attributes=at,indices=put(m['i'].astype(np.uint32),5125,'SCALAR',34963),material=len(M))));M.append(dict(name=k))
    j=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(name=name,nodes=list(range(len(P))))],nodes=[dict(name=p['name'],mesh=i) for i,p in enumerate(P)],meshes=[dict(name=p['name'],primitives=[p['prim']]) for p in P],materials=M,accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(buf))])
    if extra:j['extras']=extra
    t=json.dumps(j).encode();t+=b' '*(-len(t)%4)
    while len(buf)%4:buf.append(0)
    open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(t)+len(buf))+struct.pack('<II',len(t),0x4E4F534A)+t+struct.pack('<II',len(buf),0x004E4942)+bytes(buf));return len(buf)//1024

"""湖畔漁村的建築（遊戲座標：x 右、y 上、−z 是湖）。每個零件都是真的幾何：樑柱、搭接的屋瓦層、窗櫺、欄杆、石板。
頂點顏色 COLOR_0＝環境遮蔽×明暗差異；_GLOW＝夜裡每盞燈照到這一點的光（有遮擋），執行時不需要任何即時光源。
用法：python3 tools/village/build.py /tmp/village_raw.glb   之後跑 pack.mjs"""
import math,sys,json,struct
import numpy as np
rng=np.random.default_rng(20261225)
# ---- 地形：和 src/lakeshore.js 的 hamlet() 完全一樣
def sm(a,b,x):
    t=np.clip((np.asarray(x,float)-a)/(b-a),0,1);return t*t*(3-2*t)
def ground(x,z):return .80+.75*sm(7,15,z)+.75*sm(26.5,31.5,z)
# ---- 網格收集器
TEX=dict(siding=1.57,boards=2.,shake=3.,redshake=2.6,thatch=1.1,stone=1.52,green=1.5,cedar=1.13,flag=2.,beam=1.4,deck=2.,plain=1.,glass=1.,lamp=1.,sign=1.,paper=1.,net=1.,cloth=1.)
G={}
def add(mat,P,N,UV,I,tint=(1,1,1)):
    g=G.setdefault(mat,dict(p=[],n=[],uv=[],c=[],i=[],k=0));P=np.asarray(P,float);g['p'].append(P);g['n'].append(np.asarray(N,float));g['uv'].append(np.asarray(UV,float));g['c'].append(np.broadcast_to(np.asarray(tint,float),(len(P),3)).copy());g['i'].append(np.asarray(I,int)+g['k']);g['k']+=len(P)
class X:
    """位置與朝向：local → world"""
    def __init__(s,x=0,y=0,z=0,ry=0,rx=0,rz=0,parent=None):
        cy,sy,cx,sx,cz,sz=math.cos(ry),math.sin(ry),math.cos(rx),math.sin(rx),math.cos(rz),math.sin(rz)
        s.R=np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])@np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]]);s.t=np.array([x,y,z],float)
        if parent:s.t=parent.R@s.t+parent.t;s.R=parent.R@s.R
    def p(s,P):return np.asarray(P,float)@s.R.T+s.t
    def n(s,N):return np.asarray(N,float)@s.R.T
def quad(T,mat,a,b,c,d,uv=None,tint=1,cut=.55,off=None):
    """四邊形 a→b→c→d（逆時針為正面），依長度細分好讓烘焙有解析度"""
    a,b,c,d=[np.asarray(v,float) for v in(a,b,c,d)];w=max(np.linalg.norm(b-a),np.linalg.norm(c-d));h=max(np.linalg.norm(d-a),np.linalg.norm(c-b))
    nx=max(1,int(math.ceil(w/cut)));ny=max(1,int(math.ceil(h/cut)));u=np.linspace(0,1,nx+1);v=np.linspace(0,1,ny+1);U,V=np.meshgrid(u,v);U=U.ravel()[:,None];V=V.ravel()[:,None]
    P=(a*(1-U)+b*U)*(1-V)+(d*(1-U)+c*U)*V;N=np.cross(b-a,d-a);l=np.linalg.norm(N);N=N/l if l>1e-9 else np.cross(c-b,d-b);N=N/np.linalg.norm(N)
    s=TEX[mat];o=off if off is not None else (0,0)
    if uv is None:UV=np.hstack([(U*w+o[0])/s,(V*h+o[1])/s])
    else:
        q=[np.asarray(k,float) for k in uv];UV=(q[0]*(1-U)+q[1]*U)*(1-V)+(q[3]*(1-U)+q[2]*U)*V
    i=np.arange(nx*ny);r=i//nx;k=i%nx;p=r*(nx+1)+k;I=np.stack([p,p+1,p+nx+2,p,p+nx+2,p+nx+1],1).ravel()
    t=np.asarray(tint,float);t=np.array([t]*3) if t.ndim==0 else t
    add(mat,T.p(P),np.repeat(T.n(N)[None],len(P),0),UV,I,t)
def tri(T,mat,a,b,c,uv,tint=1):
    a,b,c=[np.asarray(v,float) for v in(a,b,c)];N=np.cross(b-a,c-a);N/=np.linalg.norm(N);add(mat,T.p([a,b,c]),np.repeat(T.n(N)[None],3,0),uv,[0,1,2],np.array([tint]*3) if np.ndim(tint)==0 else tint)
def box(T,mat,x,y,z,sx,sy,sz,bev=.008,tint=None,grain=None,skip='',cut=.7):
    """方料：四邊倒角；木紋沿最長的方向。(x,y,z) 是中心"""
    t=1+rng.uniform(-.09,.07) if tint is None else (tint if np.ndim(tint)==0 else np.asarray(tint,float));h=np.array([sx,sy,sz])/2;b=min(bev,*(h*.45));L=int(np.argmax([sx,sy,sz])) if grain is None else grain
    F=[('+x',0,1),('-x',0,-1),('+y',1,1),('-y',1,-1),('+z',2,1),('-z',2,-1)];o=(rng.uniform(0,3),rng.uniform(0,3));C=np.array([x,y,z],float);s=TEX[mat]
    for name,ax,sg in F:
        if name in skip:continue
        u,v=[k for k in range(3) if k!=ax]
        if L==u:u,v=v,u                                                          # v＝木紋方向（貼圖直向）
        # 貼圖都以直向為木紋：u 橫、v 沿長邊
        U=np.zeros(3);U[u]=1;V=np.zeros(3);V[v]=1;Nn=np.zeros(3);Nn[ax]=sg
        if np.dot(np.cross(U,V),Nn)<0:U=-U
        p0=C+Nn*h[ax];hu=h[u]-b;hv=h[v]-b;q=[p0-U*hu-V*hv,p0+U*hu-V*hv,p0+U*hu+V*hv,p0-U*hu+V*hv]
        ln=2*hv;wd=2*hu
        quad(T,mat,*q,uv=[(o[0]/s,o[1]/s),((o[0]+wd)/s,o[1]/s),((o[0]+wd)/s,(o[1]+ln)/s),(o[0]/s,(o[1]+ln)/s)],tint=t,cut=cut)
        if b<=0:continue
        # 倒角：只做右邊與上邊（其他面會補齊另一半）
        for e,he,f,hf in((U,h[u],V,hv),(V,h[v],U,hu)):
            a2=int(np.argmax(np.abs(e)));other=[('x','y','z')[a2]]
            nm=('+' if e[a2]>0 else '-')+other[0]
            if ax>a2:continue
            for sgn in(1,-1):
                E=e*sgn;p1=C+Nn*h[ax]+E*(he-b);p2=C+Nn*(h[ax]-b)+E*he;A=p1-f*hf;B=p2-f*hf;D=p2+f*hf;H=p1+f*hf
                if np.dot(np.cross(B-A,H-A),Nn+E)<0:A,B,D,H=H,D,B,A
                quad(T,mat,A,B,D,H,uv=[(0,0),(b/s,0),(b/s,2*hf/s),(0,2*hf/s)],tint=np.minimum(t*1.18,1.35),cut=9)
def cyl(T,mat,x,y,z,r,h,n=12,r2=None,tint=1,cap=True,axis='y',cut=.8):
    r2=r if r2 is None else r2;S=X(x,y,z,rx=math.pi/2 if axis=='z' else 0,rz=-math.pi/2 if axis=='x' else 0,parent=T);m=max(1,int(h/cut));a=np.linspace(0,2*math.pi,n+1);s=TEX[mat];o=rng.uniform(0,2)
    P=[];N=[];UV=[]
    for j in range(m+1):
        k=j/m;rr=r+(r2-r)*k
        for q in a:P.append((math.cos(q)*rr,-h/2+h*k,math.sin(q)*rr));N.append((math.cos(q),(r-r2)/h,math.sin(q)));UV.append((q*max(r,.02)/s+o,h*k/s))
    N=np.array(N);N/=np.linalg.norm(N,axis=1)[:,None];I=[]
    for j in range(m):
        for i in range(n):p=j*(n+1)+i;I+=[p,p+n+1,p+1,p+1,p+n+1,p+n+2]
    add(mat,S.p(P),S.n(N),UV,I,np.array([tint]*3) if np.ndim(tint)==0 else tint)
    if cap:
        for sg,rr in((1,r2),(-1,r)):
            if rr<1e-4:continue
            c=[(0,sg*h/2,0)]+[(math.cos(q)*rr,sg*h/2,math.sin(q)*rr) for q in a[:-1]];I=[]
            for i in range(n):I+=([0,1+(i+1)%n,1+i] if sg>0 else [0,1+i,1+(i+1)%n])
            add(mat,S.p(c),S.n(np.repeat([[0,sg,0]],len(c),0)),[(v[0]/s+.5,v[2]/s+.5) for v in c],I,np.array([tint]*3) if np.ndim(tint)==0 else tint)
def ball(T,mat,x,y,z,r,sy=1,tint=1,n=12):
    a=np.linspace(0,2*math.pi,n+1);b=np.linspace(0,math.pi,n//2+1);P=[];N=[];UV=[];I=[]
    for v in b:
        for u in a:d=np.array([math.sin(v)*math.cos(u),math.cos(v),math.sin(v)*math.sin(u)]);P.append((x+d[0]*r,y+d[1]*r*sy,z+d[2]*r));m=d/np.array([1,sy,1]);N.append(m/np.linalg.norm(m));UV.append((u/6.3,v/3.2))
    for j in range(len(b)-1):
        for i in range(n):p=j*(n+1)+i;I+=[p,p+1,p+n+2,p,p+n+2,p+n+1]
    add(mat,T.p(P),T.n(N),UV,I,np.array([tint]*3) if np.ndim(tint)==0 else tint)
def beamto(T,mat,a,b,w,h=None,tint=None):
    """從 a 到 b 的方料"""
    a=np.asarray(a,float);b=np.asarray(b,float);d=b-a;L=np.linalg.norm(d);d/=L;ry=math.atan2(d[0],d[2]);rx=-math.asin(d[1]);S=X(*((a+b)/2),ry=ry,rx=rx,parent=T);box(S,mat,0,0,0,w,h or w,L,tint=tint)
def rope(T,a,b,sag,r=.012,tint=(.42,.34,.24),n=10,mat='plain'):
    a=np.asarray(a,float);b=np.asarray(b,float);pts=[a+(b-a)*k-np.array([0,sag*4*k*(1-k),0]) for k in np.linspace(0,1,n+1)]
    for p,q in zip(pts[:-1],pts[1:]):
        d=q-p;L=np.linalg.norm(d);d/=L;u=np.cross(d,[0,1,0]);u=u/np.linalg.norm(u) if np.linalg.norm(u)>1e-6 else np.array([1,0,0]);v=np.cross(u,d);P=[];N=[];I=[]
        for c in(p,q):
            for k in range(5):o=math.cos(k*2*math.pi/5)*u+math.sin(k*2*math.pi/5)*v;P.append(c+o*r);N.append(o)
        for k in range(5):m=(k+1)%5;I+=[k,k+5,m,m,k+5,m+5]
        add(mat,T.p(P),T.n(N),[(0,0)]*10,I,tint)
    return pts
LAMPS=[]
def lamp(T,x,y,z,color=(1.,.62,.28),power=1.,rad=9.):LAMPS.append((T.p([[x,y,z]])[0],np.array(color)*power,rad))
def lantern(T,x,y,z,s=1.,power=1.,chain=.18):
    """吊著的方形木燈籠：四根框、四片紙窗、小屋頂"""
    b=.105*s;h=.26*s
    for i in(-1,1):
        for j in(-1,1):box(T,'beam',x+i*b,y,z+j*b,.022*s,h,.022*s,bev=.003,tint=.55)
    for k in(-1,1):box(T,'beam',x,y+k*h/2,z,2*b+.05*s,.025*s,2*b+.05*s,bev=.004,tint=.5)
    p=b*.93
    for a,c in(((1,0),(0,1)),((-1,0),(0,-1)),((0,1),(-1,0)),((0,-1),(1,0))):
        n=np.array([a[0],0,a[1]])*p+np.array([x,y,z]);u=np.array([-a[1]*-1,0,-a[0]])*p;quad(T,'lamp',n-u-[0,h*.46,0],n+u-[0,h*.46,0],n+u+[0,h*.46,0],n-u+[0,h*.46,0],uv=[(0,0),(1,0),(1,1),(0,1)],cut=9)
        box(T,'beam',*(n+np.array([a[0],0,a[1]])*.004),.008*s+abs(a[1])*0,h*.92,.008*s,bev=0,tint=.5)
    q=b+.045*s
    for a in range(4):
        r=[(-q,-q),(q,-q),(q,q),(-q,q)];p1,p2=r[a],r[(a+1)%4];tri(T,'beam',(x+p2[0],y+h/2+.012*s,z+p2[1]),(x+p1[0],y+h/2+.012*s,z+p1[1]),(x,y+h/2+.10*s,z),[(0,0),(.2,0),(.1,.1)],tint=.45)
    if chain:cyl(T,'plain',x,y+h/2+.10*s+chain/2,z,.005,chain,n=5,tint=(.1,.1,.1),cap=False)
    lamp(T,x,y,z,power=power)
def wall(T,mat,w,h,holes=(),y0=0,tint=1,depth=.12):
    """朝 +z 的牆（x −w/2..w/2, y y0..h），holes＝(x0,x1,y0,y1)；洞的側邊有厚度"""
    xs=sorted({-w/2,w/2,*[v for a in holes for v in a[:2]]});ys=sorted({y0,h,*[v for a in holes for v in a[2:]]})
    for x0,x1 in zip(xs[:-1],xs[1:]):
        for v0,v1 in zip(ys[:-1],ys[1:]):
            if any(a[0]-1e-6<=x0 and x1<=a[1]+1e-6 and a[2]-1e-6<=v0 and v1<=a[3]+1e-6 for a in holes):continue
            s=TEX[mat];uv=[(x0/s,v0/s),(x1/s,v0/s),(x1/s,v1/s),(x0/s,v1/s)];quad(T,mat,(x0,v0,0),(x1,v0,0),(x1,v1,0),(x0,v1,0),uv=uv,tint=tint)
    for a,b,c,d in holes:
        quad(T,'beam',(a,c,-depth),(a,c,0),(a,d,0),(a,d,-depth),tint=.7);quad(T,'beam',(b,c,0),(b,c,-depth),(b,d,-depth),(b,d,0),tint=.7);quad(T,'beam',(a,d,0),(b,d,0),(b,d,-depth),(a,d,-depth),tint=.6);quad(T,'beam',(a,c,-depth),(b,c,-depth),(b,c,0),(a,c,0),tint=.9)
def gable(T,mat,w,y,h,z=0,tint=1):
    """山牆三角形（朝 +z）"""
    s=TEX[mat];n=7
    for i in range(n):
        x0=-w/2+w*i/n;x1=-w/2+w*(i+1)/n;t0=h*(1-abs(x0)*2/w);t1=h*(1-abs(x1)*2/w)
        if i==n//2:
            tri(T,mat,(x0,y+t0,z),(x1,y+t1,z),(0,y+h,z),[(x0/s,(y+t0)/s),(x1/s,(y+t1)/s),(0,(y+h)/s)],tint)
        A,B,C,D=(x0,y,z),(x1,y,z),(x1,y+t1,z),(x0,y+t0,z)
        if t0<1e-6:tri(T,mat,A,B,C,[(p[0]/s,p[1]/s) for p in(A,B,C)],tint)
        elif t1<1e-6:tri(T,mat,A,B,D,[(p[0]/s,p[1]/s) for p in(A,B,D)],tint)
        else:quad(T,mat,A,B,C,D,uv=[(p[0]/s,p[1]/s) for p in(A,B,C,D)],tint=tint)
def slope(T,mat,L,run,rise,rows,lift=.028,edge='beam',thick=.09,tint=1):
    """一面屋頂：屋簷在 +z、屋脊在 z=0。瓦一層疊一層，簷口參差"""
    ln=math.hypot(run,rise);dz=run/ln;dy=-rise/ln;nrm=np.array([0,run/ln,rise/ln]);s=TEX[mat];seg=max(6,int(L/.42));xs=np.linspace(-L/2,L/2,seg+1)
    jit=rng.uniform(-.018,.022,(rows+1,seg+1));up=rng.uniform(0,.010,(rows+1,seg+1))
    pt=lambda x,d,k:np.array([x,dy*d,dz*d])+nrm*k
    for r in range(rows):
        d0=ln*r/rows;d1=ln*(r+1)/rows
        for i in range(seg):
            a=pt(xs[i],d1+jit[r+1,i],lift+up[r+1,i]);b=pt(xs[i+1],d1+jit[r+1,i+1],lift+up[r+1,i+1]);c=pt(xs[i+1],max(0,d0-.02),.004);d=pt(xs[i],max(0,d0-.02),.004);tt=tint*(1+rng.uniform(-.13,.10))
            uv=[(q[0]/s,-v/s) for q,v in((a,d1),(b,d1),(c,d0),(d,d0))];quad(T,mat,a,b,c,d,uv=uv,tint=tt,cut=2)
            e=a-nrm*(lift+.004);f=b-nrm*(lift+.004);quad(T,mat,e,f,b,a,uv=[(e[0]/s,0),(f[0]/s,0),(f[0]/s,.02),(e[0]/s,.02)],tint=tt*.62,cut=2)
    # 底板與封簷板
    a=pt(-L/2,ln-.02,-.03);b=pt(L/2,ln-.02,-.03);c=pt(L/2,0,-.03);d=pt(-L/2,0,-.03);quad(T,'deck',b,a,d,c,tint=.6)
    m=pt(0,ln-.03,-.05);box(T,edge,m[0],m[1],m[2],L,.13,.03,tint=.75)
    for sx in(-1,1):beamto(T,edge,pt(sx*(L/2-.015),0,-.055),pt(sx*(L/2-.015),ln,-.055),.035,.16,tint=.75)
def ridge(T,mat,L,y=0,w=.17):
    for i in range(int(L/.34)):
        x=-L/2+.17+i*.34;t=1+rng.uniform(-.14,.08)
        for sg in(-1,1):
            quad(T,mat,*( [(x-.18,y+.045,0),(x-.18,y-w*.55,sg*w),(x+.18,y-w*.55,sg*w),(x+.18,y+.045,0)] if sg>0 else [(x+.18,y+.045,0),(x+.18,y-w*.55,sg*w),(x-.18,y-w*.55,sg*w),(x-.18,y+.045,0)]),tint=t)
def window(T,x,y,w,h,cols=2,rows=2,depth=.07,sill=True,shut=None,frame='beam',tint=.62,warm=1.):
    """窗：外框、窗櫺、玻璃、窗台、（可選）木窗板。中心 (x,y)，朝 +z"""
    f=.07
    for sx in(-1,1):box(T,frame,x+sx*(w/2+f/2-.01),y,.02,f,h+2*f,.06,tint=tint)
    for sy in(-1,1):box(T,frame,x,y+sy*(h/2+f/2-.01),.022,w+2*f,f,.06,tint=tint)
    for i in range(1,cols):box(T,frame,x-w/2+w*i/cols,y,-depth+.02,.028,h,.03,bev=.004,tint=tint)
    for i in range(1,rows):box(T,frame,x,y-h/2+h*i/rows,-depth+.02,w,.028,.03,bev=.004,tint=tint)
    quad(T,'glass',(x-w/2,y-h/2,-depth),(x+w/2,y-h/2,-depth),(x+w/2,y+h/2,-depth),(x-w/2,y+h/2,-depth),uv=[(0,0),(1,0),(1,1),(0,1)],cut=9,tint=warm)
    if sill:box(T,frame,x,y-h/2-.055,.07,w+.24,.05,.17,tint=tint*1.1)
    if shut:
        for sx in(-1,1):
            cx=x+sx*(w/2+f+w*.26);box(T,shut,cx,y,.035,w*.48,h+.10,.03,bev=.006,grain=1);
            for sy in(-1,1):box(T,shut,cx,y+sy*h*.32,.058,w*.44,.07,.018,bev=.004,tint=.85)
    lamp(T,x,y,.45,color=(1.,.60,.27),power=.35*warm*w,rad=5.)
def door(T,x,y,w,h,mat='cedar',tint=.75,win=True):
    n=5
    for i in range(n):box(T,mat,x-w/2+w*(i+.5)/n,y+h/2,-.05,w/n-.006,h,.05,bev=.006,tint=tint*(1+rng.uniform(-.1,.1)),grain=1)
    for k in(.18,.82):box(T,mat,x,y+h*k,-.018,w*.96,.12,.025,tint=tint*.8)
    f=.09
    for sx in(-1,1):box(T,'beam',x+sx*(w/2+f/2),y+h/2+f/4,.02,f,h+f/2,.09,tint=.55)
    box(T,'beam',x,y+h+f/2,.025,w+2*f+.08,f,.11,tint=.55)
    if win:quad(T,'glass',(x-w*.24,y+h*.58,-.02),(x+w*.24,y+h*.58,-.02),(x+w*.24,y+h*.78,-.02),(x-w*.24,y+h*.78,-.02),uv=[(0,0),(1,0),(1,1),(0,1)],cut=9,tint=1.)
    ball(T,'plain',x+w*.38,y+h*.46,.0,.028,tint=(.62,.45,.18),n=10);box(T,'plain',x+w*.38,y+h*.46,-.02,.05,.14,.012,bev=.003,tint=(.3,.22,.1))
def steps(T,x,z,w,n,rise,run,mat='deck'):
    for i in range(n):
        y=rise*(n-i)-rise*.5;box(T,mat,x,rise*(n-i)-.025,z+run*(i+.5),w,.05,run+.04,tint=1+rng.uniform(-.08,.05),grain=0)
        box(T,'beam',x,rise*(n-i)-.05-(rise-.05)/2,z+run*(i+.5)+run*.35,w-.12,rise-.05,.03,tint=.6)
    for sx in(-1,1):beamto(T,'beam',(x+sx*(w/2-.05),-.02,z+run*n+.02),(x+sx*(w/2-.05),rise*n-.08,z-.02),.05,.2,tint=.6)
def rail(T,a,b,h=.92,n=None,mat='beam'):
    """欄杆：上下橫木＋直櫺"""
    a=np.asarray(a,float);b=np.asarray(b,float);L=np.linalg.norm(b-a);n=n or max(2,int(L/.16));beamto(T,mat,a+[0,h,0],b+[0,h,0],.075,.05,tint=.95);beamto(T,mat,a+[0,.12,0],b+[0,.12,0],.05,.05,tint=.8)
    for i in range(1,n):p=a+(b-a)*i/n;box(T,mat,p[0],p[1]+h/2+.04,p[2],.026,h-.12,.026,bev=.003,tint=.85)
SIGNS=[]
def sign(T,key,x,y,z,w,h,frame=True,ry=0):
    S=X(x,y,z,ry=ry,parent=T);u=SIGNUV[key]
    if frame:
        box(S,'cedar',0,0,0,w,h,.05,tint=.55,grain=0)
        for sy in(-1,1):box(S,'beam',0,sy*(h/2+.02),.005,w+.12,.06,.08,tint=.5)
        for sx in(-1,1):box(S,'beam',sx*(w/2+.02),0,.005,.06,h+.02,.08,tint=.5)
    quad(S,'sign',(-w/2,-h/2,.028),(w/2,-h/2,.028),(w/2,h/2,.028),(-w/2,h/2,.028),uv=u,cut=.8)
# 招牌貼圖的分區（遊戲用畫布畫字，見 village.js 的 SIGN_ATLAS）：左下角、右上角
def rect(a,b,c,d):return [(a,b),(c,b),(c,d),(a,d)]
SIGNUV=dict(shop=rect(0,.75,1,1),food=rect(0,.5,1,.75),noren=rect(0,.25,1,.5),papers=rect(.5,0,1,.25),board=rect(0,.125,.5,.25),home=rect(0,0,.25,.125),bait=rect(.25,0,.5,.125))
exec(open(__file__.replace('build.py','houses.py'),encoding='utf-8').read())
# ---- 焊成陣列、烘焙
import trimesh
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
M={k:dict(p=np.vstack(v['p']),n=np.vstack(v['n']),uv=np.vstack(v['uv']),c=np.vstack(v['c']),i=np.concatenate(v['i'])) for k,v in G.items()}
gx,gz=np.meshgrid(np.arange(-18,20.5,.6),np.arange(3,40,.6));gy=ground(gx,gz);W=gx.shape[1];q=np.arange((gx.shape[0]-1)*(W-1));r=q//(W-1);c=q%(W-1);p0=r*W+c
gi=np.stack([p0,p0+W,p0+1,p0+1,p0+W,p0+W+1],1).reshape(-1,3);gp=np.stack([gx.ravel(),gy.ravel(),gz.ravel()],1)
solid=[gp[gi]]+[m['p'][m['i'].reshape(-1,3)] for k,m in M.items() if k not in('glass','lamp','net','paper')]
scene=rs.EmbreeScene();TriangleMesh(scene,np.vstack(solid).astype(np.float32))
def hit(o,d,far):
    return scene.run(o.astype(np.float32),d.astype(np.float32),dists=np.full(len(o),far,np.float32),query='OCCLUDED')!=-1
def ao(P,N,k=96,far=3.2):
    u=(np.arange(k)+.5)/k;ph=np.arange(k)*2.399963;r=np.sqrt(u);L=np.stack([r*np.cos(ph),np.sqrt(1-u),r*np.sin(ph)],1)
    a=np.where(np.abs(N[:,1:2])<.95,np.array([[0,1.,0]]),np.array([[1.,0,0]]));tx=np.cross(a,N);tx/=np.linalg.norm(tx,axis=1)[:,None];tz=np.cross(tx,N);acc=np.zeros(len(P))
    for l in L:
        D=tx*l[0]+N*l[1]+tz*l[2];acc+=~hit(P+N*.012+D*.004,D,far)
    return acc/k
def glow(P,N):
    out=np.zeros((len(P),3))
    for pos,col,rad in LAMPS:
        v=pos-P;d=np.linalg.norm(v,axis=1);sel=np.where(d<rad)[0]
        if not len(sel):continue
        D=v[sel]/d[sel][:,None];nl=np.einsum('ij,ij->i',D,N[sel]);f=np.clip(nl*.82+.18,0,1)*np.clip(1-(d[sel]/rad)**4,0,1)**2/(1+(d[sel]/.9)**2)
        far=d[sel]-.24;ok=far>.02;vis=np.ones(len(sel),bool);vis[ok]=~hit((P+N*.015)[sel][ok],D[ok],1.) if False else vis[ok]
        o=(P+N*.015)[sel][ok];dd=D[ok];h=scene.run(o.astype(np.float32),dd.astype(np.float32),dists=far[ok].astype(np.float32),query='OCCLUDED')!=-1;vis[ok]=~h
        out[sel]+=(f*vis)[:,None]*col
    return out
tot=0
for k,m in M.items():
    A=ao(m['p'],m['n']);m['ao']=A;m['glow']=glow(m['p'],m['n']);tot+=len(m['i'])//3
    m['col']=np.clip(m['c']*(.24+.76*A[:,None]**1.15),0,1.4)
print('燈',len(LAMPS),'材質',len(M),'三角形',tot,{k:len(m['i'])//3 for k,m in M.items()})
# 地面的燈光與遮蔽：給遊戲的地形頂點用（格距 .625，和 lakeCove 同一張網格）
xs=np.arange(-46,-46+151*.625,.625);zs=np.arange(-18,-18+145*.625,.625);sx=(xs>-17)&(xs<20);sz=(zs>3)&(zs<40);TX,TZ=np.meshgrid(xs[sx],zs[sz]);TP=np.stack([TX.ravel(),ground(TX,TZ).ravel()+.02,TZ.ravel()],1);TN=np.repeat([[0,1.,0]],len(TP),0)
ga=ao(TP,TN,k=64,far=4.);gg=glow(TP,TN);bake=dict(i0=int(np.argmax(sx)),j0=int(np.argmax(sz)),w=int(sx.sum()),h=int(sz.sum()))
import base64
bake['ao']=base64.b64encode(np.clip(ga*255,0,255).astype(np.uint8).tobytes()).decode();bake['glow']=base64.b64encode(np.clip(gg/2.*255,0,255).astype(np.uint8).tobytes()).decode()
bake['lamps']=[[round(float(v),2) for v in (*p,*c)] for p,c,r in LAMPS if c.sum()>1.2]
bake['solids']=SOLIDS;bake['spots']=SPOTS;bake['decks']=DECKS;bake['smoke']=SMOKE
json.dump(bake,open(sys.argv[1].replace('.glb','.json'),'w'),separators=(',',':'))
# ---- 寫成 glb
buf=bytearray();views=[];acc=[]
def put(a,ct,ty,target,norm=False,mm=False):
    while len(buf)%4:buf.append(0)
    b=a.tobytes();views.append(dict(buffer=0,byteOffset=len(buf),byteLength=len(b),target=target));buf.extend(b);d=dict(bufferView=len(views)-1,componentType=ct,count=len(a) if a.ndim>1 else a.size,type=ty)
    if norm:d['normalized']=True
    if mm:d['min']=[float(v) for v in a.min(0)];d['max']=[float(v) for v in a.max(0)]
    acc.append(d);return len(acc)-1
prims=[];mats=[]
for k,m in M.items():
    at=dict(POSITION=put(m['p'].astype(np.float32),5126,'VEC3',34962,mm=True),NORMAL=put(m['n'].astype(np.float32),5126,'VEC3',34962),TEXCOORD_0=put(m['uv'].astype(np.float32),5126,'VEC2',34962),
        COLOR_0=put(np.hstack([np.clip(m['col']/1.4*255,0,255),np.full((len(m['p']),1),255)]).astype(np.uint8),5121,'VEC4',34962,norm=True),_GLOW=put(np.hstack([np.clip(m['glow']/2.*255,0,255),np.full((len(m['p']),1),255)]).astype(np.uint8),5121,'VEC4',34962,norm=True))
    prims.append((k,dict(attributes=at,indices=put(m['i'].astype(np.uint32),5125,'SCALAR',34963),material=len(mats))));mats.append(dict(name=k))
j=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=list(range(len(prims))))],nodes=[dict(name='village_'+k,mesh=i) for i,(k,_) in enumerate(prims)],meshes=[dict(name=k,primitives=[p]) for k,p in prims],materials=mats,accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(buf))])
t=json.dumps(j).encode();t+=b' '*(-len(t)%4)
while len(buf)%4:buf.append(0)
open(sys.argv[1],'wb').write(struct.pack('<III',0x46546C67,2,28+len(t)+len(buf))+struct.pack('<II',len(t),0x4E4F534A)+t+struct.pack('<II',len(buf),0x004E4942)+bytes(buf));print(sys.argv[1],len(buf)//1024,'KB')

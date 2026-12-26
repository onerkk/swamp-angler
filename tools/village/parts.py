# 由 build.py 執行：眷村的零件。牆的 local +z 是朝外的正面，y=0 是室內地板
import importlib.util as _iu
_sp=_iu.spec_from_file_location('signs',__file__.replace('build.py','signs.py'));_s=_iu.module_from_spec(_sp);_sp.loader.exec_module(_s)
def _uv(r,w,h,p=1.5):x,y,a,b=r;x0,x1,y0,y1=(x+p)/w,(x+a-p)/w,1-(y+b-p)/h,1-(y+p)/h;return [(x0,y0),(x1,y0),(x1,y1),(x0,y1)]
SG={k:_uv(r,_s.W,_s.H) for k,r in _s.REG.items()};CL={k:_uv(r,1024,512) for k,r in _s.CREG.items()};VN={k:_uv(r,1024,512) for k,r in _s.VREG.items()}
P_=dict(white='#d9d3c2',lime='#d0d3c0',grey='#a9a59b',cream='#e6d5a8',pink='#d9a294',mint='#a9cdb8',sky='#a8c4cc',ochre='#d6ac62',teal='#2f7d76',green='#3f7350',red='#a3281e',maroon='#6b2018',blue='#2f5f93',wood='#8a6844',cement='#8f8a7e',iron='#7a4630',silver='#c4c8c8',frp='#5fae8c',frpb='#5b93b8',yellow='#e2b437',black='#26262a')
P_={k:K(v) for k,v in P_.items()}
def col(c,k=1.):return (P_[c] if isinstance(c,str) else np.asarray(c,float))*k
def rad(a):return math.radians(a)
# ---------- 牆 ----------
def aging(w,h,y0,gy,wear,seed):
    """掉漆的程度：地面返潮、屋簷滴水、牆角碰撞，加上每面牆自己的大塊剝落"""
    r=np.random.default_rng(seed);B=[(r.uniform(-w/2,w/2),r.uniform(gy,gy+h*.75),r.uniform(.35,.95),r.uniform(.05,.30)) for _ in range(max(2,int(w*.8)))]
    def f(P):
        x,y=P[:,0],P[:,1];o=wear+.34*np.exp(-np.clip(y-gy,0,9)/.30)+.13*np.exp(-np.clip(h-y,0,9)/.16)+.16*np.exp(-(w/2-np.abs(x))/.14)
        for bx,by,R,k in B:o=o+k*np.exp(-((x-bx)**2+(y-by)**2*1.4)/(R*R))
        return np.clip(o,0,1)
    return f
_seed=[100]
def mwall(T,w,h,holes=(),y0=0,up='white',low=None,dh=0,wear=.22,gy=None,depth=.17,cut=.42,jamb=None):
    """灰泥磚牆：上下兩色、窗洞門洞有厚度。holes＝(x0,x1,y0,y1)"""
    _seed[0]+=1;gy=y0 if gy is None else gy;f=aging(w,h,y0,gy,wear,_seed[0]);o=rng.uniform(0,9,2)
    xs=sorted({-w/2,w/2,*[v for a in holes for v in a[:2]]});ys=sorted({y0,h,*([dh] if low else []),*[v for a in holes for v in a[2:4]]});ys=[y for y in ys if y0-1e-6<=y<=h+1e-6]
    for x0,x1 in zip(xs[:-1],xs[1:]):
        for v0,v1 in zip(ys[:-1],ys[1:]):
            if any(a[0]-1e-6<=x0 and x1<=a[1]+1e-6 and a[2]-1e-6<=v0 and v1<=a[3]+1e-6 for a in holes):continue
            c=col(low if low and v1<=dh+1e-6 else up);quad(T,'wall',(x0,v0,0),(x1,v0,0),(x1,v1,0),(x0,v1,0),uv=[(x0+o[0],v0+o[1]),(x1+o[0],v0+o[1]),(x1+o[0],v1+o[1]),(x0+o[0],v1+o[1])],tint=c,cut=cut,wear=f)
    for a,b,c,d in [q[:4] for q in holes]:
        t=col(jamb or up,.86);kw=dict(tint=t,wear=min(.5,wear+.12))
        quad(T,'wall',(a,c,-depth),(a,c,0),(a,d,0),(a,d,-depth),**kw);quad(T,'wall',(b,c,0),(b,c,-depth),(b,d,-depth),(b,d,0),**kw);quad(T,'wall',(a,d,0),(b,d,0),(b,d,-depth),(a,d,-depth),**kw);quad(T,'slab',(a,c,-depth),(b,c,-depth),(b,c,0),(a,c,0),tint=.8)
def gable(T,w,y,h,up='white',wear=.22,vent=True,frame='teal'):
    n=max(6,int(w/.5));n+=n%2;o=rng.uniform(0,9,2);_seed[0]+=1;f=aging(w,y+h,y,y-3,wear,_seed[0]);uv=lambda *q:[(p[0]+o[0],p[1]+o[1]) for p in q]
    for i in range(n):
        x0=-w/2+w*i/n;x1=-w/2+w*(i+1)/n;t0=h*(1-abs(x0)*2/w);t1=h*(1-abs(x1)*2/w);A,B,C,D=(x0,y,0),(x1,y,0),(x1,y+t1,0),(x0,y+t0,0);k=lambda *q:f(np.array(q,float))
        if t0<1e-6:tri(T,'wall',A,B,C,uv(A,B,C),col(up),k(A,B,C))
        elif t1<1e-6:tri(T,'wall',A,B,D,uv(A,B,D),col(up),k(A,B,D))
        else:quad(T,'wall',A,B,C,D,uv=uv(A,B,C,D),tint=col(up),wear=f)
    if vent:                                                                        # 山牆上的百葉氣窗
        vy=y+h*.40;box(T,'paint',0,vy,.01,.62,.50,.05,tint=col(frame),grain=1,wear=.35)
        for i in range(6):b=X(0,vy-.17+i*.068,.045,rx=.6,parent=T);box(b,'paint',0,0,0,.50,.055,.012,bev=0,tint=col(frame,1.15),wear=.4)
def glass(T,x0,x1,y0,y1,z,warm=1.):quad(T,'glass',(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z),uv=[(0,0),(1,0),(1,1),(0,1)],cut=9,tint=warm)
def rods(T,x0,x1,y0,y1,z,gap=.115,c='white',wear=.5,cage=0.):
    """鐵窗：直條＋橫條；cage>0 是凸出去的籠式鐵窗"""
    n=max(2,int((x1-x0)/gap));q=dict(tint=col(c),bev=0,wear=wear,cut=9)
    for i in range(n+1):x=x0+(x1-x0)*i/n;box(T,'tin',x,(y0+y1)/2,z+cage,.013,y1-y0,.013,**q)
    for y in(y0,y0+(y1-y0)*.36,y0+(y1-y0)*.70,y1):box(T,'tin',(x0+x1)/2,y,z+cage,x1-x0+.02,.02,.016,**q)
    if cage:
        for x in(x0,x1):
            for y in(y0,y0+(y1-y0)*.36,y0+(y1-y0)*.70,y1):box(T,'tin',x,y,z+cage/2,.014,.018,cage,**q)
        for i in range(1,4):box(T,'tin',(x0+x1)/2,y0,z+cage*i/4,x1-x0,.014,.014,**q)
        for i in range(1,3):x=x0+(x1-x0)*i/3;box(T,'tin',x,y0,z+cage/2,.014,.014,cage,**q)
def win(T,x,y,w,h,cols=3,c='teal',bars='flat',barc='white',warm=.9,d=.17):
    """老木窗：外框、直櫺、上面一條氣窗橫櫺、磨石子窗台、水泥楣、鐵窗。中心 (x,y)"""
    z=-d+.05;f=.055;t=col(c);kw=dict(tint=t,wear=.30)
    for sx in(-1,1):box(T,'paint',x+sx*(w/2-f/2),y,z,f,h,.07,**kw)
    for sy in(-1,1):box(T,'paint',x,y+sy*(h/2-f/2),z,w-2*f,f,.07,**kw)
    for i in range(1,cols):box(T,'paint',x-w/2+w*i/cols,y,z,.045 if cols<4 or i%2==0 else .026,h-2*f,.05,bev=0,**kw)
    for q in(.70,.36):box(T,'paint',x,y-h/2+h*q,z,w-2*f,.026,.036,bev=0,**kw)
    glass(T,x-w/2+f*.5,x+w/2-f*.5,y-h/2+f*.5,y+h/2-f*.5,z-.012,warm);box(T,'slab',x,y-h/2-.03,.02,w+.16,.06,.16,tint=.92);box(T,'slab',x,y+h/2+.06,.012,w+.26,.12,.045,tint=.80)
    if bars:rods(T,x-w/2+.03,x+w/2-.03,y-h/2+.02,y+h/2-.02,-.03 if bars=='flat' else .015,c=barc,cage=0 if bars=='flat' else .20)
    lamp(T,x,y,.45,color=(1.,.66,.34),power=.32*warm*w,rad=5.)
def door(T,x,w,h,c='red',kind='panel',fc=None,leaves=None,glassy=.0,d=.12,y=0.):
    """門：panel＝嵌板木門（可對開），screen＝綠紗門，plank＝直板門。左右下角是 x−w/2、y"""
    t=col(c);f=.075;fc=col(fc or c,.9);leaves=leaves or(2 if w>1.25 else 1);lw=(w-.02)/leaves
    for sx in(-1,1):box(T,'paint',x+sx*(w/2-f/2+.0),y+h/2,-d+.06,f,h,.12,tint=fc,wear=.34)
    box(T,'paint',x,y+h-f/2,-d+.06,w,f,.12,tint=fc,wear=.34)
    for k in range(leaves):
        cx=x-w/2+.01+lw*(k+.5);z=-d+.02;iw=lw-(f if leaves==1 else f/2)*2 if leaves==1 else lw-f;cx+=0 if leaves==1 else(f/2 if k==0 else -f/2);ih=h-f-.02;kw=dict(tint=t,wear=.36)
        if kind=='plank':
            n=max(4,int(iw/.13))
            for i in range(n):box(T,'paint',cx-iw/2+iw*(i+.5)/n,y+.01+ih/2,z,iw/n-.004,ih,.04,bev=.004,grain=1,tint=t*(1+rng.uniform(-.08,.08)),wear=.42)
            for q in(.16,.50,.84):box(T,'paint',cx,y+ih*q,z+.03,iw*.96,.09,.022,tint=t*.85,wear=.4)
        else:
            s=.085
            for sx in(-1,1):box(T,'paint',cx+sx*(iw/2-s/2),y+.01+ih/2,z,s,ih,.04,grain=1,**kw)
            for q in(.0,.36,.60,1.):box(T,'paint',cx,y+.01+s*.5+(ih-s)*q,z,iw-2*s,s,.036,**kw)
            lo,mi,hi=[(y+.01+s*.5+(ih-s)*a,y+.01+s*.5+(ih-s)*b) for a,b in((0,.36),(.36,.60),(.60,1.))]
            if kind=='screen':
                for a,b in(lo,mi,hi):quad(T,'net',(cx-iw/2+s,a,z),(cx+iw/2-s,a,z),(cx+iw/2-s,b,z),(cx-iw/2+s,b,z),uv=[(0,0),(iw*9,0),(iw*9,(b-a)*9),(0,(b-a)*9)],cut=9)
                quad(T,'glass',(cx-iw/2,y+.02,z-.10),(cx+iw/2,y+.02,z-.10),(cx+iw/2,y+ih,z-.10),(cx-iw/2,y+ih,z-.10),uv=[(0,0),(1,0),(1,1),(0,1)],cut=9,tint=.6)
            else:
                for q,(a,b) in enumerate((lo,mi)):box(T,'paint',cx,(a+b)/2,z-.008,iw-2*s-.03,b-a-s-.02,.022,bev=.012,grain=1,**kw)
                if glassy:
                    glass(T,cx-iw/2+s,cx+iw/2-s,hi[0]+s/2,hi[1]-s/2,z-.004,glassy)
                    for i in range(1,3):box(T,'paint',cx-iw/2+s+(iw-2*s)*i/3,(hi[0]+hi[1])/2,z+.004,.022,hi[1]-hi[0],.03,bev=.003,**kw)
                    box(T,'paint',cx,(hi[0]+hi[1])/2,z+.004,iw-2*s,.022,.03,bev=.003,**kw)
                else:box(T,'paint',cx,(hi[0]+hi[1])/2,z-.008,iw-2*s-.03,hi[1]-hi[0]-s-.02,.022,bev=.012,grain=1,**kw)
        hx=cx+(iw/2-.05)*(1 if k==0 else -1);ball(T,'steel',hx,y+h*.47,z+.05,.026,tint=(.62,.50,.24),n=8);box(T,'steel',hx,y+h*.47,z+.024,.04,.16,.008,bev=.002,tint=(.45,.36,.18))
def deco(T,key,x,y,w,h,z=.012,rot=0,ry=0,mat='sign'):
    S=X(x,y,z,rz=rot,ry=ry,parent=T);quad(S,mat,(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0),uv=(SG if mat=='sign' else CL)[key],cut=.6)
def couplets(T,x,w,h,which=1,fu='fu',flip=False,z=.014,doorz=-.055,y=0.):
    a,b,t=('c1L','c1R','c1T') if which==1 else('c2L','c2R','c2T');lh=h*.70;lw=lh*(100/520 if which==1 else 84/430)
    deco(T,b,x-w/2-lw*.72,y+h*.50,lw,lh,z,rng.uniform(-.012,.012));deco(T,a,x+w/2+lw*.72,y+h*.50,lw,lh,z,rng.uniform(-.012,.012));tw=min(w*.96,1.05);deco(T,t,x,y+h+.17,tw,tw*44/136,z+.002)
    if fu:s=.30;deco(T,fu,x-(w*.25 if w>1.25 else 0),y+h*.72,s,s,doorz,rad(45)+(math.pi if flip else 0));w>1.25 and deco(T,'chun',x+w*.25,y+h*.72,s,s,doorz,rad(45))
def corr(T,L,run,drop,c='frp',wear=.3,wave=.135,amp=.020,sheets=None,ragged=.03):
    """浪板：真的一波一波。local：後緣在 z=0、前緣在 z=run、往下 drop"""
    sheets=sheets or max(1,round(L/.92));sw=L/sheets
    for q in range(sheets):
        x0=-L/2+sw*q-.03;x1=x0+sw+.06;m=max(6,int((x1-x0)/wave*4));xs=np.linspace(x0,x1,m+1);ph=(xs-x0)/wave*2*math.pi;hh=np.cos(ph)*amp+(q%2)*.006;sl=-np.sin(ph)*amp*2*math.pi/wave;ln=math.hypot(run,drop);dz,dy=run/ln,-drop/ln;zs=np.linspace(0,ln+rng.uniform(-ragged,ragged),4);P=[];N=[];UV=[];I=[];W=[]
        up=np.array([0,dz,-dy]);o=rng.uniform(0,2,2);t=col(c)*(1+rng.uniform(-.10,.08))
        for j,z in enumerate(zs):
            for i,x in enumerate(xs):
                n=up-np.array([sl[i],0,0]);P.append((x,dy*z+up[1]*hh[i],dz*z+up[2]*hh[i]));N.append(n/np.linalg.norm(n));UV.append(((x+o[0])/2.,(z+o[1])/2.));W.append(wear+.14*(j==3)+.10*math.sin(i*.35+q*2))
        for j in range(3):
            for i in range(m):p=j*(m+1)+i;I+=[p,p+m+1,p+m+2,p,p+m+2,p+1]
        add('tin',T.p(P),T.n(N),UV,I,t,np.clip(W,0,1))
def awning(T,x,y,w,d=.85,drop=.26,c='frp',wear=.28,post=False,frame='wood'):
    """浪板遮雨棚：兩側三角木架"""
    S=X(x,y,.02,parent=T);corr(S,w,d,drop,c,wear)
    for sx in(-1,1):
        q=sx*(w/2-.10);kw=dict(tint=col(frame),wear=.35,bev=.004)
        beamto(S,'paint',(q,-.045,0),(q,-drop-.045,d*.95),.045,.06,**kw);box(S,'paint',q,-.34,.02,.045,.62,.045,**kw);beamto(S,'paint',(q,-.60,.02),(q,-drop*.8-.06,d*.80),.04,.05,**kw)
    for k in(.30,.92):box(S,'paint',0,-drop*k-.022,d*k,w-.1,.035,.045,tint=col(frame),wear=.35,bev=.003)
# ---------- 黑瓦屋頂 ----------
_PF=np.array([(0,.031),(.30,.004),(.62,.004),(1.,.031)])
def tiles(T,L,run,rise,c='#5b5d58',tw=.33,rh=.35,odd=.05,moss=.30):
    """一片片的水泥瓦：弧面、上下疊、每片顏色不同。屋簷在 +z、屋脊在 z=0"""
    ln=math.hypot(run,rise);dz=run/ln;dy=-rise/ln;up=np.array([0,dz,-dy]);dn=np.array([0,dy,dz]);n=max(3,round(L/tw));tw=L/n;R=max(2,round(ln/rh));rh=ln/R;base=K(c);P=[];N=[];UV=[];C=[];I=[];k=0;m=len(_PF)
    sl=np.gradient(_PF[:,1],_PF[:,0]*tw)
    for r in range(R):
        d0=max(0,rh*r-.035);d1=rh*(r+1)
        for i in range(n):
            x0=-L/2+tw*i;j=rng.uniform(-.008,.010);u=rng.uniform(0,.007);t=base*(1+rng.uniform(-.20,.24));q=rng.random()
            if q<odd:t=K('#8e5f45')*(1+rng.uniform(-.2,.2))
            elif q<odd+moss*(.35+.65*r/R):t=t*np.array([.92,1.06,.70])*(1+rng.uniform(-.1,.1))
            elif q>.93:t=t*1.35
            o=rng.uniform(0,1.8,2)
            for a,(d,l) in enumerate(((d1+j,.030+u),(d0,.0))):
                for b,(v,h) in enumerate(_PF):P.append(np.array([x0+v*tw,0,0])+dn*d+up*(h+l));w=up-np.array([sl[b],0,0]);N.append(w/np.linalg.norm(w));UV.append(((v*tw+o[0])/1.8,(-d+o[1])/1.8));C.append(t)
            for b in range(m-1):I+=[k+b,k+b+1,k+m+b+1,k,k,k] if False else [k+b,k+b+1,k+m+b+1,k+b,k+m+b+1,k+m+b]
            k+=2*m
            for a in(0,1):
                for b,(v,h) in enumerate(_PF):P.append(np.array([x0+v*tw,0,0])+dn*(d1+j)+up*(h+(.030+u if a==0 else -.012)));N.append(dn);UV.append(((v*tw+o[0])/1.8,(o[1]+a*.04)/1.8));C.append(t*.72)
            for b in range(m-1):I+=[k+m+b,k+m+b+1,k+b+1,k+m+b,k+b+1,k+b]
            k+=2*m
    add('tile',T.p(P),T.n(N),UV,I,np.array(C))
def roof(T,L,run,rise,c='#5b5d58',barge='red',soffit='cream',kind='tile',odd=.05,moss=.30,tw=.33,ends=(1,1)):
    """兩面坡屋頂：瓦、白灰脊、紅色搏風板、簷下白板條、排水管。原點在屋脊"""
    for a in(0,math.pi):
        S=X(0,0,0,ry=a,parent=T);ln=math.hypot(run,rise)
        if kind=='tile':tiles(S,L,run,rise,c,tw=tw,rh=tw*1.05,odd=odd,moss=moss)
        else:corr(X(0,.02,0,parent=S),L,run,rise,c,wear=.52,wave=.16,amp=.024)
        pt=lambda x,d,h:np.array([x,-rise/ln*d,run/ln*d])+np.array([0,run/ln,rise/ln])*h
        quad(S,'paint',pt(L/2,ln-.02,-.03),pt(-L/2,ln-.02,-.03),pt(-L/2,0,-.03),pt(L/2,0,-.03),tint=col(soffit,.92),cut=.7,wear=.22)
        m=pt(0,ln-.02,-.075);box(S,'paint',m[0],m[1],m[2],L-.02,.13,.028,tint=col(barge),wear=.34)
        for sx in(-1,1):
            beamto(S,'paint',pt(sx*(L/2-.012),0,-.06),pt(sx*(L/2-.012),ln,-.06),.030,.17,tint=col(barge),wear=.34)
            if kind=='tile':beamto(S,'wall',pt(sx*(L/2-.045),.0,.045),pt(sx*(L/2-.045),ln-.02,.060),.10,.055,tint=col('white',.80),wear=.12)
        for x in np.arange(-L/2+.35,L/2-.2,.62):b=pt(x,ln-.30,-.075);beamto(S,'paint',pt(x,ln-.62,-.075),pt(x,ln-.03,-.075),.045,.07,tint=col(soffit,.80),bev=0,wear=.2)
        g=pt(0,ln+.045,-.05);cyl(S,'tin',g[0],g[1],g[2],.045,L-.06,n=8,axis='x',tint=col('teal',.8),wear=.45,cap=True)
    if kind=='tile':
        n=int(L/.33)
        for i in range(n):x=-L/2+L*(i+.5)/n;cyl(T,'tile',x,.035,0,.085+.006*(i%2),L/n+.03,n=10,axis='x',tint=K(c)*(1.05+rng.uniform(-.14,.16)),cap=i in(0,n-1))
        for sx in(-1,1):S=X(0,-.005,sx*.105,rx=sx*math.atan2(rise,run),parent=T);box(S,'wall',0,0,0,L-.02,.05,.09,tint=col('white',.82),wear=.10,cut=2,bev=0)
    else:box(T,'tin',0,.035,0,L,.03,.34,tint=col(c),wear=.6)
# ---------- 整棟房子 ----------
def house(T,W,D,F,H,pitch,up='white',low=None,dh=.92,wear=.22,over=.50,sideo=.32,front=(),back=(),left=(),right=(),frame='teal',tilec='#5b5d58',barge='red',soffit='cream',kind='tile',odd=.05,moss=.3,tw=.33,plinth=.9,vent=True,solidk=True,down=1):
    """front/back/left/right：('door',x,w,h,{…})、('win',x,y,w,h,{…})、('hole',x0,x1,y0,y1)"""
    tan=math.tan(rad(pitch));y0=-(F+plinth)
    for name,S,w,L in(('front',X(0,F,D/2,parent=T),W,front),('back',X(0,F,-D/2,ry=math.pi,parent=T),W,back),('right',X(W/2,F,0,ry=math.pi/2,parent=T),D,right),('left',X(-W/2,F,0,ry=-math.pi/2,parent=T),D,left)):
        holes=[(a[1]-a[2]/2,a[1]+a[2]/2,0,a[3]) if a[0]=='door' else(a[1]-a[3]/2,a[1]+a[3]/2,a[2]-a[4]/2,a[2]+a[4]/2) if a[0]=='win' else a[1:5] for a in L];mwall(S,w,H,holes,y0=y0,up=up,low=low,dh=dh,wear=wear,gy=-F)
        for a in L:
            if a[0]=='door':
                o=dict(a[4]) if len(a)>4 else {};cp=o.pop('cp',0);aw=o.pop('awn',None);door(S,a[1],a[2],a[3],**o);cp and couplets(S,a[1],a[2],a[3],which=cp,fu=None if o.get('kind')=='screen' else 'fu',flip=cp==2)
                aw and awning(S,a[1],a[3]+.52,a[2]+.75,c=aw);n=max(1,round(F/.17))
                for i in range(n):box(S,'slab',a[1],-F*(i+1)/n+F/n/2-.03,.02+.26*(n-i)/2+.0,a[2]+.35,F/n,.26*(n-i)+.06,tint=.86,bev=.012)
                box(S,'slab',a[1],-.03,-.07,a[2],.06,.20,tint=.8)
            elif a[0]=='win':o=dict(a[5]) if len(a)>5 else {};aw=o.pop('awn',None);o.setdefault('c',frame);win(S,a[1],a[2],a[3],a[4],**o);aw and awning(S,a[1],a[2]+a[4]/2+.40,a[3]+.5,d=.62,drop=.20,c=aw)
        if name in('right','left'):gable(S,D,H,D/2*tan,up=up,wear=wear,vent=vent,frame=frame)
    run=D/2+over;ry_=F+H+D/2*tan+.07;roof(X(0,ry_,0,parent=T),W+2*sideo,run,run*tan,c=tilec,barge=barge,soffit=soffit,kind=kind,odd=odd,moss=moss,tw=tw)
    for sx in((-1,1) if down==2 else(1,) if down else()):                              # 落水管
        x=sx*(W/2-.10);e=ry_-run*tan;cyl(T,'tin',x,(e-.25)/2,D/2+.07,.036,e-.25,n=8,tint=col('teal',.8),wear=.45,cap=False);beamto(T,'tin',(x,e-.27,D/2+.07),(x,e-.06,run-.02),.05,.05,tint=col('teal',.8),wear=.45,bev=0)
    if solidk:solid(T,0,0,W/2+.06,D/2+.06)
    return ry_
# ---------- 圍牆、門柱 ----------
def bwall(pts,h,thick=.17,wear=.72,up='white',low=None,cap=True,y=None,solidk=True,cut=.42,deep=.35):
    """紅磚圍牆：灰泥剝得差不多了，頂上一道水泥壓頂"""
    for a,b in zip(pts[:-1],pts[1:]):
        a=np.array(a,float);b=np.array(b,float);L=float(np.linalg.norm(b-a));m=(a+b)/2;g=min(float(ground(*a)),float(ground(*b))) if y is None else y;ry=math.atan2(-(b-a)[1],(b-a)[0]);T=X(m[0],g,m[1],ry=ry)
        for r in(0,math.pi):mwall(X(0,0,thick/2 if r==0 else -thick/2,ry=r,parent=T),L,h,y0=-deep,up=up,low=low,dh=.5,wear=wear,gy=0,cut=cut)
        for sx in(-1,1):S=X(sx*L/2,0,0,ry=sx*math.pi/2,parent=T);quad(S,'wall',(-thick/2,-deep,0),(thick/2,-deep,0),(thick/2,h,0),(-thick/2,h,0),uv=[(0,-deep),(thick,-deep),(thick,h),(0,h)],tint=col(up),wear=min(1,wear+.1))
        if cap:box(T,'slab',0,h+.025,0,L+.05,.07,thick+.08,tint=.80,bev=.014)
        else:quad(T,'wall',(-L/2,h,thick/2),(L/2,h,thick/2),(L/2,h,-thick/2),(-L/2,h,-thick/2),uv=[(0,0),(L,0),(L,thick),(0,thick)],tint=col(up),wear=1.)
        if solidk:SOLIDS.append([round(float(m[0]),2),round(float(m[1]),2),round(L/2,2),round(thick/2+.03,2),round(ry,3)])
def pillar(T,x,z,w,h,c='white',low=None,wear=.30,cap=.10,ballr=0,y0=-.4,dh=.6):
    for k in range(4):S=X(x,0,z,ry=k*math.pi/2,parent=T);mwall(X(0,0,w/2,parent=S),w,h,y0=y0,up=c,low=low,dh=dh,wear=wear,gy=0,cut=.36)
    if cap:box(T,'slab',x,h+.04,z,w+2*cap,.10,w+2*cap,tint=.86,bev=.016);box(T,'slab',x,h+.12,z,w+cap,.07,w+cap,tint=.86,bev=.014)
    if ballr:cyl(T,'steel',x,h+.19,z,.05,.09,n=10,tint=(.3,.3,.3));ball(T,'lamp',x,h+.22+ballr,z,ballr,n=16);lamp(T,x,h+.22+ballr,z,color=(1.,.80,.52),power=1.1,rad=8)
def blocks(T,x0,y0,nx,ny,s=.26,d=.10,c='#3f8f78'):
    """綠釉花磚：方框裡一個十字圓環，牆上透空的那種"""
    t=K(c)
    for i in range(nx):
        for j in range(ny):
            cx=x0+s*(i+.5);cy=y0+s*(j+.5);k=dict(bev=0,tint=t*(1+rng.uniform(-.14,.14)),cut=9)
            for sg in(-1,1):box(T,'plain',cx+sg*(s/2-.014),cy,0,.026,s-.004,d,**k);box(T,'plain',cx,cy+sg*(s/2-.014),0,s-.05,.026,d,**k)
            for a in range(8):q=a*math.pi/4+math.pi/8;S=X(cx+math.cos(q)*s*.235,cy+math.sin(q)*s*.235,0,rz=q,parent=T);box(S,'plain',0,0,0,.022,s*.21,d*.8,**k)
            for sg in(-1,1):box(T,'plain',cx+sg*s*.37,cy,0,s*.18,.020,d*.8,**k);box(T,'plain',cx,cy+sg*s*.37,0,.020,s*.18,d*.8,**k)
# ---------- 街上的東西 ----------
def tank(T,x,y,z,s=1.):
    """不鏽鋼水塔與鐵架"""
    for a in range(4):q=math.pi/4+a*math.pi/2;beamto(T,'tin',(x+math.cos(q)*.42*s,y,z+math.sin(q)*.42*s),(x+math.cos(q)*.40*s,y+.62*s,z+math.sin(q)*.40*s),.045,tint=col('iron'),bev=0,wear=.7)
    for yy in(.18,.58):
        for a in range(4):q=math.pi/4+a*math.pi/2;r=q+math.pi/2;beamto(T,'tin',(x+math.cos(q)*.41*s,y+yy*s,z+math.sin(q)*.41*s),(x+math.cos(r)*.41*s,y+yy*s,z+math.sin(r)*.41*s),.035,tint=col('iron'),bev=0,wear=.7)
    Y=y+.62*s
    for i in range(5):cyl(T,'steel',x,Y+(.10+i*.21)*s,z,.46*s,.205*s,n=22,tint=(.62,.64,.65),cap=False);cyl(T,'steel',x,Y+(.205+i*.21)*s,z,.472*s,.018*s,n=22,tint=(.72,.73,.74),cap=False)
    cyl(T,'steel',x,Y+1.13*s,z,.46*s,.16*s,n=22,r2=.17*s,tint=(.66,.68,.69));cyl(T,'steel',x,Y+1.24*s,z,.15*s,.06*s,n=14,tint=(.55,.57,.58));cyl(T,'steel',x,Y+.0,z,.46*s,.02,n=22,tint=(.5,.5,.5))
    cyl(T,'tin',x+.50*s,Y-.1,z,.022,1.5*s,n=6,tint=col('silver'),wear=.4)
def antenna(T,x,y,z,h=1.7,ry=0):
    S=X(x,y,z,ry=ry,parent=T);t=(.42,.43,.44);cyl(S,'steel',0,h/2,0,.014,h,n=6,tint=t);cyl(S,'steel',0,h,0,.009,1.25,n=5,axis='z',tint=t)
    for i,L in enumerate((.95,.80,.74,.68,.62,.56,.50)):cyl(S,'steel',0,h+.012,-.58+i*.19,.006,L,n=4,axis='x',tint=t)
    for sg in(-1,1):beamto(S,'steel',(0,h*.7,0),(sg*.5,0,.35),.006,tint=t,bev=0)
def epole(x,z,h=7.2,ry=0,drum=False,arm=1,shade=1.,reach=.9):
    """水泥電線桿：黃黑警示帶、礙子、變壓器、搪瓷罩路燈"""
    y=float(ground(x,z));T=X(x,y,z,ry=ry);cyl(T,'slab',0,h/2-.3,0,.145,h+.6,n=14,r2=.085,tint=.85,cut=1.2)
    for i in range(6):r=.145-.06*(1.05+i*.17+.3)/(h+.6);cyl(T,'plain',0,1.05+i*.17,0,r+.003,.17,n=14,tint=col('yellow') if i%2 else col('black'),cap=False)
    pts=[]
    for a in range(arm):
        yy=h-.35-a*.55;box(T,'paint',0,yy,.0,1.35,.08,.09,tint=col('wood',.8),wear=.5)
        for sx in(-.58,-.2,.58):cyl(T,'plain',sx,yy+.09,0,.035,.11,n=8,r2=.02,tint=(.75,.74,.70));pts.append(T.p([[sx,yy+.14,0]])[0])
    if drum:cyl(T,'tin',.27,h-1.45,0,.21,.62,n=14,tint=(.40,.42,.42),wear=.25);cyl(T,'tin',.27,h-1.12,0,.225,.04,n=14,tint=(.36,.38,.38),wear=.3);[cyl(T,'plain',.20+.14*i,h-1.03,0,.022,.16,n=6,tint=(.5,.25,.15)) for i in(0,1)]
    if shade:
        yy=min(h-1.9,4.1);beamto(T,'tin',(0,yy-.35,0),(0,yy,reach*.45),.035,tint=col('green',.8),bev=0,wear=.4);beamto(T,'tin',(0,yy,reach*.45),(0,yy,reach),.035,tint=col('green',.8),bev=0,wear=.4)
        cyl(T,'tin',0,yy-.09,reach,.23,.10,n=16,r2=.06,tint=col('green',.9),wear=.35,cap=False);cyl(T,'plain',0,yy-.10,reach,.222,.10,n=16,r2=.055,tint=(.8,.78,.7),cap=False);cyl(T,'tin',0,yy-.02,reach,.06,.08,n=10,tint=col('green',.8),wear=.4);ball(T,'lamp',0,yy-.15,reach,.062,sy=1.15,n=10);lamp(T,0,yy-.24,reach,color=(1.,.72,.40),power=1.7*shade,rad=12)
    SOLIDS.append([x,z,.17]);return pts
def wires(A,B,sag=.5,r=.011):
    for a,b in zip(A,B):rope(X(),a,b,sag*rng.uniform(.85,1.2),r=r,tint=(.035,.035,.04),n=9)
def pipework(T,pts,r=.02,c='silver',mat='tin'):
    for a,b in zip(pts[:-1],pts[1:]):beamto(T,mat,a,b,r*2,tint=col(c),bev=r*.6,wear=.35)
def meter(T,x,y,z=.0):
    box(T,'tin',x,y,z+.06,.22,.34,.11,tint=col('grey',.9),wear=.35);cyl(T,'glass',x,y+.05,z+.13,.085,.06,n=14,axis='z');pipework(T,[(x,y+.17,z+.04),(x,y+1.1,z+.04)]);pipework(T,[(x+.05,y-.17,z+.04),(x+.05,y-.75,z+.04),(x+.75,y-.75,z+.04)])
def gas(T,x,z,y=0,c='#8f9aa0'):
    t=K(c);cyl(T,'tin',x,y+.36,z,.165,.56,n=16,tint=t,wear=.32,cap=False);cyl(T,'tin',x,y+.69,z,.165,.10,n=16,r2=.09,tint=t,wear=.3);cyl(T,'tin',x,y+.05,z,.14,.10,n=16,tint=t*.8,wear=.5);cyl(T,'steel',x,y+.78,z,.03,.09,n=8,tint=(.6,.45,.2))
    for a in range(5):q=a*.9-1.8;box(X(x+math.sin(q)*.12,y+.82,z+math.cos(q)*.12,ry=q,parent=T),'tin',0,0,0,.10,.16,.008,bev=0,tint=t,wear=.3)
def stool(T,x,z,y=0,c='#c8241c',s=1.,ry=0):
    """紅色塑膠椅"""
    S=X(x,y,z,ry=ry,parent=T);t=K(c);a=.135*s;b=.175*s;h=.45*s;box(S,'plain',0,h,0,2*a+.02,.022,2*a+.02,tint=t,bev=.008)
    for k in range(4):
        Q=X(0,0,0,ry=k*math.pi/2,parent=S)
        for sx in(-1,1):quad(Q,'plain',(sx*b-(.045 if sx>0 else 0),0,b),(sx*b+(.045 if sx<0 else 0),0,b),(sx*a+(.05 if sx<0 else 0),h,a),(sx*a-(.05 if sx>0 else 0),h,a),tint=t*.92,cut=9);quad(Q,'plain',(sx*b+(.045 if sx<0 else 0),0,b-.008),(sx*b-(.045 if sx>0 else 0),0,b-.008),(sx*a-(.05 if sx>0 else 0),h,a-.008),(sx*a+(.05 if sx<0 else 0),h,a-.008),tint=t*.5,cut=9)
        quad(Q,'plain',(-a-.004,h*.74,a+.010),(a+.004,h*.74,a+.010),(a,h,a+.001),(-a,h,a+.001),tint=t*.95,cut=9)
def rtable(T,x,z,y=0,r=.60,h=.74,cloth='#b81f1c'):
    """辦桌的折疊圓桌"""
    S=X(x,y,z,parent=T);t=K(cloth);cyl(S,'plain',0,h,0,r,.028,n=30,tint=t);cyl(S,'steel',0,h-.018,0,r+.008,.018,n=30,tint=(.5,.5,.5),cap=False)
    for k in range(18):a=k*math.pi/9;b=a+math.pi/9;d=.10+.02*(k%2);quad(S,'plain',(math.cos(b)*r*1.005,h-d,math.sin(b)*r*1.005),(math.cos(a)*r*1.005,h-d,math.sin(a)*r*1.005),(math.cos(a)*r,h,math.sin(a)*r),(math.cos(b)*r,h,math.sin(b)*r),tint=t*(.75+.2*(k%2)),cut=9)
    for a in(.6,2.17):
        q=X(0,0,0,ry=a,parent=S)
        for sx in(-1,1):beamto(q,'steel',(sx*.36,.0,.02*sx),(-sx*.30,h-.03,.02*sx),.022,tint=(.45,.46,.47),bev=0)
def bowl(T,x,y,z,r=.075,c=(.80,.80,.76),fill=None):cyl(T,'plain',x,y+.026,z,r*.5,.052,n=14,r2=r,tint=c,cap=False);cyl(T,'plain',x,y+.027,z,r*.47,.05,n=14,r2=r*.95,tint=(np.asarray(c)*.8),cap=False);cyl(T,'plain',x,y+.034,z,r*.78,.006,n=14,tint=fill or(.55,.36,.16))
def bottle(T,x,y,z,c=(.06,.20,.08),h=.27):cyl(T,'plain',x,y+h*.33,z,.034,h*.66,n=8,tint=c,cap=False);cyl(T,'plain',x,y+h*.74,z,.034,h*.16,n=8,r2=.014,tint=c,cap=False);cyl(T,'plain',x,y+h*.91,z,.014,h*.18,n=6,tint=c);cyl(T,'plain',x,y+h*.36,z,.0348,h*.22,n=8,tint=(.72,.60,.30),cap=False)
def cloths(T,items,y=1.75):
    """竹竿曬衣：items＝(x, 種類, 寬, 高)"""
    for x,k,w,h in items:
        m=8;ph=rng.uniform(0,6);u=CL[k]
        for i in range(m):
            for j in range(4):
                f=lambda a,b:(x-w/2+w*a,y-h*b,.018*math.sin(a*9+ph)+.055*b*math.sin(a*5.2+ph*1.7)+.03*b)
                g=lambda a,b:(u[0][0]+(u[1][0]-u[0][0])*a*(1 if k!='floral' else min(1,w/1.35)),u[2][1]-(u[2][1]-u[0][1])*b*(1 if k!='floral' else min(1,h/1.35)))
                a,b,c,d=i/m,(i+1)/m,j/4,(j+1)/4;quad(T,'cloth',f(a,d),f(b,d),f(b,c),f(a,c),uv=[g(a,d),g(b,d),g(b,c),g(a,c)],cut=9,wear=0)
def bamboo(T,a,b,r=.022):
    a=np.asarray(a,float);b=np.asarray(b,float);d=b-a;L=np.linalg.norm(d);S=X(*((a+b)/2),ry=math.atan2(d[0],d[2]),rx=-math.asin(d[1]/L),parent=T);t=K('#a99a58');cyl(S,'plain',0,0,0,r,L,n=6,axis='z',tint=t,cut=9)
    for i in range(1,int(L/.42)):cyl(S,'plain',0,0,-L/2+i*.42,r*1.15,.016,n=6,axis='z',tint=t*.68,cap=False)
def vine(T,pts,key='bou',n=30,s=.42,hang=.35,out=.12):
    """爬藤：一叢叢的花葉卡片，沿著牆頭往下垂"""
    pts=[np.asarray(p,float) for p in pts];seg=[np.linalg.norm(b-a) for a,b in zip(pts[:-1],pts[1:])];tot=sum(seg)
    for i in range(n):
        q=rng.random()*tot;k=0
        while q>seg[k] and k<len(seg)-1:q-=seg[k];k+=1
        p=pts[k]+(pts[k+1]-pts[k])*(q/seg[k]);dy=-hang*rng.random()**1.5+.14*rng.random();z=rng.uniform(-out,out)*1.6+out*(.6 if dy<-.08 else 0);S=X(p[0],p[1]+dy,p[2],parent=T);S=X(0,0,z,ry=rng.uniform(-.9,.9)+(math.pi if rng.random()<.3 else 0),rx=rng.uniform(-.7,.35),rz=rng.uniform(-.8,.8),parent=S);w=s*rng.uniform(.75,1.3)
        u=VN[key];P=np.array([(-w/2,-w/2,0),(w/2,-w/2,0),(w/2,w/2,0),(-w/2,w/2,0)]);nn=S.n([[0,0,1]])[0]*(1)+np.array([0,.9,0]);nn/=np.linalg.norm(nn);add('vine',S.p(P),np.repeat(nn[None],4,0),u,[0,1,2,0,2,3],rng.uniform(.72,1.12))
def pot(T,x,z,y=0,r=.13,h=.22,key='leaf',s=.42,c='#a0583a',n=7):
    t=K(c)*(1+rng.uniform(-.15,.15));cyl(T,'plain',x,y+h/2,z,r*.78,h,n=14,r2=r,tint=t,cap=False);cyl(T,'plain',x,y+h-.012,z,r*1.08,.035,n=14,tint=t*1.08,cap=False);cyl(T,'plain',x,y+h-.03,z,r*.95,.01,n=12,tint=(.05,.035,.02));vine(T,[(x-.05,y+h+s*.36,z),(x+.05,y+h+s*.36,z)],key,n,s,.10,.05)
def torus(T,mat,x,y,z,R,r,n=26,m=6,tint=1,ry=0,wear=0.):
    S=X(x,y,z,ry=ry,parent=T);P=[];N=[];I=[]
    for i in range(n+1):
        a=i*2*math.pi/n
        for j in range(m+1):b=j*2*math.pi/m;d=np.array([math.cos(a)*math.cos(b),math.sin(a)*math.cos(b),math.sin(b)]);P.append((math.cos(a)*R+d[0]*r,math.sin(a)*R+d[1]*r,d[2]*r));N.append(d)
    for i in range(n):
        for j in range(m):p=i*(m+1)+j;I+=[p,p+m+1,p+m+2,p,p+m+2,p+1]
    add(mat,S.p(P),S.n(N),[(p[0],p[1]) for p in P],I,np.array([tint]*3) if np.ndim(tint)==0 else tint,wear)
def bicycle(T,x,z,ry=0,c='#23402f',lean=.16):
    S=X(x,0,z,ry=ry,rx=lean,parent=T);R=.31;bk=(.03,.03,.035);st=(.45,.45,.46);fr=K(c)
    for wx in(-.53,.53):
        torus(S,'plain',wx,R+.02,0,R,.019,tint=bk);torus(S,'steel',wx,R+.02,0,R-.022,.009,m=4,tint=st)
        for k in range(10):a=k*math.pi/5+.2;beamto(S,'steel',(wx,R+.02,0),(wx+math.cos(a)*(R-.02),R+.02+math.sin(a)*(R-.02),0),.0035,tint=st,bev=0)
        for k in range(7):a=.35+k*.36;b=a+.36;q=lambda t,e:(wx+math.cos(t)*(R+.045),R+.02+math.sin(t)*(R+.045),e);quad(S,'plain',q(a,.028),q(b,.028),q(b,-.028),q(a,-.028),tint=fr,cut=9)
    B=(-.53,R+.02,0);F_=(.53,R+.02,0);C_=(-.06,R-.01,0);St=(-.20,.80,0);Hd=(.36,.82,0)
    for a,b,r in((C_,St,.030),(C_,Hd,.034),(St,Hd,.030),(B,C_,.020),(B,St,.018),(Hd,F_,.026)):beamto(S,'plain',a,b,r,tint=fr,bev=.006)
    beamto(S,'steel',St,(-.23,.92,0),.022,tint=st,bev=.004);box(S,'plain',-.24,.95,0,.27,.06,.17,tint=(.12,.06,.035),bev=.025);beamto(S,'steel',Hd,(.33,1.0,0),.022,tint=st,bev=.004)
    for sz in(-1,1):beamto(S,'steel',(.33,1.0,0),(.28,1.03,sz*.20),.018,tint=st,bev=.003);beamto(S,'plain',(.28,1.03,sz*.20),(.16,1.02,sz*.26),.028,tint=bk,bev=.006)
    torus(S,'steel',-.06,R-.01,.04,.09,.006,n=16,m=4,tint=st);box(S,'steel',-.56,.70,0,.36,.012,.15,tint=st,bev=.002)
    for sz in(-1,1):beamto(S,'steel',(-.70,.70,sz*.06),(-.53,R+.02,sz*.05),.010,tint=st,bev=0)
def buoy(T,x,y,z,r=.13,c='#d6442c',c2=None):
    ball(T,'plain',x,y,z,r,tint=K(c),n=12);cyl(T,'plain',x,y,z,r*1.02,r*.34,n=14,tint=K(c2 or '#e8e2cf'),cap=False);cyl(T,'plain',x,y+r*1.04,z,r*.16,r*.24,n=8,tint=(.05,.05,.05));rope(T,(x,y+r*1.15,z),(x,y+r*1.15+.35,z),0,r=.008,n=1,tint=(.30,.26,.18))
def crate(T,x,z,y=0,w=.60,d=.40,h=.27,c='#2c6aa8',ry=0,fill=None):
    """塑膠漁箱：四面有肋、邊緣有唇"""
    S=X(x,y,z,ry=ry,parent=T);t=K(c)*(1+rng.uniform(-.12,.12));kw=dict(tint=t,bev=0,cut=9)
    for sx in(-1,1):box(S,'plain',sx*(w/2-.01),h/2,0,.02,h,d,**kw)
    for sz in(-1,1):box(S,'plain',0,h/2,sz*(d/2-.01),w,h,.02,**kw)
    box(S,'plain',0,.012,0,w-.04,.02,d-.04,**kw);kw['tint']=t*1.1
    for sz in(-1,1):box(S,'plain',0,h-.012,sz*(d/2),w+.03,.028,.02,**kw);[box(S,'plain',-w/2+w*(i+.5)/6,h/2-.02,sz*(d/2+.006),.014,h-.06,.014,bev=0,tint=t) for i in range(6)]
    for sx in(-1,1):box(S,'plain',sx*(w/2),h-.012,0,.02,.028,d+.03,**kw)
    if fill:quad(S,'plain',(-w/2+.03,h*.72,d/2-.03),(w/2-.03,h*.72,d/2-.03),(w/2-.03,h*.72,-d/2+.03),(-w/2+.03,h*.72,-d/2+.03),tint=fill,cut=.3)
def lantern(T,x,y,z,s=1.,power=.7):
    """大紅燈籠"""
    ball(T,'paper',x,y,z,.19*s,sy=.86,n=18);cyl(T,'plain',x,y+.165*s,z,.075*s,.045*s,n=12,tint=(.55,.38,.08));cyl(T,'plain',x,y-.165*s,z,.075*s,.045*s,n=12,tint=(.55,.38,.08));cyl(T,'plain',x,y-.29*s,z,.022*s,.20*s,n=8,r2=.012,tint=(.55,.05,.03),cap=False);cyl(T,'plain',x,y+.27*s,z,.004,.18*s,n=4,tint=(.1,.1,.1),cap=False);lamp(T,x,y,z,color=(1.,.30,.12),power=power,rad=6)

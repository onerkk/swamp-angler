"""守湖人家的屋內：六○、七○年代台灣老家。磨石子地、漆色牆裙、石灰牆、木窗鐵花、紅磚灶、藍染門簾、老電視與獎狀——每件都是真幾何。
光是算出來的：窗外天光、午後陽光的反彈、吊燈、灶火、魚缸、壁燈六組各算一次（多次反彈、有遮蔽、有軟影），遊戲裡依時辰與開關燈混合。
座標＝小屋場景座標（x 右、y 上、z 朝門口；房間 x±4.4、z −4.2～2.8、高 2.9）。
用法：python3 tools/house/room.py <減面後的老家具> <Poly Haven 原檔> <furn.py 的輸出> <輸出資料夾> [quick]"""
import sys,time,base64
from lib import *
import lib
from scipy.ndimage import gaussian_filter,distance_transform_edt
from scipy.spatial import cKDTree
lib.LOW,lib.SRC,FURN,OUT=sys.argv[1:5];QUICK=len(sys.argv)>5
W,ZB,ZF,H=4.4,-4.2,2.8,2.9;O=X();LEFT=X(-W,0,0,ry=math.pi/2);RIGHT=X(W,0,0,ry=-math.pi/2);BACK=X(0,0,ZB);FRONT=X(0,0,ZF,ry=math.pi)
DADO=1.06;WIN=dict(x0=-1.36,x1=.36,y0=.94,y1=2.16);DOOR=dict(x0=3.24,x1=4.22,y0=0.,y1=2.50);WAY=dict(x0=1.60,x1=2.34,y0=0.,y1=2.06);MAT=(-1.58,.78,-1.50,.60)
# ===== 有光照貼圖的大面：floor、ceil、四面牆、草蓆。chart＝(px,py,w,h)
LMW,LMH=1024,912;CH=dict(floor=(2,2,678,539),ceil=(684,2,334,266),mat=(684,272,236,210),back=(2,545,546,180),left=(552,545,434,180),front=(2,729,546,180),right=(552,729,434,180))
def P_of(c,u,v):
    """圖上的 (u 向右, v 向下) 0–1 → 世界座標與法線"""
    u=np.asarray(u,float);v=np.asarray(v,float);o=np.ones_like(u)
    if c=='floor':return np.stack([-W+2*W*u,0*o,ZB+(ZF-ZB)*v],-1),(0,1,0)
    if c=='mat':return np.stack([MAT[0]+(MAT[1]-MAT[0])*u,.009*o,MAT[2]+(MAT[3]-MAT[2])*v],-1),(0,1,0)
    if c=='ceil':return np.stack([-W+2*W*u,H*o,ZB+(ZF-ZB)*v],-1),(0,-1,0)
    if c=='back':return np.stack([-W+2*W*u,H*(1-v),ZB*o],-1),(0,0,1)
    if c=='front':return np.stack([W-2*W*u,H*(1-v),ZF*o],-1),(0,0,-1)
    if c=='left':return np.stack([-W*o,H*(1-v),ZF-(ZF-ZB)*u],-1),(1,0,0)
    if c=='right':return np.stack([W*o,H*(1-v),ZB+(ZF-ZB)*u],-1),(-1,0,0)
def uv2(c,p):
    p=np.asarray(p,float);x,y,w,h=CH[c]
    a,b=dict(floor=lambda:((p[:,0]+W)/(2*W),(p[:,2]-ZB)/(ZF-ZB)),mat=lambda:((p[:,0]-MAT[0])/(MAT[1]-MAT[0]),(p[:,2]-MAT[2])/(MAT[3]-MAT[2])),ceil=lambda:((p[:,0]+W)/(2*W),(p[:,2]-ZB)/(ZF-ZB)),back=lambda:((p[:,0]+W)/(2*W),1-p[:,1]/H),front=lambda:((W-p[:,0])/(2*W),1-p[:,1]/H),left=lambda:((ZF-p[:,2])/(ZF-ZB),1-p[:,1]/H),right=lambda:((p[:,2]-ZB)/(ZF-ZB),1-p[:,1]/H))[c]()
    return np.stack([(x+.5+a*(w-1))/LMW,1-(y+.5+b*(h-1))/LMH],1)
SHELL={}
def sq(c,mat,a,b,cc,d,uv,tint):
    g=SHELL.setdefault(mat,dict(p=[],n=[],uv=[],uv2=[],c=[],i=[],k=0));p=np.array([a,b,cc,d],float);n=np.cross(p[1]-p[0],p[3]-p[0]);n/=np.linalg.norm(n);k=g['k'];g['p'].append(p);g['n'].append(np.repeat(n[None],4,0));g['uv'].append(np.array(uv,float));g['uv2'].append(uv2(c,p));cl=np.ones((4,4));cl[:,:3]=tint;g['c'].append(cl);g['i'].append(np.array([0,1,2,0,2,3])+k);g['k']+=4
def shell():
    # 地：深紅滾邊、銅條分格，每格磨石子轉不同方向
    e=.20;x0,x1,z0,z1=-W+e,W-e,ZB+e,ZF-e;nx,nz=9,7;r=np.random.default_rng(5);F=lambda x,z:(x,0,z)
    for i in range(nx):
        for j in range(nz):
            a,b=x0+(x1-x0)*i/nx,x0+(x1-x0)*(i+1)/nx;c,d=z0+(z1-z0)*j/nz,z0+(z1-z0)*(j+1)/nz;q=[(0,0),(1,0),(1,1),(0,1)];k=r.integers(4);q=q[k:]+q[:k];q=[(1-u,v) for u,v in q] if r.uniform()<.5 else q;sq('floor','terrazzo',F(a,d),F(b,d),F(b,c),F(a,c),q,1+r.uniform(-.05,.05))
    for a,b,c,d in((-W,W,ZB,z0),(-W,W,z1,ZF),(-W,x0,z0,z1),(x1,W,z0,z1)):s=TEX['terra2'];sq('floor','terra2',F(a,d),F(b,d),F(b,c),F(a,c),[(a/s,d/s),(b/s,d/s),(b/s,c/s),(a/s,c/s)],1.)
    s=TEX['ceil'];sq('ceil','ceil',(-W,H,ZB),(W,H,ZB),(W,H,ZF),(-W,H,ZF),[(-W/s,ZB/s),(W/s,ZB/s),(W/s,ZF/s),(-W/s,ZF/s)],col('white',1.04))
    for c,T,L,hs in(('back',BACK,W,()),('front',FRONT,W,(DOOR,)),('left',LEFT,None,(WIN,WAY)),('right',RIGHT,None,())):
        a,b=(-W,W) if L else ((-ZF,-ZB) if c=='left' else (ZB,ZF));xs=sorted({a,b,*[v for h in hs for v in(h['x0'],h['x1'])]});ys=sorted({0,DADO,H,*[v for h in hs for v in(h['y0'],h['y1'])]})
        for u0,u1 in zip(xs[:-1],xs[1:]):
            for v0,v1 in zip(ys[:-1],ys[1:]):
                if any(h['x0']-1e-6<=u0 and u1<=h['x1']+1e-6 and h['y0']-1e-6<=v0 and v1<=h['y1']+1e-6 for h in hs):continue
                m='dado' if v1<=DADO+1e-6 else 'plaster';s=TEX[m];q=T.p([(u0,v0,0),(u1,v0,0),(u1,v1,0),(u0,v1,0)]);o=dict(back=0,front=3.1,left=6.7,right=9.3)[c];sq(c,m,*q,[((x+o)/s,y/s) for x,y in((u0,v0),(u1,v0),(u1,v1),(u0,v1))],col('mint',1.05) if m=='dado' else col('cream',1.10))
    a,b,c,d=MAT;s=TEX['rush'];y=.009;g=.055
    sq('mat','rush',(a+g,y,d-g),(b-g,y,d-g),(b-g,y,c+g),(a+g,y,c+g),[(a/s,d/s),(b/s,d/s),(b/s,c/s),(a/s,c/s)],1.)
    for p,q,r_,t in((a,b,c,c+g),(a,b,d-g,d),(a,a+g,c+g,d-g),(b-g,b,c+g,d-g)):sq('mat','rush',(p,y+.001,t),(q,y+.001,t),(q,y+.001,r_),(p,y+.001,r_),[(p/s,t/s),(q/s,t/s),(q/s,r_/s),(p/s,r_/s)],(.10,.16,.34))
# ===== 其他零件（每個頂點自己記光）
def holes(T,h,d,mat,t):
    a,b,c,e=h['x0'],h['x1'],h['y0'],h['y1'];kw=dict(tint=t,cut=.10);quad(T,mat,(a,c,-d),(a,c,0),(a,e,0),(a,e,-d),**kw);quad(T,mat,(b,c,0),(b,c,-d),(b,e,-d),(b,e,0),**kw);quad(T,mat,(a,e,0),(b,e,0),(b,e,-d),(a,e,-d),**kw)
def trims():
    for T,a,b,h in((BACK,-W,W,None),(FRONT,-W,W,DOOR),(LEFT,-ZF,-ZB,WAY),(RIGHT,ZB,ZF,None)):
        for u0,u1 in(((a,h['x0']-.075),(h['x1']+.075,b)) if h else ((a,b),)):
            if u1-u0<.05:continue
            box(T,'terra2',(u0+u1)/2,.0575,.007,u1-u0,.115,.014,bev=.004,tint=1.,cut=.16,skip='-z');box(T,'plain',(u0+u1)/2,DADO+.011,.003,u1-u0,.022,.006,bev=0,tint=col('tealdk'),cut=.20,skip='-z')
        box(T,'oldwood',(a+b)/2,H-.030,.022,b-a,.060,.044,bev=.010,tint=1.,cut=.24,skip='-z')
    for i in range(1,8):x=-W+2*W*i/8;box(O,'plain',x,H-.007,(ZB+ZF)/2,.042,.014,ZF-ZB,bev=0,tint=col('white',.98),cut=.22,skip='+y')
    for z in(-3.05,-.95,.20,1.50):box(O,'plain',0,H-.0065,z,2*W,.013,.042,bev=0,tint=col('white',.98),cut=.22,skip='+y')
    box(O,'plaster',0,H-.12,-2.10,2*W,.24,.21,bev=.012,tint=col('cream',1.08),cut=.13,skip='+y')
def curve(P,n=8):
    """圓滑曲線（Catmull-Rom）"""
    P=np.array(P,float);Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]);o=[]
    for i in range(1,len(Q)-2):
        for t in np.linspace(0,1,n,endpoint=False):a,b,c,d=Q[i-1:i+3];o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(o+[P[-1]])
def window():
    T=LEFT;x0,x1,y0,y1=WIN['x0'],WIN['x1'],WIN['y0'],WIN['y1'];cx=(x0+x1)/2;cy=(y0+y1)/2;w=x1-x0;h=y1-y0;t=col('teal');kw=dict(tint=t,wear=.06);holes(T,WIN,.20,'plaster',col('cream',1.05))
    for s in(-1,1):box(T,'paint',cx+s*(w/2+.030),cy,.010,.075,h+.13,.020,bev=.005,**kw);box(T,'paint',cx+s*(w/2-.024),cy,-.13,.048,h,.115,bev=.004,**kw)
    box(T,'paint',cx,y1+.030,.011,w+.135,.075,.022,bev=.005,**kw);box(T,'paint',cx,y1-.022,-.13,w-.096,.044,.115,bev=.004,**kw);box(T,'paint',cx,y0+.016,-.13,w-.096,.032,.115,bev=.004,**kw);box(T,'terra2',cx,y0-.026,-.065,w+.17,.044,.30,bev=.008,tint=1.05,cut=.14)
    sw=(w-.096)/4+.030;L=x0+.048
    for i,(o,z) in enumerate(((0.,-.150),(.235,-.112),(2*(sw-.030)-.0,-.112),(3*(sw-.030)-.0,-.150))):     # 左邊那扇推開一半
        a=L+o;b=a+sw;c=y0+.034;d=y1-.046;f=.040;m=(a+b)/2
        for q in(a+f/2,b-f/2):box(T,'paint',q,(c+d)/2,z,f,d-c,.028,bev=.004,**kw)
        for q in(c+f/2,d-f/2):box(T,'paint',m,q,z,sw-2*f,f,.028,bev=.004,**kw)
        for k in(1,2):box(T,'paint',m,c+f+(d-c-2*f)*k/3,z,sw-2*f,.020,.022,bev=.003,**kw)
        e=c+f+(d-c-2*f)/3
        for mt,u,v in(('frost',c+f,e),('pane',e,d-f)):s=TEX['frost'];quad(T,mt,(a+f,u,z),(b-f,u,z),(b-f,v,z),(a+f,v,z),uv=[((a+f)/s,u/s),((b-f)/s,u/s),((b-f)/s,v/s),((a+f)/s,v/s)],cut=.2,tint=1.)
        box(T,'steel',b-f/2 if i%2==0 else a+f/2,(c+d)/2-.10,z+.018,.012,.075,.012,bev=.003,tint=col('brass',.8))
    # 鐵窗花：直條之外，中間彎出兩尾魚、水波和月亮（自己畫的圖樣）
    z=-.232;g=col('grille');q=dict(tint=g,wear=.35)
    for u in(x0+.012,x1-.012):box(T,'tin',u,cy,z,.022,h,.012,bev=0,**q)
    for v in(y0+.012,y0+h*.30,y1-h*.24,y1-.012):box(T,'tin',cx,v,z,w-.04,.018,.010,bev=0,**q)
    n=14
    for i in range(1,n):
        u=x0+w*i/n;box(T,'tin',u,(y0+y0+h*.30)/2,z,.0105,h*.30,.0105,bev=0,**q);box(T,'tin',u,(y1+y1-h*.24)/2,z,.0105,h*.24,.0105,bev=0,**q)
    yb=y0+h*.30;yt=y1-h*.24;R=lambda pts,r=.0058:tube(T,'tin',[(a,b,z+.004) for a,b in pts],r,n=5,**q)
    for k in(0,1):R([(x0+.03+(w-.06)*t,yb+.050+.048*k+.022*math.sin(t*2*math.pi*5+k*2.4)) for t in np.linspace(0,1,64)])
    def fish(fx,fy,s,d):
        U=curve([(-1,0),(-.55,.34),(.05,.40),(.62,.14),(.78,.05)]);V=curve([(-1,0),(-.55,-.34),(.05,-.40),(.62,-.14),(.78,-.05)]);tail=curve([(.78,.05),(1.10,.40),(1.02,.02),(1.10,-.40),(.78,-.05)],6)
        for c in(U,V,tail):R([(fx+d*a*s,fy+b*s*.92) for a,b in c])
        R([(fx+d*(-.45+.10*math.cos(a))*s,fy+.30*math.sin(a)*s) for a in np.linspace(-1.2,1.2,9)]);R([(fx+d*(-.72+.05*math.cos(a))*s,fy+(.09+.05*math.sin(a))*s) for a in np.linspace(0,6.2832,9)],.0045)
        for k in range(2):R([(fx+d*(-.08+.30*k+.10*math.cos(a))*s,fy+.22*math.sin(a)*s) for a in np.linspace(-1.2,1.2,8)],.0045)
    fish(cx-.36,yb+.285,.235,1);fish(cx+.40,yb+.235,.200,-1);mr=.095;mx,my=cx+.04,yt-.125;R([(mx+mr*math.cos(a),my+mr*math.sin(a)) for a in np.linspace(0,6.2832,25)]);R([(mx+.030+mr*.80*math.cos(a),my+mr*.80*math.sin(a)) for a in np.linspace(1.15,5.13,15)])
    for u in(x0+.012,x0+w*.19,x1-w*.17):R([(u,yb),(u,yt)])
    quad(T,'out',(x0-.25,y0-.25,-.30),(x1+.25,y0-.25,-.30),(x1+.25,y1+.25,-.30),(x0-.25,y1+.25,-.30),uv=[(0,0)]*4,cut=9)
    # 窗簾桿（窗簾本身會飄，另外放）
    tube(T,'steel',[(x0-.24,2.285,.085),(x1+.24,2.285,.085)],.0095,n=8,tint=col('brass'));[ball(T,'steel',u,2.285,.085,.019,tint=col('brass'),n=10) for u in(x0-.245,x1+.245)];[tube(T,'steel',[(u,2.285,.085),(u,2.285,.0)],.006,n=6,tint=col('brass')) for u in(x0-.16,x1+.16)]
def door():
    T=FRONT;x0,x1,y1=DOOR['x0'],DOOR['x1'],DOOR['y1'];cx=(x0+x1)/2;w=x1-x0;kw=dict(tint=col('teal'),wear=.05);holes(T,DOOR,.16,'plaster',col('cream',1.))
    for s in(-1,1):box(T,'paint',cx+s*(w/2+.028),y1/2,.011,.075,y1+.06,.022,bev=.005,**kw);box(T,'paint',cx+s*(w/2-.026),y1/2,-.08,.052,y1,.13,bev=.005,**kw)
    box(T,'paint',cx,y1+.030,.011,w+.13,.075,.022,bev=.005,**kw);box(T,'paint',cx,y1-.026,-.08,w-.104,.052,.13,bev=.005,**kw);ty=2.075;box(T,'paint',cx,ty,-.08,w-.104,.06,.13,bev=.005,**kw)
    f=lambda a,b,c,d,z,m='frost':quad(T,m,(a,c,z),(b,c,z),(b,d,z),(a,d,z),uv=[(a/.22,c/.22),(b/.22,c/.22),(b/.22,d/.22),(a/.22,d/.22)],cut=.2,tint=1.)
    f(x0+.052,x1-.052,ty+.03,y1-.052,-.09);[box(T,'paint',x0+w*k/3,(ty+y1)/2,-.085,.024,y1-ty-.08,.03,bev=.003,**kw) for k in(1,2)]
    a,b=x0+.054,x1-.054;z=-.105;s=.092;Y=(.012,.80,1.02,ty-.034)
    for q in(a+s/2,b-s/2):box(T,'paint',q,(Y[0]+Y[3])/2,z,s,Y[3]-Y[0],.040,bev=.006,**kw)
    for q,g in((Y[0]+.075,.15),(.91,.12),(Y[3]-.05,.10)):box(T,'paint',(a+b)/2,q,z,b-a-2*s,g,.038,bev=.006,**kw)
    box(T,'paint',(a+b)/2,(Y[0]+.15+.85)/2,z-.006,b-a-2*s-.03,.85-.15-Y[0]-.03,.022,bev=.012,tint=col('teal',.95),wear=.07);box(T,'paint',(a+b)/2,(Y[0]+.15+.85)/2,z+.008,b-a-2*s-.17,.85-.15-Y[0]-.17,.014,bev=.008,tint=col('teal',1.05),wear=.06)
    f(a+s,b-s,.97,Y[3]-.10,z);m=(a+b)/2;box(T,'paint',m,(.97+Y[3]-.10)/2,z,.022,Y[3]-.10-.97,.030,bev=.003,**kw);[box(T,'paint',m,.97+(Y[3]-.10-.97)*k/3,z,b-a-2*s,.022,.030,bev=.003,**kw) for k in(1,2)]
    lathe(X(a+s/2,.98,z+.020,rx=math.pi/2,parent=T),'steel',0,0,0,[(.026,0),(.026,.004),(.010,.008),(.009,.030),(.022,.036),(.029,.050),(.024,.064),(0,.070)],n=18,tint=col('brass'));box(T,'steel',a+s/2,.86,z+.022,.036,.060,.010,bev=.003,tint=col('brass',.7));box(T,'steel',a+s/2+.01,1.52,z+.024,.09,.022,.014,bev=.003,tint=col('steel',.7))
    quad(T,'terra2',(x0,.0,0),(x1,.0,0),(x1,.0,-.18),(x0,.0,-.18),tint=.9,cut=.1);S=X(cx-.02,.006,.42,rx=-math.pi/2,parent=T);quad(S,'rush',(-.40,-.24,0),(.40,-.24,0),(.40,.24,0),(-.40,.24,0),tint=(.55,.42,.34),cut=.08)
    ph(O,'rubber_boots',-3.62-.45,0,2.56,s=1.,ry=2.9);[quad(T,'dark',(x0-.3,0,-.5),(x1+.3,0,-.5),(x1+.3,.0,-.18),(x0-.3,.0,-.18),uv=[(0,0)]*4,cut=9)]
def way():
    T=LEFT;x0,x1,y1=WAY['x0'],WAY['x1'],WAY['y1'];cx=(x0+x1)/2;w=x1-x0;holes(T,WAY,.15,'plaster',col('cream',1.))
    for s in(-1,1):box(T,'oldwood',cx+s*(w/2+.030),y1/2,.012,.080,y1+.06,.026,bev=.006,tint=1.,cut=.25)
    box(T,'oldwood',cx,y1+.034,.013,w+.14,.080,.028,bev=.006,tint=1.);box(T,'terra2',cx,.012,-.07,w,.024,.16,bev=.004,tint=1.,cut=.15);tube(T,'oldwood',[(x0-.03,1.965,.045),(x1+.03,1.965,.045)],.0125,n=9,tint=1.2)
    # 門後的小廚房走道：只看得到一點點
    a,b,z0,z1=x0-.25,x1+.25,-1.75,-.15;k=dict(cut=.35)
    quad(T,'terra2',(a,0,z1),(b,0,z1),(b,0,z0),(a,0,z0),tint=.8,**k);quad(T,'plaster',(a,0,z0),(b,0,z0),(b,2.6,z0),(a,2.6,z0),tint=col('cream',.8),**k);quad(T,'plaster',(a,0,z1),(a,0,z0),(a,2.6,z0),(a,2.6,z1),tint=col('cream',.8),**k);quad(T,'plaster',(b,0,z0),(b,0,z1),(b,2.6,z1),(b,2.6,z0),tint=col('cream',.8),**k);quad(T,'plaster',(a,2.6,z0),(b,2.6,z0),(b,2.6,z1),(a,2.6,z1),tint=col('cream',.8),**k)
def soot(P):
    """灶口燻黑：愈靠近灶口上緣愈黑"""
    x,y=P[:,0],P[:,1];d=np.hypot(np.maximum(np.maximum(-x,x-1),0),np.maximum(np.maximum(.06-y,y-.80),0)*np.where(y>.5,.55,1.4));return np.clip(.92*np.exp(-d/.16)*(np.where(y>.4,1,.55)),0,.92)
def stove():
    T=RIGHT;z=.68;a,b=-.35,1.35;h=1.25;xs=[a,0,1,b];ys=[0,.06,.80,h];kw=dict(cut=.085,tint=(1.04,.96,.90))
    def bq(x0,x1,y0,y1,zz,wear=soot):s=TEX['brick'];quad(T,'brick',(x0,y0,zz),(x1,y0,zz),(x1,y1,zz),(x0,y1,zz),uv=[(x0/s,y0/s),(x1/s,y0/s),(x1/s,y1/s),(x0/s,y1/s)],wear=wear,**kw)
    for i in range(3):
        for j in range(3):
            if not(i==1 and j==1):bq(xs[i],xs[i+1],ys[j],ys[j+1],z)
    s=TEX['brick']
    for x,sg in((a,-1),(b,1)):p=[(x,0,0),(x,0,z),(x,h,z),(x,h,0)];p=p if sg<0 else [(x,0,z),(x,0,0),(x,h,0),(x,h,z)];quad(T,'brick',*p,uv=[(q[2]/s+.3,q[1]/s) for q in p],wear=.05,**kw)
    dk=dict(cut=.11,tint=(.34,.28,.25));u=lambda q,i,j:[(p[i]/s,p[j]/s) for p in q]
    for q,i,j in(([(0,.06,0),(0,.06,z),(0,.80,z),(0,.80,0)][::-1],2,1),([(1,.06,0),(1,.06,z),(1,.80,z),(1,.80,0)],2,1),([(0,.80,0),(0,.80,z),(1,.80,z),(1,.80,0)][::-1],0,2),([(0,.06,z),(1,.06,z),(1,.06,0),(0,.06,0)],0,2),([(0,.06,.03),(1,.06,.03),(1,.80,.03),(0,.80,.03)],0,1)):quad(T,'brick',*q,uv=u(q,i,j),wear=.80,**dk)
    n=17
    for i in range(n):x=-.055+1.11*(i+.5)/n;box(T,'brick',x,.873,z+.004,1.11/n-.007,.128,.022,bev=.004,tint=tuple(np.array([1.04,.90,.82])*rng.uniform(.75,1.12)),wear=.55 if .1<x<.9 else .3,grain=1,skip='-z')
    box(T,'steel',.5,.799,z+.004,1.12,.016,.035,bev=.003,tint=(.10,.09,.085))
    m=7;t=(b-a-.02)/m                                                                # 一排花磚
    for i in range(m):quad(T,'tile',(a+.01+t*i,.965,z+.006),(a+.01+t*(i+1),.965,z+.006),(a+.01+t*(i+1),.965+t,z+.006),(a+.01+t*i,.965+t,z+.006),uv=[(0,0),(1,0),(1,1),(0,1)],cut=.085,tint=1.,wear=lambda P:soot(P)*.55)
    for y in(.958,.965+t+.007):box(T,'plain',(a+b)/2,y,z+.004,b-a,.014,.012,bev=.003,tint=col('tealdk'),cut=.15)
    box(T,'brick',(a+b)/2,1.288,z/2+.02,b-a+.05,.076,z+.04,bev=.006,tint=(1.,.92,.86),wear=.12,cut=.12);box(T,'terra2',(a+b)/2,1.355,z/2+.035,b-a+.20,.050,z+.09,bev=.012,tint=1.08,cut=.12);box(T,'terra2',(a+b)/2,.022,z+.115,b-a+.02,.044,.23,bev=.008,tint=1.,cut=.12)
    box(T,'steel',-.205,.27,z+.006,.17,.15,.012,bev=.004,tint=(.13,.12,.11));box(T,'steel',-.205,.27,z+.014,.10,.012,.010,bev=.003,tint=(.22,.20,.18))
    # 煙罩
    B=[(-.06,1.38,.42),(1.06,1.38,.42),(.80,H,.30),(.20,H,.30)];wf=lambda P:np.clip(.55*np.exp(-(P[:,1]-1.38)/.34),0,.6);c=col('cream',1.06);k=dict(cut=.13,tint=c,wear=wf);quad(T,'plaster',*B,**k);quad(T,'plaster',(-.06,1.38,0),B[0],B[3],(.20,H,0),**k);quad(T,'plaster',B[1],(1.06,1.38,0),(.80,H,0),B[2],**k)
    S=X(.5,1.86,.42-.12*(1.86-1.38)/(H-1.38)+.003,rx=-math.atan2(.12,H-1.38),parent=T);pic(S,'zao',0,0,.115,.264,z=.001)
def tvset():
    """電視櫃（local：+z 朝房間）"""
    O2=X(3.20,0,2.52,ry=math.pi);ph(O2,'chinese_commode',0,0,0,s=.38);y=.748;S=X(-.28,y,.0,ry=.12,parent=O2);ph(S,'television_02',0,0,0,s=1.28);w=.245;q=ruv('lace');e=.004
    yy=.41*1.28+.002;strip(S,'lace',[(yy,-.02),(yy,.10),(yy,.155+e),(yy-.02,.158+e),(yy-.095,.160+e)],-w,w,q,nx=6);strip(S,'lace',[(yy,-.02),(yy,-.12),(yy,-.24)],w,-w,q,nx=6)
    for sx in(-1,1):tube(S,'steel',[(sx*.02,yy+.012,-.06),(sx*.20,yy+.36,-.13)],[.0030,.0018],n=5,tint=col('steel'))                                                         # 兔耳朵天線
    lathe(S,'plain',0,yy,-.06,[(.055,0),(.050,.016),(.018,.026),(0,.028)],n=16,tint=col('black'));V=X(-.71,y,.0,parent=O2);ph(V,'antique_ceramic_vase_01',s=.62)
    r=np.random.default_rng(8)                                                       # 瓶裡插著曬乾的芒花
    for i in range(11):
        a=r.uniform(0,6.28);k=r.uniform(.05,.14);h=r.uniform(.36,.56);P=curve([(0,.24,0),(math.cos(a)*k*.35,.24+h*.55,math.sin(a)*k*.35),(math.cos(a)*k*1.25,.24+h,math.sin(a)*k*1.25),(math.cos(a)*k*2.1,.24+h*1.02,math.sin(a)*k*2.1)],5);tube(V,'plain',P,np.linspace(.0016,.0010,len(P)),n=4,tint=col('ochre',.8));g=len(P)//2;w_=np.sin(np.linspace(0,math.pi,len(P)-g))**.6*.013+.0015;tube(V,'plain',P[g:],w_,n=6,tint=np.array([.40,.31,.19])*r.uniform(.8,1.2))
    F=X(.16,y+.118,.08,rx=-.20,ry=-.16,parent=O2);pic(F,'p2',0,0,.252,.190,z=.003,sub=(.06,.08,.88,.74));frame(F,0,0,.252,.190,.018,.014);beamto(F,'rose',(0,.07,-.004),(0,-.108,-.085),.04,.008,bev=.002)
    ph(O2,'plastic_thermos',.70,y,-.03,s=.98,ry=.5);lathe(O2,'plain',.58,y,.06,[(0,.002),(.036,0),(.041,.006),(.041,.082),(.037,.090),(0,.090)],n=16,tint=K('#6d7f86'))
def small():
    """魚缸還小的時候，後牆空著的地方：太師椅、獎狀旁的山水；魚缸換大就收起來"""
    lib.begin();ph(O,'chinese_armchair',2.55,0,-3.74,s=.72,ry=-.16);S=X(2.55,.485,-3.70,ry=-.16,parent=O);cushion(S,'cloth',0,.022,.02,.40,.050,.36,n=8,k=4.5,wr=.002,seed=41,uvr=[(.004,.504),(.496,.504),(.496,.996),(.004,.996)])
    pic(X(-2.55,1.62,ZB,parent=O),'scroll',0,0,.392,.960,z=.006)
    for sg in(1,-1):cyl(X(-2.55,1.62+sg*.492,ZB+.012,parent=O),'rose',0,0,0,.012,.445,n=10,axis='x')
    tube(O,'plain',[(-2.68,2.112,ZB+.012),(-2.55,2.20,ZB+.006),(-2.42,2.112,ZB+.012)],.0018,n=4,tint=col('brown'));ph(O,'chinese_stool',-2.55,0,-3.86,s=.72,ry=.1);ph(O,'jug_01',-2.55,.455,-3.86,s=1.1,ry=.8);return arrays(lib.G)
def corners():
    k='wide';q=X(-3.20,1.76,0,parent=FRONT);lib.begin();pic(q,k,0,0,1.18,.551,z=.008);frame(q,0,0,1.18,.551,.038,.026,tint=1.);global WIDE;WIDE=arrays(lib.G);lib.G=MAIN
    for a in('G',):lib.__dict__[a]=MAIN
    for k,x,y in(('p1',-2.10,1.80),('p3',-1.98,1.47)):q=X(x,y,0,parent=LEFT);pic(q,k,0,0,.292,.220,z=.006);frame(q,0,0,.292,.220,.020,.016,mat='oldwood',tint=1.)
    M=X(2.06,1.74,0,parent=RIGHT);pic(M,'mirror',0,0,.44,.366,z=.008,mat='mirror',cut=.1);frame(M,0,0,.44,.366,.032,.020,tint=1.);C_=X(2.06,1.30,0,parent=RIGHT);pic(C_,'cert',0,0,.42,.30,z=.007);frame(C_,0,0,.42,.30,.022,.018,tint=1.)
    F=X(-2.52,1.86,0,parent=LEFT);box(F,'plain',0,0,.036,.17,.21,.072,bev=.004,tint=col('pvc'),skip='-z');pic(F,'fuse',0,0,.166,.205,z=.0725,cut=9)
    for x,y,T in((-2.52,1.25,LEFT),(1.50,.33,LEFT),(-2.06,.33,FRONT)):S=X(x,y,0,parent=T);box(S,'plain',0,0,.006,.072,.088,.012,bev=.003,tint=col('pvc'),skip='-z');pic(S,'switch',0,0,.068,.084,z=.0125,cut=9)
    # 明管電線：配電箱 → 天花 → 吊燈
    p=dict(n=6,tint=col('pvc'))
    tube(LEFT,'plain',[(-2.52,1.96,.012),(-2.52,H-.07,.012)],.0085,**p);tube(LEFT,'plain',[(-2.52,1.75,.012),(-2.52,1.29,.012)],.0085,**p);tube(O,'plain',[(-W+.05,H-.020,2.52),(-2.75,H-.020,2.52)],.0075,**p);tube(O,'plain',[(-2.75,H-.020,2.52),(-2.75,H-.020,-1.6),(-.05,H-.020,-1.6)],.0075,**p);[box(LEFT,'plain',-2.52,y,.010,.030,.012,.022,bev=.002,tint=col('pvc',.9)) for y in(1.45,2.15,2.55)]
    # 右牆樟木箱上方：掛勾、漁夫帽、毛巾、雨傘
    R=X(-1.70,1.70,0,parent=RIGHT);box(R,'oldwood',0,0,.011,.82,.085,.022,bev=.006,tint=1.2,skip='-z')
    for i in range(4):q=-.30+.20*i;tube(R,'steel',[(q,-.005,.020),(q,-.030,.045),(q,-.030,.070),(q,.002,.078)],.0048,n=7,tint=col('brass',.8))
    ph(X(-.29,-.055,.085,rx=1.30,parent=R),'fishermans_hat',0,0,0,s=.98)
    strip(X(.10,-.018,.0,parent=R),'cloth',[(-.40,.030),(-.20,.034),(-.02,.040),(.010,.062),(-.02,.082),(-.18,.080),(-.34,.076)],-.075,.075,[(768/1024,.5+.01),(1-.004,.5+.01),(1-.004,.99),(768/1024+.004,.99)],nx=5,tint=1.)
    U=X(.30,-.03,.072,rz=.05,parent=R);tube(U,'plain',[(0,-.03,0),(0,-.78,0)],np.array([.016,.006]),n=8,tint=col('black'));lathe(U,'plain',0,-.72,0,[(.004,0),(.016,.12),(.026,.40),(.021,.60),(.012,.66)],n=12,tint=col('navy',.7));tube(U,'rose',[(0,-.05,0),(0,.0,0),(.014,.030,0),(.036,.030,0),(.046,.006,0)],.0072,n=8)
    ph(O,'wooden_broom',-4.26,.11,2.06,s=.94,rz=.075,ry=math.pi/2,skip='bristle')
def tableware():
    """茶几上：功夫茶具、水梨、保溫瓶（桌面高 .46、桌心 (−.4,−.45)）"""
    T=X(-.4,.4595,-.45,parent=O);tray(T,-.22,0,.25,.37,.26,ry=.10);teapot(T,-.29,.020,.23,1.22,ry=-.5)
    for x,z in((-.13,.19),(-.08,.26),(-.14,.32),(-.20,.345)):cup(T,x,.020,z,1.02)
    tin_(T,-.44,0,.10,.031,.078,K('#7e8a74'),'lab0',.2);lacepad(T,-.02,.0015,-.27,.44,.36,ry=.06);ph(T,'wooden_bowl_02',-.02,.003,-.27,s=1.75);ph(T,'food_pears_asian_01',-.025,.085,-.285,s=.88,ry=.4);ph(T,'plastic_thermos',.36,0,-.30,s=.95,ry=2.3)
def fanbase():
    T=X(-.40,H,.20,parent=O);lathe(T,'plain',0,-.075,0,[(.018,0),(.060,.030),(.072,.062),(.070,.075)],n=20,tint=col('ivory',.9));tube(T,'plain',[(0,-.05,0),(0,-.30,0)],.0105,n=8,tint=col('ivory',.85))
def fan():
    """吊扇會轉的部分：原點在轉軸"""
    T=O;lathe(T,'plain',0,-.075,0,[(0,0),(.050,.002),(.098,.018),(.112,.044),(.112,.078),(.094,.104),(.040,.122),(.016,.150),(.011,.150)],n=26,tint=col('enamel',1.5));lathe(T,'steel',0,-.032,0,[(.1135,0),(.1150,.005),(.1135,.010)],n=26,tint=col('brass'))
    for i in range(3):
        S=X(ry=i*2*math.pi/3,parent=T);B=X(.13,0,0,rx=.19,parent=S);box(B,'steel',.035,0,0,.11,.004,.035,bev=.001,tint=col('steel',.7));n=6;p=[(.07+.43*k/n,.052+.018*math.sin(k/n*2.6)) for k in range(n+1)]
        for (x0,w0),(x1,w1) in zip(p[:-1],p[1:]):
            for sg in(1,-1):
                y=.0032*sg;q=[(x0,y,w0),(x1,y,w1),(x1,y,-w1),(x0,y,-w0)];q=q if sg>0 else q[::-1];quad(B,'plain',*q,uv=[(0,0)]*4,tint=col('ivory',1.),cut=9)
def curtains():
    """窗簾（local 座標在左牆）、門簾：UV 記布面位置，擺動在著色器裡做"""
    T=LEFT;n=40;m=14
    for c,sg in((WIN['x0']-.07,1),(WIN['x1']+.07,-1)):
        P=[];N=[];UV=[];I=[];hw=.150
        for j in range(m+1):
            v=j/m;g=1+.20*v
            for i in range(n+1):u=i/n;a=u*math.pi*2*5.5;P.append((c+sg*(-hw+2*hw*u)*g+.004*math.cos(a*1.3+v*3),2.272-1.44*v,.085+(.020+.012*v)*math.sin(a+.5*math.sin(v*4+c))));UV.append((u*2.6,v*2.6))
        P=np.array(P);Q=P.reshape(m+1,n+1,3);du=np.gradient(Q,axis=1);dv=np.gradient(Q,axis=0);N=np.cross(dv,du);N/=np.linalg.norm(N,axis=-1)[...,None];N*=np.sign(N[...,2].mean())
        for j in range(m):
            for i in range(n):k=j*(n+1)+i;I+=[k,k+n+1,k+1,k+1,k+n+1,k+n+2]
        add('curtain',T.p(P),T.n(N.reshape(-1,3)),UV,I,col('ivory',1.05),wear=np.repeat(np.linspace(0,1,m+1),n+1)[:,None]*0 if False else 0.)
    x0,x1=WAY['x0']+.035,WAY['x1']-.035;y0,y1=1.952,.86;q=ruv('noren');U0,V0=q[0];U1,V1=q[2]
    for k in(0,1):
        P=[];UV=[];I=[];nx,ny=14,14
        for j in range(ny+1):
            v=j/ny
            for i in range(nx+1):u=(k+(i/nx)*(.985 if k==0 else 1.)+(0 if k==0 else .015*(1-i/nx)))/2;P.append((x0+(x1-x0)*u,y0+(y1-y0)*v,.045+.010*math.sin(u*31+.6)*(.35+v)));UV.append((U0+(U1-U0)*u,V1+(V0-V1)*v))
        for j in range(ny):
            for i in range(nx):o=j*(nx+1)+i;I+=[o,o+nx+1,o+1,o+1,o+nx+1,o+nx+2]
        add('noren',LEFT.p(P),np.repeat([[1.,0,0]],len(P),0),UV,I,(1,1,1))
# ===== 建模
t0=time.time();shell();MAIN=lib.begin()
for f in(trims,window,door,way,stove,tvset,corners,tableware,fanbase):f()
SETM=arrays(lib.G);OPTM=small();lib.begin();fan();FANM=arrays(lib.G);lib.begin();curtains();CURM=arrays(lib.G)
FANP=np.array([-.40,2.555,.20]);print('零件三角形',sum(len(m['i'])//3 for m in SETM.values()),{k:len(m['i'])//3 for k,m in SETM.items()})
# ===== 光：Embree 光線追蹤＋輻射度
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
RHO=dict(terrazzo=.36,terra2=.10,rose=.055,oldwood=.075,leather=.035,rush=.32,tile=.46,brick=.14,atlas=.10,decor=.42,cloth=.22,steel=.35,mirror=.12,lace=.6,glow=.75,dark=.02,paper=.55);lum=np.array([.2126,.7152,.0722]);TR=[];RH=[]
def tr(p,i,mat,c=None,T=None):
    if mat in('pane','frost','lace','curtain','out'):return
    p=T.p(p) if T else p;q=p[i.reshape(-1,3)];r=RHO.get(mat,1.)*(np.clip(c[i.reshape(-1,3)[:,0],:3]@lum,0,1.) if c is not None else 1.)
    if c is not None and mat=='brick':r=r*(1-c[i.reshape(-1,3)[:,0]*1,3]*0)*(c[i.reshape(-1,3)[:,0],3]*.9+.1)
    TR.append(q);RH.append(np.broadcast_to(np.clip(r,.01,.86),len(q)).copy())
for k,g in SHELL.items():tr(np.vstack(g['p']),np.concatenate(g['i']),k,np.vstack(g['c']))
for q in(SETM,OPTM):   # 大幅山水（WIDE）會被魚拓木牌取代，不能在牆上留下影子
    for k,m in q.items():tr(m['p'],m['i'],k,m['c'])
for k,m in CURM.items():tr(m['p'],m['i'],k,m['c'])
def bx(x0,x1,y0,y1,z0,z1,r):
    c=np.array([[x,y,z] for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)],float);f=np.array([[0,1,3],[0,3,2],[4,6,7],[4,7,5],[0,4,5],[0,5,1],[2,3,7],[2,7,6],[0,2,6],[0,6,4],[1,5,7],[1,7,3]]);TR.append(c[f]);RH.append(np.full(12,r))
def glb(n,T,s=1.,skip=()):
    sc=trimesh.load(f'{FURN}/{n}.glb',process=False)
    for g in sc.geometry.values():
        m=getattr(g.visual.material,'name','')
        if m in skip or m in('lace','glow'):continue
        TR.append(T.p(np.asarray(g.vertices)*s)[np.asarray(g.faces)]);RH.append(np.full(len(g.faces),RHO.get(m,.25)))
NF=sum(len(t) for t in TR)
Q=math.pi/2;glb('sofa',X(-1.9,0,.25,ry=Q),.995);glb('shelf',X(-3.92,0,-.85,ry=Q),.98);glb('table',X(-.4,0,-.45),.94);glb('chest',X(3.70,0,-1.45,ry=-Q),.68);glb('lamp',X(0,2.89,-1.6));glb('walllamp',X(-2.85,2.05,-4.14));glb('walllamp',X(2.85,2.05,-4.14));glb('notes',X(-.36,.46,-.36,ry=.30),.76)
bx(-1.34,1.34,0,2.79,2.21,2.80,.14);bx(-1.02,1.02,0,.80,-4.17,-3.13,.07);bx(-.95,.95,1.62,1.68,-3.80,-3.50,.3);bx(-3.13,-2.37,0,.30,2.14,2.60,.16);bx(1.45,1.85,0,.10,2.23,2.57,.2);bx(-3.13,-2.31,.13,.19,2.56,2.68,.1);bx(-3.13,-2.31,1.22,1.28,2.56,2.68,.1)
bx(1.22,1.78,.36,.42,-.13,.43,.07);bx(1.62,1.70,.42,.80,.02,.40,.07);[bx(x-.02,x+.02,.02,.38,z-.02,z+.02,.07) for x in(1.28,1.72) for z in(-.06,.36)];bx(-4.02,-3.80,0,.27,1.00,1.22,.16);bx(-4.02,-3.82,.5,.95,1.0,1.2,.12);bx(1.96,2.16,0,.16,2.32,2.52,.16)
TR=np.vstack(TR);RH=np.concatenate(RH);v=TR.reshape(-1,3);vv,ff,ix=trimesh.remesh.subdivide_to_size(v,np.arange(len(v)).reshape(-1,3),.16,return_index=True);TR=vv[ff];RH=RH[ix];FREE=np.where(ix<NF)[0];CN=TR.mean(1);NN=np.cross(TR[:,1]-TR[:,0],TR[:,2]-TR[:,0]);NN/=np.linalg.norm(NN,axis=1)[:,None]+1e-12;print('追蹤用三角形',len(TR))
SC=rs.EmbreeScene();TriangleMesh(SC,TR.astype(np.float32));G6=6;SCF=rs.EmbreeScene();TriangleMesh(SCF,TR[FREE].astype(np.float32));IDX=np.arange(len(TR))
def occ(o,d,far):return SC.run(o.astype(np.float32),d.astype(np.float32),dists=far.astype(np.float32),query='OCCLUDED')!=-1
SUN=np.array([math.cos(.63)*math.cos(-.30),-math.sin(.63),math.cos(.63)*math.sin(-.30)])
def light(P,N,s,seed):
    """直接光：窗（天光、地面反光）、門上玻璃、吊燈、灶火、魚缸、壁燈；單位＝白色漫射面的亮度"""
    r=np.random.default_rng(seed);n=len(P);E=np.zeros((n,G6));o=P+N*.004
    def add_(g,q,nl,A,L):
        d=q-o;l=np.linalg.norm(d,axis=1);d/=l[:,None];c=(d*N).sum(1);cl=-(d*nl).sum(1) if nl is not None else np.ones(n);k=(c>1e-4)&(cl>1e-4)
        if k.any():i=np.where(k)[0];h=~occ(o[i],d[i],l[i]-.006);i=i[h];E[i,g]+=(L(d[i]) if callable(L) else L)*c[i]*cl[i]*A/(math.pi*l[i]**2)
    def rect(g,a,u,v,nl,L,nu,nv):
        A=np.linalg.norm(np.cross(u,v))/(nu*nv)
        for i in range(nu):
            for j in range(nv):add_(g,a+((i+r.uniform(size=n))/nu)[:,None]*u+((j+r.uniform(size=n))/nv)[:,None]*v,np.array(nl,float),A,L)
    sky=lambda d:.50+.62*sm(-.06,.16,d[:,1])
    rect(0,np.array([-W-.262,WIN['y0'],-WIN['x1']]),np.array([0,0,WIN['x1']-WIN['x0']]),np.array([0,WIN['y1']-WIN['y0'],0]),(1,0,0),sky,8*s,6*s)
    rect(0,np.array([-DOOR['x1']+.07,.97,ZF+.12]),np.array([DOOR['x1']-DOOR['x0']-.14,0,0]),np.array([0,1.45,0]),(0,0,-1),.42,3*s,5*s)
    def bulb(g,c,rad,I,m,cap=0.):
        L=(lambda d:I*(1-cap*sm(-.25,.55,-d[:,1]))) if cap else I                          # 燈罩的金屬蓋擋掉往上的光
        for i in range(m):q=r.normal(size=(n,3));q/=np.linalg.norm(q,axis=1)[:,None];add_(g,np.array(c)+q*rad,None,math.pi/m,L)
    bulb(2,(0,2.138,-1.6),.155,.62,10*s,cap=.62);[bulb(5,(x,2.14,-4.04),.075,.40,5*s) for x in(-2.85,2.85)]
    for i in range(12*s):q=np.stack([r.uniform(3.86,4.10,n),.12+.42*r.uniform(size=n)**1.4,r.uniform(.16,.84,n)],1);add_(3,q,None,math.pi/(12*s),.62)
    rect(4,np.array([-1.,.84,-3.125]),np.array([2.,0,0]),np.array([0,.68,0]),(0,0,1),.62,6*s,3*s);rect(4,np.array([-1.,1.53,-4.1]),np.array([2.,0,0]),np.array([0,0,.95]),(0,1,0),.75,5*s,2*s);[rect(4,np.array([x,.84,-4.1]),np.array([0,0,.95]),np.array([0,.68,0]),(sg,0,0),.42,2*s,2*s) for x,sg in((1.02,1),(-1.02,-1))]
    return E
def sunlit(P,N):
    """陽光有沒有從窗子照進來"""
    c=-(N@SUN);d=np.repeat(-SUN[None],len(P),0);t=(P[:,0]+W)/SUN[0];q=P-SUN*t[:,None];k=(c>0)&(q[:,1]>WIN['y0']+.05)&(q[:,1]<WIN['y1']-.05)&(q[:,2]>-WIN['x1']+.05)&(q[:,2]<-WIN['x0']-.05);i=np.where(k)[0];E=np.zeros(len(P))
    if len(i):h=~occ((P+N*.004)[i],d[i],t[i]+.25);E[i[h]]=c[i[h]]
    return E
def hemi(N,k,K,r):
    n=len(N);u=(k+r[0])/K%1.;ph=(k*.6180339887+r[1])*2*math.pi;q=np.sqrt(u);a=np.where(np.abs(N[:,1:2])<.95,np.array([[0,1.,0]]),np.array([[1.,0,0]]));tx=np.cross(a,N);tx/=np.linalg.norm(tx,axis=1)[:,None];tz=np.cross(tx,N);return tx*(q*np.cos(ph))[:,None]+N*np.sqrt(1-u)[:,None]+tz*(q*np.sin(ph))[:,None]
def first(o,d):h=SC.run(o.astype(np.float32),d.astype(np.float32),query='INTERSECT');return np.where(h<0,h,IDX[np.clip(h,0,None)])
# 兩面都算（薄板、櫃子背面）：每個三角形取朝房間那面
SID=np.ones(len(CN));tq=time.time();E0=light(CN,NN,1,1);Eb=light(CN,-NN,1,2);E0[:,1]=sunlit(CN,NN);Eb[:,1]=sunlit(CN,-NN);KB=24 if QUICK else 80;n=len(CN)
def bounce(N,seed):
    r=np.random.default_rng(seed).uniform(size=(2,len(CN)));o=CN+N*.004;return [(lambda d:(lambda h:(h,(NN[np.clip(h,0,None)]*d).sum(1)<0))(first(o,d)))(hemi(N,k,KB,r)) for k in range(KB)]
HF,HBk=bounce(NN,3),bounce(-NN,4);A,B=E0.copy(),Eb.copy()
def gather(H_,A,B):
    s=np.zeros((n,G6))
    for h,f in H_:q=np.where(f[:,None],A[h],B[h])*RH[h][:,None];q[h<0]=0;s+=q
    return s/KB
for it in range(6):A2=E0+gather(HF,A,B);B2=Eb+gather(HBk,A,B);A,B=A2,B2
SL=[(np.where(e[:,1]>0)[0],nn_) for e,nn_ in((E0,NN),(Eb,-NN))];AR=np.linalg.norm(np.cross(TR[:,1]-TR[:,0],TR[:,2]-TR[:,0]),axis=1)/2;SI=np.concatenate([i for i,_ in SL]);SN=np.concatenate([n_[i] for i,n_ in SL]);SW=np.concatenate([E0[SL[0][0],1],Eb[SL[1][0],1]])*RH[SI]*AR[SI];SCDF=np.cumsum(SW)/max(SW.sum(),1e-9);A[:,1]-=E0[:,1];B[:,1]-=Eb[:,1];A=np.minimum(A,1.6);B=np.minimum(B,1.6)
def sunpatch(P,N,m,seed):
    r=np.random.default_rng(seed);E=np.zeros(len(P));o=P+N*.004
    for k in range(m):
        t=np.searchsorted(SCDF,(k+r.uniform(size=len(P)))/m).clip(0,len(SI)-1);u=r.uniform(size=(len(P),2));f=u.sum(1)>1;u[f]=1-u[f];T_=TR[SI[t]];q=T_[:,0]+(T_[:,1]-T_[:,0])*u[:,:1]+(T_[:,2]-T_[:,0])*u[:,1:];d=q-o;l=np.linalg.norm(d,axis=1);d/=l[:,None]+1e-9;c=(d*N).sum(1);cl=-(d*SN[t]).sum(1);k_=np.where((c>1e-4)&(cl>1e-4))[0]
        if len(k_):v=~occ((o+d*.0)[k_],d[k_],l[k_]-.01);k_=k_[v];E[k_]+=c[k_]*cl[k_]/(math.pi*np.maximum(l[k_],.12)**2)
    return E*SW.sum()/m
A=A.astype(np.float32);B=B.astype(np.float32);print('輻射度 %.0f 秒'%(time.time()-tq),'平均',A.mean(0).round(4))
def bake(args):
    P,N,K,s,seed,sun=args;r=np.random.default_rng(seed).uniform(size=(2,len(P)));o=P+N*.004;I=np.zeros((len(P),G6),np.float32);ok=np.zeros(len(P))
    for k in range(K):
        d=hemi(N,k,K,r);h=first(o,d);f=(NN[np.clip(h,0,None)]*d).sum(1)<0;q=np.where(f[:,None],A[h],B[h])*RH[h][:,None];q[h<0]=0;I+=q
    D=light(P,N,s,seed+9);D[:,1]+=sunpatch(P,N,24*s,seed+5);return D.astype(np.float32),I/K
import multiprocessing as mp
def run(P,N,K,s,seed,ch=60000):
    J=[(P[i:i+ch],N[i:i+ch],K,s,seed+i,0) for i in range(0,len(P),ch)]
    with mp.get_context('fork').Pool(2) as p:R=p.map(bake,J,chunksize=1)
    return np.vstack([a for a,_ in R]),np.vstack([b for _,b in R])
def depth(P,N,k=12):
    """點是不是埋在別的東西裡：幾乎每個方向一出去就撞到"""
    r=np.random.default_rng(1).uniform(size=(2,len(P)));o=P+N*.004;c=np.zeros(len(P))
    for i in range(k):d=SC.run(o.astype(np.float32),hemi(N,i,k,r).astype(np.float32),query='DISTANCE');c+=(np.where(np.isfinite(d),d,9)>.03)
    return c/k
enc=lambda x:np.log2(np.clip(x,0,8)/.004+1)/math.log2(2001);NAMES=('sky','sun','lamp','fire','tank','wall')
# ----- 光照貼圖
tq=time.time();img=np.zeros((LMH,LMW,G6),np.float32);val=np.zeros((LMH,LMW),bool)
for c,(x,y,w,h) in CH.items():
    q=2 if QUICK else 1;w2,h2=w//q,h//q;U,V=np.meshgrid((np.arange(w2)+.5)/w2,(np.arange(h2)+.5)/h2);P,N=P_of(c,U.ravel(),V.ravel());N=np.repeat(np.array([N],float),len(P),0);P=P+N*(.010 if c=='floor' else .002);D,I=run(P,N,32 if QUICK else 128,1,17);D=D.reshape(h2,w2,G6);I=I.reshape(h2,w2,G6);ok=(depth(P,N)>.25).reshape(h2,w2)
    s=.8 if QUICK else 1.;k=gaussian_filter(ok.astype(np.float32),s*2.6)+1e-4;I=np.stack([gaussian_filter(I[...,g]*ok,s*2.6)/k for g in range(G6)],-1);k=gaussian_filter(ok.astype(np.float32),s*.75)+1e-4;D=np.stack([gaussian_filter(D[...,g]*ok,s*.75)/k for g in range(G6)],-1);T_=D+I
    if (~ok).any():i=distance_transform_edt(~ok,return_distances=False,return_indices=True);T_=T_[i[0],i[1]]
    T_=np.repeat(np.repeat(T_,q,0),q,1);T_=np.pad(T_,((0,h-T_.shape[0]),(0,w-T_.shape[1]),(0,0)),'edge');E=np.pad(T_,((1,1),(1,1),(0,0)),'edge');img[y-1:y+h+1,x-1:x+w+1]=E;print('  %s %d×%d %.0f 秒 平均 %s'%(c,w,h,time.time()-tq,T_.mean((0,1)).round(4)),flush=True)
os.makedirs(OUT,exist_ok=True)
for g,k in enumerate(NAMES):Image.fromarray((enc(img[...,g])*255+np.random.default_rng(g).uniform(0,1,img.shape[:2])*.999).clip(0,255).astype(np.uint8)).save(f'{OUT}/lm_{k}.webp',quality=88 if g in(0,2) else 80,method=6)
np.save('/tmp/house_lm.npy',img)
# ----- 頂點
def vb(M,T=None,K=None):
    for k in list(M):
        if k not in('pane','frost','lace','out','dark','noren','curtain'):M[k]=refine(M[k],.11)
    for k,m in M.items():
        P=m['p'] if T is None else T.p(m['p']);N=m['n'] if T is None else T.n(m['n']);D,I=run(P,N,K or(64 if QUICK else 256),1 if QUICK else 2,33);E=D+I;ok=depth(P,N)>.2
        if (~ok).any() and ok.any():t=cKDTree(np.hstack([P[ok],N[ok]*.10]));E[~ok]=E[ok][t.query(np.hstack([P[~ok],N[~ok]*.10]))[1]]
        e=(enc(E)*255).round().clip(0,255).astype(np.uint8);m['L0'],m['L1']=e[:,:3],e[:,3:]
vb(SETM);vb(OPTM);vb(WIDE);vb(FANM,X(*FANP));vb(CURM);print('頂點 %.0f 秒'%(time.time()-tq))
# ----- 房間裡的光探針（給會換的家具用）：六個方向 × 六組光
gx=np.linspace(-4.25,4.25,14);gy=np.array([.10,.45,.90,1.45,2.05,2.70]);gz=np.linspace(-4.05,2.65,12);PX,PY,PZ=np.meshgrid(gx,gy,gz,indexing='ij');PP=np.stack([PX,PY,PZ],-1).reshape(-1,3);AX=np.array([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],float);KEEP=(SC,IDX);SC,IDX=SCF,FREE;R=np.zeros((len(PP),6,G6));free=np.zeros(len(PP))
for a in range(6):N=np.repeat(AX[a:a+1],len(PP),0);D,I=run(PP,N,64 if QUICK else 256,2,77+a);R[:,a]=D+I;d=SC.run(PP.astype(np.float32),N.astype(np.float32),query='DISTANCE');free+=np.where(np.isfinite(d),d,9)>.13
bad=free<4;SC,IDX=KEEP;t=cKDTree(PP[~bad]*[1,1.6,1]);R[bad]=R[~bad][t.query(PP[bad]*[1,1.6,1],k=3)[1]].mean(1);e=(enc(R)*255).round().clip(0,255).astype(np.uint8);print('探針',len(PP),'埋在家具裡',int(bad.sum()))
# ----- 老化圖：水漬、煙燻、手垢（和光照貼圖同一張版面，半解析度）
def age():
    a=np.zeros((LMH,LMW),np.float32);r=np.random.default_rng(12)
    def nz(w,h,s):q=gaussian_filter(r.normal(size=(h,w)),s);return q/(q.std()+1e-9)
    for c,(x,y,w,h) in CH.items():
        U,V=np.meshgrid((np.arange(w)+.5)/w,(np.arange(h)+.5)/h);p,_=P_of(c,U,V);n1=nz(w,h,14);n2=nz(w,h,4);o=.05*n1+.03*n2
        if c in('back','front','left','right'):
            yy=p[...,1];s=p[...,0] if c in('back','front') else p[...,2];edge=np.minimum(s-s.min(),s.max()-s);drip=nz(w,h,(26,1.6));o=o-.30*np.exp(-(H-yy)/.10)*(1+.5*n2)-.16*np.exp(-edge/.09)-.26*np.exp(-yy/.10)*(1+.4*n2)-.10*np.clip(drip-1.2,0,2)*sm(H-1.3,H-.1,yy)-.05*np.clip(1.0-yy,0,1)*(1+n1)
            for _ in range(3):                                                       # 滲水的黃漬：外圈比裡面深
                cx,cy,R_=r.uniform(s.min(),s.max()),r.choice([r.uniform(2.35,2.85),r.uniform(1.2,1.5)]),r.uniform(.18,.46);d=np.hypot(s-cx,(yy-cy)*1.25)/R_+.16*n1+.05*n2;o-=.16*sm(1.05,.75,d)+.20*np.exp(-((d-.95)/.07)**2)
            if c=='left':o-=.34*np.exp(-np.hypot(s+.0-(-WIN['x0']+.02),0*s)/.05)*0;o-=.20*sm(WIN['y0']-.55,WIN['y0'],yy)*(yy<WIN['y0'])*np.exp(-np.abs(np.abs(s-.5)-.86)/.09)*(1+.6*n2)            # 窗台兩角流下來的水痕
            if c=='right':o-=.55*np.exp(-np.maximum(np.abs(s-.5)-.62,0)/.24)*sm(1.1,1.5,yy)*np.exp(-np.clip(yy-1.5,0,9)/.75)*(1+.25*n1)
            if c=='left':o-=.22*np.exp(-np.hypot(s-2.52,(yy-1.25))/.11)
        elif c=='ceil':
            o=o*1.2
            for cx,cz,R_ in((-3.2,-3.1,.75),(2.9,1.6,.55),(3.7,.5,.60),(-1.2,1.9,.35)):d=np.hypot(p[...,0]-cx,p[...,2]-cz)/R_+.20*n1+.06*n2;o-=.18*sm(1.05,.7,d)+.26*np.exp(-((d-.95)/.06)**2)
            o-=.22*np.exp(-np.hypot(p[...,0],p[...,2]+1.6)/.35)
            cr=np.abs(nz(w,h,24)+.4*nz(w,h,7));o-=.30*np.exp(-cr/.018)*sm(.3,1.2,nz(w,h,40))
        elif c=='floor':
            walk=np.exp(-((p[...,0]-.6)/1.1)**2)*np.exp(-((p[...,2]-.6)/1.9)**2);o=o*.8+.10*walk-.20*np.exp(-np.minimum(np.minimum(p[...,0]+W,W-p[...,0]),np.minimum(p[...,2]-ZB,ZF-p[...,2]))/.12);o-=.30*np.exp(-np.hypot(np.maximum(3.55-p[...,0],0)*1.0,np.maximum(np.abs(p[...,2]-.5)-.5,0))/.22)*(1+.4*n2)
        else:o=o*1.2-.10*np.exp(-np.minimum(np.minimum(U,1-U)*2.36,np.minimum(V,1-V)*2.1)/.05)
        E=np.pad(o,1,'edge');a[y-1:y+h+1,x-1:x+w+1]=E
    im=Image.fromarray(((a*.5+.62).clip(0,1)*255).astype(np.uint8));im.save(f'{OUT}/age.webp',quality=82,method=6);print('age',os.path.getsize(f'{OUT}/age.webp')//1024,'KB')
age()
# ----- 窗的影子：沿著平均的陽光方向，窗面上哪裡透得過去（窗櫺、鐵花、窗簾）
def pane(w=512,h=364,ss=4):
    E=rs.EmbreeScene();V_=[m['p'][m['i'].reshape(-1,3)] for k,m in SETM.items() if k in('paint','tin','steel')]+[m['p'][m['i'].reshape(-1,3)] for k,m in CURM.items() if k=='curtain'];TriangleMesh(E,np.vstack(V_).astype(np.float32));u,v=np.meshgrid((np.arange(w*ss)+.5)/(w*ss),(np.arange(h*ss)+.5)/(h*ss));P=np.stack([np.full(u.size,-W),WIN['y1']-v.ravel()*(WIN['y1']-WIN['y0']),1.36-u.ravel()*1.72],1);d=np.array([math.cos(.60),-math.sin(.60),0.]);o=P+d*.30;hit=E.run(o.astype(np.float32),np.repeat(-d[None],len(o),0).astype(np.float32),query='OCCLUDED')!=-1
    a=1-hit.reshape(h,ss,w,ss).mean((1,3));fr=(v[::ss,::ss]>.66);a=a*np.where(fr,.55,.92);Image.fromarray((a*255).astype(np.uint8)).resize((512,512),Image.LANCZOS).save(f'{OUT}/pane.webp',quality=82,method=6);print('pane',a.mean().round(3))
pane()
PR=[]
for k,g in SHELL.items():PR.append((k,dict(name='shell_'+k,p=np.vstack(g['p']),n=np.vstack(g['n']),uv=np.vstack(g['uv']),uv2=np.vstack(g['uv2']),c=np.vstack(g['c']),i=np.concatenate(g['i']))))
for k,m in SETM.items():PR.append((k,dict(m,name='set_'+k)))
for k,m in OPTM.items():PR.append((k,dict(m,name='opt_'+k)))
for k,m in WIDE.items():PR.append((k,dict(m,name='wide_'+k)))
for k,m in FANM.items():PR.append((k,dict(m,name='fan_'+k)))
for k,m in CURM.items():PR.append((k,dict(m,name='cloth_'+k)))
kb=write('/tmp/house_raw.glb',PR);json.dump(dict(names=NAMES,k=[.004,round(math.log2(2001),5)],fan=[round(float(v),3) for v in FANP],lm=[LMW,LMH],probe=dict(x=[round(float(v),3) for v in gx],y=gy.tolist(),z=[round(float(v),3) for v in gz],d=base64.b64encode(e.tobytes()).decode())),open(f'{OUT}/house.json','w'),separators=(',',':'));print('完成 %.0f 秒'%(time.time()-t0),kb,'KB',[ (f,os.path.getsize(f'{OUT}/{f}')//1024) for f in sorted(os.listdir(OUT)) if os.path.isfile(f'{OUT}/{f}')])

# 由 build.py 執行：村子裡每一棟的配置。座標是世界公尺；房子的 local +z 是正面
rad=math.radians
SOLIDS=[];DECKS=[];SPOTS=[];SMOKE=[]
def solid(T,cx,cz,hx,hz,top=9.):
    c=T.p([[cx,0,cz]])[0];SOLIDS.append([round(float(c[0]),2),round(float(c[2]),2),round(hx,2),round(hz,2),round(math.atan2(T.R[0,2],T.R[2,2]),3)])
def deck(T,cx,cz,hx,hz,y):
    c=T.p([[cx,y,cz]])[0];DECKS.append([round(float(c[0]),2),round(float(c[2]),2),round(hx,2),round(hz,2),round(math.atan2(T.R[0,2],T.R[2,2]),3),round(float(c[1]),3)])
def spot(T,id,x,z,r=1.7):
    c=T.p([[x,0,z]])[0];SPOTS.append([id,round(float(c[0]),2),round(float(c[2]),2),r])
def planks(T,x0,x1,z0,z1,y,n,mat='deck',along='x'):
    for i in range(n):
        if along=='x':d=(z1-z0)/n;box(T,mat,(x0+x1)/2,y-.02,z0+d*(i+.5),x1-x0,.04,d-.012,bev=.005,grain=0)
        else:d=(x1-x0)/n;box(T,mat,x0+d*(i+.5),y-.02,(z0+z1)/2,d-.012,.04,z1-z0,bev=.005,grain=2)

# ===== 釣具舖「湖月釣具」=====
def shop():
    T=X(-9.8,1.55,19.4,ry=rad(101));W,D,F,H=7.2,5.0,.36,3.1;tan=math.tan(rad(33))
    box(T,'stone',0,F/2-.3,0,W+.08,F+.6,D+.08,bev=.02,cut=.6)
    fr=X(0,F,D/2,parent=T);dw=(-2.5,-1.5,0,2.12);ww=(-.62,2.92,.80,2.22);wall(fr,'siding',W,H,[dw,ww],depth=.10)
    door(X(0,F,D/2-.04,parent=T),-2.0,0,1.0,2.12,tint=.85)
    # 大展示窗：看得到裡面的層架和釣具
    iz=D/2-1.25;In=X(0,F,0,parent=T)
    quad(In,'boards',(-.9,0,iz),(3.2,0,iz),(3.2,2.8,iz),(-.9,2.8,iz),tint=1.25);quad(In,'boards',(-.9,0,D/2),(-.9,0,iz),(-.9,2.8,iz),(-.9,2.8,D/2),tint=1.1);quad(In,'boards',(3.2,0,iz),(3.2,0,D/2),(3.2,2.8,D/2),(3.2,2.8,iz),tint=1.1)
    quad(In,'deck',(-.9,.78,D/2-.02),(3.2,.78,D/2-.02),(3.2,.78,iz),(-.9,.78,iz),tint=.95);quad(In,'boards',(-.9,2.6,iz),(3.2,2.6,iz),(3.2,2.6,D/2),(-.9,2.6,D/2),tint=.7)
    for r,y in enumerate((1.22,1.66,2.08)):
        box(In,'cedar',1.15,y,iz+.17,3.9,.035,.32,tint=.8,grain=0)
        x=-.72
        while x<2.95:
            k=rng.random();c=[(.62,.16,.10),(.12,.30,.42),(.80,.62,.22),(.16,.36,.22),(.74,.70,.60),(.30,.18,.12)][rng.integers(6)]
            if k<.45:w=rng.uniform(.13,.24);h=rng.uniform(.10,.24);box(In,'plain',x+w/2,y+.018+h/2,iz+.17,w,h,.2,tint=c,bev=.006);x+=w+.03
            elif k<.75:cyl(In,'plain',x+.07,y+.018+.09,iz+.17,.055,.18,n=10,tint=c);x+=.16
            else:
                cyl(In,'plain',x+.09,y+.018+.085,iz+.18,.085,.05,n=14,axis='z',tint=(.55,.52,.46));cyl(In,'plain',x+.09,y+.018+.085,iz+.22,.045,.05,n=12,axis='z',tint=(.75,.50,.15));x+=.22
    for i,(x,c) in enumerate(((-.3,(.75,.15,.10)),(.25,(.15,.35,.45)),(.75,(.85,.75,.5)),(1.5,(.2,.4,.25)),(2.1,(.8,.45,.15)),(2.6,(.7,.68,.62)))):
        box(In,'plain',x,.78+.06,D/2-.32,.34,.12,.24,tint=c,bev=.008)
        for q in range(4):ball(In,'plain',x-.11+q*.073,.78+.135,D/2-.32,.024,sy=1.6,tint=[(.9,.2,.1),(.95,.9,.85),(.2,.5,.3),(.95,.7,.15)][(i+q)%4],n=8)
    quad(fr,'pane',(ww[0],ww[2],-.06),(ww[1],ww[2],-.06),(ww[1],ww[3],-.06),(ww[0],ww[3],-.06),uv=rect(0,0,1,1),cut=9)
    for i in range(5):box(fr,'beam',ww[0]+(ww[1]-ww[0])*i/4,(ww[2]+ww[3])/2,-.03,.05,ww[3]-ww[2],.06,tint=.55)
    for y in(ww[2],ww[3],1.86):box(fr,'beam',1.15,y,-.03,ww[1]-ww[0]+.06,.05,.06,tint=.55)
    f=.09;box(fr,'beam',1.15,ww[3]+.07,.03,ww[1]-ww[0]+.3,.12,.07,tint=.62);box(fr,'beam',1.15,ww[2]-.05,.09,ww[1]-ww[0]+.3,.06,.24,tint=.7)
    for x in(ww[0]-.06,ww[1]+.06):box(fr,'beam',x,1.5,.025,.10,1.5,.06,tint=.6)
    lamp(In,.4,2.35,iz+.55,power=1.15,rad=5);lamp(In,2.2,2.35,iz+.55,power=1.15,rad=5);lamp(T,1.2,F+1.7,D/2+.5,power=.9,rad=7)
    # 側面與背面
    for sx in(-1,1):
        S=X(sx*W/2,F,0,ry=sx*math.pi/2,parent=T);wall(S,'siding',D,H,[(-.55,.55,1.0,2.05)]);window(S,0,1.525,1.1,1.05,shut='green',warm=.9);gable(S,'siding',D,H,D/2*tan);box(S,'beam',0,H+.02,.02,D+.1,.12,.05,tint=.65)
        box(S,'beam',0,H+D/2*tan*.42,.02,.5,.42,.04,tint=.5);quad(S,'glass',(-.19,H+.52,.045),(.19,H+.52,.045),(.19,H+.82,.045),(-.19,H+.82,.045),uv=rect(0,0,1,1),cut=9)
    wall(X(0,F,-D/2,ry=math.pi,parent=T),'siding',W,H)
    for sx in(-1,1):
        for sz in(-1,1):box(T,'beam',sx*(W/2),F+H/2,sz*(D/2),.17,H,.17,tint=.72)
    ry_=F+H+D/2*tan+.08;run=D/2+.62
    for a in(0,math.pi):slope(X(0,ry_,0,ry=a,parent=T),'shake',W+1.1,run,run*tan,17,tint=.92)
    ridge(X(0,ry_+.02,0,parent=T),'shake',W+1.1)
    for i in range(12):x=-W/2+.05+i*(W-.1)/11;beamto(T,'beam',(x,F+H-.02,D/2-.05),(x,ry_-run*tan+.0,run-.06),.07,.10,tint=.6)
    # 門廊
    pz=D/2+1.95;planks(T,-W/2,W/2,D/2,pz,F,11);box(T,'beam',0,F-.12,pz-.02,W,.16,.05,tint=.6);deck(T,0,D/2+.98,W/2,1.0,F)
    for x in(-3.45,-1.12,1.2,3.45):
        box(T,'beam',x,F/2-.2,pz-.16,.16,F+.4,.16,tint=.6);box(T,'beam',x,F+1.13,pz-.16,.13,2.26,.13,tint=.85)
        for s_ in(-1,1):
            if abs(x+s_*.5)<3.5:beamto(T,'beam',(x,F+1.78,pz-.16),(x+s_*.42,F+2.22,pz-.16),.06,.07,tint=.8)
    box(T,'beam',0,F+2.30,pz-.16,W+.3,.15,.12,tint=.8)
    ps=X(0,F+2.80,D/2,parent=T);slope(ps,'shake',W+.7,2.25,.47,8,tint=.98)
    for i in range(10):x=-W/2+.1+i*(W-.2)/9;beamto(T,'beam',(x,F+2.70,D/2),(x,F+2.70-.45,D/2+2.18),.055,.09,tint=.6)
    rail(T,(-1.05,F,pz-.16),(1.13,F,pz-.16));rail(T,(1.27,F,pz-.16),(3.38,F,pz-.16));rail(T,(3.45,F,pz-.24),(3.45,F,D/2+.08));rail(T,(-3.45,F,pz-.24),(-3.45,F,D/2+.08))
    steps(T,-2.28,pz,1.9,2,F/2,.30);solid(T,0,0,W/2+.05,D/2+.05);solid(T,1.2,pz-.16,2.35,.09);solid(T,3.45,D/2+1,.08,1.);solid(T,-3.45,D/2+1,.08,1.)
    sign(T,'shop',.95,F+2.86,pz+.14,3.5,.86);
    for sx in(-1,1):beamto(T,'beam',(.95+sx*1.3,F+2.40,pz-.1),(.95+sx*1.3,F+3.15,pz+.10),.06,.06,tint=.6)
    lantern(T,-1.12,F+1.94,pz-.02,1.0);lantern(T,3.1,F+1.94,pz-.02,1.0);lantern(T,-2.95,F+1.95,D/2+.28,.85,power=.8,chain=0);box(T,'beam',-2.95,F+2.08,D/2+.14,.03,.03,.30,tint=.4)
    # 牆上掛一串舊浮球、竿架上靠著幾支竿
    for i in range(9):
        x=-1.28+.28*math.sin(i*2.3)*.5;y=F+2.05-i*.155;ball(T,'plain',x,y,D/2+.11,.072+.014*math.sin(i*3.1),tint=[(.72,.16,.08),(.86,.80,.68),(.10,.30,.36),(.80,.48,.10)][i%4],n=10)
    rope(T,(-1.2,F+2.2,D/2+.10),(-1.2,F+.6,D/2+.10),0,r=.010)
    box(T,'cedar',3.0,F+.86,D/2+.16,.9,.05,.16,tint=.7,grain=0);box(T,'cedar',3.0,F+.10,D/2+.2,.9,.05,.22,tint=.7,grain=0)
    for i in range(5):
        x=2.66+i*.17;c=[(.10,.12,.14),(.40,.12,.08),(.12,.22,.30),(.52,.40,.20),(.12,.26,.14)][i];a=np.array([x,F+.13,D/2+.24]);b=np.array([x+.02*i-.04,F+2.38,D/2+.07]);m=a+(b-a)*.16
        S=X(*((a+b)/2),rx=math.atan2(b[2]-a[2],b[1]-a[1]),parent=T);L=np.linalg.norm(b-a);cyl(S,'plain',0,.15,0,.0075,L-.3,n=6,r2=.003,tint=c);cyl(S,'plain',0,-L/2+.17,0,.014,.34,n=8,tint=(.60,.45,.28));cyl(S,'plain',0,-L/2+.42,.045,.034,.045,n=10,axis='z',tint=(.18,.18,.2))
    spot(T,'shop',-2.1,D/2+.95,1.6)

# ===== 漁人小屋（玩家的家）=====
def home():
    T=X(1.4,2.30,35.2,ry=rad(180));W,D,F,H=6.8,6.6,.62,2.7;tan=math.tan(rad(45))
    box(T,'stone',0,F/2-.35,0,W+.18,F+.7,D+.18,bev=.03,cut=.55)
    fr=X(0,F,D/2,parent=T);dh=(-1.55,-.55,0,2.1);wh=(.75,2.35,.85,2.0);wall(fr,'boards',W,H,[dh,wh],tint=1.18);gable(fr,'boards',W,H,W/2*tan,tint=1.12);door(X(0,F,D/2-.04,parent=T),-1.05,0,1.0,2.1,mat='cedar',tint=np.array([.42,.66,.50]));window(fr,1.55,1.425,1.6,1.15,cols=3,shut='green');box(fr,'beam',0,H+.02,.03,W+.1,.15,.07,tint=.62)
    window(fr,0,H+1.25,1.0,.95,sill=True,shut='green')
    for sx in(-1,1):beamto(fr,'beam',(sx*W/2,H+.05,.035),(0,H+W/2*tan-.05,.035),.05,.14,tint=.6)
    for sx in(-1,1):
        S=X(sx*W/2,F,0,ry=sx*math.pi/2,parent=T);wall(S,'boards',D,H,[(-1.9,-.8,.95,2.0),(.8,1.9,.95,2.0)],tint=1.15)
        for x in(-1.35,1.35):window(S,x,1.475,1.1,1.05,shut='green',warm=.8)
    bk=X(0,F,-D/2,ry=math.pi,parent=T);wall(bk,'boards',W,H,tint=1.1);gable(bk,'boards',W,H,W/2*tan,tint=1.1)
    for sx in(-1,1):
        for sz in(-1,1):box(T,'beam',sx*W/2,F+H/2,sz*D/2,.18,H,.18,tint=.66)
    ry_=F+H+W/2*tan+.10;run=W/2+.55
    for a in(math.pi/2,-math.pi/2):slope(X(0,ry_,0,ry=a,parent=T),'redshake',D+1.1,run,run*tan,20,tint=.9)
    ridge(X(0,ry_+.02,0,ry=math.pi/2,parent=T),'redshake',D+1.1,w=.2)
    for i in range(9):
        z=-D/2+.1+i*(D-.2)/8
        for sx in(-1,1):beamto(T,'beam',(sx*(W/2-.02),F+H-.02,z),(sx*(run-.05),ry_-run*tan+.02,z),.07,.10,tint=.58)
    # 粗石煙囪
    cx=-(W/2+.42);top=ry_+.55;box(T,'stone',cx,1.3-.3,-.6,1.0,3.2,1.5,bev=.03,cut=.5);box(T,'stone',cx+.02,(top+2.4)/2,-.6,.78,top-2.4,.95,bev=.03,cut=.5);box(T,'stone',cx+.02,top+.02,-.6,.98,.16,1.15,bev=.03);cyl(T,'plain',cx+.02,top+.24,-.75,.13,.30,n=12,tint=(.35,.17,.11));cyl(T,'plain',cx+.02,top+.22,-.42,.13,.26,n=12,tint=(.33,.17,.12))
    SMOKE.append([*(round(float(v),2) for v in T.p([[cx+.02,top+.45,-.6]])[0]),1.])
    # 門前石階與小雨遮
    for i in range(3):box(T,'stone',-1.05,F*(3-i)/3-.12-.05,D/2+.32*(i+.55),1.9+.12*i,.24,.42,bev=.03,cut=.6,grain=0)
    deck(T,-1.05,D/2+.35,.95,.45,F*.86)
    slope(X(-1.05,F+2.72,D/2,parent=T),'redshake',1.9,.95,.42,4,tint=.95)
    for sx in(-1,1):beamto(T,'beam',(-1.05+sx*.72,F+1.75,D/2+.04),(-1.05+sx*.72,F+2.36,D/2+.72),.07,.08,tint=.75);box(T,'beam',-1.05+sx*.72,F+2.40,D/2+.42,.07,.08,.84,tint=.75)
    lantern(T,-2.05,F+1.86,D/2+.30,.95,power=.9,chain=0);box(T,'beam',-2.05,F+2.02,D/2+.15,.03,.03,.32,tint=.4);sign(T,'home',-.02,F+1.55,D/2+.02,.62,.20,frame=True)
    # 窗下花槽
    box(T,'cedar',1.55,F+.62,D/2+.20,1.7,.22,.26,tint=.7,grain=0);solid(T,0,0,W/2+.1,D/2+.1);solid(T,cx,-.6,.55,.8);spot(T,'home',-1.05,D/2+1.35,1.7)
    # 柴堆
    for r in range(5):
        for i in range(9-r%2):
            y=.09+r*.155;z=-2.4+i*.17+(r%2)*.085;R=.075+rng.uniform(-.008,.01);cyl(T,'beam',W/2+.55,y,z,R,.62,n=9,axis='x',tint=.95+rng.uniform(-.2,.1),cap=False)
            for s_ in(-1,1):
                S=X(W/2+.55+s_*.31,y,z,rz=-s_*math.pi/2,parent=T);a=np.linspace(0,2*math.pi,10);add('cedar',S.p([(0,0,0)]+[(math.cos(q)*R,0,math.sin(q)*R) for q in a[:-1]]),S.n(np.repeat([[0,1,0]],10,0)),[(.5,.5)]+[(.5+math.cos(q)*.08,.5+math.sin(q)*.08) for q in a[:-1]],sum([[0,1+(k+1)%9,1+k] for k in range(9)],[]),np.array([1.15]*3))
    for z in(-2.55,-.98):box(T,'beam',W/2+.55,.45,z,.5,1.0,.07,tint=.7)
    solid(T,W/2+.55,-1.75,.4,.9)

# ===== 湖畔食堂 =====
def eatery():
    T=X(11.2,1.55,18.4,ry=rad(-103));W,D,F,H=6.8,4.4,.16,2.75;tan=math.tan(rad(34))
    box(T,'stone',0,F/2-.3,0,W+.5,F+.6,D+.5,bev=.03,cut=.6)
    planks(T,-W/2-.1,W/2+.1,-D/2-.1,D/2+.1,F+.03,20,along='z')
    for x in(-W/2,-W/6,W/6,W/2):
        box(T,'beam',x,F+H/2,D/2,.15,H,.15,tint=.8)
        for s_ in(-1,1):
            if abs(x+s_*.4)<=W/2:beamto(T,'beam',(x,F+H-.55,D/2),(x+s_*.45,F+H-.06,D/2),.06,.07,tint=.75)
    for sx in(-1,1):box(T,'beam',sx*W/2,F+H/2,-D/2,.15,H,.15,tint=.75)
    bk=X(0,F,-D/2,ry=math.pi,parent=T);wall(bk,'boards',W,H,tint=1.1);wall(X(0,F,-D/2+.06,parent=T),'boards',W,H,tint=1.35)
    for sx in(-1,1):
        S=X(sx*W/2,F,0,ry=sx*math.pi/2,parent=T);wall(S,'boards',D,1.15,tint=1.15);gable(S,'boards',D,H,D/2*tan,tint=1.1);box(S,'beam',0,1.17,.0,D,.08,.14,tint=.8);box(S,'beam',0,H,.02,D+.1,.14,.08,tint=.7)
        Si=X(sx*(W/2-.05),F,0,ry=-sx*math.pi/2,parent=T);wall(Si,'boards',D,1.15,tint=1.2)
    box(T,'beam',0,F+H,D/2,W+.5,.17,.15,tint=.8)
    ry_=F+H+D/2*tan+.12;run=D/2+.85
    for a in(0,math.pi):slope(X(0,ry_,0,ry=a,parent=T),'thatch',W+1.5,run,run*tan,9,lift=.07,tint=1.7)
    ridge(X(0,ry_+.06,0,parent=T),'thatch',W+1.5,w=.26)
    for i in range(9):x=-W/2+i*W/8;beamto(T,'beam',(x,ry_-.12,0),(x,ry_-run*tan-.04,run-.08),.07,.10,tint=.62);beamto(T,'beam',(x,ry_-.12,0),(x,ry_-run*tan-.04,-run+.08),.07,.10,tint=.62)
    # 吧檯
    cz=D/2-.18;box(T,'cedar',-.2,F+1.04,cz,5.9,.07,.56,tint=.95,grain=0,bev=.012);wall(X(-.2,F,cz+.12,parent=T),'boards',5.6,1.0,tint=.95);wall(X(-.2,F,cz-.16,ry=math.pi,parent=T),'boards',5.6,1.0,tint=.8)
    for x in(-2.4,-1.3,-.2,.9,2.0):cyl(T,'cedar',x,F+.62-.16,cz+.75,.17,.05,n=16,tint=1.);[beamto(T,'beam',(x+sx*.10,F+.44-.02,cz+.75+sz*.10),(x+sx*.15,F-.16,cz+.75+sz*.15),.035,tint=.8) for sx in(-1,1) for sz in(-1,1)]
    # 裡面：爐台、大鍋、層架、碗瓶、煙管
    box(T,'stone',-1.6,F+.45,-D/2+.55,1.7,.9,.85,cut=.5,bev=.02);cyl(T,'plain',-1.9,F+1.10,-D/2+.55,.27,.38,n=18,tint=(.13,.13,.14));cyl(T,'plain',-1.9,F+1.31,-D/2+.55,.29,.035,n=18,tint=(.20,.17,.14));cyl(T,'plain',-1.2,F+1.02,-D/2+.55,.21,.22,n=16,tint=(.45,.24,.10));cyl(T,'plain',-2.35,F+2.6,-D/2+.35,.09,3.4,n=12,tint=(.12,.12,.13),cap=False)
    for y in(1.35,1.78,2.20):
        box(T,'cedar',1.35,F+y,-D/2+.24,3.4,.04,.30,tint=.85,grain=0);x=-.25
        while x<2.95:
            k=rng.random()
            if k<.5:h=rng.uniform(.18,.30);cyl(T,'plain',x+.05,F+y+.02+h/2,-D/2+.24,.042,h*.75,n=9,tint=[(.10,.20,.12),(.34,.18,.08),(.58,.55,.48),(.16,.22,.30)][rng.integers(4)]);cyl(T,'plain',x+.05,F+y+.02+h*.86,-D/2+.24,.016,h*.32,n=7,tint=(.5,.4,.25));x+=.13
            else:
                for q in range(rng.integers(2,5)):cyl(T,'plain',x+.09,F+y+.04+q*.032,-D/2+.24,.05,.035,n=12,r2=.085,tint=[(.80,.78,.72),(.18,.28,.38),(.52,.30,.16)][rng.integers(3)])
                x+=.21
    SMOKE.append([*(round(float(v),2) for v in T.p([[-2.35,F+4.35,-D/2+.35]])[0]),.7])
    box(T,'boards',1.4,F+.44,-D/2+.4,3.2,.88,.6,tint=1.);box(T,'cedar',1.4,F+.90,-D/2+.42,3.3,.05,.66,tint=.9,grain=0)
    for i in range(5):x=-2.9+.0*i;cyl(T,'plain',-2.95+.24*i,F+1.98-.05*(i%2),-D/2+.14,.10,.03,n=14,axis='z',tint=(.16,.13,.12) if i%2 else (.50,.27,.11));box(T,'plain',-2.95+.24*i,F+2.16,-D/2+.13,.018,.22,.012,tint=(.12,.1,.1))
    for i in range(6):   # 吊著風乾的魚
        x=-2.6+i*.42;S=X(x,F+2.18,D/2-.55,ry=.3*math.sin(i*2),parent=T);rope(S,(0,.42,0),(0,.16,0),0,r=.004,n=1);ball(S,'plain',0,0,0,.055,sy=3.0,tint=(.50,.44,.36) if i%2 else (.42,.40,.38),n=10);tri(S,'plain',(0,-.13,0),(-.06,-.25,0),(.06,-.25,0),[(0,0)]*3,(.36,.32,.28));tri(S,'plain',(0,-.13,0),(.06,-.25,0),(-.06,-.25,0),[(0,0)]*3,(.36,.32,.28))
    # 暖簾
    u=SIGNUV['noren'];n=5;w=1.02
    for i in range(n):
        x0=-2.62+i*(w+.03)-.0;ua=u[0][0]+(u[1][0]-u[0][0])*i/n;ub=u[0][0]+(u[1][0]-u[0][0])*(i+1)/n;m=6
        for k in range(m):
            a,b=k/m,(k+1)/m;za=.045*math.sin(a*math.pi*1.5+i);zb=.045*math.sin(b*math.pi*1.5+i)
            for side in(1,-1):
                q=[(x0+w*a,F+H-.80,D/2+.12+za),(x0+w*b,F+H-.80,D/2+.12+zb),(x0+w*b,F+H-.14,D/2+.10),(x0+w*a,F+H-.14,D/2+.10)];uv=[(ua+(ub-ua)*a,u[0][1]),(ua+(ub-ua)*b,u[0][1]),(ua+(ub-ua)*b,u[2][1]),(ua+(ub-ua)*a,u[2][1])]
                if side<0:q=q[::-1];uv=uv[::-1]
                quad(T,'sign',*q,uv=uv,cut=.4)
    cyl(T,'cedar',0,F+H-.13,D/2+.10,.018,5.5,n=8,axis='x',tint=.8)
    sign(T,'food',0,ry_-run*tan+.62,run-.35,2.9,.74);
    for sx in(-1,1):beamto(T,'beam',(sx*1.1,ry_-run*tan-.02,run-.30),(sx*1.1,ry_-run*tan+.95,run-.45),.06,.06,tint=.6)
    for sx in(-1,1):
        x=sx*(W/2+.02);y=F+1.86;z=D/2+.36;box(T,'beam',x,F+2.42,D/2+.2,.05,.05,.42,tint=.6);rope(T,(x,F+2.42,z),(x,y+.33,z),0,r=.006,n=1);ball(T,'paper',x,y,z,.20,sy=1.28,n=16);cyl(T,'plain',x,y+.27,z,.10,.05,n=12,tint=(.05,.05,.05));cyl(T,'plain',x,y-.27,z,.10,.05,n=12,tint=(.05,.05,.05));lamp(T,x,y,z,color=(1.,.36,.13),power=1.2,rad=7)
    lamp(T,-1.6,F+2.3,-.6,power=1.5,rad=7);lamp(T,1.5,F+2.3,-.6,power=1.5,rad=7);lantern(T,-.1,F+2.12,-.5,.9,power=.4)
    solid(T,0,-.3,W/2+.15,D/2-.15);spot(T,'food',-.2,D/2+1.25,2.3)

# ===== 公告欄 =====
def board():
    T=X(3.35,float(ground(3.3,12.4)),12.4,ry=rad(203))
    for sx in(-1,1):box(T,'beam',sx*.98,1.02,0,.13,2.3,.13,tint=.8)
    box(T,'cedar',0,1.42,.0,1.86,1.22,.06,tint=.78,grain=0);quad(T,'sign',(-.88,.86,.035),(.88,.86,.035),(.88,1.98,.035),(-.88,1.98,.035),uv=SIGNUV['papers'],cut=.4)
    for y in(.82,2.02):box(T,'beam',0,y,.01,1.96,.08,.11,tint=.65)
    for a in(0,math.pi):slope(X(0,2.52,0,ry=a,parent=T),'shake',2.5,.46,.27,3,tint=.95)
    ridge(X(0,2.54,0,parent=T),'shake',2.5,w=.1);sign(T,'board',0,2.18,.10,1.05,.20);lantern(T,1.06,1.72,.24,.75,power=.8,chain=0);box(T,'beam',1.06,1.86,.12,.025,.025,.28,tint=.4)
    solid(T,0,0,1.05,.14);spot(T,'board',0,1.05,1.6)

# ===== 燈柱、串燈 =====
def posts():
    for x,z,a in((1.75,7.9,200),(-1.75,11.4,20),(2.3,16.0,200),(-4.7,24.6,60),(5.9,24.6,-60),(-1.35,29.3,20),(4.3,29.9,200)):
        y=float(ground(x,z));T=X(x,y,z,ry=rad(a-90));box(T,'beam',0,1.2,0,.12,2.7,.12,tint=.82);box(T,'beam',.26,2.38,0,.66,.08,.08,tint=.75);beamto(T,'beam',(.02,1.95,0),(.38,2.34,0),.05,.06,tint=.72);lantern(T,.46,1.98,0,1.05,power=1.1);box(T,'stone',0,.02,0,.30,.18,.30,bev=.03);SOLIDS.append([x,z,.16])
def strings():
    a=np.array([-6.55,5.15,20.9]);p=np.array([-2.7,5.75,26.5]);b=np.array([8.35,4.95,19.7]);c=np.array([2.3,5.55,16.0]);T=X()
    box(T,'beam',p[0],float(ground(p[0],p[2]))+2.15,p[2],.13,4.5,.13,tint=.8);SOLIDS.append([p[0],p[2],.15]);box(T,'beam',2.3,1.55+3.2,16.0,.09,1.7,.09,tint=.75)
    for s_,e_ in((a,p),(p,b),(a,c),(c,b)):
        pts=rope(T,s_,e_,.42,r=.008,tint=(.06,.06,.06),n=14)
        for k,q in enumerate(pts[1:-1]):
            cyl(T,'plain',q[0],q[1]-.035,q[2],.014,.05,n=6,tint=(.08,.08,.08));ball(T,'lamp',q[0],q[1]-.085,q[2],.027,sy=1.25,n=6)
            if k%3==1:lamp(T,q[0],q[1]-.12,q[2],power=.55,rad=8)

# ===== 曬網架、船架 =====
def nets():
    T=X(-7.6,float(ground(-7.6,10.6)),10.4,ry=rad(28))
    for sx in(-2.3,0,2.3):
        for s_ in(-1,1):beamto(T,'beam',(sx,1.98,0),(sx,-.25,s_*.55),.075,tint=.8)
        SOLIDS.append([*(round(float(v),2) for v in T.p([[sx,0,0]])[0][[0,2]]),.45])
    cyl(T,'beam',0,2.0,0,.045,5.2,n=8,axis='x',tint=.9);cyl(T,'beam',0,1.25,.30,.03,5.0,n=8,axis='x',tint=.85)
    for x0,x1 in((-2.25,-.1),(.15,2.2)):
        n=10;m=8
        for i in range(n):
            for k in range(m):
                f=lambda i,k:(x0+(x1-x0)*i/n,2.03-(.62+.95*.5*(1+math.sin(i*1.1+x0)))*k/m*1.05,.03+.42*(k/m)**1.3+.05*math.sin(i*1.7+k))
                A,B,C,E=f(i,k+1),f(i+1,k+1),f(i+1,k),f(i,k);quad(T,'net',A,B,C,E,uv=[(A[0]*2.2,A[1]*2.2),(B[0]*2.2,B[1]*2.2),(C[0]*2.2,C[1]*2.2),(E[0]*2.2,E[1]*2.2)],cut=9)
        for i in range(n+1):
            q=(x0+(x1-x0)*i/n,2.03-(.62+.95*.5*(1+math.sin(i*1.1+x0)))*1.05,.03+.42+.05*math.sin(i*1.7+m));ball(T,'plain',*q,.035,sy=1.3,tint=(.78,.50,.14) if i%2 else (.70,.18,.10),n=8)
    # 船架（獨木舟由遊戲放上去）
    B=X(-11.6,float(ground(-11.6,13.2)),12.6,ry=rad(20))
    for z in(-1.15,1.15):
        for s_ in(-1,1):beamto(B,'beam',(s_*.10,.78,z),(s_*.42,-.2,z),.07,tint=.75)
        box(B,'beam',0,.55,z,1.05,.08,.09,tint=.85);box(B,'beam',-.45,.68,z,.07,.24,.08,tint=.8);box(B,'beam',.45,.68,z,.07,.24,.08,tint=.8)
    solid(B,0,0,.5,2.3)
def fences():
    for line in([(-4.2,9.3),(-6.0,8.4)],[(4.9,13.1),(7.6,13.9),(10.6,13.7),(14.0,14.6)],[(-14.6,15.6),(-14.9,19.0),(-14.4,22.8),(-12.2,26.0),(-8.6,28.4),(-4.6,30.0)],[(7.2,30.2),(10.6,28.0),(14.2,25.2),(15.6,21.6)]):
        for a,b in zip(line[:-1],line[1:]):
            a=np.array(a,float);b=np.array(b,float);L=np.linalg.norm(b-a);n=max(1,round(L/1.7));T=X()
            for i in range(n+1):
                p=a+(b-a)*i/n;y=float(ground(*p));box(T,'beam',p[0],y+.40,p[1],.11,1.1,.11,tint=.85+rng.uniform(-.1,.08))
                if i<n:
                    q=a+(b-a)*(i+1)/n;y2=float(ground(*q))
                    for h in(.42,.80):beamto(T,'beam',(p[0],y+h+rng.uniform(-.02,.02),p[1]),(q[0],y2+h+rng.uniform(-.02,.02),q[1]),.045,.10,tint=.9+rng.uniform(-.1,.08))
            m=(a+b)/2;SOLIDS.append([round(float(m[0]),2),round(float(m[1]),2),.10,round(float(L/2),2),round(math.atan2(b[0]-a[0],b[1]-a[1]),3)])

# ===== 石板路：不規則石板一片一片鋪，中間露出草土 =====
def flags():
    from scipy.spatial import Voronoi
    PATH=[([(0,6.25),(.1,9),(.5,12.5),(.6,16.5)],1.75),([(-2.6,20.2),(-5.4,19.0)],1.7),([(4.6,19.8),(7.3,18.6)],1.8),([(.9,25.4),(1.5,28.4),(2.3,31.0)],1.65),([(2.2,12.0),(.6,12.2)],1.3)]
    seg=[(np.array(a),np.array(b),w) for line,w in PATH for a,b in zip(line[:-1],line[1:])]
    def inside(p):
        d=np.hypot(p[0]-.6,p[1]-21.2)
        if 1.02<d<4.7+.25*math.sin(math.atan2(p[1]-21.2,p[0]-.6)*5):return True
        for a,b,w in seg:
            t=np.clip(np.dot(p-a,b-a)/np.dot(b-a,b-a),0,1)
            if np.linalg.norm(p-a-(b-a)*t)<w/2+.10*math.sin(p[1]*3.1+p[0]*1.7):return True
        return False
    P=[];s=.50
    for j,z in enumerate(np.arange(4.5,34,s*.88)):
        for x in np.arange(-8,10,s):P.append((x+(j%2)*s/2+rng.uniform(-.17,.17),z+rng.uniform(-.17,.17)))
    P=np.array(P);V=Voronoi(P);T=X();cnt=0
    for i,p in enumerate(P):
        if not inside(p):continue
        r=V.regions[V.point_region[i]]
        if -1 in r or not r:continue
        poly=V.vertices[r];c=poly.mean(0)
        if np.abs(poly-c).max()>.8:continue
        if np.sum(poly[:,0]*np.roll(poly[:,1],-1)-np.roll(poly[:,0],-1)*poly[:,1])<0:poly=poly[::-1]
        g=c+(poly-c)*(1-.055/max(.12,np.linalg.norm(poly-c,axis=1).mean()));t=c+(g-c)*.90;h=.030+rng.uniform(-.008,.016);ti=rng.uniform(-.012,.012,2);col=np.array([1,.98,.94])*rng.uniform(.72,1.18);n=len(g);o=rng.uniform(0,2,2)
        top=[(q[0],float(ground(*q))+h+(q-c)@ti,q[1]) for q in t];low=[(q[0],float(ground(*q))+h-.016+(q-c)@ti,q[1]) for q in g];bot=[(q[0],float(ground(*q))-.05,q[1]) for q in g]
        cc=(c[0],float(ground(*c))+h+.003,c[1]);add('flag',[cc]+top,[[0,1,0]]*(n+1),[(o+c)/2.]+[(o+q)/2. for q in t],sum([[0,1+(k+1)%n,1+k] for k in range(n)],[]),col)
        for k in range(n):
            m=(k+1)%n;quad(T,'flag',low[m],low[k],top[k],top[m],tint=col*.95,cut=9);quad(T,'flag',bot[m],bot[k],low[k],low[m],tint=col*.6,cut=9)
        cnt+=1
    print('石板',cnt)
TEX['pane']=1.
shop();home();eatery();board();posts();strings();nets();fences();flags()
lamp(X(),.6,2.02,21.2,color=(1.,.50,.18),power=1.9,rad=10)   # 火堆
for x,z,r in((.6,21.2,1.05),):SOLIDS.append([x,z,r])
SPOTS.append(['fire',.6,21.2,2.4])

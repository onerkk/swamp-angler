# 由 build.py 執行：村子裡每一棟、每一道牆、每一樣東西的位置。座標是世界公尺；房子的 local +z 是正面
SOLIDS=[];DECKS=[];SPOTS=[];SMOKE=[]
def solid(T,cx,cz,hx,hz,top=9.):
    c=T.p([[cx,0,cz]])[0];SOLIDS.append([round(float(c[0]),2),round(float(c[2]),2),round(hx,2),round(hz,2),round(math.atan2(T.R[0,2],T.R[2,2]),3)])
def deck(T,cx,cz,hx,hz,y):
    c=T.p([[cx,y,cz]])[0];DECKS.append([round(float(c[0]),2),round(float(c[2]),2),round(hx,2),round(hz,2),round(math.atan2(T.R[0,2],T.R[2,2]),3),round(float(c[1]),3)])
def spot(T,id,x,z,r=1.7):
    c=T.p([[x,0,z]])[0];SPOTS.append([id,round(float(c[0]),2),round(float(c[2]),2),r])
def gy(x,z):return float(ground(x,z))
G0=X()                                                                              # 世界座標
# ===== 湖月釣具行：鐵皮招牌、綠色浪板騎樓、滿牆的浮球 =====
def shop():
    T=X(-9.8,1.55,19.4,ry=rad(101));W,D,F,H=7.2,5.0,.36,2.9;ww=(-.62,2.92,.66,2.28);iz=D/2-1.25;In=X(0,F,0,parent=T);fr=X(0,F,D/2,parent=T)
    house(T,W,D,F,H,25,up='lime',low='teal',dh=.66,wear=.24,front=[('door',-2.0,1.05,2.14,dict(c='red',kind='panel',fc='maroon',glassy=1.,cp=2)),('hole',*ww)],right=[('win',0,1.5,1.3,1.1,dict(cols=4,bars='cage'))],left=[('win',.3,1.5,1.3,1.1,dict(cols=4,bars='cage'))],back=[('win',1.6,1.6,1.1,.8)],frame='teal',odd=.06,sideo=.34)
    # 櫥窗裡的層架與釣具
    q=dict(up='cream',wear=.06,cut=.6)
    mwall(X(1.15,0,iz,parent=In),4.1,2.7,**q);mwall(X(-.9,0,(iz+D/2)/2,ry=math.pi/2,parent=In),D/2-iz,2.7,**q);mwall(X(3.2,0,(iz+D/2)/2,ry=-math.pi/2,parent=In),D/2-iz,2.7,**q)
    quad(In,'cedar',(-.9,.64,D/2-.16),(3.2,.64,D/2-.16),(3.2,.64,iz),(-.9,.64,iz),tint=.95);quad(In,'paint',(-.9,2.6,iz),(3.2,2.6,iz),(3.2,2.6,D/2-.16),(-.9,2.6,D/2-.16),tint=col('white',.8))
    for y in(1.08,1.50,1.92):
        box(In,'cedar',1.15,y,iz+.17,3.9,.03,.32,tint=.95,grain=0);x=-.72
        while x<2.95:
            k=rng.random();c=[K(v) for v in('#c8402a','#2d6f9a','#e0b040','#3e8a56','#e6e0cc','#d98a96','#6a4a86')][rng.integers(7)]
            if k<.45:w=rng.uniform(.13,.24);h=rng.uniform(.10,.24);box(In,'plain',x+w/2,y+.016+h/2,iz+.17,w,h,.2,tint=c,bev=0);x+=w+.03
            elif k<.75:cyl(In,'plain',x+.07,y+.106,iz+.17,.055,.18,n=10,tint=c);x+=.16
            else:cyl(In,'plain',x+.09,y+.10,iz+.18,.085,.05,n=14,axis='z',tint=(.55,.52,.46));cyl(In,'plain',x+.09,y+.10,iz+.22,.045,.05,n=12,axis='z',tint=(.75,.50,.15));x+=.22
    for i in range(16):                                                             # 玻璃前掛一整排路亞包裝卡
        x=-.72+i*.24;c=[(.75,.12,.10),(.08,.30,.50),(.85,.62,.12),(.16,.42,.20)][i%4];box(In,'plain',x,2.12-.02*(i%3),D/2-.42,.16,.24,.012,tint=c,bev=.002);ball(In,'plain',x,2.08-.02*(i%3),D/2-.405,.022,sy=2.1,tint=(.88,.86,.8),n=8)
    for i,(x,c) in enumerate(((-.5,(.75,.15,.10)),(.1,(.15,.35,.45)),(.7,(.85,.75,.5)),(1.35,(.2,.4,.25)),(2.0,(.8,.45,.15)),(2.65,(.7,.68,.62)))):
        box(In,'plain',x,.71,D/2-.42,.40,.12,.26,tint=c,bev=.008)
        for k in range(4):ball(In,'plain',x-.13+k*.087,.785,D/2-.42,.028,sy=1.6,tint=[(.9,.2,.1),(.95,.9,.85),(.2,.5,.3),(.95,.7,.15)][(i+k)%4],n=8)
    quad(fr,'pane',(ww[0],ww[2],-.10),(ww[1],ww[2],-.10),(ww[1],ww[3],-.10),(ww[0],ww[3],-.10),uv=rect(0,0,1,1),cut=9);kw=dict(tint=col('teal'),wear=.32)
    for i in range(6):box(fr,'paint',ww[0]+(ww[1]-ww[0])*i/5,(ww[2]+ww[3])/2,-.09,.05,ww[3]-ww[2],.06,**kw)
    for y in(ww[2]+.03,ww[3]-.03,1.80):box(fr,'paint',1.15,y,-.09,ww[1]-ww[0],.055,.06,**kw)
    box(fr,'slab',1.15,ww[2]-.03,.04,ww[1]-ww[0]+.2,.07,.24,tint=.9);deco(fr,'glassA',-.27,1.34,.26,.60,-.092);deco(fr,'glassB',2.56,1.34,.26,.60,-.092)
    lamp(In,.4,2.35,iz+.55,color=(1.,.86,.66),power=1.3,rad=5);lamp(In,2.2,2.35,iz+.55,color=(1.,.86,.66),power=1.3,rad=5)
    # 騎樓：水泥地、鐵柱、浪板、日光燈
    pz=D/2+1.95
    for i in range(4):box(T,'slab',-W/2+W*(i+.5)/4,F/2-.35,D/2+.98,W/4-.012,F+.7,1.95,tint=.92+rng.uniform(-.06,.06),bev=.02,grain=0)
    deck(T,0,D/2+.98,W/2,1.0,F)
    for x in(-3.45,-1.12,1.2,3.45):box(T,'tin',x,F+1.2,pz-.16,.075,2.4,.075,tint=col('teal'),wear=.40);box(T,'slab',x,F+.05,pz-.16,.18,.10,.18,tint=.8)
    box(T,'tin',0,F+2.40,pz-.16,W+.2,.09,.06,tint=col('teal'),wear=.4);corr(X(0,F+2.86,D/2+.01,parent=T),W+.5,2.28,.50,'frp',wear=.22,sheets=8)
    for i in range(9):x=-W/2+.1+i*(W-.2)/8;beamto(T,'paint',(x,F+2.80,D/2),(x,F+2.80-.47,D/2+2.18),.045,.07,tint=col('wood'),wear=.35,bev=.004)
    kw=dict(tint=col('teal'),wear=.42,bev=.004)
    for a,b in((-1.05,1.13),(1.27,3.38)):
        for h in(.86,.46,.10):beamto(T,'tin',(a,F+h,pz-.16),(b,F+h,pz-.16),.035,**kw)
        n=int((b-a)/.20)
        for i in range(1,n):box(T,'tin',a+(b-a)*i/n,F+.48,pz-.16,.014,.76,.014,tint=col('teal'),wear=.42,bev=0)
    for sx in(-3.45,3.45):
        for h in(.86,.46):beamto(T,'tin',(sx,F+h,pz-.2),(sx,F+h,D/2+.05),.035,**kw)
    box(T,'slab',-2.28,F/2-.06,pz+.20,1.9,F/2+.02,.42,tint=.86,bev=.02);solid(T,1.2,pz-.16,2.35,.09);solid(T,3.45,D/2+1,.08,1.);solid(T,-3.45,D/2+1,.08,1.)
    # 招牌立在浪板前緣上
    for sx in(-1.7,-.6,.6,1.7):beamto(T,'tin',(.2+sx,F+2.36,pz+.10),(.2+sx,F+3.22,pz+.16),.035,tint=col('iron'),wear=.6,bev=0);beamto(T,'tin',(.2+sx,F+3.10,pz+.14),(.2+sx,F+2.62,pz-.75),.03,tint=col('iron'),wear=.6,bev=0)
    box(T,'tin',.2,F+2.90,pz+.19,4.46,.98,.03,tint=col('silver'),wear=.4,bev=.004);deco(X(0,0,pz+.21,parent=T),'shop',.2,F+2.90,4.4,.945)
    box(T,'tin',.6,F+2.28,D/2+.85,1.3,.05,.12,tint=(.8,.8,.8),wear=.2);cyl(T,'lamp',.6,F+2.235,D/2+.85,.02,1.2,n=8,axis='x');lamp(T,.6,F+2.1,D/2+.85,color=(.86,.96,1.),power=1.7,rad=8);lamp(T,.2,F+3.3,pz+.75,color=(1.,.80,.5),power=.9,rad=5)
    # 冰櫃、魚箱、浮球、撈網、竿架
    box(T,'tin',2.55,F+.44,D/2+.42,1.25,.78,.62,tint=(.80,.82,.82),wear=.16,bev=.03);box(T,'plain',2.55,F+.85,D/2+.42,1.28,.05,.65,tint=(.20,.42,.60),bev=.015);deco(X(0,0,D/2+.735,parent=T),'bait',2.55,F+.46,.86,.48)
    for i,(x,c) in enumerate(((.95,'#2c6aa8'),(.95,'#d0452c'),(.30,'#2c6aa8'))):crate(T,x,D/2+.36,F+(.28 if i==1 else 0),c=c,ry=rng.uniform(-.08,.08),fill=None if i else None)
    for i in range(13):
        x=-3.25+.30*(i%5)+.10*(i//5);y=F+2.18-.34*(i//5)-.06*(i%2)
        if abs(x+2.0)<.86 and y<F+2.75:x=-3.32 if i%2 else -1.05;y=F+1.05+.085*i
        buoy(T,x,y,D/2+.13,.085+.03*(i%3==0),['#d6442c','#e2a22e','#2f76a8','#e6dfca','#3f8a5a'][i%5],['#e8e2cf','#b8301f','#e8e2cf','#c23a26','#f0d060'][i%5])
    for i in range(6):                                                              # 竿架
        x=-.95+i*.13;c=[(.10,.12,.14),(.40,.12,.08),(.12,.22,.30),(.52,.40,.20),(.12,.26,.14),(.6,.58,.5)][i];a=np.array([x,F+.06,D/2+.34]);b=np.array([x+.02*i-.05,F+2.36,D/2+.06]);L=np.linalg.norm(b-a);S=X(*((a+b)/2),rx=-math.atan2(a[2]-b[2],b[1]-a[1]),parent=T);cyl(S,'plain',0,.15,0,.0075,L-.3,n=6,r2=.003,tint=c);cyl(S,'plain',0,-L/2+.17,0,.014,.34,n=8,tint=(.60,.45,.28))
    deco(X(0,F,D/2,parent=T),'plate1',-2.83,2.42,.30,.19);meter(X(W/2,F,0,ry=math.pi/2,parent=T),-1.6,1.55);spot(T,'shop',-2.1,D/2+.95,1.6)
    tank(T,-1.9,F+H+.62,-D/2+.95,1.);antenna(T,2.2,F+H+1.02,0,1.7,.5)
# ===== 守湖人家（玩家的家）：紅門小院 =====
def home():
    T=X(1.4,2.30,35.2,ry=rad(180));W,D,F,H=6.8,6.6,.40,2.7
    house(T,W,D,F,H,26,up='white',low='brick',dh=.86,wear=.18,front=[('door',-1.05,1.05,2.12,dict(c='red',kind='panel',glassy=1.,cp=1,awn='frp')),('win',1.45,1.42,1.7,1.12,dict(cols=4,bars='flat',awn='frpb'))],
        left=[('win',-1.35,1.45,1.15,1.05,dict(cols=3)),('win',1.35,1.45,1.15,1.05,dict(cols=3))],right=[('win',-1.35,1.45,1.15,1.05,dict(cols=3)),('win',1.35,1.45,1.15,1.05,dict(cols=3))],back=[('win',0,1.6,1.3,.8)],frame='teal',barge='red',odd=.03,sideo=.42,tilec='#565954')
    fr=X(0,F,D/2,parent=T);deck(T,-1.05,D/2+.35,.95,.45,F*.80);deco(fr,'home',-.02,1.98,.70,.25,.02);deco(fr,'plate3',.24,1.52,.28,.18);lamp(T,-1.05,F+2.38,D/2+.55,color=(1.,.72,.40),power=1.1,rad=8);cyl(T,'tin',-1.05,F+2.46,D/2+.42,.12,.07,n=14,r2=.04,tint=col('green'),wear=.3);ball(T,'lamp',-1.05,F+2.40,D/2+.42,.05,n=10)
    solid(T,-(W/2+.42),-.6,.55,.8);spot(T,'home',-1.05,D/2+1.35,1.7);meter(fr,-2.75,1.55)
    # 側面的小廚房：鐵皮頂、煙囪管
    cx=-(W/2+.42);box(T,'wall',cx,.75,-.6,.9,2.9,1.6,tint=col('grey'),wear=.35,bev=.01);corr(X(cx,2.55,-.6,ry=-math.pi/2,parent=T),1.9,.62,.16,'silver',wear=.55);cyl(T,'tin',cx-.05,3.35,-.9,.085,2.6,n=12,tint=(.45,.45,.45),wear=.5,cap=False);cyl(T,'tin',cx-.05,4.72,-.9,.16,.10,n=12,r2=.03,tint=(.45,.45,.45),wear=.5);SMOKE.append([*(round(float(v),2) for v in T.p([[cx-.05,4.80,-.9]])[0]),1.])
    tank(T,1.7,F+H+.42,-D/2+.8,1.);antenna(T,-1.6,F+H+1.35,.2,1.6,-.4);gas(T,cx+.05,.52,-.05);gas(T,cx-.32,.62,-.05,c='#7f8b78')
    # 院牆：紅磚、水泥門柱、小瓦簷、開著的紅門
    z=29.9;gx=2.25;gw=1.55;g=gy(gx,z)
    bwall([(-3.3,31.9),(-3.15,29.95),(gx-gw/2-.42,z)],1.42,wear=.55,cut=.36);bwall([(gx+gw/2+.42,z),(6.25,29.95),(6.45,32.1)],1.42,wear=.50,cut=.36)
    for sx in(-1,1):S=X(gx+sx*(gw/2+.21),g,z);pillar(S,0,0,.40,2.36,c='cement',wear=.24,cap=.05);SOLIDS.append([round(gx+sx*(gw/2+.21),2),z,.26]);S2=X(0,0,.205,parent=S);S3=X(0,0,-.205,ry=math.pi,parent=S);deco(S3,'c2R' if sx<0 else 'c2L',0,1.30,.27,1.38,.010)
    R=X(gx,g+2.86,z);tiles(R,gw+1.5,.62,.24,'#565954',odd=.05);tiles(X(0,0,0,ry=math.pi,parent=R),gw+1.5,.62,.24,'#565954',odd=.05)
    for sx in(-1,1):quad(R,'wall',*( [(sx*(gw+1.44)/2,-.26,.60),(sx*(gw+1.44)/2,-.26,-.60),(sx*(gw+1.44)/2,.02,0),(sx*(gw+1.44)/2,.02,0)] if sx>0 else [(sx*(gw+1.44)/2,-.26,-.60),(sx*(gw+1.44)/2,-.26,.60),(sx*(gw+1.44)/2,.02,0),(sx*(gw+1.44)/2,.02,0)]),uv=[(0,0),(1.2,0),(.6,.3),(.6,.3)],tint=col('white',.8),wear=.15)
    box(R,'slab',0,-.34,0,gw+1.30,.24,.50,tint=.86,bev=.02);box(R,'paint',0,-.225,0,gw+1.40,.03,1.14,tint=col('cream',.8),wear=.2)
    for i in range(int((gw+1.4)/.34)):cyl(R,'tile',-(gw+1.4)/2+.17+i*.34,.035,0,.075,.36,n=8,axis='x',tint=K('#565954')*(1+rng.uniform(-.1,.14)),cap=True)
    deco(X(gx,g+2.52,z-.255,ry=math.pi),'c2T',0,0,.98,.32,.004)
    for sx in(-1,1):S=X(gx+sx*(gw/2-.01),g+.02,z+.06,ry=(-sx)*rad(98)+(math.pi if sx>0 else 0));door(S,0-(-.38 if True else 0),.76,2.04,c='red',kind='panel',leaves=1,d=.04)
    # 院子裡：九重葛爬過牆頭、盆栽、腳踏車
    vine(G0,[(-3.2,gy(-3,30)+1.50,31.4),(-3.1,gy(-3,30)+1.55,30.0),(-1.0,g+1.55,29.95),(.3,g+1.52,29.9)],'bou',58,.52,.55,.20);vine(G0,[(4.6,g+1.52,29.92),(6.2,g+1.55,30.0),(6.4,g+1.55,31.6)],'yel',30,.46,.45,.18)
    for x,zz,k,r in((-.2,30.35,'leaf',.13),(.15,30.40,'herb',.11),(3.55,30.38,'herb',.14),(4.0,30.42,'leaf',.12),(4.5,30.36,'yel',.12),(-2.1,30.40,'leaf',.14)):pot(G0,x,zz,gy(x,zz),r=r,key=k)
    bicycle(X(-1.35,gy(-1.35,29.62),29.55),0,0,0,'#25503a',-.17)
# ===== 湖畔食堂：麵攤 =====
def eatery():
    T=X(11.2,1.55,18.4,ry=rad(-103));W,D,F,H=6.8,4.4,.16,2.75;tan=math.tan(rad(24));kw=dict(up='white',low='mint',dh=1.15)
    box(T,'slab',0,F/2-.3,.25,W+.6,F+.6,D+1.1,bev=.03,cut=.6,tint=.95,grain=0)
    mwall(X(0,F,-D/2,ry=math.pi,parent=T),W,H,y0=-.5,wear=.26,gy=-F,**kw);mwall(X(0,F,-D/2+.14,parent=T),W,H,wear=.10,**kw)
    for sx in(-1,1):
        S=X(sx*W/2,F,0,ry=sx*math.pi/2,parent=T);hole=[(-.75,.75,1.25,2.2)];mwall(S,D,H,hole,y0=-.5,wear=.30,gy=-F,**kw);mwall(X(sx*(W/2-.14),F,0,ry=-sx*math.pi/2,parent=T),D,H,hole,wear=.10,**kw);win(S,0,1.725,1.5,.95,cols=4,c='green',bars='flat');gable(S,D,H,D/2*tan,up='white',wear=.28,frame='green')
        pillar(X(sx*(W/2-.10),F,D/2-.10,parent=T),0,0,.30,H-.05,c='mint',wear=.32,cap=0,y0=-.3)
    for x in(-1.15,1.15):box(T,'tin',x,F+H/2,D/2-.05,.07,H,.07,tint=col('green'),wear=.45)
    box(T,'slab',0,F+H-.02,D/2-.08,W+.1,.24,.20,tint=.82);run=D/2+.45;ry_=F+H+D/2*tan+.16;roof(X(0,ry_,0,parent=T),W+.66,run,run*tan,c='#6b4c3c',barge='green',odd=.12,moss=.34);tank(T,-1.7,F+H+.55,-D/2+.85,1.);antenna(T,1.9,F+H+.95,.1,1.5,1.1)
    # 帆布棚：紅白藍條紋，前緣一排波浪邊
    x0=W/2+.15;yb=F+2.74;yf=F+2.52;zb=D/2+.06;zf=D/2+1.35;n=26;u=CL['stripe'];kx=lambda x:u[0][0]+(u[1][0]-u[0][0])*((x/1.30)%1.)
    for i in range(n):
        a=-x0+2*x0*i/n;b=-x0+2*x0*(i+1)/n;ua=u[0][0]+(u[1][0]-u[0][0])*((i*4/n)%1.);ub=ua+(u[1][0]-u[0][0])*4/n*.999
        for j in range(5):
            f=lambda x,t:(x,yb+(yf-yb)*t-.07*math.sin(t*math.pi)*(1+.4*math.sin(x*2.2)),zb+(zf-zb)*t);v=lambda t:u[0][1]+(u[2][1]-u[0][1])*(1-t);t0,t1=j/5,(j+1)/5
            quad(T,'cloth',f(a,t1),f(b,t1),f(b,t0),f(a,t0),uv=[(ua,v(t1)),(ub,v(t1)),(ub,v(t0)),(ua,v(t0))],cut=9)
        h=.17+.035*math.cos(i*math.pi);quad(T,'cloth',(a,yf-h,zf+.02),(b,yf-.17+.035*math.cos(i*math.pi),zf+.02),(b,yf,zf),(a,yf,zf),uv=[(ua,v(1)),(ub,v(1)),(ub,v(.8)),(ua,v(.8))],cut=9)
    for x in(-x0+.05,0,x0-.05):cyl(T,'tin',x,(yf-.05)/2,zf-.03,.022,yf-.05,n=8,tint=col('silver'),wear=.5);solidx=T.p([[x,0,zf-.03]])[0];SOLIDS.append([round(float(solidx[0]),2),round(float(solidx[2]),2),.07]);beamto(T,'tin',(x,yf-.02,zf-.03),(x,yb-.02,zb),.03,tint=col('silver'),wear=.5,bev=0)
    beamto(T,'tin',(-x0,yf-.03,zf-.03),(x0,yf-.03,zf-.03),.035,tint=col('silver'),wear=.5,bev=0)
    # 磁磚吧檯、不鏽鋼檯面、紅塑膠椅
    cz=D/2-.18;box(T,'steel',-.2,F+1.03,cz,5.9,.045,.60,tint=(.60,.61,.62),bev=.01);quad(T,'mosaic',(-3.0,F-.02,cz+.22),(2.6,F-.02,cz+.22),(2.6,F+1.01,cz+.22),(-3.0,F+1.01,cz+.22),tint=1.);quad(T,'mosaic',(2.6,F-.02,cz-.2),(-3.0,F-.02,cz-.2),(-3.0,F+1.01,cz-.2),(2.6,F+1.01,cz-.2),tint=.9)
    for sx,x in((-1,-3.0),(1,2.6)):S=X(x,F,cz,ry=sx*math.pi/2,parent=T);quad(S,'mosaic',(-.22,-.02,0),(.22,-.02,0),(.22,1.01,0),(-.22,1.01,0),tint=.95)
    for x in(-2.5,-1.4,-.2,.9,2.0):stool(T,x,cz+.80,F-.0,'#c4281e' if x!=-.2 else '#2f62a0',1.18,rng.uniform(-.4,.4))
    for i,x in enumerate((-2.3,-.6,1.7)):cyl(T,'plain',x,F+1.115,cz+.10,.04,.13,n=10,tint=(.55,.32,.14));[beamto(T,'plain',(x+.01*k-.015,F+1.10,cz+.10),(x+.02*k-.03,F+1.27,cz+.10+.01*k),.006,tint=(.62,.44,.22),bev=0) for k in range(5)];bottle(T,x+.16,F+1.05,cz+.12,(.18,.05,.02),.20);bowl(T,x+.42,F+1.05,cz+.14,.085,fill=[(.62,.38,.12),(.40,.14,.05),(.70,.60,.40)][i])
    # 玻璃櫥櫃裡的小菜
    box(T,'steel',.55,F+1.07,cz-.02,1.05,.03,.44,tint=(.6,.6,.62));box(T,'steel',.55,F+1.56,cz-.02,1.05,.03,.44,tint=(.6,.6,.62))
    for sx in(-1,1):
        for sz in(-1,1):box(T,'steel',.55+sx*.51,F+1.31,cz-.02+sz*.21,.022,.48,.022,tint=(.6,.6,.62),bev=0)
    box(T,'steel',.55,F+1.31,cz-.02,1.0,.012,.40,tint=(.65,.66,.67),bev=0);quad(T,'pane',(.05,F+1.08,cz+.205),(1.05,F+1.08,cz+.205),(1.05,F+1.55,cz+.205),(.05,F+1.55,cz+.205),uv=rect(0,0,1,1),cut=9)
    for y in(1.095,1.325):
        for i in range(4):x=.18+i*.245;cyl(T,'plain',x,F+y+.015,cz-.02,.105,.022,n=16,tint=(.82,.82,.78));[ball(T,'plain',x+rng.uniform(-.055,.055),F+y+.045+.012*k,cz-.02+rng.uniform(-.055,.055),rng.uniform(.026,.042),sy=.6,tint=[(.34,.13,.05),(.30,.42,.12),(.72,.56,.32),(.58,.12,.06),(.80,.72,.52)][(i+int(y*10))%5],n=7) for k in range(6)]
    # 裡面：爐台、大鍋、層架
    box(T,'mosaic',-1.6,F+.45,-D/2+.62,1.7,.9,.85,tint=.9,bev=.01);box(T,'steel',-1.6,F+.91,-D/2+.62,1.74,.03,.88,tint=(.55,.56,.57))
    for x,r,h,c in((-1.95,.27,.38,(.62,.63,.64)),(-1.28,.23,.30,(.56,.57,.58))):cyl(T,'steel',x,F+.92+h/2,-D/2+.62,r,h,n=22,tint=c);cyl(T,'steel',x,F+.94+h,-D/2+.62,r+.02,.03,n=22,tint=(.70,.71,.72));[cyl(T,'plain',x+s_*(r+.03),F+.92+h*.8,-D/2+.62,.018,.09,n=6,axis='z',tint=(.1,.1,.1)) for s_ in(-1,1)]
    cyl(T,'tin',-2.35,F+2.6,-D/2+.40,.09,3.2,n=12,tint=(.4,.4,.4),wear=.5,cap=False);cyl(T,'tin',-2.35,F+4.26,-D/2+.40,.17,.10,n=12,r2=.03,tint=(.4,.4,.4),wear=.5);SMOKE.append([*(round(float(v),2) for v in T.p([[-2.35,F+4.35,-D/2+.40]])[0]),.7])
    box(T,'steel',-1.6,F+2.05,-D/2+.55,1.8,.30,.75,tint=(.50,.51,.52),bev=.01)
    for y in(1.35,1.78,2.20):
        box(T,'cedar',1.35,F+y,-D/2+.30,3.4,.035,.30,tint=.95,grain=0);x=-.25
        while x<2.95:
            if rng.random()<.5:bottle(T,x+.05,F+y+.02,-D/2+.30,[(.06,.20,.08),(.30,.12,.03),(.60,.58,.50),(.12,.05,.02)][rng.integers(4)],rng.uniform(.22,.29));x+=.13
            else:
                for q in range(rng.integers(2,6)):cyl(T,'plain',x+.09,F+y+.04+q*.030,-D/2+.30,.05,.033,n=12,r2=.085,tint=[(.80,.78,.72),(.22,.36,.56),(.74,.30,.18)][rng.integers(3)])
                x+=.21
    box(T,'mosaic',1.4,F+.44,-D/2+.50,3.2,.88,.6,tint=.95,bev=.01);box(T,'steel',1.4,F+.90,-D/2+.52,3.3,.04,.66,tint=(.58,.59,.60))
    S=X(0,F,-D/2+.145,parent=T);deco(S,'menu',-1.75,1.98 if False else 2.42,1.55,.59);deco(S,'menu',2.0,2.48,1.2,.46);deco(X(-W/2-.0,F,0,ry=-math.pi/2,parent=T),'fish',-1.35,1.62,1.25,.45,.015);deco(X(W/2,F,0,ry=math.pi/2,parent=T),'slogan',0,2.44,3.2,.52,.012)
    # 招牌、紅燈籠、日光燈
    box(T,'tin',0,F+3.20,D/2+.52,4.1,.90,.05,tint=col('silver'),wear=.45);deco(X(0,0,D/2+.55,parent=T),'food',0,F+3.20,4.0,.86);[beamto(T,'tin',(sx*1.6,F+2.62,D/2+.48),(sx*1.6,F+3.44,D/2+.48),.04,tint=col('iron'),wear=.6,bev=0) for sx in(-1,1)]
    for x in(-2.85,-1.45,1.45,2.85):lantern(T,x,F+2.12,D/2+.62,1.,.75)
    for x in(-1.6,1.5):cyl(T,'lamp',x,F+2.52,-.1,.02,1.2,n=8,axis='x');box(T,'tin',x,F+2.555,-.1,1.28,.04,.10,tint=(.8,.8,.8),wear=.2);lamp(T,x,F+2.35,-.1,color=(1.,.93,.78),power=2.0,rad=8)
    lamp(T,0,F+3.0,D/2+1.2,color=(1.,.84,.56),power=1.,rad=5);solid(T,0,-.3,W/2+.15,D/2-.15);spot(T,'food',-.2,D/2+1.25,2.3)
    # 棚外兩張辦桌
    for x,z in((2.3,D/2+3.1),):pass
def tables():
    for (x,z,c),st in(((8.0,22.6,'#b81f1c'),(.3,1.6,2.9,4.2,5.4)),((5.2,26.6,'#d8a2a8'),(.8,2.0,3.3,4.6,5.8))):
        g=gy(x,z)+.02;rtable(G0,x,z,g,.62,cloth=c);SOLIDS.append([x,z,.66])
        for i,a in enumerate(st):stool(G0,x+math.cos(a)*.98,z+math.sin(a)*.98,g-.02,['#c4281e','#c4281e','#2f62a0','#c4281e','#2d8a5c'][i],1.05,a)
        for i,a in enumerate(st[:4]):bowl(G0,x+math.cos(a)*.40,g+.755,z+math.sin(a)*.40,.07,fill=(.62,.38,.12) if i%2 else (.75,.70,.58))
        bottle(G0,x+.05,g+.755,z-.08);bottle(G0,x-.10,g+.755,z+.06,(.30,.12,.03),.24);cyl(G0,'plain',x+.16,g+.78,z+.10,.12,.05,n=18,tint=(.75,.78,.82));ball(G0,'plain',x+.16,g+.81,z+.10,.07,sy=.45,tint=(.55,.24,.08),n=9)
# ===== 連棟平房 =====
def rows():
    # A：左後方兩戶，一戶粉紅、一戶湖水綠
    T=X(-10.2,1.72,29.2,ry=rad(120));W,D,F,H=8.6,4.4,.55,2.6;solid(T,0,0,W/2+.08,D/2+.08)
    for x,up,low,dc,cp,aw,pl,fr in((-W/4,'pink','cement','green',2,'silver','plate2','cream'),(W/4,'mint','cement','red',1,'frp','plate4','teal')):
        S=X(x,0,0,parent=T);house(S,W/2,D,F,H,25,up=up,low=low,dh=.75,wear=.34,front=[('door',-.95 if x<0 else .95,.95,2.05,dict(c=dc,kind='screen' if x>0 else 'panel',glassy=1.,cp=cp)),('win',.82 if x<0 else -.82,1.42,1.45,1.10,dict(cols=4,bars='cage' if x<0 else 'flat',barc='white',awn=aw))],
            left=[('win',0,1.45,1.0,.95,dict(cols=2))] if x<0 else (),right=[('win',0,1.45,1.0,.95,dict(cols=2))] if x>0 else (),frame=fr,barge='maroon' if x<0 else 'red',sideo=.02,over=.55,tilec='#5d5f5a' if x<0 else '#66564a',odd=.10,moss=.40,solidk=False,vent=x!=0,down=1)
        deco(X(0,F,D/2,parent=S),pl,.02,1.95,.28,.18);meter(X(0,F,D/2,parent=S),.02,1.42)
    deco(X(W/2,F,0,ry=math.pi/2,parent=T),'kids',1.0,.62,1.25,.75,.013);tank(T,2.4,F+H+.52,-D/2+.8,.95);antenna(T,-2.6,F+H+.92,0,1.8,.8);lamp(T,0,F+2.2,D/2+.5,color=(1.,.70,.38),power=.8,rad=7)
    for x,c in((-3.9,'#8f9aa0'),(-3.52,'#7f8b78')):gas(T,x,D/2+.28,F-.42,c)
    # B：右後方，黃赭色、磚牆外露、鏽鐵皮加蓋
    T=X(12.6,1.62,27.6,ry=rad(-127));W,D,F,H=7.4,4.2,.35,2.65
    house(T,W,D,F,H,24,up='ochre',low='white',dh=.7,wear=.40,front=[('door',-1.9,1.35,2.08,dict(c='green',kind='panel',leaves=2,glassy=1.,cp=2)),('win',.35,1.45,1.5,1.10,dict(cols=4,bars='flat',awn='yellow')),('win',2.55,1.45,1.1,1.10,dict(cols=3,bars='cage'))],left=[('win',.2,1.5,1.1,.95)],right=[('win',-.2,1.5,1.1,.95)],frame='green',barge='green',tilec='#7a4f3c',odd=.16,moss=.36)
    deco(X(0,F,D/2,parent=T),'plate3',-.95,1.95,.28,.18);S=X(-W/2-1.15,0,-.2,parent=T);[box(S,'tin',sx*1.0,.7,sz*1.4,.06,3.2,.06,tint=col('iron'),wear=.7,bev=0) for sx in(-1,1) for sz in(-1,1)];corr(X(-1.25,2.36,0,ry=math.pi/2,parent=S),3.4,2.5,-.32,'frpb',wear=.62)
    for k,(x,z,ry,L) in enumerate(((-1.08,0,-math.pi/2,3.0),(0,-1.5,math.pi,2.2))):corr(X(x,.05 if k==0 else .05,z,ry=ry,rx=math.pi/2,parent=S),L,2.3,.0,'iron' if k else 'silver',wear=.70)
    solid(S,0,0,1.15,1.5);tank(T,1.9,F+H+.45,-D/2+.8);antenna(T,-.8,F+H+.85,0,1.6,2.);lamp(T,-1.9,F+2.35,D/2+.5,color=(1.,.70,.38),power=.8,rad=7);awning(X(0,F,D/2,parent=T),-1.9,2.62,2.0,c='silver',wear=.6)
    # C：右前方，面湖；側牆整面彩繪
    T=X(9.0,1.10,12.6,ry=rad(180));W,D,F,H=7.2,4.0,.42,2.65
    house(T,W,D,F,H,26,up='white',low='sky',dh=.95,wear=.27,front=[('door',1.75,.98,2.08,dict(c='teal',kind='panel',glassy=1.,cp=1)),('win',-.35,1.45,1.6,1.10,dict(cols=4,bars='flat',awn='frpb')),('win',-2.55,1.45,1.1,1.10,dict(cols=3,bars='cage'))],left=[('win',.4,1.5,1.1,.95)],back=[('door',-2.2,.9,2.0,dict(c='green',kind='plank')),('win',.8,1.5,1.4,.95)],frame='teal',odd=.05,moss=.34,tilec='#575a56')
    deco(X(W/2,F,0,ry=math.pi/2,parent=T),'mural',-.15,1.15,2.05,2.54,.013);deco(X(0,F,D/2,parent=T),'plate2',2.85,1.80,.28,.18);meter(X(0,F,D/2,parent=T),.90,1.55);tank(T,-1.8,F+H+.52,-D/2+.8);antenna(T,1.5,F+H+.95,.1,1.7,.3);lamp(T,1.75,F+2.3,D/2+.5,color=(1.,.70,.38),power=.8,rad=7)
    for x,k in((.55,'leaf'),(.20,'herb'),(-1.35,'yel'),(-1.7,'leaf')):pot(X(0,0,D/2+.32,parent=T),x,0,-.05,.13,key=k)
    # D、E：後排，只看得到屋頂和半面牆
    T=X(10.2,2.24,37.0,ry=rad(188));house(T,6.0,4.0,.3,2.6,26,up='cream',low='cement',dh=.8,wear=.36,front=[('door',-1.2,.95,2.05,dict(c='maroon')),('win',1.1,1.45,1.5,1.1,dict(cols=4,bars=None))],left=[('win',0,1.5,1.0,.95,dict(bars=None))],frame='cream',tw=.44,odd=.08);tank(T,1.4,3.4,-1.2)
    T=X(-6.0,2.24,38.0,ry=rad(172));house(T,5.6,3.8,.3,2.6,26,up='sky',low='cement',dh=.8,wear=.38,front=[('door',1.2,.95,2.05,dict(c='green')),('win',-1.0,1.45,1.5,1.1,dict(cols=4,bars=None))],right=[('win',0,1.5,1.0,.95,dict(bars=None))],frame='white',tw=.44,odd=.18,tilec='#7a5140');antenna(T,-1.2,3.9,0)
# ===== 村門、巷子兩側的磚牆 =====
def gate():
    z=10.0;g=gy(0,z);xs=(-1.72,2.08);T=X((xs[0]+xs[1])/2,g,z,ry=math.pi);hw=(xs[1]-xs[0])/2
    for sx in(-1,1):
        pillar(T,sx*hw,0,.54,3.02,c='blue',low='cement',dh=.42,wear=.24,cap=.06,ballr=.15);S=X(sx*hw,0,.27,parent=T);deco(S,'pillarR' if sx<0 else 'pillarL',0,1.62,.44,2.05,.012);S=X(sx*hw,0,-.27,ry=math.pi,parent=T);deco(S,'pillarL' if sx<0 else 'pillarR',0,1.62,.44,2.05,.012);c=T.p([[sx*hw,0,0]])[0];SOLIDS.append([round(float(c[0]),2),z,.36])
    B=X(0,3.55,0,parent=T);L=2*hw+.10
    for a in(0,math.pi):S=X(0,0,.17,ry=0,parent=X(0,0,0,ry=a,parent=B));mwall(S,L,.30,y0=-.30,up='white',wear=.16,gy=-3);deco(S,'gate',0,0,3.40,.584,.012)
    quad(B,'wall',(-L/2,-.30,-.17),(L/2,-.30,-.17),(L/2,-.30,.17),(-L/2,-.30,.17),uv=[(0,0),(L,0),(L,.34),(0,.34)],tint=col('white',.8),wear=.2);box(B,'slab',0,.35,0,L+.22,.10,.52,tint=.88,bev=.016)
    for sx in(-1,1):S=X(sx*L/2,0,0,ry=sx*math.pi/2,parent=B);quad(S,'wall',(-.17,-.3,0),(.17,-.3,0),(.17,.3,0),(-.17,.3,0),uv=[(0,0),(.34,0),(.34,.6),(0,.6)],tint=col('white'),wear=.2)
    bwall([(-5.3,10.35),(xs[0]-.30,10.0)],1.28,wear=.40,up='white',low='cement');S=X(-3.62,gy(-3.6,10.1),10.17,ry=math.pi+math.atan2(.35,3.28));deco(S,'slogan',0,.80,2.75,.47,.105)
    bwall([(xs[1]+.30,10.0),(5.30,10.2)],1.28,wear=.62);vine(G0,[(-5.2,gy(-5,10)+1.36,10.35),(-4.3,gy(-4,10)+1.40,10.25)],'bou',22,.46,.5,.18);vine(G0,[(4.0,gy(4,10)+1.38,10.12),(5.25,gy(5,10)+1.42,10.2)],'ivy',26,.42,.7,.16)
    # 巷子左邊：長椅後面的矮牆，圍著一小塊菜園
    bwall([(-2.62,13.35),(-2.62,16.55)],.98,wear=.74);bwall([(-2.62,13.35),(-5.7,14.55)],.98,wear=.66);a=gy(-2.6,15);vine(G0,[(-2.62,a+1.08,13.5),(-2.62,a+1.05,14.4)],'bou',14,.40,.40,.14)
    for i in range(6):                                                                # 絲瓜棚
        x=-5.0+i*.40
        if i in(0,3,5):bamboo(G0,(x,gy(x,16)-.1,15.4),(x,gy(x,16)+1.85,15.4),.020);bamboo(G0,(x,gy(x,16)-.1,16.7),(x,gy(x,16)+1.85,16.7),.020)
        bamboo(G0,(x,gy(x,16)+1.86,15.25),(x,gy(x,16)+1.86,16.85),.014)
    for z in(15.4,16.05,16.7):bamboo(G0,(-5.15,gy(-4,16)+1.89,z),(-2.9,gy(-4,16)+1.89,z),.016)
    vine(G0,[(-5.0,gy(-4,16)+1.95,15.5),(-3.0,gy(-4,16)+1.95,15.6),(-3.0,gy(-4,16)+1.95,16.6),(-5.0,gy(-4,16)+1.95,16.5)],'ivy',60,.50,.30,.30);vine(G0,[(-4.6,gy(-4,16)+1.95,15.7),(-3.2,gy(-4,16)+1.95,16.4)],'yel',16,.36,.20,.25)
    for i in range(3):cyl(G0,'plain',-4.7+i*.75,gy(-4,16)+1.52,15.6+.4*(i%2),.035,.50,n=8,r2=.045,tint=(.20,.34,.10))
    for x,z in((-4.7,13.9+1.2),(-3.9,14.95),(-3.2,14.6)):vine(G0,[(x-.3,gy(x,z)+.18,z),(x+.3,gy(x,z)+.18,z)],'herb',9,.38,.1,.18)
    # 右邊：公布欄後面的牆，中間一段綠釉花磚
    b=gy(4,14.5);bwall([(2.72,14.55),(3.55,14.6)],1.30,wear=.60);bwall([(4.62,14.66),(5.42,14.70)],1.30,wear=.60);bwall([(3.55,14.6),(4.62,14.66)],.44,wear=.6,solidk=False);S=X(4.085,b,14.63,ry=-math.atan2(.06,1.07));blocks(S,-.52,.47,4,3,.26);box(S,'slab',0,1.30,0,1.12,.10,.25,tint=.82);SOLIDS.append([4.08,14.63,.55,.12,0])
    # 村子外緣
    bwall([(-14.6,15.6),(-14.9,19.0),(-14.4,22.8)],1.25,wear=.8,cut=.6);bwall([(15.8,16.4),(15.9,21.6)],1.25,wear=.8,cut=.6)
# ===== 公布欄 =====
def board():
    T=X(3.35,gy(3.3,12.4),12.4,ry=rad(203));kw=dict(tint=col('green'),wear=.36)
    for sx in(-1,1):box(T,'paint',sx*.98,1.05,0,.10,2.5,.10,**kw)
    box(T,'paint',0,1.42,.0,1.90,1.16,.06,**kw);deco(T,'papers',0,1.42,1.80,.965,.034)
    for y in(.84,2.00):box(T,'paint',0,y,.03,1.96,.07,.12,**kw)
    for x in(-.9,.9):box(T,'paint',x,1.42,.05,.045,1.10,.05,**kw)
    corr(X(0,2.58,-.12,parent=T),2.45,.62,.12,'frp',wear=.3);corr(X(0,2.58,-.12,ry=math.pi,parent=T),2.45,.25,.06,'frp',wear=.3);deco(T,'board',0,2.21,1.30,.26,.06);box(T,'paint',0,2.21,.03,1.40,.32,.04,**kw)
    cyl(T,'lamp',0,2.44,.22,.016,.9,n=8,axis='x');lamp(T,0,2.34,.45,color=(.92,.97,1.),power=.9,rad=5);solid(T,0,0,1.05,.14);spot(T,'board',0,1.05,1.6)
# ===== 電線桿、路燈、電線、小燈泡 =====
def poles():
    A=epole(1.75,7.9,5.4,rad(200),arm=0,shade=.8) or None;L1=epole(-1.95,17.35,7.4,rad(8),drum=True,reach=.95);L2=epole(-4.7,24.6,7.4,rad(48));L3=epole(-2.2,29.2,7.2,rad(75),shade=.9);L4=epole(6.0,24.0,7.4,rad(-48),drum=False);L5=epole(5.55,30.9,7.2,rad(-120),shade=.0);L6=epole(3.0,15.6,6.6,rad(200),arm=1,shade=1.)
    wires(L1,L2,.45);wires(L2,L3,.35);wires(L1,L6,.35);wires(L6,L4,.45);wires(L4,L5,.4);wires(L3,L5,.5)
    drop=lambda a,b,s=.35:rope(G0,a,b,s,r=.009,tint=(.04,.04,.045),n=8)
    drop(L1[0],(-7.6,4.75,17.2));drop(L2[1],(-7.9,4.75,27.4));drop(L3[1],(-.6,5.2,32.4));drop(L4[2],(10.6,4.6,26.4));drop(L6[0],(8.8,4.2,16.6));drop(L6[1],(7.0,4.05,14.4))
    far=[np.array([-1.0,8.4,46.]),np.array([-.5,8.4,46.]),np.array([.2,8.4,46.])];wires(L3,far,.6);wires(L2,[np.array([-18.,8.,28.+i*.4]) for i in range(3)],.6)
def strings():
    a=np.array([-6.3,4.35,20.9]);p=np.array([-4.55,5.6,24.6]);b=np.array([8.2,4.2,19.9]);c=np.array([3.0,5.3,15.7]);d=np.array([5.95,5.5,24.0])
    for q,(s_,e_) in enumerate(((a,c),(c,b),(p,d))):
        pts=rope(G0,s_,e_,.50,r=.007,tint=(.06,.06,.06),n=16)
        for k,v in enumerate(pts[1:-1]):
            if q==2 and k%3==1:ball(G0,'paper',v[0],v[1]-.22,v[2],.14,sy=.86,n=14);cyl(G0,'plain',v[0],v[1]-.43,v[2],.016,.14,n=6,tint=(.55,.05,.03),cap=False);cyl(G0,'plain',v[0],v[1]-.05,v[2],.006,.14,n=4,tint=(.1,.1,.1));lamp(G0,v[0],v[1]-.3,v[2],color=(1.,.34,.14),power=.6,rad=8);continue
            cyl(G0,'plain',v[0],v[1]-.035,v[2],.014,.05,n=6,tint=(.08,.08,.08));ball(G0,'lamp',v[0],v[1]-.085,v[2],.027,sy=1.25,n=6)
            if k%3==1:lamp(G0,v[0],v[1]-.12,v[2],power=.55,rad=8)
# ===== 曬網架、船架、曬衣場 =====
def nets():
    T=X(-7.6,gy(-7.6,10.6),10.4,ry=rad(28))
    for sx in(-2.3,0,2.3):
        for s_ in(-1,1):bamboo(T,(sx,2.10,-s_*.06),(sx,-.25,s_*.55),.034)
        SOLIDS.append([*(round(float(v),2) for v in T.p([[sx,0,0]])[0][[0,2]]),.45])
    bamboo(T,(-2.6,2.0,0),(2.6,2.0,0),.036);bamboo(T,(-2.5,1.25,.30),(2.5,1.25,.30),.026)
    for x0,x1 in((-2.25,-.1),(.15,2.2)):
        n=10;m=8
        for i in range(n):
            for k in range(m):
                f=lambda i,k:(x0+(x1-x0)*i/n,2.03-(.62+.95*.5*(1+math.sin(i*1.1+x0)))*k/m*1.05,.03+.42*(k/m)**1.3+.05*math.sin(i*1.7+k))
                A,B,C,E=f(i,k+1),f(i+1,k+1),f(i+1,k),f(i,k);quad(T,'net',A,B,C,E,uv=[(A[0]*2.2,A[1]*2.2),(B[0]*2.2,B[1]*2.2),(C[0]*2.2,C[1]*2.2),(E[0]*2.2,E[1]*2.2)],cut=9)
        for i in range(n+1):
            q=(x0+(x1-x0)*i/n,2.03-(.62+.95*.5*(1+math.sin(i*1.1+x0)))*1.05,.03+.42+.05*math.sin(i*1.7+m));ball(T,'plain',*q,.038,sy=1.3,tint=K(['#d6442c','#e2a22e','#2f76a8'][i%3]),n=8)
    B=X(-11.6,gy(-11.6,13.2),12.6,ry=rad(20))                                          # 船架（獨木舟由遊戲放上去）
    for z in(-1.15,1.15):
        for s_ in(-1,1):beamto(B,'paint',(s_*.10,.78,z),(s_*.42,-.2,z),.07,tint=col('wood'),wear=.5)
        box(B,'paint',0,.55,z,1.05,.08,.09,tint=col('wood'),wear=.5);box(B,'paint',-.45,.68,z,.07,.24,.08,tint=col('wood'),wear=.5);box(B,'paint',.45,.68,z,.07,.24,.08,tint=col('wood'),wear=.5)
    solid(B,0,0,.5,2.3)
    for x,z,y,c,ry in((-9.5,9.6,0,'#2c6aa8',.4),(-9.45,9.62,.28,'#2c6aa8',.55),(-8.75,9.15,0,'#d0452c',1.1),(-10.1,10.4,0,'#3f8a5a',-.3)):crate(G0,x,z,gy(x,z)+y-.01,c=c,ry=ry)
    SOLIDS.append([-9.5,9.6,.38]);SOLIDS.append([-8.75,9.15,.34])
    for i,(x,z,r) in enumerate(((-5.5,9.75,.17),(-5.15,9.62,.15),(-5.32,9.42,.13),(-10.6,9.7,.16))):buoy(G0,x,gy(x,z)+r*.9,z,r,['#d6442c','#e2a22e','#2f76a8','#d6442c'][i])
def laundry():
    T=X(-6.4,gy(-6.4,25.6),25.55,ry=rad(118))
    for y,zo in((1.92,0),(1.62,.75)):
        for sx in(-1.75,1.75):
            for s_ in(-1,1):bamboo(T,(sx,y+.14,zo-s_*.05),(sx+s_*.05,-.15,zo+s_*.42),.022)
        bamboo(T,(-2.05,y,zo),(2.05,y,zo),.020)
    cloths(X(0,0,.02,parent=T),[(-1.05,'floral',1.15,1.35),(.25,'shirt',.70,.82),(1.0,'pants',.44,.90),(1.55,'towel',.30,.62)],1.92);cloths(X(0,0,.77,parent=T),[(-1.2,'tank',.52,.68),(-.55,'shirt',.66,.78),(.45,'plaid',1.05,1.0),(1.35,'tank',.48,.62)],1.62);solid(T,0,.37,1.95,.62)
# ===== 水泥路：一塊一塊的水泥板，縫裡長草 =====
def slabs():
    PATH=[([(.05,6.3),(.1,9),(.5,12.5),(.6,16.8)],2.35),([(-2.6,20.2),(-5.4,19.2)],2.2),([(4.6,19.8),(7.6,18.8)],2.4),([(.9,25.0),(1.6,28.0),(2.25,31.4)],2.05),([(2.2,11.7),(.6,12.0)],1.7),([(-3.0,24.0),(-7.2,27.4)],1.7),([(4.4,24.2),(9.2,26.3)],1.8),([(2.6,9.2),(9.0,9.2)],1.6)]
    seg=[(np.array(a,float),np.array(b,float),w) for line,w in PATH for a,b in zip(line[:-1],line[1:])];T=X();cnt=0
    def inside(p):
        if np.hypot(p[0]-.6,p[1]-21.2)<5.0:return True
        for a,b,w in seg:
            t=np.clip(np.dot(p-a,b-a)/np.dot(b-a,b-a),0,1)
            if np.linalg.norm(p-a-(b-a)*t)<w/2:return True
        return False
    s=1.18;H_=lambda x,z:float(ground(x,z))
    for j in range(-3,28):
        for i in range(-12,12):
            x=.55+i*s+(j%2)*.0;z=6.95+j*s;c=np.array([x,z])
            if not inside(c):continue
            q=[c+np.array(o)*(s/2-.003-rng.uniform(0,.007)) for o in((-1,1),(1,1),(1,-1),(-1,-1))];h=.026+rng.uniform(-.005,.006);tl=rng.uniform(-.006,.006,2);t=np.array([1,.965,.90])*rng.uniform(.46,.68);o=rng.uniform(0,2,2);R=rng.integers(4)
            poly=[]
            for k in range(4):                                                        # 有些角破掉
                a,b=q[k],q[(k+1)%4]
                if rng.random()<.16:v=rng.uniform(.10,.30);poly+=[a+(q[k-1]-a)*v,a+(b-a)*v*.8]
                else:poly.append(a)
            poly=np.array(poly);n=len(poly);cc=poly.mean(0);P=[(cc[0],H_(*cc)+h,cc[1])]+[(p[0],H_(*p)+h+(p-c)@tl,p[1]) for p in poly];rot=lambda v:(v if R==0 else(-v[1],v[0]) if R==1 else(-v[0],-v[1]) if R==2 else(v[1],-v[0]))
            uv=[tuple((np.array(rot(p-c))+o)/2.) for p in [cc]+list(poly)];m=[];pp=[];uu=[];nn=[]
            # 細分一圈，遮蔽才烘得出來
            for k in range(n):
                a,b=1+k,1+(k+1)%n
                for u_,v_,w_ in((0,a,b),):
                    A,B,C=[np.array(P[e]) for e in(u_,v_,w_)];UA,UB,UC=[np.array(uv[e]) for e in(u_,v_,w_)];M1,M2=(A+B)/2,(A+C)/2;U1,U2=(UA+UB)/2,(UA+UC)/2;e0=len(pp);pp+=[A,M1,M2,B,C];uu+=[UA,U1,U2,UB,UC];nn+=[(0,1,0)]*5;m+=[e0,e0+1,e0+2,e0+1,e0+3,e0+4,e0+1,e0+4,e0+2]
            N0=np.cross(pp[1]-pp[0],pp[2]-pp[0])
            if N0[1]<0:m=[m[e] for k in range(0,len(m),3) for e in(k,k+2,k+1)]
            # 靠草地的那幾邊被泥土蓋住：頂點染成土色
            side=[not inside(c+np.array(o)*s) for o in((1,0),(-1,0),(0,1),(0,-1))];soil=np.array([.55,.43,.285]);tt=[]
            for v in pp:
                u,w_=(v[0]-x)/(s/2),(v[2]-z)/(s/2);e=max([0]+[max(0,k_)**3 for k_,f_ in zip((u,-u,w_,-w_),side) if f_]);e=min(1,e*rng.uniform(.55,1.15));tt.append(t*(1-e)+soil*e)
            add('slab',pp,nn,uu,m,np.array(tt))
            for k in range(n):
                a=np.array(P[1+k]);b=np.array(P[1+(k+1)%n]);e=[(a[0],a[1]-.09,a[2]),(b[0],b[1]-.09,b[2]),b,a];nv=np.cross(np.array(e[1])-e[0],np.array(e[3])-e[0]);out=(a+b)/2-np.array(P[0])
                if nv@out<0:e=[e[1],e[0],e[3],e[2]]
                quad(T,'slab',*e,tint=t*.62,cut=9)
            cnt+=1
    # 路邊一條紅磚收邊
    for a,b,w in seg[:3]:
        d=(b-a)/np.linalg.norm(b-a);nrm=np.array([-d[1],d[0]]);L=np.linalg.norm(b-a)
        for sg in(-1,1):
            for i in range(int(L/.24)):
                p=a+d*(i*.24+.12)+nrm*sg*(w/2+.42)
                if rng.random()<.86 and p[1]>6.5 and not(9.6<p[1]<10.4 and abs(p[0]-.18)>1.5):box(X(p[0],H_(*p)-.012+rng.uniform(-.012,.012),p[1],ry=math.atan2(d[0],d[1])+rng.uniform(-.09,.09),rz=rng.uniform(-.10,.10)),'tile',0,0,0,.105,.09,.215,tint=K('#74493b')*(1+rng.uniform(-.35,.30)),bev=.010,cut=9)
    print('水泥板',cnt)
def rect(a,b,c,d):return [(a,b),(c,b),(c,d),(a,d)]
P_['brick']=K('#b9b2a2')
shop();home();eatery();tables();rows();gate();board();poles();strings();nets();laundry();slabs()
for i in range(14):a=i*math.pi/7;box(X(.6+math.cos(a)*.52,gy(.6,21.2)+.05,21.2+math.sin(a)*.52,ry=-a),'tile',0,.03,0,.11,.11,.21,tint=K('#7a4434')*(1+rng.uniform(-.35,.2)),bev=.010,cut=9)
lamp(X(),.6,2.02,21.2,color=(1.,.50,.18),power=1.9,rad=10)   # 火堆
SOLIDS.append([.6,21.2,1.05]);SPOTS.append(['fire',.6,21.2,2.4])

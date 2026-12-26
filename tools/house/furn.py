"""小屋裡會升級、會換位置的家具（遊戲仍用舊檔名去要，home-runtime.js 的對照表換成這些）。原點、朝向、大小都照舊模型，互動與擺放規則才不用動。
用法：python3 tools/house/furn.py <減面後的老家具> <Poly Haven 原檔> <輸出資料夾>"""
import sys
from lib import *
import lib
lib.LOW,lib.SRC,OUT=sys.argv[1:4]
O=X()
FL=[(.02,.02),(.98,.02),(.98,.98),(.02,.98)];FLO=[(.004,.504),(.496,.504),(.496,.996),(.004,.996)]
# ===== 木沙發：扶手、直櫺靠背、三塊皮墊、蕾絲靠背巾
def sofa():
    W=1.84;t=1.
    for s in(-1,1):
        x=s*(W/2-.03);box(O,'rose',x,.30,.33,.058,.60,.052,bev=.008);S=X(x,.435,-.36,rx=-.13,parent=O);box(S,'rose',0,0,0,.055,.86,.045,bev=.008);box(O,'rose',x,.22,-.02,.034,.075,.64,bev=.006);box(O,'rose',x,.50,-.01,.026,.035,.62,bev=.004)
        for i in range(4):box(O,'rose',x,.365,-.24+i*.145,.016,.25,.034,bev=.004)
        A=X(x+s*.006,.612,-.005,rx=.035,parent=O);box(A,'rose',0,0,0,.100,.034,.72,bev=.012);cyl(A,'rose',0,-.004,.362,.021,.100,n=14,axis='x');box(O,'rose',x,.035,.33,.066,.07,.060,bev=.010)
    for z,y,h in((.335,.245,.095),(-.325,.26,.07)):box(O,'rose',0,y,z,W-.11,h,.030,bev=.007)
    box(O,'rose',0,.185,.340,W-.40,.03,.020,bev=.006);box(O,'oldwood',0,.285,0,W-.10,.018,.64,bev=0)
    B=X(0,.62,-.392,rx=-.13,parent=O);box(B,'rose',0,.205,0,W-.10,.075,.036,bev=.010);box(B,'rose',0,.258,0,W*.46,.040,.034,bev=.012);box(B,'rose',0,-.17,0,W-.10,.05,.030,bev=.006)
    for i in range(15):box(B,'rose',-W/2+.12+(W-.24)*i/14,.01,0,.030 if i%7 else .055,.33,.016,bev=.003)
    w=(W-.125)/3
    for i in range(3):
        x=(i-1)*w;cushion(O,'leather',x,.360,.018,w-.006,.135,.630,n=11,k=6.5,sag=.020,wr=.0010,seed=i);S=X(x,.625,-.268,rx=-.17,parent=O);cushion(S,'leather',0,0,0,w-.010,.41,.125,n=11,k=5.5,wr=.0012,seed=7+i)
        for q in(-1,1):                                                              # 皮墊的滾邊
            tube(O,'leather',[(x+(w/2-.012)*a,.360+q*.052,.018+.305*b) for a,b in((-.96,-1),(.96,-1),(1,-.96),(1,.96),(.96,1),(-.96,1),(-1,.96),(-1,-.96),(-.96,-1))],.0052,n=5,tint=.72)
        for a in(-.13,.13):lathe(X(a,.02,.064,rx=math.pi/2,parent=S),'leather',0,0,0,[(.013,-.004),(.010,.003),(0,.006)],n=10,tint=.7)
        e=.0125;pr=[(-.09,-.0625-e),(.07,-.0625-e),(.140,-.060-e),(.178,-.046-e),(.200+e*.6,-.016),(.200+e*.6,.016),(.178,.046+e),(.140,.060+e),(.07,.0625+e),(-.02,.0625+e)];q=ruv('lace',sub=(.0,.0,1.,1.));h=5
        strip(S,'lace',pr[4:][::-1],-.215,.215,q,nx=6);strip(S,'lace',pr[:5],.215,-.215,q,nx=6)
def luohan():
    ph(O,'chinese_sofa',s=.82,sy=.86)
    for s,c in((-1,1.),(1,1.)):
        S=X(s*.66,.425+.165,-.17,rx=-.24,ry=-s*.32,rz=s*.05,parent=O);cushion(S,'cloth',0,0,0,.40,.40,.135,n=9,k=3.4,wr=.004,seed=20+s,uvr=FLO)
    box(O,'rose',0,.425+.085,.0,.42,.020,.30,bev=.006)                                                                       # 榻上小几
    for a in(-1,1):
        for b in(-1,1):box(O,'rose',a*.19,.425+.04,b*.13,.024,.08,.024,bev=.004)
        box(O,'rose',0,.425+.066,a*.13,.36,.018,.012,bev=.002);box(O,'rose',a*.19,.425+.066,0,.012,.018,.24,bev=.002)
    teapot(O,-.07,.520,.01,1.0,ry=2.7);cup(O,.06,.520,.05);cup(O,.12,.520,-.02);cup(O,.07,.520,-.07)
def footstool():
    for a in(-1,1):
        for b in(-1,1):box(O,'rose',a*.205,.135,b*.145,.036,.27,.036,bev=.006)
        box(O,'rose',0,.245,a*.145,.38,.05,.022,bev=.005);box(O,'rose',a*.205,.245,0,.022,.05,.26,bev=.005);box(O,'rose',0,.09,a*.145,.38,.022,.016,bev=.003)
    cushion(O,'leather',0,.315,0,.47,.105,.345,n=10,k=6.,sag=.008,wr=.003,seed=3)
def pillows():
    q=1/.39
    for i,(x,r,z) in enumerate(((-.19,.10,-.015),(.20,-.14,.02))):S=X(x*q,.195*q,(-.085+z)*q,rx=-.30,rz=r,ry=(.10,-.16)[i],parent=O);cushion(S,'cloth',0,0,0,.40*q,.38*q,.125*q,n=10,k=3.3,wr=.010,seed=30+i,uvr=FLO)
# ===== 書架：老木頭、五層，擺滿這個家用了幾十年的東西
def shelf():
    W,H,D=1.24,1.90,.40;Y=[.085,.455,.815,1.155,1.492]
    for s in(-1,1):box(O,'oldwood',s*(W/2-.016),H/2,0,.032,H,D,bev=.004);box(O,'oldwood',s*(W/2-.016),.03,D/2+.004,.045,.06,.02,bev=.004)
    for y in Y+[H-.04]:box(O,'oldwood',0,y-.012,0,W-.064,.024,D-.012,bev=.003)
    box(O,'oldwood',0,H-.012,.004,W+.04,.026,D+.035,bev=.007);box(O,'oldwood',0,.036,D/2-.02,W-.064,.075,.018,bev=.003);box(O,'oldwood',0,H/2,-D/2+.006,W-.05,H-.06,.008,bev=0,tint=.55)
    ph(O,'wicker_basket_02',-.38,Y[0],.03,s=.98,ry=.25);ph(O,'metal_jug',-.02,Y[0],.0,s=.92,ry=.6);ph(O,'brass_pot_02',.36,Y[0],.02,s=.92,ry=.3);ph(O,'ceramic_pot',.36,Y[0]+.092,.02,s=.34,ry=1.)
    books(O,-.58,-.17,Y[1],-.02,11,.255);tin_(O,-.075,Y[1],.02,.052,.125,K('#7e8a74'),'lab1');tin_(O,.045,Y[1],-.01,.058,.150,K('#9c7a3a'),'lab0',.1);books(O,.15,.575,Y[1],-.02,12,.245)
    ph(O,'cassette_player',-.43,Y[2]+.120,.05,s=1.02,ry=.18,skip='flap');ph(O,'alarm_clock_01',-.20,Y[2],.05,s=.92,ry=-.2,skip='Glass');tin_(O,.0,Y[2],.0,.050,.110,K('#8f4a38'),'lab2',-.15)
    for i,(c,l) in enumerate((('#6f5a3c','lab3'),('#33465c',None),('#7a3228',None),('#8d8264',None))):pilebook(O,.36+.01*(i%2),Y[2]+sum((.020,.026,.018,.022)[:i]),.0,.235,.170,(.020,.026,.018,.022)[i],K(c),ry=(.05,-.12,.09,-.04)[i])
    ph(O,'wooden_bowl_02',.37,Y[2]+.086,.0,s=.95)
    books(O,-.58,-.30,Y[3],-.02,13,.23,lean=False);S=X(.02,Y[3]+.122,.015,rx=-.16,ry=-.06,parent=O);pic(S,'p1',0,0,.235,.177,z=.003);frame(S,0,0,.235,.177,.018,.014);books(O,.24,.575,Y[3],-.02,14,.225)
    ph(O,'antique_ceramic_vase_01',-.40,Y[4],.0,s=.74,ry=.4);ph(O,'jug_01',.36,Y[4],.02,s=.90,ry=-.7)
def cabinet():
    s=.664;ph(O,'chinese_cabinet',s=s);
    for x0,x1,y,sd in((-.34,-.04,.995,21),(-.02,.33,1.440,22)):books(O,x0,x1,y,-.02,sd,.22)
    ph(O,'antique_ceramic_vase_01',.17,.992,0,s=.70);ph(O,'jug_01',-.20,1.440,.0,s=.95,ry=.5)
def chest():
    """樟木箱"""
    W,H,D=.94,.46,.47;box(O,'rose',0,.055+.14,0,W-.05,.28,D-.05,bev=.004,tint=1.35)
    for s in(-1,1):
        for q in(-1,1):box(O,'rose',s*(W/2-.03),.20,q*(D/2-.03),.05,.30,.05,bev=.006,tint=1.1);box(O,'steel',s*(W/2-.022),.33,q*(D/2-.022),.052,.05,.052,bev=.003,tint=col('brass'));box(O,'steel',s*(W/2-.022),.075,q*(D/2-.022),.052,.05,.052,bev=.003,tint=col('brass'))
        for y in(.075,.325):box(O,'rose',0,y,s*(D/2-.022),W-.10,.045,.034,bev=.005,tint=1.1);box(O,'rose',s*(W/2-.022),y,0,.034,.045,D-.10,bev=.005,tint=1.1)
        for i in range(3):box(O,'rose',(i-1)*.275,.20,s*(D/2-.028),.225,.165,.014,bev=.006,tint=1.55);box(O,'rose',(i-1)*.275,.20,s*(D/2-.022),.150,.095,.010,bev=.005,tint=1.25)
        tube(O,'steel',[(s*(W/2+.004),.215+.045*math.cos(a)-.05,.055*math.sin(a)) for a in np.linspace(-1.5,1.5,9)],.0055,n=6,tint=col('brass'));box(O,'rose',s*.40,.022,0,.07,.044,D-.02,bev=.008)
    box(O,'rose',0,.375,0,W+.012,.050,D+.012,bev=.010,tint=1.25);box(O,'rose',0,.412,0,W-.03,.034,D-.03,bev=.014,tint=1.35);L=X(0,.345,D/2+.004,parent=O);lathe(X(0,0,0,rx=math.pi/2,parent=L),'steel',0,0,0,[(.058,0),(.058,.004),(.050,.007),(0,.007)],n=26,tint=col('brass'));box(L,'steel',0,.012,.010,.028,.070,.007,bev=.002,tint=col('brass',.9));cyl(L,'steel',0,-.010,.017,.006,.040,n=8,axis='x',tint=col('brass',.8));box(L,'steel',0,-.044,.013,.034,.040,.014,bev=.004,tint=col('brass',.55))
# ===== 茶几（桌上的東西在 room.py：小屋依外框高度縮放，桌上不能有東西）
def table():ph(O,'chinese_tea_table',s=1.30,sy=.975)
# ===== 燈：乳白玻璃球、鍍鉻蓋、拉線開關
def lamp_():
    lathe(O,'steel',0,-.030,0,[(.052,.030),(.050,.012),(.030,.002),(.006,0)],n=20,tint=col('steel'));tube(O,'plain',[(0,-.02,0),(0,-.54,0)],.0042,n=6,tint=col('black'));lathe(O,'steel',0,-.62,0,[(.056,0),(.057,.014),(.046,.040),(.022,.058),(.012,.082),(.005,.092)],n=22,tint=col('steel'))
    r=.148;a=np.linspace(-math.pi/2,1.18,15);lathe(O,'glow',0,-.752,0,[(math.cos(v)*r+1e-4,math.sin(v)*r) for v in a],n=28);tube(O,'plain',[(.05,-.615,0),(.062,-.66,0),(.064,-.80,0),(.064,-.855,0)],.0013,n=4,tint=col('ivory'));ball(O,'plain',.064,-.862,0,.0085,tint=col('red'),n=8)
def walllamp():
    S=X(0,-.02,0,rx=math.pi/2,parent=O);lathe(S,'steel',0,0,0,[(.050,0),(.050,.006),(.040,.013),(.012,.018),(0,.018)],n=20,tint=col('brass'));tube(O,'steel',[(0,-.02,.010),(0,-.035,.050),(0,-.030,.085),(0,.0,.100),(0,.022,.100)],.0065,n=8,tint=col('brass'))
    lathe(O,'steel',0,.018,.100,[(.018,0),(.026,.004),(.026,.016)],n=16,tint=col('brass'));lathe(O,'glow',0,.028,.100,[(.022,0),(.036,.012),(.050,.036),(.054,.062),(.050,.086),(.054,.104),(.066,.120),(.063,.120),(.048,.100)],n=22)
def stool():ph(O,'chinese_stool',s=.80)
def notes():
    q=1/.76;y=0.
    for i,(w,d,h,c,r) in enumerate(((.250,.182,.022,'#5b4a34',.02),(.240,.175,.016,'#2f4258',-.07),(.232,.170,.020,'#7a3228',.10),(.225,.165,.013,'#87795a',-.03),(.215,.158,.017,'#6f5a3c',.14))):pilebook(O,.25+.004*(i%3),y,.02,w*q,d*q,h*q,K(c),ry=r,lab='lab3' if i==4 else None);y+=h*q
    S=X(.27,y+.004,.05,ry=-.35,parent=O)
    for s in(-1,1):tube(S,'steel',[(s*.034*q+math.cos(a)*.024*q,.006,math.sin(a)*.019*q) for a in np.linspace(0,2*math.pi,15)],.0014*q,n=5,tint=col('brass'));tube(S,'steel',[(s*.058*q,.006,0),(s*.060*q,.010,-.05*q),(s*.052*q,.004,-.10*q)],.0012*q,n=4,tint=col('brass'))
    tube(S,'steel',[(-.010*q,.006,0),(0,.011,0),(.010*q,.006,0)],.0014*q,n=4,tint=col('brass'));beamto(O,'plain',(.05,y*.0+.006,.22),(.29,.006,.255),.009,.009,tint=col('ochre'),bev=.002)
# ===== 自己的遮蔽（接近地面、縫隙、墊子交接處會暗）：隨家具走，跟房間的光相乘
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
def ao(M,floor=True,k=160,far=.55):
    V=[m['p'][m['i'].reshape(-1,3)] for n,m in M.items() if n not in('lace','glow')]
    if floor:e=6.;V.append(np.array([[(-e,0,-e),(-e,0,e),(e,0,e)],[(-e,0,-e),(e,0,e),(e,0,-e)]],float))
    s=rs.EmbreeScene();TriangleMesh(s,np.vstack(V).astype(np.float32));u=(np.arange(k)+.5)/k;ph_=np.arange(k)*2.399963;r=np.sqrt(u);L=np.stack([r*np.cos(ph_),np.sqrt(1-u),r*np.sin(ph_)],1)
    for n in M:
        if n not in('lace','glow'):M[n]=refine(M[n],.085)
    for n,m in M.items():
        P,N=m['p'],m['n'];a=np.where(np.abs(N[:,1:2])<.95,np.array([[0,1.,0]]),np.array([[1.,0,0]]));tx=np.cross(a,N);tx/=np.linalg.norm(tx,axis=1)[:,None]+1e-9;tz=np.cross(tx,N);acc=np.zeros(len(P));near_=np.zeros(len(P))
        for l in L:D=tx*l[0]+N*l[1]+tz*l[2];d=s.run((P+N*.0035).astype(np.float32),D.astype(np.float32),query='DISTANCE');d=np.where(np.isfinite(d)&(d<1e5),d,far);acc+=np.clip(d/far,0,1)**.7;near_+=d>.02
        A=(acc/k).clip(0,1);ok=near_/k>.25
        if (~ok).any() and ok.any():from scipy.spatial import cKDTree;A[~ok]=A[ok][cKDTree(np.hstack([P[ok],N[ok]*.05])).query(np.hstack([P[~ok],N[~ok]*.05]))[1]]
        A=.16+.84*A;m['L0']=np.repeat((A*255).astype(np.uint8)[:,None],3,1)
MODELS=dict(sofa=sofa,luohan=luohan,footstool=footstool,pillows=pillows,shelf=shelf,cabinet=cabinet,chest=chest,table=table,lamp=lamp_,walllamp=walllamp,stool=stool,notes=notes)
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True);only=sys.argv[4].split(',') if len(sys.argv)>4 else None
    for n,f in MODELS.items():
        if only and n not in only:continue
        lib.begin();G=lib.G;globals()['G']=G;f();M=arrays(lib.G);ao(M,floor=n not in('lamp','walllamp'));lo,hi=bounds(lib.G);kb=write(f'{OUT}/{n}.glb',list(M.items()),name='Scene_'+n);print('%-10s %6d 三角形 %4d KB  %s ~ %s  %s'%(n,sum(len(m['i'])//3 for m in M.values()),kb,np.round(lo,2),np.round(hi,2),{k:len(m['i'])//3 for k,m in M.items()}))

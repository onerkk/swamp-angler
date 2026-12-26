"""皮膚貼圖：頭用原作者的照片級膚色當底，身體照同一個色調往下延伸；毛孔、唇紋、血管、水珠、鱗片都算在每個像素的實際位置（公釐）上。
輸出 color（sRGB 8 位元）、nr（法線 xy＋粗糙度）。kind＝'gh' 水鬼、'mer' 美人魚"""
import os
import sys,numpy as np,cv2,pickle
import atlas as A
from head import SM
D=os.environ.get('HUMAN_HEAD','./head_src/')
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4);srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055)
C=lambda *q:lin(np.array(q,float)/255)
def mix(a,b,t):return a+(b-a)*t[...,None]
def ridge(P,f,s,w=1.6,o=3):
    """樹枝狀細線（血管）：扭曲過的雜訊取稜線"""
    q=P+np.stack([A.fbm(P,f*.6,s+3,2)-.5,A.fbm(P,f*.6,s+5,2)-.5,A.fbm(P,f*.6,s+9,2)-.5],1)*w/f;return 1-np.abs(2*A.fbm(q.astype(np.float32),f,s,o)-1)
def spot(o,c,r,sy=1):
    t=0
    for m in((1,-1) if c[0] else (1,)):d=(o-np.array(c)*[m,1,1])/np.array([r,r,r*sy]);t=t+np.exp(-(d*d).sum(1))
    return t
def pores(P,k,s=1):
    w=A.worley(P,1/.95,s);u=A.worley(P,1/.42,s+3);return -(.045*k*np.exp(-(w[:,0]/.24)**2)+.010*np.exp(-(u[:,0]/.3)**2))+.012*(A.fbm(P,1/2.6,s+5,3)-.5)
def beads(P,s,dens,size=1.7):
    """水珠：稀疏的小半球，回傳高度與遮罩"""
    w=A.worley(P*[1,1,.8],1/(size*2.1),s);r=.20+.24*((w[:,2]*7.3)%1);on=(w[:,2]<dens);h=np.sqrt(np.maximum(0,1-(w[:,0]/r)**2))*on;return h*size*.23*(r/.4),SM(0,.25,h)
def scales(ang,z,sz):
    """魚鱗：交錯排列的圓弧鱗，回傳高度、格子亂數、離鱗緣距離。ang、z 都是公釐"""
    y=z/(sz*.5);r=np.floor(y);h=np.full(len(z),-9.,np.float32);idr=np.zeros(len(z),np.float32);ed=np.zeros(len(z),np.float32)
    for k in(0,1,2):
        q=r+k-1;x=ang/sz+.5*(q%2);cx=np.floor(x);u=x-cx-.5;v=(y-q)*.5-.5;d=np.hypot(u,v*.92);lay=(1-d*1.9)*.55-(v+.5)*.42-0*k;ok=d<.56;t=np.where(ok,1.-.55*(v+.5)-.35*d,-9.);m=t>h
        h=np.where(m,t,h);idr=np.where(m,(np.sin(cx*12.9898+q*78.233)*43758.5453)%1,idr);ed=np.where(m,.56-d,ed)
    return h,idr,ed
def nr(hgt,pos,mask,rough,strength=1.):
    n=A.normal(hgt,pos,mask,strength);r=A.fill(rough,mask);return (np.clip(np.stack([n[...,0]*.5+.5,n[...,1]*.5+.5,r],-1),0,1)*255+.5).astype(np.uint8)
def occlusion(R,n,rays=72,far=.10):
    """每個頂點往外看，被自己擋住多少（鼻孔、耳朵、眼窩、下巴底下、手指之間）"""
    import trimesh
    V=[R['v']]+[q['v'] for q in R['eyes']];F=[];o=0
    for v,f in zip(V,[R['f']]+[q['f'] for q in R['eyes']]):F.append(f+o);o+=len(v)
    m=trimesh.Trimesh(np.concatenate(V),np.concatenate(F),process=False);g=np.random.default_rng(1);u,w=g.random((rays,2)).T;r=np.sqrt(u);d=np.stack([r*np.cos(w*6.2832),r*np.sin(w*6.2832),np.sqrt(1-u)],1);a=np.where(np.abs(n[:,2:3])<.9,[[0,0,1.]],[[1.,0,0]]);t=np.cross(a,n);t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-9;b=np.cross(n,t);P=R['v']+n*.0008;H=np.zeros(len(P))
    for k in range(rays):
        D=t*d[k,0]+b*d[k,1]+n*d[k,2];loc,ir,_=m.ray.intersects_location(P,D,multiple_hits=False);L=np.linalg.norm(loc-P[ir],axis=1);H[ir]+=np.clip(1-L/far,0,1)**.7
    return np.clip(1-H/rays,0,1)
def shade(t,ao,k):
    a=np.clip(ao*1.10,0,1);return t*(1-k+k*np.stack([a**.85,a**1.25,a**1.35],-1))
def bake(R,kind,S=2048,SB=2048,keep=None):
    col0=cv2.cvtColor(cv2.imread(D+'0.png'),cv2.COLOR_BGR2RGB).astype(np.float32)/255;gl=cv2.imread(D+'1.png',cv2.IMREAD_UNCHANGED)[...,3].astype(np.float32)/255
    P,F,part=R['v'],R['f'],R['part'];n,d=R['cut'];N=np.zeros_like(P);fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]])
    for k in range(3):np.add.at(N,F[:,k],fn)
    N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12;out={};AO=occlusion(R,N)
    # ---- 頭
    m=part==0;uvh=A.head_uv(R['uv'][m]);f=F[m];att=np.concatenate([P[f]*1000,R['uv'][m],np.nan_to_num(R['org'])[f],N[f],AO[f][...,None]],2);X,hit=A.raster(uvh,att,S);q=X[hit];p,o,no,ao=q[:,:3],q[:,5:8],q[:,8:11],q[:,11];pf=np.ascontiguousarray(p,np.float32)
    base=lin(np.clip(A.bic(col0,X[...,3:5])[hit],0,1));g=A.bic(gl,X[...,3:5])[hit];ll=base@[.3,.59,.11];im=np.zeros((S,S),np.float32);im[hit]=ll;im=A.fill(im,hit);bl=cv2.GaussianBlur(im,(0,0),S/60)[hit];det=np.clip(ll/np.maximum(bl,.01),.5,1.7)
    lab=cv2.cvtColor(srgb(base).astype(np.float32).reshape(-1,1,3),cv2.COLOR_RGB2LAB).reshape(-1,3);lip=SM(17,27,lab[:,1])*SM(16.2,17.0,o[:,2])*(1-SM(20.3,21.0,o[:,2]))*(np.abs(o[:,0])<3.1)*(o[:,1]<-12.6);bagm=np.zeros(len(o));
    li,_=A.islands(R['uv'][m]);cnt=np.bincount(li);bag=[i for i in range(len(cnt)) if 1500<cnt[i]<5000];bm=np.isin(li,bag);Y,h2=A.raster(uvh[bm],np.ones((bm.sum(),3,1)),S);inm=h2[hit]
    neck=(p@n)/1000-d;up=SM(.004,.045,neck)
    out.update(face(kind,pf,o,no,base,det,g,lip,inm,up,hit,S,X,neck,ao))
    out['uvh']=uvh
    # ---- 身體
    m=(part>0)&(keep if keep is not None else True);U=R['uv'][m].copy();sq=part[m]==1;U[~sq,:,1]=1-U[~sq,:,1];U[sq]=U[sq]*[.5,.03]+[2,2];f=F[m];ar=np.linalg.norm(np.cross(P[f[:,1]]-P[f[:,0]],P[f[:,2]]-P[f[:,0]]),axis=1)/2
    uvb=A.pack(U,ar);X,hit=A.raster(uvb,np.concatenate([P[f]*1000,N[f],AO[f][...,None],R['W'][f]],2),SB);q=X[hit];out.update(body(kind,np.ascontiguousarray(q[:,:3],np.float32),q[:,3:6],q[:,7:],list(R['bones']),hit,SB,X,R,q[:,6]));out['uvb']=uvb;out['mb']=m
    return out
TONE=dict(gh=C(172,176,170),mer=C(236,206,188))
def veins(p,s,a,b):
    """只有幾處看得到：先挑區塊，再畫細線，粗細會變"""
    k=SM(.52,.70,A.fbm(p,1/45.,s+60,2));return SM(a,b,ridge(p,1/34.,s,1.3,2))*k
def ghskin(p,s=1):
    """泡水的皮膚：灰白底，青紫色的瘀斑和血管"""
    t=np.repeat(TONE['gh'][None],len(p),0);b=A.fbm(p,1/38.,s,4);t=mix(t,C(142,128,140),SM(.52,.72,b)*.55);t=mix(t,C(150,164,146),SM(.55,.75,A.fbm(p,1/60.,s+4,3))*.5);v=veins(p,s+20,.955,.995);v2=veins((p*1.8).astype(np.float32),s+31,.955,.995);t=mix(t,C(84,98,112),v*.42);t=mix(t,C(112,96,112),v2*.22);t*=(.92+.16*A.fbm(p,1/3.,s+9,3))[:,None];return t
def merskin(p,s=1):
    """白裡透紅、帶一點珍珠光的皮膚"""
    t=np.repeat(TONE['mer'][None],len(p),0);t=mix(t,C(232,176,156),SM(.5,.8,A.fbm(p,1/34.,s,3))*.30);t=mix(t,C(222,206,204),SM(.55,.8,A.fbm(p,1/52.,s+6,3))*.35);t=mix(t,C(176,186,200),veins(p,s+20,.94,.99)*.10);fr=A.worley(p,1/7.5,s+40);t=mix(t,C(176,118,92),np.exp(-(fr[:,0]/.09)**2)*(fr[:,2]<.22)*.35);t*=(.95+.10*A.fbm(p,1/2.4,s+9,3))[:,None];return t
def face(kind,p,o,no,base,det,g,lip,inm,up,hit,S,X,neck,ao):
    eye=spot(o,(3.75,-13.4,27.3),2.5,.82);E=lambda c,r,sy=1:spot(o,c,r,sy);a=np.abs(o[:,0]);rough=np.full(len(p),.5,np.float32);h=np.zeros(len(p),np.float32);d2=np.clip(det,.6,1.45)
    if kind=='gh':
        t=ghskin(p)*(d2**1.25)[:,None];t=mix(t,C(66,56,68),np.clip(eye*.95,0,1)*(.75+.5*(A.fbm(p,1/7.,3,3)-.5)));t=mix(t,C(40,26,34),np.clip(E((3.75,-13.7,26.6),1.45,.62)*.75+E((3.75,-13.7,28.8),1.3,.5)*.6,0,1));t=mix(t,C(120,104,112),np.clip(E((5.3,-11.4,20.4),2.3)*.55,0,1))
        t=mix(t,C(64,50,60),lip*.88);cr=ridge(p*[2.2,2.2,.6],1/3.2,50,1.2,2);t=mix(t,C(24,14,18),lip*SM(.86,.97,cr)*.9);h+=-.22*lip*SM(.80,.97,cr)
        # 嘴角、下巴的黑水漬，額頭髮際流下來的泥痕
        s1=np.exp(-((a-1.9)/.55)**2)*SM(19,17.5,o[:,2])+.7*np.exp(-((o[:,0]+.5)/.5)**2)*SM(17.6,16.8,o[:,2]);run=A.fbm((p*[1,1,.12]).astype(np.float32),1/2.2,61,3);t=mix(t,C(20,17,20),np.clip(s1*SM(9,14,o[:,2]),0,1)*SM(.36,.58,run)*.85*(o[:,1]<-8))
        s2=SM(.56,.72,A.fbm((p*[1,1,.07]).astype(np.float32),1/3.4,71,3))*SM(25,34,o[:,2])*(o[:,1]<2);t=mix(t,C(52,50,42),s2*.5);t=mix(t,C(150,160,150),SM(.62,.8,A.fbm(p,1/9.,81,3))*.25*(1-lip))
        cut=ridge(p,1/15.,90,2.2,3);t=mix(t,C(96,60,66),SM(.955,.99,cut)*SM(20,24,o[:,2])*.35*(a>4))
        h+=pores(p,1.35)+.10*(d2-1)+.05*veins(p,21,.955,.995);wr=ridge(p,1/2.4,95,1.4,2);h+=-.05*SM(.8,.97,wr)*(1-lip);bh,bm=beads(p,5,.30,1.9);w=(1-np.clip(eye,0,1)*.6)*(1-inm);h+=bh*w;rough=.44-.12*SM(.45,.7,A.fbm(p,1/14.,8,3))-.10*lip;rough=np.where(bm*w>.3,.10,rough);t=mix(t,t*.8,bm*w*.5)
        ins=C(30,12,16)
    else:
        w=np.array([1.,1.02,1.05]);t=np.clip(base*w,0,1);t=mix(t,merskin(p),np.full(len(p),.45));t=np.clip(t*1.12,0,1)
        t=mix(t,C(236,150,140),np.clip(E((5.0,-12.4,23.6),2.1)*.34+E((0,-17.2,22.9),1.1)*.18+E((0,-14.2,14.6),1.6)*.10,0,1));t=mix(t,C(206,82,94),lip*.62);cr=ridge(p*[2.4,2.4,.5],1/2.6,50,1.1,2);h+=-.10*lip*SM(.7,.95,cr);t=mix(t,C(150,52,66),lip*SM(.8,.97,cr)*.35)
        # 眼影：帶藍綠珠光，外側深；睫毛根部一圈深色
        lidz=np.clip(E((4.1,-13.6,29.0),1.35,.62),0,1);t=mix(t,C(122,146,158),lidz*.50);t=mix(t,C(96,74,96),np.clip(E((5.6,-12.6,28.5),1.0,.7),0,1)*.45);rim=np.clip(np.exp(-((np.linalg.norm((o-np.array([3.68,-13.4,27.3])*np.sign(o[:,:1]+1e-9).repeat(3,1)*[1,0,0]-np.array([0,-13.4,27.3]))*[.62,.3,1.15],axis=1)-1.18)/.16)**2),0,1)*(o[:,1]<-12);t=mix(t,C(58,38,40),rim*.5)
        # 太陽穴、顴骨外側、髮際的細鱗
        sm=np.clip(E((6.9,-9.2,27.6),2.1,1.35)*1.25+E((6.3,-11.0,24.4),1.35,.8)*.85+E((3.6,-13.2,33.6),2.2,.6)*.55,0,1)*SM(.38,.55,A.fbm(p,1/8.,33,3)+.22*E((6.9,-9.2,27.6),2.0,1.3));sc,idr,ed=scales(o[:,1]*7.+o[:,0]*2.2,o[:,2]*8.,3.6);k=SM(.42,.6,sm);t=mix(t,irid(idr,no,p)*(.72+.5*SM(0,.3,ed))[:,None],k*.80);h+=.34*sc*k*(sc>-5)
        h+=pores(p,.55)*(1-k)+.05*(d2-1);bh,bm=beads(p,5,.0,1.5);w=(1-np.clip(eye,0,1)*.8)*(1-inm)*(1-lip);rough=.40-.08*SM(.45,.7,A.fbm(p,1/14.,8,3))-.14*lip;rough=rough*(1-k)+.24*k;rough=np.where(bm*w>.3,.08,rough);ins=C(96,30,36)
        t=brows(t,o,p)
    # 頭皮：底下先塗成髮色，中間留一條細細的分線
    from hair import scalp_mask
    hx=np.stack([o[:,0],o[:,1],o[:,2]-1.1*(A.fbm(p,1/5.,77,2)-.35)-.5*(A.fbm(p,1/1.1,78,2)-.5)],1);sc=scalp_mask(hx)*(neck>.02)*(1-inm);hs=A.fbm(np.stack([p[:,0]*.10,p[:,1]*1.6,p[:,2]*.35],1).astype(np.float32),1.,93,3)[:,None];t=mix(t,C(16,14,16) if kind=='gh' else C(150,143,143)*(.30+1.05*hs),sc*(.94 if kind=='gh' else .92*np.clip((np.abs(o[:,0])-.10)/.22,0,1)));rough=np.where(sc>0,.86 if kind=='gh' else .6,rough)
    bs=(ghskin(p) if kind=='gh' else merskin(p));t=mix(bs,t,up);inn=np.repeat(ins[None],len(p),0)*(.7+.6*A.fbm(p,1/2.,7,3))[:,None];t=mix(t,inn,inm*1.0);rough=np.where(inm,.18,rough);nos=SM(.52,.20,ao)*(np.abs(o[:,0])<2.3)*(o[:,2]>20.2)*(o[:,2]<23.5)*(o[:,1]<-12.6);t=t*(1-nos[:,None]*np.array([.86,.95,.96]));co=np.clip(E((2.85,-13.6,18.75),.55,.7)*1.3,0,1)*(1-inm);t=mix(t,C(126,62,66) if kind=='mer' else C(40,24,30),co*.75);t=shade(t,ao,.92 if kind=='gh' else .80)
    I=np.zeros((S,S,3),np.float32);I[hit]=np.clip(srgb(t),0,1);H=np.zeros((S,S),np.float32);H[hit]=h;Rg=np.zeros((S,S),np.float32);Rg[hit]=rough;return dict(head_c=(A.fill(I,hit)*255+.5).astype(np.uint8),head_n=nr(H,X[...,:3],hit,Rg,1.))
def irid(idr,no,p):
    """珠光鱗：藍綠到紫，每片略有不同"""
    a=C(70,150,160);b=C(120,110,190);c=C(170,214,206);k=A.fbm(p,1/30.,44,2);t=mix(np.repeat(a[None],len(p),0),b,SM(.35,.7,k));return mix(t,c,SM(.55,1.,idr)*.8)*(.75+.5*idr)[:,None]
def brows(t,o,p):
    """眉毛：一根一根畫的短毛（沿眉形往外斜）"""
    a=np.abs(o[:,0]);u=(a-1.25)/(6.3-1.25);yc=29.75+1.25*np.sin(np.clip(u,0,1)*2.0)-.55*np.clip(u-.55,0,1)*2.;v=(o[:,2]-yc)/(.62-.42*np.clip(u,0,1));m=SM(1.1,.55,np.abs(v))*SM(-.03,.10,u)*SM(1.03,.86,u)*(o[:,1]<-9)
    q=np.stack([a*8.1-(o[:,2]-yc)*8.1*(.55+.9*np.clip(1-u*1.4,-.3,1)),o[:,2]*2.2,np.zeros(len(a))],1).astype(np.float32);s=A.fbm(q,1/.55,12,2);return mix(t,C(126,104,96),m*SM(.30,.70,s)*.34+m*.42)
def body(kind,p,no,W,bones,hit,S,X,R,ao):
    w=lambda *k:sum(W[:,bones.index('Bip01 '+x)] for x in k);hand=w(*[b[6:] for b in bones if 'Finger' in b or 'Hand' in b]);tipm=w(*[b[6:] for b in bones if b.endswith(('Finger02','Finger12','Finger22','Finger32','Finger42'))]);foot=w(*[b[6:] for b in bones if 'Foot' in b or 'Toe' in b]);H=dict(zip(bones,R['head']))
    h=np.zeros(len(p),np.float32);a=np.abs(p[:,0])
    nail=nails(p,no,bones,R)
    if kind=='gh':
        t=ghskin(p);t=mix(t,C(120,118,112),np.clip(hand*.3,0,1));t=mix(t,C(92,84,90),SM(.2,.9,tipm)*.55);mud=SM(.42,.66,A.fbm(p,1/16.,14,4)+.35*SM(170,20,p[:,2])+.28*tipm);t=mix(t,C(44,42,32),mud*np.clip(SM(380,40,p[:,2])+hand*.45,0,1)*.85);t=mix(t,C(44,58,34),SM(.6,.75,A.fbm(p,1/9.,19,3))*np.clip(SM(300,60,p[:,2]),0,1)*.6)
        prune=ridge(p,1/3.6,97,1.8,2);h+=-.24*SM(.72,.96,prune)*np.clip(tipm*1.3+hand*.35+foot*.5,0,1)+pores(p,1.2)-.0;h+=.10*veins(p,21,.955,.995);t=mix(t,C(28,24,24),nail*.82);h+=.18*nail;bh,bm=beads(p,5,.24,2.1);h+=bh;rough=.46-.12*SM(.45,.7,A.fbm(p,1/16.,8,3))-.12*nail;rough=np.where(bm>.3,.10,rough)
    else:
        t=merskin(p);z=p[:,2];hip=R.get('hipz',900.);ang=np.arctan2(p[:,0],-p[:,1]+R.get('axisy',0));rr=np.hypot(p[:,0],p[:,1])
        t=mix(t,C(232,160,150),np.clip(spot(p,(170,0,1330),70)*.1+tipm*.35,0,1));k=np.zeros(len(p));sc,idr,ed=scales(p[:,0]*1.0+p[:,1]*.6*np.sign(p[:,0]),z,7.0)
        k=R['scalemask'](p,no,W,bones) if 'scalemask' in R else k;t=mix(t,irid(idr,no,p)*(.66+.55*SM(0,.3,ed))[:,None],k*.95);h+=.6*sc*k*(sc>-5)+pores(p,.5)*(1-k);t=mix(t,C(228,214,214),nail*.55);h+=.12*nail;bh,bm=beads(p,5,.035,1.5);h+=bh*(1-k)*.8;rough=(.42-.08*SM(.45,.7,A.fbm(p,1/16.,8,3)))*(1-k)+.22*k-.18*nail;rough=np.where(bm*(1-k)>.3,.08,rough)
    t=shade(t,ao,.88 if kind=='gh' else .70);I=np.zeros((S,S,3),np.float32);I[hit]=np.clip(srgb(t),0,1);Q=np.zeros((S,S),np.float32);Q[hit]=h;Rg=np.zeros((S,S),np.float32);Rg[hit]=rough;return dict(body_c=(A.fill(I,hit)*255+.5).astype(np.uint8),body_n=nr(Q,X[...,:3],hit,Rg,1.))
def nails(p,no,bones,R):
    """指甲：每根手指末端背面一小塊"""
    P=R['v'];W=R['W'];o=np.zeros(len(p))
    for s in 'LR':
        for f in '01234':
            b=bones.index(f'Bip01 {s} Finger{f}2');v=P[W[:,b]>.5]*1000;j=R['head'][b]*1000
            if len(v)<8:continue
            ax=v.mean(0)-j;ax/=np.linalg.norm(ax);l=(v-j)@ax;L=l.max();rf=R['rot'][b];pa=R['head'][bones.index(f'Bip01 {s} Finger{f}1')]*1000
            hb=bones.index(f'Bip01 {s} Hand');H=R['rot'][hb];i1,i4=(R['head'][bones.index(f'Bip01 {s} Finger{x}')] for x in('1','4'));m=R['head'][bones.index(f'Bip01 {s} Finger2')]-R['head'][hb];up=np.cross(m,i1-i4)*(1 if s=='L' else -1);up/=np.linalg.norm(up)
            if f=='0':up=up*.55+(i1-i4)/np.linalg.norm(i1-i4)*-.0+np.array([0,-.6,0]);up/=np.linalg.norm(up)
            up-=ax*(up@ax);up/=np.linalg.norm(up);q=p-j;t=(q@ax)/L;side=q@np.cross(ax,up);wd=np.percentile(np.abs((v-j)@np.cross(ax,up)),92)
            o=np.maximum(o,SM(.42,.52,t)*SM(1.08,.98,t)*SM(.30,.55,no@up)*SM(1.,.78,np.abs(side)/(wd*.82))*(np.linalg.norm(q,axis=1)<L*1.4))
    return o

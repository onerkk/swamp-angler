"""守湖人家室內的貼圖 → models/house/tex/
磨石子、花磚、霧花玻璃、蕾絲、山水畫、門簾、老照片都是程式畫的（自己的圖案，不抄市售花色）；木料、皮革、草蓆是 Poly Haven（CC0）掃描後調色。
用法：python3 tools/house/tex.py <Poly Haven 貼圖資料夾> <字型資料夾> <照片資料夾>"""
import math,os,sys
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,zoom
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../');O=R+'models/house/tex/';os.makedirs(O,exist_ok=True);PH,FD,PHO=sys.argv[1:4]
rng=np.random.default_rng(1968)
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,1e-6,None)**(1/2.4)-.055)
hx=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)])
sm=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
def noise(w,h,s,seed=None,wrap=False):
    r=rng if seed is None else np.random.default_rng(seed);a=r.normal(size=(h,w));a=gaussian_filter(a,s,mode='wrap' if wrap else 'reflect');return (a-a.mean())/(a.std()+1e-9)
def fbm(w,h,s,seed,n=4):
    o=np.zeros((h,w));k=1.
    for i in range(n):o+=noise(w,h,s/2**i,seed+i)*k;k*=.55
    return o/o.std()
def save(a,n,q=82,**k):
    a=np.clip(a,0,1);im=Image.fromarray((a*255+rng.uniform(0,1,a.shape)*.999).clip(0,255).astype(np.uint8));im.save(O+n+'.webp',quality=q,method=6,**k);print(n,im.size,os.path.getsize(O+n+'.webp')//1024,'KB')
# ===== 磨石子：真的一顆顆石粒（Voronoi 角礫），磨平、打蠟。一張＝一格（銅條在四邊）
def terrazzo(S,n,base,pal,w,cover,edge,seed,chip=.55,strip=None):
    r=np.random.default_rng(seed);dens=.55+.45*sm(-1,1.2,noise(S,S,S/14,seed+5));p=[]
    while len(p)<n:
        q=r.uniform(0,S,(n*3,2));k=dens[q[:,1].astype(int),q[:,0].astype(int)]>r.uniform(0,1,len(q));p+=q[k].tolist()
    p=np.array(p[:n]);t=cKDTree(p);d=t.query(p,k=2)[0][:,1];keep=d>S/math.sqrt(n)*.34;p=p[keep];t=cKDTree(p);n=len(p)
    yy,xx=np.mgrid[0:S,0:S];jx=noise(S,S,2.2,seed+1)*1.1;jy=noise(S,S,2.2,seed+2)*1.1;q=np.stack([xx.ravel()+jx.ravel(),yy.ravel()+jy.ravel()],1);dd,ii=t.query(q,k=2,workers=2)
    g=(dd[:,1]-dd[:,0]).reshape(S,S);id_=ii[:,0].reshape(S,S);alive=r.uniform(0,1,n)<cover;gap=edge*r.uniform(.5,2.1,n)
    m=np.clip((g-gap[id_])/1.4,0,1)*alive[id_]
    c=np.array([hx(k) for k in pal]);w=np.array(w,float);pick=r.choice(len(pal),n,p=w/w.sum());cc=lin(c[pick])*r.uniform(.78,1.2,(n,1))
    vein=fbm(S,S,9,seed+9);grain=noise(S,S,.8,seed+11);st=cc[id_]*(1+.10*vein+.05*grain)[...,None]
    # 水泥底：摻細石粉
    b=lin(hx(base))*(1+.10*fbm(S,S,60,seed+20)+.05*noise(S,S,1.,seed+21))[...,None];nn=int(n*9);p2=r.uniform(0,S,(nn,2));d2,i2=cKDTree(p2).query(np.stack([xx.ravel(),yy.ravel()],1),workers=2);rr=S/math.sqrt(n)*r.uniform(.05,.16,nn);m2=(np.clip(rr[i2]-d2,0,1)*chip).reshape(S,S);c2=lin(c[r.choice(len(pal),nn,p=w/w.sum())])[i2].reshape(S,S,3);b=b*(1-m2[...,None])+c2*m2[...,None]
    a=b*(1-m[...,None])+st*m[...,None];a*=(1-.16*np.exp(-np.clip(g,0,9)/1.4)*(m>0))[...,None]
    a*=(1+.05*fbm(S,S,S/5,seed+30))[...,None]
    if strip:                                                                        # 銅條
        e=np.minimum(np.minimum(xx,S-1-xx),np.minimum(yy,S-1-yy));k=np.clip(strip-e,0,1)[...,None];a=a*(1-k)+lin(hx('#8d7445'))*(1+.12*noise(S,S,1.5,seed+40))[...,None]*k;a*=(1-.35*np.exp(-np.clip(e-strip,0,99)/2.2)*(e>=strip))[...,None]
    return srgb(np.clip(a,0,1))
save(terrazzo(1024,4300,'#a08c7c',['#ddd5c4','#c9baa0','#b08a5c','#7c4436','#3b3d3a','#8b887c','#656d5c','#d2c2b4'],[30,21,7,13,9,10,4,16],.80,1.5,7,strip=2.4),'terrazzo',84)
save(terrazzo(512,900,'#5b2b24',['#7a3b30','#a86a5c','#e0d2c0','#3a1d1a','#8c8478'],[34,22,16,14,8],.62,1.2,21,chip=.5),'terra2',82)
# ===== 灶上的花磚：四片拼一朵（自己畫的菱花紋）
def tile():
    S=512;im=Image.new('RGB',(S,S),'#ece5d2');d=ImageDraw.Draw(im);H=S//2
    def leaf(cx,cy,a,L,W,c):
        p=[];n=24
        for i in range(n+1):t=i/n;w=W*math.sin(math.pi*t)**.8;p.append((cx+math.cos(a)*L*t-math.sin(a)*w,cy+math.sin(a)*L*t+math.cos(a)*w))
        for i in range(n,-1,-1):t=i/n;w=-W*math.sin(math.pi*t)**.8;p.append((cx+math.cos(a)*L*t-math.sin(a)*w,cy+math.sin(a)*L*t+math.cos(a)*w))
        d.polygon(p,fill=c)
    d.ellipse((H-236,H-236,H+236,H+236),outline='#2f6d63',width=9)
    for i in range(8):leaf(H,H,i*math.pi/4+math.pi/8,214,26,'#4f8f79')
    for i in range(8):leaf(H,H,i*math.pi/4,196,38,'#b8432f' if i%2==0 else '#d98a3a')
    for i in range(8):leaf(H,H,i*math.pi/4,120,15,'#f0c9a0')
    d.ellipse((H-44,H-44,H+44,H+44),fill='#e0a637',outline='#8a5a1e',width=5);d.ellipse((H-16,H-16,H+16,H+16),fill='#a8412c')
    for x in(0,S):
        for y in(0,S):d.pieslice((x-86,y-86,x+86,y+86),0,360,fill='#2f6d63');d.pieslice((x-58,y-58,x+58,y+58),0,360,fill='#e0a637');d.pieslice((x-26,y-26,x+26,y+26),0,360,fill='#b8432f')
    a=lin(np.asarray(im.resize((512,512)),float)/255);yy,xx=np.mgrid[0:S,0:S]
    a=a*(1+.07*fbm(S,S,26,50))[...,None]
    crack=np.abs(fbm(S,S,14,60));a*=(1-.22*np.exp(-crack/.035))[...,None]                                                 # 釉面冰裂
    e=np.minimum(np.minimum(xx%H,H-1-xx%H),np.minimum(yy%H,H-1-yy%H));k=np.clip(4.-e,0,1)[...,None];a=a*(1-k)+lin(hx('#8c8270'))*k;a*=(1-.25*np.exp(-np.clip(e-4,0,99)/2.5)*(e>=4))[...,None]
    return srgb(np.clip(a,0,1))
save(tile(),'tile',82)
# ===== 牆：上半石灰牆（只留鏝刀痕與細紋），下半油漆牆裙（龜裂、起皮；alpha＝漆還在不在，.3＝掉光）
def ratio(im,sel=None,top=1.7,s=1.):x=lin(np.asarray(im,float)/255);x=x/(x[sel] if sel is not None else x.reshape(-1,3)).mean(0);g=x.mean(-1,keepdims=True);x=g+(x-g)*s;return srgb(np.clip(x/top,0,1))
def walls():
    im=Image.open(f'{PH}/painted_plaster_wall_diff.jpg').convert('RGB');x=lin(np.asarray(im,float)/255);x/=x.reshape(-1,3).mean(0);g=x.mean(-1);L=gaussian_filter(g,60,mode='wrap');g=(g/L-1)*1.5+1+.35*(L-1);c=np.abs(fbm(1024,1024,46,71));c2=noise(1024,1024,70,72,True);hair=np.exp(-c/.010)*sm(.55,1.5,c2);g=g*(1-.42*hair)
    x=np.clip(g,.2,1.6)[...,None]*np.ones(3);save(srgb(np.clip(x/1.7,0,1)),'plaster',80)
    d=Image.open(f'{PH}/peeling_painted_wall_diff.jpg').convert('RGB');a=np.asarray(d.filter(ImageFilter.GaussianBlur(1)),float);red=(a[...,0]-a[...,2]);m=sm(28,58,red);r=ratio(d,m>.9,1.7,.0);al=.3+.7*m;o=np.dstack([r,al]);im=Image.fromarray((np.clip(o,0,1)*255).astype(np.uint8),'RGBA');im.save(O+'dado.webp',quality=80,alpha_quality=74,method=6);print('dado',os.path.getsize(O+'dado.webp')//1024,'KB','漆還在',round(float((m>.5).mean()),3))
    Image.open(f'{PH}/peeling_painted_wall_nor.jpg').convert('RGB').resize((512,512),Image.LANCZOS).save(O+'dado_n.webp',quality=80,method=6);Image.open(f'{PH}/painted_plaster_wall_nor.jpg').convert('RGB').resize((512,512),Image.LANCZOS).save(O+'plaster_n.webp',quality=78,method=6)
walls()
# ===== 木料、皮革、草蓆
def ph(a,size,f=None,q=82,n=None,rot=0):
    im=Image.open(f'{PH}/{a}_diff.jpg').convert('RGB').resize((size,size),Image.LANCZOS)
    if rot:im=im.rotate(rot)
    x=lin(np.asarray(im,float)/255);x=f(x) if f else x;save(srgb(np.clip(x,0,1)),n or a,q)
def tone(k,s,c):
    def f(x):g=x@np.array([.2126,.7152,.0722]);x=g[...,None]+(x-g[...,None])*s;x=x/x.reshape(-1,3).mean(0);return np.clip((x-1)*c+1,.05,4)*k
    return f
ph('teak_veneer',512,tone(np.array([.150,.054,.027]),.35,1.25),84,'rose')
ph('wood_table_worn',512,tone(np.array([.150,.075,.040]),.5,1.05),82,'oldwood',90)
ph('leather_red_03',512,tone(np.array([.098,.024,.017]),.5,1.3),80,'leather')
Image.open(f'{PH}/leather_red_03_nor.jpg').convert('RGB').resize((512,512),Image.LANCZOS).save(O+'leather_n.webp',quality=82,method=6)
ph('tatami_mat_borderless',512,tone(np.array([.42,.33,.18]),.7,1.1),82,'rush')
if len(sys.argv)>4 and sys.argv[4]=='tex':sys.exit()
# ===== 圖集：掛畫、照片、春聯、門簾、蕾絲、鏡子…
W,H=2048,1024;AT=Image.new('RGBA',(W,H),(255,255,255,255))
F=lambda n,s,w=None:(lambda f:(f.set_variation_by_axes([w]) if w else None,f)[1])(ImageFont.truetype(os.path.join(FD,n),s))
BR,SE,SA,WK='YujiBoku-Regular.ttf','NotoSerifTC.ttf','NotoSansTC.ttf','LXGWWenKaiTC-Bold.ttf'
REG={}
from fontTools.ttLib import TTFont
HAS={}
def G(n,ch,s,w=None):
    if n not in HAS:HAS[n]=set(TTFont(os.path.join(FD,n)).getBestCmap())
    return F(n,s,w) if ord(ch) in HAS[n] else F(WK,s)
def put(k,im,x,y):im=im.convert('RGBA');AT.paste(im,(x,y));REG[k]=(x,y,*im.size)
def paper(w,h,c,seed,amt=.05):a=lin(hx(c))*(1+amt*fbm(w,h,max(w,h)/6,seed)+amt*.6*noise(w,h,.9,seed+7))[...,None];return np.clip(a,0,1)
def karst(w,h,seed,horizon,layers=6,far=.18):
    """水墨：一層層的石灰岩峰，山頂濃、山腳化進霧裡"""
    r=np.random.default_rng(seed);x=np.arange(w);out=np.zeros((h,w));yy=np.arange(h)[:,None]
    for L in range(layers):
        d=L/(layers-1);ridge=np.full(w,float(horizon+h*.05*d));n=int(5+3*(1-d))
        for _ in range(n):
            cx=r.uniform(-.05,1.05)*w;ww=w*r.uniform(.05,.13)*(1+.6*d);hh=h*r.uniform(.12,.40)*(.55+.75*d);sk=r.uniform(-.25,.25);u=(x-cx)/ww;u=u+sk*u*np.abs(u);ridge=np.minimum(ridge,horizon+h*.05*d-hh*np.exp(-np.abs(u)**2.6*1.1))
        ridge+=gaussian_filter(r.normal(size=w),1.2)*3.2*(1+d)+gaussian_filter(r.normal(size=w),7)*15*(.5+d);ink=.13+.62*d**1.4
        depth=yy-ridge[None];tall=h*(.10+.20*d);a=np.clip(depth/1.6,0,1)*np.exp(-np.clip(depth,0,None)/tall)*ink
        tex=noise(w,h,1.1,seed*7+L);tex=gaussian_filter(tex,(5,.7));tex/=tex.std();a*=np.clip(1+.55*tex+.25*fbm(w,h,16,seed+L*5),.15,1.9)
        a+=np.clip(depth/1.2,0,1)*np.exp(-np.clip(depth,0,None)/3.)*ink*.45
        fog=np.clip(depth/(h*.30),0,1)*(.55);out=np.maximum(out*(1-np.clip(depth/2.,0,1)*(.80-.25*d))-0*fog,0)+a
    return np.clip(out,0,.93)
def ink(w,h,seed,horizon,c='#e3d3ae'):
    p=paper(w,h,c,seed,.045);a=karst(w,h,seed,horizon);r=np.random.default_rng(seed+3);yy,xx=np.mgrid[0:h,0:w]
    wat=np.clip((yy-horizon)/(h-horizon),0,1);rip=gaussian_filter(r.normal(size=(h,w)),(1.,26));rip/=rip.std();a+=np.clip(rip-1.5,0,1)*.20*sm(.03,.25,wat)
    col=np.array([.045,.042,.040]);tint=np.array([.12,.17,.16]);k=a[...,None];return p*(1-k)+(col*k+tint*(1-k)*.6)*k
def draw(a):return Image.fromarray((srgb(np.clip(a,0,1))*255).astype(np.uint8))
def seal(d,x,y,s,t):
    d.rectangle((x,y,x+s,y+s),fill=(168,44,30));f=F(SE,int(s*.42),900)
    for i,ch in enumerate(t):d.text((x+s*(.73-.46*(i//2)),y+s*(.27+.46*(i%2))),ch,font=f,fill=(236,214,180),anchor='mm')
def boat(d,x,y,s):
    d.polygon([(x-s,y-s*.10),(x+s,y-s*.16),(x+s*.72,y+s*.13),(x-s*.70,y+s*.15)],fill=(38,34,30));d.line((x-s*.1,y-s*.1,x-s*.14,y-s*.52),fill=(40,36,32),width=max(2,int(s*.13)));d.polygon([(x-s*.36,y-s*.46),(x+s*.10,y-s*.46),(x-s*.13,y-s*.68)],fill=(52,46,38));d.line((x-s*.12,y-s*.34,x+s*1.25,y-s*.86),fill=(50,45,40),width=2);d.line((x+s*1.25,y-s*.86,x+s*1.27,y+s*.05),fill=(90,84,76),width=1)
im=draw(ink(400,980,11,690));d=ImageDraw.Draw(im);boat(d,150,800,34)
for i,ch in enumerate('千峰映碧'):d.text((338,96+i*62),ch,font=F(BR,58),fill=(34,30,27),anchor='mm')
for i,ch in enumerate('守湖人題'):d.text((280,110+i*27),ch,font=F(BR,24),fill=(52,46,40),anchor='mm')
seal(d,266,226,30,'湖月之印');put('scroll',im,8,8)
im=draw(ink(900,420,29,300,'#e6d9b9'));d=ImageDraw.Draw(im);boat(d,300,352,26);boat(d,520,340,17)
for i,ch in enumerate('湖光山色'):d.text((838,58+i*56),ch,font=F(BR,50),fill=(34,30,27),anchor='mm')
seal(d,824,286,28,'湖月新村');put('wide',im,420,8)
def photo(f,w,h,sep,fade):
    im=Image.open(os.path.join(PHO,f)).convert('RGB');r=w/h;a,b=im.size;cw=min(a,int(b*r));ch=min(b,int(a/r));im=im.crop(((a-cw)//2,(b-ch)//2,(a-cw)//2+cw,(b-ch)//2+ch)).resize((w,h),Image.LANCZOS);x=lin(np.asarray(im,float)/255);g=(x@np.array([.2126,.7152,.0722]))[...,None];x=x*(1-sep)+g*np.array([1.12,.96,.74])*sep;x=x*(1-fade)+fade*np.array([.42,.34,.22]);x*=(1+.03*noise(w,h,.8,3))[...,None];return draw(x)
def matted(f,w,h,m,sep,fade,cap=None):
    im=draw(paper(w,h,'#e9e2cd',w+h,.03));im.paste(photo(f,w-2*m,h-2*m-(16 if cap else 0),sep,fade),(m,m))
    if cap:ImageDraw.Draw(im).text((w/2,h-m*.5-8),cap,font=F(WK,20),fill=(70,60,48),anchor='mm')
    return im
fs=sorted(x for x in os.listdir(PHO) if x.endswith('.jpg'));put('p1',matted(fs[0],292,220,18,.95,.12,'湖月碼頭　民國五十八年'),420,440);put('p2',matted(fs[1%len(fs)],292,220,18,.35,.18,'村口'),724,440);put('p3',matted(fs[2%len(fs)],292,220,18,.9,.10,'出海'),1028,440)
# 獎狀
im=draw(paper(420,300,'#f0e3bd',77,.03));d=ImageDraw.Draw(im);d.rectangle((10,10,409,289),outline=(168,44,30),width=7);d.rectangle((22,22,397,277),outline=(190,140,60),width=2);d.text((210,58),'獎　狀',font=F(SE,44,900),fill=(150,36,26),anchor='mm')
for i,s in enumerate(('湖月新村釣魚大賽','榮獲　第　一　名','特頒此狀　以資鼓勵')):d.text((210,112+i*42),s,font=F(WK,28 if i==1 else 23),fill=(50,38,30),anchor='mm')
d.text((130,252),'中華民國六十二年秋',font=F(WK,17),fill=(70,56,44),anchor='mm');seal(d,320,224,44,'湖月村印');put('cert',im,1212,672)
def red(ch,s,w=900,f=BR):
    im=Image.new('RGB',(s,s));a=paper(s,s,'#b3241b',ord(ch[0]),.06);im=draw(a);d=ImageDraw.Draw(im);d.rectangle((s*.045,s*.045,s*.955,s*.955),outline=(214,164,70),width=max(2,s//60));d.text((s/2,s*.47),ch,font=F(f,int(s*.70)),fill=(28,20,14),anchor='mm');return im
put('fu',red('福',190),1848,240);put('chun',red('春',190),1848,442)
im=draw(paper(96,220,'#b3241b',91,.06));d=ImageDraw.Draw(im);d.rectangle((5,5,90,214),outline=(214,164,70),width=2)
for i,ch in enumerate('灶君公'):d.text((48,44+i*62),ch,font=G(BR,ch,56),fill=(28,20,14),anchor='mm')
put('zao',im,1848,8)
# 門簾：藍染，浪與魚
def noren(w=460,h=560):
    im=Image.new('L',(w*2,h*2),0);d=ImageDraw.Draw(im)
    for r in range(7):
        for c in range(-1,8):
            x=c*150+(75 if r%2 else 0);y=h*2-40-r*46
            for k in range(4):q=74-k*18;d.arc((x-q,y-q,x+q,y+q),180,360,fill=235,width=6)
    def fish(x,y,s,a):
        pts=[(-1,0),(-.55,-.30),(.05,-.36),(.55,-.14),(.78,-.10),(1.12,-.36),(1.02,0),(1.12,.36),(.78,.10),(.55,.14),(.05,.36),(-.55,.30)];p=[(x+s*(u*math.cos(a)-v*math.sin(a)),y+s*(u*math.sin(a)+v*math.cos(a))) for u,v in pts];d.polygon(p,fill=240)
        for i in range(4):u=-.25+i*.24;q=[(x+s*((u+.07*math.cos(t))*math.cos(a)-(.24*math.sin(t))*math.sin(a)),y+s*((u+.07*math.cos(t))*math.sin(a)+(.24*math.sin(t))*math.cos(a))) for t in np.linspace(-1.2,1.2,8)];d.line(q,fill=0,width=6)
        e=(x+s*(-.70*math.cos(a)+.06*math.sin(a)),y+s*(-.70*math.sin(a)-.06*math.cos(a)));d.ellipse((e[0]-7,e[1]-7,e[0]+7,e[1]+7),fill=0)
    fish(300,360,150,-.32);fish(640,560,120,-.05);fish(250,640,92,.22);d.ellipse((610,90,790,270),outline=240,width=10);d.ellipse((636,116,764,244),fill=236)
    m=np.asarray(im.resize((w,h),Image.LANCZOS),float)/255;m=np.clip(gaussian_filter(m,.7)*(1+.10*noise(w,h,2.,5)),0,1);base=lin(hx('#1f3a5c'))*(1+.16*fbm(w,h,40,6)+.06*noise(w,h,.8,8))[...,None];x=base*(1-m[...,None]*.93)+lin(hx('#d9d6c6'))*m[...,None]*.93;yy,xx=np.mgrid[0:h,0:w];x*=(1+.05*np.sin(xx*math.pi)*1.)[...,None];x*=(1-.35*np.exp(-np.minimum(yy,h-1-yy)/2.))[...,None];return draw(x)
put('noren',noren(),1336,8)
# 蕾絲（alpha）
def lace(w=512,h=256):
    S=3;im=Image.new('L',(w*S,h*S),255);d=ImageDraw.Draw(im);U=w*S/8
    for y in range(int(h*S*.20),h*S,15):
        for x in range(0,w*S+15,15):q=x+(7 if (y//15)%2 else 0);d.ellipse((q-4,y-4,q+4,y+4),fill=0)
    for i in range(-1,9):
        cx=i*U+U/2;cy=h*S*.55;d.ellipse((cx-U*.42,cy-U*.42,cx+U*.42,cy+U*.42),fill=0)
        for k in range(8):a=k*math.pi/4;d.line((cx,cy,cx+math.cos(a)*U*.44,cy+math.sin(a)*U*.44),fill=255,width=7);d.ellipse((cx+math.cos(a)*U*.24-U*.105,cy+math.sin(a)*U*.24-U*.105,cx+math.cos(a)*U*.24+U*.105,cy+math.sin(a)*U*.24+U*.105),fill=255)
        d.ellipse((cx-U*.10,cy-U*.10,cx+U*.10,cy+U*.10),fill=255);d.ellipse((cx-U*.04,cy-U*.04,cx+U*.04,cy+U*.04),fill=0)
        for k in range(6):a=k*math.pi/3;d.ellipse((cx+U/2+math.cos(a)*U*.10-6,h*S*.30+math.sin(a)*U*.10-6,cx+U/2+math.cos(a)*U*.10+6,h*S*.30+math.sin(a)*U*.10+6),fill=0)
    m=np.asarray(im,float)/255;yy,xx=np.mgrid[0:h*S,0:w*S];edge=h*S*.86+np.abs(np.sin(xx/(U/2)*math.pi))*h*S*.11;m=np.where(yy>edge,0,m);m=np.where(np.abs(yy-edge+7)<8,1,m);al=np.asarray(Image.fromarray((m*255).astype(np.uint8)).resize((w,h),Image.LANCZOS),float)/255;c=np.ones((h,w,3))*hx('#efe8d6')*(.90+.10*al[...,None]);return Image.fromarray((np.dstack([c,al])*255).clip(0,255).astype(np.uint8),'RGBA')
put('lace',lace(),420,672)
# 霧花玻璃（海棠花）：亮度＝透光的起伏
def begonia(s=256):
    im=Image.new('L',(s*2,s*2),118);d=ImageDraw.Draw(im);r=np.random.default_rng(4)
    for x in range(-1,3):
        for y in range(-1,3):
            cx=(x+.5*(y%2))*s;cy=y*s*.86+40
            for k in range(4):a=k*math.pi/2+.4;q=s*.21;ex=cx+math.cos(a)*q;ey=cy+math.sin(a)*q;d.ellipse((ex-q*.86,ey-q*.86,ex+q*.86,ey+q*.86),fill=170,outline=232,width=5)
            d.ellipse((cx-13,cy-13,cx+13,cy+13),fill=240)
            for k in range(3):a=k*2.1+1;ex=cx+math.cos(a)*s*.48;ey=cy+math.sin(a)*s*.48;d.ellipse((ex-22,ey-12,ex+22,ey+12),fill=150,outline=212,width=3)
    a=np.asarray(im.resize((s,s),Image.LANCZOS),float)/255;a=a+.05*noise(s,s,1.2,7);g=np.repeat(np.clip(a,0,1)[...,None],3,2);return Image.fromarray((g*255).astype(np.uint8))
put('frost',begonia(),944,672)
# 贈鏡：紅字
im=Image.new('RGB',(300,250),(46,54,56));d=ImageDraw.Draw(im)
for i,ch in enumerate('喬遷誌慶'):d.text((60+i*60,120),ch,font=F(SE,46,900),fill=(186,36,28),anchor='mm')
d.text((150,206),'湖月新村全體鄰居　敬賀',font=F(WK,20),fill=(186,60,44),anchor='mm');d.line((30,168,270,168),fill=(186,150,80),width=3);d.arc((90,24,210,88),180,360,fill=(196,160,90),width=4);d.ellipse((140,34,160,54),fill=(196,50,36));put('mirror',im,1740,644)
def label(t,c,b):
    im=draw(paper(150,150,b,sum(map(ord,t)),.05));d=ImageDraw.Draw(im);d.rectangle((8,8,141,141),outline=c,width=5);f=F(SE,54,900)
    for i,ch in enumerate(t):d.text((75+(i-(len(t)-1)/2)*58,72),ch,font=f,fill=c,anchor='mm')
    return im
for i,(t,c,b) in enumerate((('茶葉',(120,28,20),'#d9b768'),('魚餌',(24,60,48),'#cfd3ad'),('冰糖',(150,40,30),'#ecdcc0'),('手記',(40,34,30),'#e8dfc6'))):put('lab%d'%i,label(t,c,b).resize((84,84),Image.LANCZOS),420+i*92 if i<3 else 852,934)
# 配電箱、開關
im=draw(paper(150,190,'#cfc8b4',300,.04));d=ImageDraw.Draw(im);d.rectangle((6,6,143,183),outline=(110,104,92),width=4);d.rectangle((24,24,126,110),fill=(58,54,48));[d.rectangle((34+i*32,36,56+i*32,98),fill=(30,28,26),outline=(120,112,98),width=2) for i in range(3)];[d.rectangle((40+i*32,46,50+i*32,66),fill=(196,186,160)) for i in range(3)];d.text((75,140),'危險',font=F(SA,34,800),fill=(170,36,26),anchor='mm');put('fuse',im.resize((68,84),Image.LANCZOS),700,934)
im=draw(paper(90,110,'#e2dbc6',301,.03));d=ImageDraw.Draw(im);d.rectangle((3,3,86,106),outline=(150,142,124),width=3);d.rectangle((28,28,62,82),fill=(214,205,184),outline=(120,112,98),width=3);d.line((30,55,60,55),fill=(120,112,98),width=2);put('switch',im.resize((68,84),Image.LANCZOS),776,934)
AT.save(O+'decor.webp',quality=84,alpha_quality=80,method=6,exact=True);print('decor',os.path.getsize(O+'decor.webp')//1024,'KB')
import json;json.dump(dict(size=[W,H],reg=REG),open(os.path.dirname(os.path.abspath(__file__))+'/decor.json','w'),separators=(',',':'))
AT.convert('RGB').save('/tmp/decor.png')

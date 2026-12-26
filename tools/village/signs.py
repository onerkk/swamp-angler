"""眷村的字與布：招牌、村門、春聯、門牌、菜單、公布欄、牆上的彩繪、花布與衣服。字、圖案、聯句都是自己寫的，字型是 Google Fonts 的 OFL 開源字型。
用法：python3 tools/village/signs.py <字型資料夾> models/village/tex/     （字型檔名見 F）"""
import math,sys,os,io
import numpy as np
import cairocffi as cairo
from PIL import Image,ImageDraw,ImageFont,ImageFilter
rng=np.random.default_rng(712)
W,H=2048,1024
# 名稱：x, y, 寬, 高（像素，左上角起算）。build.py 也讀這張表
REG=dict(gate=(0,0,1024,176),shop=(0,180,1024,220),food=(0,404,1024,220),menu=(0,628,700,268),papers=(1028,0,560,300),board=(1028,304,420,84),
 pillarL=(1592,0,120,560),pillarR=(1716,0,120,560),c1L=(1840,0,100,520),c1R=(1944,0,100,520),c1T=(1452,304,136,44),c2T=(1452,352,136,44),c2L=(1028,392,84,430),c2R=(1116,392,84,430),
 fu=(1204,400,190,190),chun=(1398,400,190,190),man=(1204,594,190,190),plate1=(1398,594,186,120),plate2=(1398,718,186,120),plate3=(1588,564,186,120),plate4=(1588,688,186,120),
 bait=(1778,564,268,150),home=(1778,718,268,96),mural=(704,628,320,396),fish=(1204,842,500,180),kids=(1708,818,338,204),slogan=(0,900,700,120),glassA=(1028,826,84,196),glassB=(1116,826,84,196))
F=dict(kai='LXGWWenKaiTC-Bold.ttf',boku='YujiBoku-Regular.ttf',mai='YujiMai-Regular.ttf',serif='NotoSerifTC.ttf',sans='NotoSansTC.ttf',hand='Iansui-Regular.ttf')
def font(k,s,w=900):
    f=ImageFont.truetype(os.path.join(FD,F[k]),s)
    if k in('serif','sans'):f.set_variation_by_axes([w])
    return f
def noise(w,h,cells,seed=0):
    r=np.random.default_rng(seed+cells*7);a=np.zeros((h,w),np.float32);amp=1;tot=0
    for o in range(5):
        cx=max(2,int(cells*2**o));cy=max(2,int(cells*2**o*h/w))
        if cx>w:break
        g=Image.fromarray((r.random((cy,cx))*255).astype(np.uint8)).resize((w,h),Image.BICUBIC);a+=np.asarray(g,np.float32)/255*amp;tot+=amp;amp*=.55
    a/=tot;return (a-a.min())/(a.max()-a.min())
def aged(im,rust=0.,fade=.25,scratch=.35,seed=1,base=(120,112,98)):
    """做舊：褪色、下緣髒、直向水痕、掉漆露底"""
    w,h=im.size;a=np.asarray(im.convert('RGBA'),np.float32).copy();n1=noise(w,h,5,seed)[...,None];n2=noise(w,h,40,seed+1)[...,None];st=noise(w,max(2,h//24),60,seed+2);st=np.asarray(Image.fromarray((st*255).astype(np.uint8)).resize((w,h),Image.BICUBIC),np.float32)[...,None]/255
    y=np.linspace(0,1,h)[:,None,None];c=a[...,:3];g=c.mean(-1,keepdims=True);c=c*(1-fade)+(g*.55+np.array([238,228,205])*.45)*fade
    c*=1-.30*np.clip(n1*1.4-.45,0,1)-.24*np.clip(st*1.5-.75,0,1)*(.4+.6*y)-.12*y**3
    pk=np.clip((n2*.65+n1*.35-(1-scratch*.62))*26,0,1);b=np.array(base,float)
    if rust:b=np.array([112,58,28]);rk=np.clip((n1*.6+n2*.4-(1-rust*.55))*9,0,1);c=c*(1-rk*.75)+np.array([140,74,36])*(.6+.6*n2)*rk*.75
    c=c*(1-pk)+b*(.7+.5*n2)*pk;a[...,:3]=np.clip(c,0,255);return Image.fromarray(a.astype(np.uint8))
CMAP={}
def has(f,ch):
    if f.path not in CMAP:from fontTools.ttLib import TTFont;CMAP[f.path]=set(TTFont(f.path,lazy=True).getBestCmap())
    return ord(ch) in CMAP[f.path]
def grid(im,box,chars,base,fill,vertical=True,shadow=None,dy=0):
    d=ImageDraw.Draw(im);x,y,w,h=box;n=len(chars)
    for i,ch in enumerate(chars):
        fnt=base if ch in ' 　' or has(base,ch) else font('kai',base.size)                  # 毛筆字型缺的字改用楷體
        cx,cy=(x+w/2,y+h*(i+.5)/n) if vertical else (x+w*(i+.5)/n,y+h/2)
        if shadow:d.text((cx+shadow[0],cy+shadow[0]+dy),ch,font=fnt,fill=shadow[1],anchor='mm')
        d.text((cx,cy+dy),ch,font=fnt,fill=fill,anchor='mm')
def panel(w,h,c):return Image.new('RGBA',(w,h),(*c,255))
def redpaper(w,h,seed):
    im=panel(w,h,(186,26,22));a=np.asarray(im,np.float32).copy();n=noise(w,h,18,seed)[...,None];a[...,:3]*=.86+.26*n
    r=np.random.default_rng(seed)
    for _ in range(int(w*h/70)):a[r.integers(h),r.integers(w),:3]+=np.array([60,50,10])*r.random()   # 灑金
    return Image.fromarray(np.clip(a,0,255).astype(np.uint8))
def worn(im,seed,edge=5,k=.35):
    """紙張：褪成粉紅、邊緣缺角起毛"""
    w,h=im.size;a=np.asarray(im,np.float32).copy();n=noise(w,h,9,seed);n2=noise(w,h,30,seed+3);y=np.linspace(0,1,h)[:,None];f=np.clip((n*.7+y*.45-.42)*1.2,0,1)*k
    a[...,:3]=a[...,:3]*(1-f[...,None])+np.array([222,150,132])*f[...,None];ax=np.minimum(np.arange(w),w-1-np.arange(w))[None,:];ay=np.minimum(np.arange(h),h-1-np.arange(h))[:,None];d=np.minimum(ax,ay)
    a[...,3]=np.where(d+1.<edge*np.clip(n2*2.1-.75,0,1.),0,255);return Image.fromarray(np.clip(a,0,255).astype(np.uint8))
def ctx(w,h):s=cairo.ImageSurface(cairo.FORMAT_ARGB32,w,h);return s,cairo.Context(s)
def topil(s):
    w,h=s.get_width(),s.get_height();a=np.frombuffer(bytes(s.get_data()),np.uint8).reshape(h,w,4).astype(np.float32);al=a[...,3:4];rgb=np.where(al>0,a[...,2::-1]*255/np.maximum(al,1),0);return Image.fromarray(np.dstack([np.clip(rgb,0,255),al]).astype(np.uint8),'RGBA')
def flower(c,x,y,r,col,mid=(.95,.78,.22),n=6,rot=0,edge=None):
    for layer,(k,t) in enumerate(((1.,1.),(.68,1.18),(.40,1.32))):
        for i in range(n):
            a=rot+i*2*math.pi/n+layer*.5;c.save();c.translate(x+math.cos(a)*r*.48*k,y+math.sin(a)*r*.48*k);c.rotate(a);c.scale(r*.52*k,r*.40*k);c.arc(0,0,1,0,7);c.restore()
            q=[min(1,v*t) for v in col];c.set_source_rgb(*q);c.fill_preserve();c.set_source_rgba(*(edge or [v*.55 for v in col]),.75);c.set_line_width(max(1.2,r*.035));c.stroke()
    for i in range(9):a=i*.7;c.arc(x+math.cos(a)*r*.12,y+math.sin(a)*r*.12,r*.045,0,7);c.set_source_rgb(*mid);c.fill()
def leaf(c,x,y,r,a,col,e=.8):
    c.save();c.translate(x,y);c.rotate(a);c.move_to(0,0);c.curve_to(r*.35,-r*.42,r*.8,-r*.3,r,0);c.curve_to(r*.8,r*.3,r*.35,r*.42,0,0);c.set_source_rgb(*col);c.fill_preserve();c.set_source_rgba(col[0]*.45,col[1]*.45,col[2]*.45,e);c.set_line_width(r*.045);c.stroke();c.move_to(0,0);c.line_to(r*.85,0);c.stroke();c.restore()
def fishy(c,x,y,L,cols,flip=1):
    c.save();c.translate(x,y);c.scale(L*flip,L)
    c.move_to(-.5,0);c.curve_to(-.30,-.26,.12,-.24,.34,-.03);c.line_to(.56,-.17);c.curve_to(.50,0,.50,0,.56,.17);c.line_to(.34,.03);c.curve_to(.12,.24,-.30,.24,-.5,0);c.set_source_rgb(*cols[0]);c.fill_preserve();c.set_source_rgb(*cols[2]);c.set_line_width(.014);c.stroke()
    for j in range(4):
        for i in range(8-j%2):c.arc(-.22+i*.065+(j%2)*.032,-.09+j*.06,.034,-1.2,1.2);c.set_source_rgb(*cols[1]);c.set_line_width(.012);c.stroke()
    c.move_to(-.08,-.19);c.curve_to(.02,-.34,.14,-.30,.17,-.13);c.set_source_rgb(*cols[1]);c.fill();c.move_to(-.28,-.17);c.curve_to(-.20,-.06,-.20,.06,-.28,.17);c.set_source_rgb(*cols[2]);c.stroke()
    c.arc(-.36,-.045,.034,0,7);c.set_source_rgb(1,1,.96);c.fill();c.arc(-.365,-.045,.017,0,7);c.set_source_rgb(.05,.05,.08);c.fill();c.restore()
def main():
    A=Image.new('RGBA',(W,H),(0,0,0,0));put=lambda k,im:(im.size==REG[k][2:] or sys.exit(k+' 尺寸'),A.paste(im,REG[k][:2]))
    # 村門橫額：白灰水泥上紅字
    x,y,w,h=REG['gate'];im=panel(w,h,(226,220,204));d=ImageDraw.Draw(im);d.rectangle((14,14,w-15,h-15),outline=(150,34,26),width=6);grid(im,(150,0,w-300,h),'湖月新村',font('kai',126),(168,26,20),False,dy=-4)
    for cx in(82,w-82):
        for a in range(10):q=a*math.pi/5;d.polygon([(cx+44*math.cos(q),88+44*math.sin(q)),(cx+17*math.cos(q+.31),88+17*math.sin(q+.31)),(cx+17*math.cos(q-.31),88+17*math.sin(q-.31))],fill=(168,26,20))
        d.ellipse((cx-16,72,cx+16,104),fill=(226,220,204),outline=(168,26,20),width=4)
    put('gate',aged(im,seed=3,scratch=.52,fade=.12,base=(142,136,124)))
    for k,t,s in(('pillarL','湖光照我家',11),('pillarR','漁火伴月明',12)):
        x,y,w,h=REG[k];im=panel(w,h,(38,84,132));grid(im,(0,14,w,h-28),t,font('kai',92),(238,234,220));put(k,aged(im,seed=s,scratch=.55,fade=.22,base=(196,190,176)))
    # 店招：鐵皮手寫
    x,y,w,h=REG['shop'];im=panel(w,h,(232,224,200));d=ImageDraw.Draw(im);d.rectangle((0,h-52,w,h),fill=(26,74,116));d.rectangle((8,8,w-9,h-9),outline=(26,74,116),width=5)
    grid(im,(110,4,w-330,h-58),'湖月釣具行',font('serif',138),(176,24,18),False,(4,(70,30,20,150)),dy=-6);d.text((w/2,h-27),'活 餌 ・ 魚 線 ・ 浮 標 ・ 路 亞 ・ 修 竿 換 環',font=font('sans',32,700),fill=(240,236,222),anchor='mm')
    s,c=ctx(230,150);fishy(c,118,76,170,((.82,.30,.14),(.98,.82,.55),(.20,.10,.10)));im.alpha_composite(topil(s),(w-222,8));put('shop',aged(im,rust=.62,seed=21,scratch=.40,fade=.2))
    x,y,w,h=REG['food'];im=panel(w,h,(236,196,88));d=ImageDraw.Draw(im);d.rectangle((0,h-54,w,h),fill=(158,24,20));grid(im,(70,2,w-140,h-58),'湖畔食堂',font('kai',150),(160,22,18),False,(4,(110,60,10,150)),dy=-8)
    d.text((w/2,h-28),'鮮魚湯  陽春麵  滷味  熱炒  冰豆漿',font=font('sans',34,700),fill=(250,236,196),anchor='mm');put('food',aged(im,rust=.42,seed=33,scratch=.36,fade=.22))
    # 牆上一條一條的紅紙菜單
    x,y,w,h=REG['menu'];im=Image.new('RGBA',(w,h),(0,0,0,0))
    for i,(t,p) in enumerate((('陽春麵','三十'),('麻醬麵','四十'),('鱸魚湯','八十'),('滷味','五十'),('蔥油餅','廿五'),('炸湖蝦','七十'),('燙青菜','三十'),('豬油飯','廿五'),('酸辣湯','三五'),('冰豆漿','十五'))):
        q=redpaper(62,256,50+i) if i%3 else panel(62,256,(236,226,196));col=(28,16,14) if i%3 else (150,22,18);grid(q,(0,8,62,166),t,font('hand' if i%2 else 'kai',46),col);ImageDraw.Draw(q).line((12,180,50,180),fill=col,width=2);grid(q,(0,186,62,64),p,font('kai',26),col);im.alpha_composite(worn(q,70+i,4,.30).rotate(rng.uniform(-1.2,1.2),Image.BICUBIC,expand=False),(4+i*70,6))
    put('menu',im)
    # 公布欄：軟木底、一張張公告
    x,y,w,h=REG['papers'];im=panel(w,h,(120,94,62));a=np.asarray(im,np.float32).copy();a[...,:3]*=(.8+.4*noise(w,h,90,5))[...,None];im=Image.fromarray(np.clip(a,0,255).astype(np.uint8))
    for i,(t,px,py,pw,ph,c_,n) in enumerate((('今日委託',14,12,128,150,(238,230,206),6),('湖況通報',154,20,116,120,(226,216,186),5),('釣魚大賽',284,10,140,168,(240,214,190),7),('尋物啟事',440,22,106,122,(232,226,210),4),('停水通知',22,176,140,108,(214,226,222),4),('收購漁獲',180,156,96,126,(242,224,150),5),('中秋晚會',290,192,128,96,(236,170,160),3),('渡船時刻',430,160,118,126,(236,232,214),6))):
        q=panel(pw,ph,c_);d=ImageDraw.Draw(q);d.text((pw/2,20),t,font=font('serif' if i%2 else 'kai',22),fill=(130,24,18) if i%3 else (30,44,80),anchor='mm')
        for j in range(n):d.rectangle((10,38+j*((ph-52)/n),10+(pw-20)*(1 if j<n-1 else .5)*(.82+.18*rng.random()),40+j*((ph-52)/n)),fill=(74,66,58,255))
        q=worn(q,90+i,3,.12).rotate(rng.uniform(-3,3),Image.BICUBIC,expand=True);sh=Image.new('RGBA',q.size,(20,12,6,255));sh.putalpha(q.split()[3].point(lambda v:v*.5).filter(ImageFilter.GaussianBlur(3)));im.alpha_composite(sh,(px+3,py+4));im.alpha_composite(q,(px,py))
    put('papers',aged(im,seed=44,scratch=.1,fade=.10))
    x,y,w,h=REG['board'];im=panel(w,h,(34,92,72));grid(im,(30,0,w-60,h),'湖月新村公布欄',font('kai',54),(240,232,204),False,dy=-2);put('board',aged(im,seed=51,scratch=.45,base=(130,116,92)))
    # 春聯：黑字紅紙，曬了一年褪成粉紅
    for k,t,s,f in(('c1L','湖清魚躍家家樂',201,'boku'),('c1R','春暖花開戶戶安',202,'boku'),('c2L','天增歲月人增壽',203,'mai'),('c2R','春滿乾坤福滿門',204,'mai')):
        x,y,w,h=REG[k];im=redpaper(w,h,s);grid(im,(0,10,w,h-20),t,font(f,int(w*.72)),(22,14,12));put(k,worn(im,s,7,.42 if k[1]=='1' else .75))
    for k,t,s in(('c1T','年年有餘',211),('c2T','五福臨門',212)):x,y,w,h=REG[k];im=redpaper(w,h,s);grid(im,(4,0,w-8,h),t,font('boku',29),(22,14,12),False);put(k,worn(im,s,4,.4 if k=='c1T' else .7))
    for k,t,s in(('fu','福',221),('chun','春',222),('man','滿',223)):
        x,y,w,h=REG[k];im=redpaper(w,h,s);d=ImageDraw.Draw(im);d.rectangle((9,9,w-10,h-10),outline=(214,168,70),width=4);q=Image.new('RGBA',(w,h),(0,0,0,0));ImageDraw.Draw(q).text((w/2,h/2),t,font=font('boku',128),fill=(24,14,10) if k!='fu' else (226,182,78),anchor='mm');im.alpha_composite(q.rotate(45,Image.BICUBIC));put(k,worn(im,s,5,.38))
    for k,t in(('plate1','7'),('plate2','12'),('plate3','23'),('plate4','36')):
        x,y,w,h=REG[k];im=panel(w,h,(24,78,140) if k!='plate4' else (30,104,74));d=ImageDraw.Draw(im);d.rounded_rectangle((6,6,w-7,h-7),10,outline=(236,236,228),width=4);d.text((w/2,28),'湖月新村',font=font('sans',26,700),fill=(240,240,232),anchor='mm');d.text((w/2-14,78),t,font=font('sans',66,900),fill=(240,240,232),anchor='mm');d.text((w-34,90),'號',font=font('sans',26,700),fill=(240,240,232),anchor='mm');put(k,aged(im,rust=.35,seed=60+int(t),scratch=.22,fade=.16))
    x,y,w,h=REG['bait'];im=panel(w,h,(206,58,38));grid(im,(8,2,w-16,96),'活餌',font('serif',86),(250,238,200),False,dy=-4);ImageDraw.Draw(im).text((w/2,122),'蚯蚓・紅蟲・湖蝦',font=font('sans',25,700),fill=(250,238,200),anchor='mm');put('bait',aged(im,rust=.5,seed=71,scratch=.35))
    x,y,w,h=REG['home'];im=panel(w,h,(96,66,40));a=np.asarray(im,np.float32).copy();a[...,:3]*=(.72+.5*np.asarray(Image.fromarray((noise(24,h,20,9)*255).astype(np.uint8)).resize((w,h)),np.float32)/255)[...,None];im=Image.fromarray(np.clip(a,0,255).astype(np.uint8));grid(im,(20,0,w-40,h),'守湖人家',font('kai',58),(236,206,130),False,dy=-3);put('home',aged(im,seed=73,scratch=.2,fade=.08))
    # 彩繪牆：自己畫的魚、花、太陽、浪
    x,y,w,h=REG['mural'];s,c=ctx(w,h);r=np.random.default_rng(8);wave=[(.10,.42,.60),(.16,.58,.66),(.96,.90,.78),(.12,.36,.54)]
    for j in range(7):
        yy=h-14-j*17
        for i in range(-1,12):
            for q,col in enumerate(wave):c.arc(i*34+(j%2)*17,yy+6,19-q*5,math.pi,0);c.set_source_rgb(*col);c.fill()
    c.arc(238,76,42,0,7);c.set_source_rgb(.94,.44,.16);c.fill()
    for i in range(16):a=i*math.pi/8;c.move_to(238+50*math.cos(a),76+50*math.sin(a));c.line_to(238+(68 if i%2 else 78)*math.cos(a),76+(68 if i%2 else 78)*math.sin(a));c.set_source_rgb(.95,.68,.20);c.set_line_width(7);c.set_line_cap(1);c.stroke()
    fishy(c,140,196,214,((.90,.28,.18),(.98,.80,.30),(.16,.10,.22)));fishy(c,214,268,116,((.18,.52,.68),(.94,.92,.80),(.08,.14,.28)),-1);fishy(c,78,278,84,((.96,.72,.22),(.86,.30,.20),(.20,.12,.10)))
    for fx,fy,fr,col in((54,66,40,(.88,.30,.46)),(120,40,26,(.96,.92,.86)),(30,140,24,(.94,.60,.20)),(286,176,24,(.86,.34,.52))):
        for k in range(3):leaf(c,fx,fy,fr*1.35,k*2.1+fx,(.20,.48,.28))
        flower(c,fx,fy,fr,col,rot=fx)
    im=topil(s);a=np.asarray(im,np.float32).copy();n=noise(w,h,26,31)*.6+noise(w,h,6,32)*.4;a[...,3]*=np.clip((.80-n)*9,0,1)*.93;put('mural',Image.fromarray(a.astype(np.uint8)))
    # 粉筆塗鴉
    x,y,w,h=REG['kids'];im=Image.new('RGBA',(w,h),(0,0,0,0));d=ImageDraw.Draw(im);wh=(244,242,232,255)
    d.arc((30,60,170,150),200,520,fill=wh,width=5);d.line((160,86,196,62),fill=wh,width=5);d.line((160,124,196,148),fill=wh,width=5);d.line((196,62,186,105),fill=wh,width=5);d.line((186,105,196,148),fill=wh,width=5);d.ellipse((52,90,62,100),fill=wh);d.arc((80,30,128,72),180,360,fill=(240,190,90,255),width=5)
    for i in range(3):d.arc((14+i*4,20+i*22,30+i*4,36+i*22),0,360,fill=(150,210,240,255),width=3)
    d.ellipse((240,40,284,84),outline=(250,170,150,255),width=5);d.line((262,84,262,146),fill=(250,170,150,255),width=5);d.line((226,104,298,104),fill=(250,170,150,255),width=5);d.line((262,146,238,188),fill=(250,170,150,255),width=5);d.line((262,146,288,188),fill=(250,170,150,255),width=5);d.text((112,176),'大魚！',font=font('hand',40),fill=wh,anchor='mm')
    a=np.asarray(im,np.float32).copy();a[...,3]*=np.clip((noise(w,h,150,41)-.28)*3.2,0,1)*.8;put('kids',Image.fromarray(a.astype(np.uint8)))
    x,y,w,h=REG['slogan'];im=Image.new('RGBA',(w,h),(0,0,0,0));grid(im,(0,0,w,h),'愛惜湖水年年有魚',font('serif',80),(34,66,122,255),False,dy=-4);a=np.asarray(im,np.float32).copy();a[...,3]*=np.clip((.70-noise(w,h,34,42)*.7-noise(w,h,6,43)*.25)*8,0,1)*.88;put('slogan',Image.fromarray(a.astype(np.uint8)))
    for k,t in(('glassA','釣線'),('glassB','修竿')):x,y,w,h=REG[k];im=Image.new('RGBA',(w,h),(0,0,0,0));grid(im,(0,4,w,h-8),t,font('serif',78),(196,28,22,255));put(k,im)
    # 魚攤價目板
    x,y,w,h=REG['fish'];im=panel(w,h,(238,234,222));d=ImageDraw.Draw(im);d.rectangle((0,0,w,46),fill=(30,86,120));d.text((w/2,23),'今 日 湖 鮮',font=font('sans',30,900),fill=(248,244,228),anchor='mm')
    for i,(t,p) in enumerate((('大口鱸','一斤 80'),('藍鰓魚','一斤 45'),('鯉　魚','一斤 50'),('河　蝦','一斤 120'),('田　螺','一斤 30'),('鱒　魚','一斤 95'))):X=14+(i%2)*246;Y=60+(i//2)*40;d.text((X,Y),t,font=font('hand',30),fill=(30,30,40),anchor='lt');d.text((X+110,Y+4),p,font=font('hand',26),fill=(180,30,24),anchor='lt')
    put('fish',aged(im,seed=81,scratch=.28,fade=.1))
    a=np.asarray(A).copy();al=a[...,3];m=al<8                                              # 透明處補上鄰近的顏色，縮圖時不會出現黑邊
    b=Image.fromarray(a[...,:3]).filter(ImageFilter.GaussianBlur(6));k=np.asarray(A.split()[3].filter(ImageFilter.GaussianBlur(6)),np.float32)[...,None]/255;f=np.where(k>.004,np.asarray(b,np.float32)/np.maximum(k,.004),200);pm=a[...,:3]*(al[...,None]>0);b2=np.asarray(Image.fromarray(pm.astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)),np.float32)/np.maximum(k,.02);a[...,:3]=np.where(m[...,None],np.clip(b2,0,255),a[...,:3]);A=Image.fromarray(a)
    A.save(OUT+'signs.webp',quality=80,alpha_quality=70,method=6);A.save('/tmp/signs.png')
    cloth()
# ---- 布：大花布、條紋帆布、格子、衣服剪影
CREG=dict(floral=(0,0,512,512),stripe=(512,0,256,256),plaid=(768,0,256,256),shirt=(512,256,170,200),tank=(682,256,150,200),pants=(832,256,120,250),towel=(952,256,72,150),school=(512,458,160,54))
def cloth():
    A=Image.new('RGBA',(1024,512),(0,0,0,0));s,c=ctx(1536,1536);c.set_source_rgb(.72,.07,.12);c.paint();r=np.random.default_rng(4);P=[(120,130,96,(.93,.52,.62)),(372,96,70,(.96,.88,.84)),(268,300,104,(.90,.36,.50)),(70,400,74,(.97,.90,.82)),(452,392,84,(.95,.60,.66)),(470,240,46,(.98,.80,.40)),(180,470,44,(.98,.82,.42)),(30,250,40,(.62,.42,.72))]
    for X in range(3):
        for Y in range(3):
            for x,y,R,col in P:
                for k in range(5):a=k*1.26+x;leaf(c,X*512+x+math.cos(a)*R*.55,Y*512+y+math.sin(a)*R*.55,R*.95,a,((.12,.40,.26),(.20,.52,.34),(.10,.30,.40))[k%3])
    for X in range(3):
        for Y in range(3):
            for x,y,R,col in P:flower(c,X*512+x,Y*512+y,R,col,rot=x,n=7,edge=(.55,.06,.14))
    A.paste(topil(s).crop((512,512,1024,1024)),(0,0))
    im=panel(256,256,(236,232,220));d=ImageDraw.Draw(im)
    for i,q in enumerate(((190,38,34),(236,232,220),(36,84,150),(236,232,220))*2):d.rectangle((i*32,0,i*32+31,255),fill=q)
    A.paste(aged(im,seed=5,scratch=.12,fade=.22,base=(150,140,124)),(512,0));im=panel(256,256,(214,206,186));d=ImageDraw.Draw(im,'RGBA')
    for i in range(4):d.rectangle((i*64,0,i*64+26,255),fill=(40,96,120,150));d.rectangle((0,i*64,255,i*64+26),fill=(40,96,120,150));d.rectangle((i*64+40,0,i*64+44,255),fill=(180,60,40,170));d.rectangle((0,i*64+40,255,i*64+44),fill=(180,60,40,170))
    A.paste(im,(768,0))
    def shape(k,pts,col,extra=None):
        x,y,w,h=CREG[k];im=Image.new('RGBA',(w*3,h*3),(*col,0));d=ImageDraw.Draw(im);d.polygon([(p[0]*w*3,p[1]*h*3) for p in pts],fill=(*col,255));extra and extra(d,w*3,h*3);im=im.resize((w,h),Image.LANCZOS);a=np.asarray(im,np.float32).copy();n=np.asarray(Image.fromarray((noise(w,max(3,h//10),14,len(pts))*255).astype(np.uint8)).resize((w,h),Image.BICUBIC),np.float32)/255;a[...,:3]*=(.80+.28*n)[...,None];A.paste(Image.fromarray(np.clip(a,0,255).astype(np.uint8)),(x,y))
    shape('shirt',[(.30,.02),(.42,.07),(.58,.07),(.70,.02),(.98,.22),(.86,.38),(.76,.31),(.77,.98),(.23,.98),(.24,.31),(.14,.38),(.02,.22)],(214,222,226),lambda d,w,h:[d.line((w*.5,h*.08,w*.5,h*.97),fill=(150,160,168,255),width=4)]+[d.ellipse((w*.49,h*(.18+i*.16),w*.51,h*(.18+i*.16)+8),fill=(110,120,130,255)) for i in range(5)]+[d.rectangle((w*.58,h*.32,w*.70,h*.46),outline=(150,160,168,255),width=4)])
    shape('tank',[(.26,.01),(.36,.01),(.40,.20),(.50,.25),(.60,.20),(.64,.01),(.74,.01),(.78,.24),(.88,.34),(.88,.98),(.12,.98),(.12,.34),(.22,.24)],(232,230,222))
    shape('pants',[(.08,.01),(.92,.01),(.96,.98),(.60,.98),(.50,.36),(.40,.98),(.04,.98)],(58,78,112),lambda d,w,h:d.line((w*.5,h*.02,w*.5,h*.34),fill=(34,48,74,255),width=4))
    shape('towel',[(.02,0),(.98,0),(.98,1),(.02,1)],(226,196,120),lambda d,w,h:[d.rectangle((0,h*q,w,h*(q+.05)),fill=(196,70,52,255)) for q in(.08,.16,.80,.88)])
    shape('school',[(0,0),(1,0),(1,1),(0,1)],(58,96,150));A.save(OUT+'cloth.webp',quality=84,alpha_quality=90,method=6);A.save('/tmp/cloth.png')
# ---- 藤蔓：九重葛、綠葉、黃蟬；馬賽克磁磚
VREG=dict(bou=(0,0,512,512),leaf=(512,0,256,256),yel=(768,0,256,256),ivy=(512,256,256,256),herb=(768,256,256,256))
def vines():
    s,c=ctx(1024,512);r=np.random.default_rng(17)
    def spray(k,n,R,cols,fl=None,lr=.16,slim=1.):
        x,y,w,h=VREG[k];cx,cy=x+w/2,y+h/2;c.save();c.rectangle(x+2,y+2,w-4,h-4);c.clip()
        for i in range(7):a=i*.9+r.random();c.move_to(cx,cy+h*.1);c.curve_to(cx+math.cos(a)*w*.15,cy+math.sin(a)*h*.15,cx+math.cos(a)*w*.3,cy+math.sin(a)*h*.3-10,cx+math.cos(a)*w*.42,cy+math.sin(a)*h*.40);c.set_source_rgb(.26,.20,.12);c.set_line_width(w*.008);c.stroke()
        for i in range(n):
            a=r.random()*7;q=math.sqrt(r.random())*R*w*.5;px,py=cx+math.cos(a)*q,cy+math.sin(a)*q;t=.62+.5*(1-(py-y)/h)*.6+.35*r.random();g=cols[r.integers(len(cols))];c.save();c.translate(px,py);b=r.random()*7;c.rotate(b);c.scale(1,slim);c.translate(-px,-py);leaf(c,px,py,w*lr*(.7+.6*r.random()),0,tuple(min(1,v*t) for v in g),.30);c.restore()
        if fl:
            for i in range(fl[0]):
                a=r.random()*7;q=math.sqrt(r.random())*R*w*.46;px,py=cx+math.cos(a)*q,cy+math.sin(a)*q;t=.70+.42*r.random();R2=w*fl[1]*(.75+.5*r.random());b=r.random()*7
                for j in range(fl[3]):d=b+j*2*math.pi/fl[3];leaf(c,px,py,R2,d,tuple(min(1,v*t*(1+.08*j)) for v in fl[2]),.22)
                c.arc(px,py,R2*.12,0,7);c.set_source_rgb(.98,.94,.80);c.fill()
        c.restore()
    G=[(.16,.34,.12),(.22,.42,.16),(.28,.48,.18),(.14,.28,.12)]
    spray('bou',120,.86,G,(74,.062,(.84,.12,.46),3),lr=.085);spray('leaf',46,.80,[(.18,.40,.18),(.26,.50,.22),(.12,.30,.16)],lr=.26);spray('yel',60,.84,G,(16,.13,(.97,.76,.14),5),lr=.15);spray('ivy',70,.88,[(.16,.36,.16),(.24,.46,.20)],lr=.17);spray('herb',90,.82,[(.24,.46,.16),(.34,.56,.20)],lr=.22,slim=.45)
    A=topil(s);a=np.asarray(A).copy();al=a[...,3].astype(np.float32)/255;b=np.asarray(Image.fromarray((a[...,:3]*al[...,None]).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)),np.float32);k=np.asarray(A.split()[3].filter(ImageFilter.GaussianBlur(5)),np.float32)[...,None]/255;f=np.where(k>.01,b/np.maximum(k,.01),np.array([60,90,40]));a[...,:3]=np.where((al<.5)[...,None],np.clip(f,0,255),a[...,:3]).astype(np.uint8);A=Image.fromarray(a);A.save(OUT+'vine.webp',quality=82,alpha_quality=88,method=6,exact=True);A.save('/tmp/vine.png')
    m=Image.new('RGB',(256,256),(196,190,176));d=ImageDraw.Draw(m);q=[(96,158,146),(122,178,160),(74,136,130),(150,196,176),(214,214,196),(104,166,158)];n=10;u=25.6
    for i in range(n):
        for j in range(n):t=q[r.choice(6,p=[.28,.24,.16,.14,.05,.13])];k=.9+.18*r.random();d.rounded_rectangle((i*u+1.6,j*u+1.6,i*u+u-1.6,j*u+u-1.6),2,fill=tuple(int(min(255,v*k)) for v in t))
    m.save(OUT+'mosaic.webp',quality=88,method=6)
if __name__=='__main__':FD,OUT=sys.argv[1],sys.argv[2];main();vines();print({k:os.path.getsize(OUT+k)//1024 for k in('signs.webp','cloth.webp','vine.webp','mosaic.webp')})

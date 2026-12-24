"""椰子樹貼圖：四列各 1024×256。0 新葉、1 成葉、2 枯葉（半片羽葉：左＝葉柄端、上緣＝葉軸、小葉往下），3 樹幹環痕。
每片小葉分左右兩半畫（中肋摺起來一明一暗），長寬、角度、破損都不同；4 倍大小畫完再縮，邊緣才細。"""
import os,math,numpy as np,cairocffi as cairo
from PIL import Image
from scipy.ndimage import uniform_filter
OUT=os.environ.get('WONDER_OUT',os.path.join(os.path.dirname(__file__),'../../models/wonders/'))+'tex/palm.webp'
W,H,K=1024,256,4
def frond(seed,tone):
    r=np.random.RandomState(seed);S=cairo.ImageSurface(cairo.FORMAT_ARGB32,W*K,H*K);c=cairo.Context(S);c.scale(K,K);n=104
    order=list(range(n));r.shuffle(order)
    def col(a,k=1):return tuple(min(1,max(0,q*k)) for q in a)
    for i in order:
        u=.035+.955*i/n;x=u*W+r.uniform(-1.5,1.5);L=(H-14)*min(1,(math.sin(math.pi*min(1,.13+.80*u))**.62))*r.uniform(.86,1.03)
        if tone==2:L*=r.uniform(.55,1.02)
        if r.rand()<(.03,.05,.16)[tone]:continue
        sk=L*(.50+.55*u)*r.uniform(.9,1.1);w=(7.0-2.6*u)*r.uniform(.85,1.12);dx,dy=sk,L;l=math.hypot(dx,dy);nx,ny=-dy/l,dx/l
        base=[((.235,.36,.085),(.33,.45,.12),(.42,.50,.17)),((.105,.215,.045),(.17,.30,.07),(.26,.36,.10)),((.33,.235,.12),(.45,.33,.18),(.55,.43,.26))][tone];b=[base[0],base[1],base[2]];k=r.uniform(.80,1.16)
        bend=r.uniform(-.10,.16)*L
        mx,my=x+dx*.5+nx*bend,6+dy*.5+ny*bend;ex,ey=x+dx,6+dy
        for s in(-1,1):      # 摺成 V 形的兩半
            g=cairo.LinearGradient(x,6,ex,ey);a=col(b[0],k*(1.0 if s<0 else 1.42));m=col(b[1],k*(.88 if s<0 else 1.25));e=col(b[2],k*(.95 if s<0 else 1.15))
            g.add_color_stop_rgba(0,*a,1);g.add_color_stop_rgba(.55,*m,1);g.add_color_stop_rgba(.93,*e,1);t=(.42,.33,.16) if r.rand()<.55 or tone==2 else e;g.add_color_stop_rgba(1,*t,1)
            c.set_source(g);c.move_to(x,5);c.curve_to(x+dx*.18+nx*s*w*.62,6+dy*.18+ny*s*w*.62,mx+nx*s*w*.60,my+ny*s*w*.60,ex,ey);c.curve_to(mx+dx*.16,my+dy*.16,x+dx*.2,6+dy*.2,x,5);c.fill()
        c.set_source_rgba(*col((.52,.56,.24) if tone<2 else (.62,.50,.32),k),.8);c.set_line_width(.55);c.move_to(x,5);c.curve_to(x+dx*.2,6+dy*.2,mx,my,ex,ey);c.stroke()
    g=cairo.LinearGradient(0,0,0,9);A,B=((.55,.56,.24),(.36,.42,.13)) if tone<2 else ((.52,.41,.26),(.36,.27,.16));g.add_color_stop_rgb(0,*A);g.add_color_stop_rgb(1,*B);c.set_source(g)   # 葉軸：由粗到細
    c.move_to(0,0);c.line_to(W,0);c.line_to(W,1.5);c.line_to(0,9.5);c.fill()
    a=np.frombuffer(S.get_data(),np.uint8).reshape(H*K,W*K,4)[...,[2,1,0,3]].astype(np.float32)/255;al=a[...,3:];a[...,:3]/=np.maximum(al,1e-4)
    return a
def fill(a):                                      # 透明處補上鄰近葉色，縮小時邊緣不會發黑
    im=a[...,:3]*a[...,3:];w=a[...,3:].copy();q=im.copy();h=w.copy()
    for s in(4,16,64):
        f=lambda z:np.stack([uniform_filter(z[...,k],2*s+1) for k in range(z.shape[2])],2)
        b,bw=f(im),f(w);m=h<.02;q=np.where(m,b/np.maximum(bw,1e-4)*1,q);h=np.where(m,(bw>.002)*1.,h)
    return np.where(a[...,3:]>.02,a[...,:3],q)
def bark():
    r=np.random.RandomState(4);w,h=W,H;y,x=np.mgrid[0:h,0:w].astype(np.float32)
    def tile(fx,fy,o):   # 兩個方向都接得起來的雜訊
        z=np.zeros((h,w),np.float32)
        for k in range(o):
            a,b=fx*2**k,fy*2**k;g=r.rand(b,a).astype(np.float32);i=np.asarray(Image.fromarray(np.tile(g,(3,3))).resize((w*3,h*3),Image.BICUBIC))[h:2*h,w:2*w];z+=i*.5**k
        return z/z.max()
    wob=tile(16,4,3)*9;rings=23;p=((x+wob)/w*rings);f=p-np.floor(p);idx=np.floor(p).astype(int)%rings;jit=r.uniform(.86,1.1,rings)[idx]
    scar=np.exp(-((f-.06)/.045)**2);lip=np.exp(-((f-.16)/.05)**2);n1,n2=tile(32,16,4),tile(8,64,4);v=(.42+.20*n1+.16*n2)*jit*(1-.55*scar+.18*lip)
    crack=(tile(10,96,3)>.80)&(n1>.45);v=np.where(crack,v*.62,v);c=np.stack([v*1.04,v*.97,v*.86],2);moss=np.clip(tile(6,6,3)-.62,0,1)[...,None]*1.6;c=c*(1-moss)+np.array([.30,.33,.20])*moss*v[...,None]*1.6
    return np.dstack([np.clip(c,0,1),np.ones((h,w))])
rows=[]
for t,s in((0,5),(1,11),(2,23)):
    a=frond(s,t);a=np.dstack([fill(a),a[...,3]]);im=Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8),'RGBA');q=np.asarray(im.resize((W,H),Image.LANCZOS)).astype(np.float32)/255
    q[...,3]=np.clip(q[...,3]*1.12,0,1);rows.append(q)
rows.append(bark());o=(np.vstack(rows)*255).round().clip(0,255).astype(np.uint8);Image.fromarray(o,'RGBA').save(OUT,quality=66,alpha_quality=72,method=6,exact=True);print(OUT,os.path.getsize(OUT)//1024,'KB')
b=Image.new('RGB',(W,H*4),(120,150,190));b.paste(Image.fromarray(o,'RGBA'),(0,0),Image.fromarray(o[...,3]));b.save('/home/claude/work/shots/_.jpg',quality=90) if os.path.isdir('/home/claude/work/shots') else 0

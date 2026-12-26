"""泡沫網紋：真的浪花退下後留下的樣子——大小不一的洞、被水流拉長的細絲、越細的地方越稀。
   以前直接用蜂巢格（Voronoi）加一層扭曲，近看是一格一格的細胞壁。
   做法：三種大小的洞各自做邊緣距離 → 多尺度的旋流把它們拉扯變形（週期邊界，可無縫拼接）→ 細沫侵蝕邊緣。
   只換 water.webp 的 B 通道，R、G（波面斜率）原封不動。"""
import numpy as np,os,sys
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../models/wonders/tex/')
N=1024
def gn(sig,seed):
    a=nd.gaussian_filter(np.random.RandomState(seed).randn(N,N),sig,mode='wrap');return a/a.std()
Y,X=np.mgrid[0:N,0:N].astype(np.float32)
def samp(a,x,y):return nd.map_coordinates(a,[y.ravel(),x.ravel()],order=1,mode='grid-wrap').reshape(N,N)
def swirl(steps):
    """沿著旋流（流函數的旋度）倒著走，等於讓水流把圖案拉成絲"""
    x,y=X.copy(),Y.copy()
    F=[]
    for sig,amp,seed in((96,21,1),(46,15,2),(21,9.5,3),(9,4.6,4)):
        p=gn(sig,seed);dy=(np.roll(p,-1,0)-np.roll(p,1,0))*.5*sig;dx=(np.roll(p,-1,1)-np.roll(p,1,1))*.5*sig;F.append((dy*amp/steps,-dx*amp/steps))
    for _ in range(steps):
        u=v=0
        for fx,fy in F:u=u+samp(fx,x,y);v=v+samp(fy,x,y)
        x=x+u;y=y+v
    return x,y
def holes(n,seed,power):
    r=np.random.RandomState(seed);p=r.rand(n,2);w=r.rand(n)**power
    q=np.concatenate([p+[a,b] for a in(-1,0,1) for b in(-1,0,1)]);W=np.tile(w,9)
    g=(np.arange(N)+.5)/N;gx,gy=np.meshgrid(g,g);d,i=cKDTree(q).query(np.stack([gx.ravel(),gy.ravel()],1),k=4)
    s=.75/np.sqrt(n);d=d/s-W[i]*.95;d.sort(1)      # 每個洞大小不同：有的大到把鄰居擠成細邊
    return (d[:,1]-d[:,0]).reshape(N,N).astype(np.float32)
x,y=swirl(14);W=lambda a:samp(a,x,y)
line=lambda d,t:np.exp(-(np.maximum(d,0)/t)**1.35)
big,mid,sm=W(holes(46,1,.8)),W(holes(300,2,.8)),W(holes(1900,3,.9))
thick=.5+.5*np.tanh(W(gn(30,11))*.9);dens=.5+.5*np.tanh(W(gn(70,12))*1.1+.15)
a=line(big,.10+.34*thick)*(.70+.30*thick);b=line(mid,.10+.26*dens)*(.30+.62*dens);c=line(sm,.16+.20*dens)*(.10+.55*dens**1.6)
f=1-(1-a)*(1-b)*(1-c)
grain=gn(1.1,21)*.5+gn(2.4,22)*.6+gn(5,23)*.5;f=np.clip(f+grain*.085*(1-abs(2*f-1)*.6),0,1)
f=nd.gaussian_filter(f,.7,mode='wrap');f=(f-np.percentile(f,1))/(np.percentile(f,99)-np.percentile(f,1));f=np.clip(f,0,1)
# 直方圖拉平：著色器用「門檻＝1−覆蓋率」就能得到剛好那麼多泡沫
r=f.ravel().argsort().argsort().reshape(N,N)/(N*N-1.);f=.35*f+.65*r
p=np.pad(f,64,mode='wrap');im=Image.fromarray((p*255+.5).astype(np.uint8)).resize((576,576),Image.LANCZOS).crop((32,32,544,544))   # 先補邊再縮，接縫才不會斷
src=Image.open(O+'water.webp').convert('RGB');R,G,_=src.split()
if '--save' in sys.argv:Image.merge('RGB',(R,G,im)).save(O+'water.webp',lossless=True,quality=100,method=6);print(os.path.getsize(O+'water.webp')//1024,'KB')
im.save(sys.argv[1] if len(sys.argv)>1 and not sys.argv[1].startswith('--') else '/tmp/foam.png')

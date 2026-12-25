"""水草與落葉的貼圖集：真實葉片掃描（ambientCG，CC0：Foliage001、Foliage008、LeafSet009、LeafSet030）拉直、擺正、拼成一張。
聚藻的羽狀葉沒有掃描，依真實結構畫：每輪四片葉，每片葉左右各十來根細絲。
用法：weeds.py <掃描資料夾>　輸出 models/underwater/weeds.webp（1024×1024，帶透明）
  列 0–3（各 96 高）：苦草長葉，根在左；列 384–512：眼子菜葉 ×4；512–768：聚藻一輪葉 ×4；768–1024：沉在湖底的落葉 ×4"""
import sys,os,numpy as np,cv2,cairocffi as cairo
from scipy import ndimage as nd
D=sys.argv[1].rstrip('/')+'/';O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../models/underwater/');os.makedirs(O,exist_ok=True)
def load(a):
    c=cv2.imread(D+a+'/'+a+'_Color.jpg').astype(np.float32);m=cv2.imread(D+a+'/'+a+'_Opacity.jpg',0).astype(np.float32)/255;return c,m
def parts(m,least):
    l,n=nd.label(m>.5);s=nd.sum(m>.5,l,range(1,n+1));return [l==i+1 for i in np.argsort(-s) if s[i]>least]
def strip(c,m,one,W,H,flip):
    """沿著葉子的中線取樣，把彎的葉子拉直"""
    y,x=np.nonzero(one);P=np.stack([x,y],1).astype(np.float32);q=P.mean(0);_,_,v=np.linalg.svd(P[::7]-q,full_matrices=False);a=v[0]*(1 if (v[0][0] if abs(v[0][0])>abs(v[0][1]) else -v[0][1])>0 else -1)
    b=np.array([-a[1],a[0]]);t=(P-q)@a;s=(P-q)@b;lo,hi=t.min(),t.max();n=240;k=((t-lo)/(hi-lo)*(n-1)).astype(int);cnt=np.maximum(np.bincount(k,minlength=n),1);mid=np.bincount(k,s,n)/cnt;mid=nd.gaussian_filter1d(mid,3,mode='nearest');half=cnt/((hi-lo)/(n-1))/2;w=np.quantile(half,.97)*1.12
    if flip:pass
    u=np.linspace(0,1,W);T=lo+u*(hi-lo);M=np.interp(u*(n-1),np.arange(n),mid);g=np.gradient(M,T);N=np.stack([-g,np.ones_like(g)],1);N/=np.linalg.norm(N,axis=1,keepdims=True);r=np.linspace(-1,1,H)[:,None]*w
    X=q[0]+(T+r*N[:,0])*a[0]+(M+r*N[:,1])*b[0];Y=q[1]+(T+r*N[:,0])*a[1]+(M+r*N[:,1])*b[1];mm=np.where(nd.binary_dilation(one,iterations=4),m,0).astype(np.float32)
    C=cv2.remap(c,X.astype(np.float32),Y.astype(np.float32),cv2.INTER_AREA if 0 else cv2.INTER_LINEAR);A=cv2.remap(mm,X.astype(np.float32),Y.astype(np.float32),cv2.INTER_LINEAR);return np.dstack([C,A*255])
S=np.zeros((1024,1024,4),np.float32)
c,m=load('Foliage001_2K-JPG');P=parts(m,4000);P.sort(key=lambda p:np.nonzero(p)[1].mean());c2,m2=load('Foliage008_2K-JPG');Q=parts(m2,4000);Q.sort(key=lambda p:np.nonzero(p)[0].mean());print(len(P),len(Q))
for i,(cc,mm,p) in enumerate([(c,m,P[1]),(c,m,P[3]),(c2,m2,Q[0]),(c,m,P[7])]):S[i*96+2:i*96+94]=strip(cc,mm,p,1024,92,0)
c,m=load('LeafSet009_1K-JPG');P=parts(m,3000);P.sort(key=lambda p:(np.nonzero(p)[0].mean()>512,np.nonzero(p)[1].mean()))
def leaf(c,m,p,W,H,up):
    """葉柄朝左擺正；沿長軸等比例縮進格子"""
    y,x=np.nonzero(p);P=np.stack([x,y],1).astype(np.float32);q=P.mean(0);_,_,v=np.linalg.svd(P[::5]-q,full_matrices=False);a=v[0]*(1 if v[0]@np.array(up)>0 else -1);b=np.array([-a[1],a[0]]);t=(P-q)@a;s=(P-q)@b
    X=np.linspace(t.min()*1.03,t.max()*1.03,W);Y=np.linspace(s.min()*1.04,s.max()*1.04,H)[:,None];mx=(q[0]+X*a[0]+Y*b[0]).astype(np.float32);my=(q[1]+X*a[1]+Y*b[1]).astype(np.float32);mm=np.where(nd.binary_dilation(p,iterations=3),m,0).astype(np.float32);return np.dstack([cv2.remap(c,mx,my,cv2.INTER_LINEAR),cv2.remap(mm,mx,my,cv2.INTER_LINEAR)*255])
for i,j in enumerate((0,1,3,5)):S[386:510,i*256+2:i*256+254]=leaf(c,m,P[j],252,124,(0,-1))
rs=np.random.RandomState(4);green=np.array([[70,120,78],[60,132,92],[84,138,70],[58,112,86]],float)   # BGR
for i in range(4):
    z=4;sf=cairo.ImageSurface(cairo.FORMAT_ARGB32,256,256);g=cairo.Context(sf);g.translate(128,128);n=4+i%2
    for k in range(n):
        g.save();g.rotate(k/n*6.283+rs.rand()*.3);L=112*(.84+.16*rs.rand());b=.10*(rs.rand()-.5);col=green[i]/255*(.8+.35*rs.rand())
        g.set_line_cap(1)
        for j in range(13):
            t=(j+1.2)/14;x=t*L;l=L*.46*np.sin(np.pi*min(1,t*.86+.12))**.8*(.85+.3*rs.rand())
            for sd in(-1,1):
                tone=.75+.45*rs.rand();g.set_source_rgba(col[2]*tone,col[1]*tone,col[0]*tone,1);g.set_line_width(1.9-.7*t);g.move_to(x,b*x*t);g.curve_to(x+l*.30,sd*l*.35+b*x*t,x+l*.52,sd*l*.72,x+l*.62,sd*l*.95+b*x*t);g.stroke()
        g.set_source_rgba(col[2]*.8,col[1]*.8,col[0]*.62,1);g.set_line_width(2.6);g.move_to(0,0);g.curve_to(L*.4,b*L*.2,L*.7,b*L*.5,L,b*L);g.stroke();g.restore()
    a=np.frombuffer(sf.get_data(),np.uint8).reshape(256,256,4).astype(np.float32);al=a[:,:,3:4]/255;S[512:768,i*256:i*256+256]=np.dstack([np.where(al>0,a[:,:,:3]/np.maximum(al,.02),green[i]),a[:,:,3]])
c,m=load('LeafSet030_1K-JPG');P=parts(m,1500);P.sort(key=lambda p:(int(np.nonzero(p)[0].mean()/256),np.nonzero(p)[1].mean()));print('落葉',len(P))
for i,j in enumerate((1,4,6,9)):S[770:1022,i*256+2:i*256+254]=leaf(c,m,P[j%len(P)],252,252,(1,0))
# 透明邊緣外的顏色往外抹，縮小時才不會出現白邊或黑邊
a=S[:,:,3];k=(a>110).astype(np.uint8);col=S[:,:,:3].copy();bleed=k.copy()
for _ in range(24):
    w=cv2.blur(bleed.astype(np.float32),(5,5));b=cv2.blur(col*bleed[...,None],(5,5))/np.maximum(w,1e-6)[...,None];e=(w>1e-4)&(bleed==0);col[e]=b[e];bleed=(w>1e-4).astype(np.uint8)|bleed
from PIL import Image
o=np.dstack([col[:,:,::-1],a]).clip(0,255).astype(np.uint8);Image.fromarray(o,'RGBA').save(O+'weeds.webp',quality=84,method=6,exact=True);print(os.path.getsize(O+'weeds.webp')//1024,'KB')
bg=np.zeros((1024,1024,3))+[60,70,60];al=o[:,:,3:]/255;Image.fromarray((o[:,:,:3]*al+bg*(1-al)).astype(np.uint8)).save('/tmp/weeds.png')

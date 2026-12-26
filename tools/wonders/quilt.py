"""把真實照片裡的一塊岩面拼成可以無縫重複的材質（影像縫合：每一塊找接得最順的來源，沿著差異最小的曲線剪開）。
   tile(岩面, 邊長, 重疊) → 可重複的彩色陣列；normal(彩色) → 由明暗推回起伏的法線與高度"""
import numpy as np
from scipy import ndimage as nd
def flat(a,s=90):
    """去掉照片裡大範圍的明暗，只留岩面本身的紋理"""
    a=a.astype(np.float32)/255;l=a@np.array([.299,.587,.114],np.float32);m=nd.gaussian_filter(l,s,mode='nearest');return np.clip(a*(l.mean()/np.maximum(m,.02))[...,None],0,1)
def cut(e):
    """由上到下差異最小的剪線；回傳每列剪在哪一欄"""
    c=e.copy();h,w=c.shape
    for y in range(1,h):
        p=c[y-1];q=np.minimum(p,np.minimum(np.r_[9e9,p[:-1]],np.r_[p[1:],9e9]));c[y]+=q
    x=np.empty(h,int);x[-1]=c[-1].argmin()
    for y in range(h-2,-1,-1):
        a=max(0,x[y+1]-1);x[y]=a+c[y,a:x[y+1]+2].argmin()
    return x
def tile(a,N=1024,O=220):
    """一整塊岩面只在兩條邊上接合：右邊多出來的一條和左邊沿著差異最小的曲線剪開，上下同理。接縫最少，看不出拼貼"""
    W=np.array([.299,.587,.114],np.float32)
    def join(x):
        A,Bk=x[:,:O],x[:,N:N+O];e=((A-Bk)@W)**2+.15*(nd.gaussian_filter((A-Bk)@W,6))**2+1e-6;c=cut(e);t=(np.arange(O)[None]>=c[:,None]).astype(np.float32)
        w=np.clip(nd.gaussian_filter1d(t,3.,axis=1),0,1)[...,None];y=x[:,:N].copy();y[:,:O]=A*w+Bk*(1-w);return y
    x=join(a[:N+O,:N+O]);return join(x.transpose(1,0,2)).transpose(1,0,2)
def normal(a,k=2.2):
    """亮的地方朝上、暗的是縫：多尺度疊起來當高度"""
    l=a@np.array([.299,.587,.114],np.float32);l=np.log(np.maximum(l,.02));h=0
    for s,g in((1.,.30),(2.5,.6),(6.,1.2),(14.,2.0)):h=h+g*(nd.gaussian_filter(l,s,mode='wrap')-nd.gaussian_filter(l,s*2.6,mode='wrap'))*s**.75
    h/=h.std();dx=(np.roll(h,-1,1)-np.roll(h,1,1))*.5*k;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*.5*k;z=1/np.sqrt(1+dx*dx+dy*dy)
    H=(h-np.percentile(h,1))/(np.percentile(h,99)-np.percentile(h,1));return np.stack([-dx*z*.5+.5,dy*z*.5+.5,z*.5+.5],2),np.clip(H,0,1)

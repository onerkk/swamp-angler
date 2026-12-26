"""海面細波（方向波譜反傅立葉）與泡沫貼圖，皆可無縫拼接"""
import numpy as np,os
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../models/wonders/tex/')
N=512;L=16.;r=np.random.RandomState(4);k=np.fft.fftfreq(N,L/N)*2*np.pi;KX,KY=np.meshgrid(k,k);K=np.hypot(KX,KY)+1e-9
# 主波 2.6 公尺，往小波長慢慢衰減：近看有細碎的小波，遠看有方向。以前的波譜太窄、又把水面質點往波峰擠過頭，
# 波峰變成貝殼狀的尖脊，放大到十幾公尺一格時就成了一條條筆直的摺痕
kp=2*np.pi/2.6;c=KX/K;D=.10+.90*((1+c)/2)**3.2
S=(K/kp)**-4.75*np.exp(-1.25*(kp/K)**2)*np.exp(-(K*.030)**2);A=np.sqrt(S*D)*(r.randn(N,N)+1j*r.randn(N,N));A[0,0]=0
back=lambda q:np.fft.ifft2(q).real;h=back(A);h_=1/h.std();A=A*h_;h=h*h_
# 波峰只比波谷稍微尖一點（真實風浪的程度）
dx,dy=back(-1j*KX/K*A),back(-1j*KY/K*A);amp=.060;lam=.55;px=L/N;Y,X=np.mgrid[0:N,0:N].astype(float);u,v=X.copy(),Y.copy();samp=lambda q,x,y:nd.map_coordinates(q,[y.ravel(),x.ravel()],order=1,mode='grid-wrap').reshape(N,N)
for _ in range(12):u=X-lam*amp*samp(dx,u,v)/px*-1;v=Y-lam*amp*samp(dy,u,v)/px*-1
H=samp(h,u,v)*amp;H=nd.gaussian_filter(H,.6,mode='wrap');sx=(np.roll(H,-1,1)-np.roll(H,1,1))/(2*px);sy=(np.roll(H,-1,0)-np.roll(H,1,0))/(2*px)
s=max(sx.std(),sy.std());f=lambda a,q:np.clip(a/q*.5+.5,0,1);slope=[f(sx,s*3.4),f(sy,s*3.4)]
kurt=lambda a:float((a**4).mean()/(a**2).mean()**2)
print('斜率比',sx.std()/s,sy.std()/s,'編碼峰值=3.4σ','峰度（3＝自然的海面，越大越尖）',round(kurt(sx),2),round(kurt(sy),2))
def cells(n,seed):
    r=np.random.RandomState(seed);p=r.rand(n,2);q=np.concatenate([p+[a,b] for a in(-1,0,1) for b in(-1,0,1)]);g=(np.arange(N)+.5)/N;X,Y=np.meshgrid(g,g);d,_=cKDTree(q).query(np.stack([X.ravel(),Y.ravel()],1),k=2);return ((d[:,1]-d[:,0])*np.sqrt(n)).reshape(N,N)
def tn(sig,seed):
    a=nd.gaussian_filter(np.random.RandomState(seed).randn(N,N),sig,mode='wrap');return (a-a.min())/(a.max()-a.min())
w=[tn(18,i)*26-13 for i in(1,2)];Y,X=np.mgrid[0:N,0:N];warp=lambda a:nd.map_coordinates(a,[(Y+w[0]).ravel(),(X+w[1]).ravel()],order=1,mode='grid-wrap').reshape(N,N)
e=lambda a,t:np.clip(1-a/t,0,1);big=warp(e(cells(70,1),.34));mid=warp(e(cells(420,2),.42));sm=warp(e(cells(2600,3),.55));den=np.clip((tn(26,7)-.32)*2.4,0,1);foam=np.clip(big*.75+mid*.55*(.35+den)+sm*.38*den+den**2*.35,0,1)**1.15
# 手機每支著色器最多 16 張貼圖，所以波面斜率（R、G）和泡沫（B）放在同一張；無損存檔，三個通道才不會互相污染
lace=np.clip((foam*.75+sm*.35)/1.1,0,1);Image.fromarray((np.stack([*slope,lace],2)*255+.5).astype(np.uint8)).save(O+'water.webp',lossless=True,quality=100,method=6)
print(os.path.getsize(O+'water.webp')//1024,'KB')

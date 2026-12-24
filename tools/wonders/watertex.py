"""海面細波（方向波譜反傅立葉）與泡沫貼圖，皆可無縫拼接"""
import numpy as np,os
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../models/wonders/tex/')
N=512;L=16.;r=np.random.RandomState(4);k=np.fft.fftfreq(N,L/N)*2*np.pi;KX,KY=np.meshgrid(k,k);K=np.hypot(KX,KY)+1e-9
kp=2*np.pi/3.4;S=K**-3.6*np.exp(-1.1*(kp/K)**2)*np.exp(-(K/75)**2);c=KX/K;D=.18+.82*np.abs(c)**3*(c>0)+.25*np.abs(c)**2*(c<=0)
A=np.sqrt(S*D)*(r.randn(N,N)+1j*r.randn(N,N))/np.sqrt(2);h=np.fft.ifft2(A).real;sx=np.fft.ifft2(1j*KX*A).real;sy=np.fft.ifft2(1j*KY*A).real
s=max(sx.std(),sy.std());f=lambda a,q:np.clip(a/q*.5+.5,0,1);im=np.stack([f(sx,s*3.4),f(sy,s*3.4),f(h,h.std()*3.2)],2);Image.fromarray((im*255+.5).astype(np.uint8)).save(O+'wave.webp',quality=92,method=6)
print('斜率比',sx.std()/s,sy.std()/s,'編碼峰值=3.4σ')
def cells(n,seed):
    r=np.random.RandomState(seed);p=r.rand(n,2);q=np.concatenate([p+[a,b] for a in(-1,0,1) for b in(-1,0,1)]);g=(np.arange(N)+.5)/N;X,Y=np.meshgrid(g,g);d,_=cKDTree(q).query(np.stack([X.ravel(),Y.ravel()],1),k=2);return ((d[:,1]-d[:,0])*np.sqrt(n)).reshape(N,N)
def tn(sig,seed):
    a=nd.gaussian_filter(np.random.RandomState(seed).randn(N,N),sig,mode='wrap');return (a-a.min())/(a.max()-a.min())
w=[tn(18,i)*26-13 for i in(1,2)];Y,X=np.mgrid[0:N,0:N];warp=lambda a:nd.map_coordinates(a,[(Y+w[0]).ravel(),(X+w[1]).ravel()],order=1,mode='grid-wrap').reshape(N,N)
e=lambda a,t:np.clip(1-a/t,0,1);big=warp(e(cells(70,1),.34));mid=warp(e(cells(420,2),.42));sm=warp(e(cells(2600,3),.55));den=np.clip((tn(26,7)-.32)*2.4,0,1);foam=np.clip(big*.75+mid*.55*(.35+den)+sm*.38*den+den**2*.35,0,1)**1.15
Image.fromarray((np.stack([foam,den,sm],2)*255).astype(np.uint8)).save(O+'foam.webp',quality=86)
print([os.path.getsize(O+x)//1024 for x in('wave.webp','foam.webp')])

"""水底光網：真的讓陽光穿過波面折射、落在水底，數每一格收到多少光。可無縫拼接，輸出 models/wonders/tex/caustic.webp（灰階，平均 .25）
python3 caustic.py [輸出]"""
import sys,os,numpy as np
from PIL import Image
N=512;S=6;rng=np.random.default_rng(7);k=np.fft.fftfreq(N*2,1/(N*2));kx,ky=np.meshgrid(k,k);K=np.hypot(kx,ky);K[0,0]=1
# 一張圖約 5 公尺見方；主要波長 .5～1.6 公尺，再加一點細波
A=np.exp(-((np.log(K)-np.log(4.6))/.42)**2)+.10*np.exp(-((np.log(K)-np.log(13))/.35)**2);A[K>40]=0;A/=K
F=A*np.exp(2j*np.pi*rng.random(K.shape));gx=np.real(np.fft.ifft2(1j*kx*F));gy=np.real(np.fft.ifft2(1j*ky*F));s=np.sqrt((gx**2+gy**2).mean());gx/=s;gy/=s
M=N*2;out=np.zeros(N*N);u,v=np.meshgrid(np.arange(M),np.arange(M))
def up(a,f):
    q=np.fft.fft2(a);o=np.zeros((M*f,M*f),complex);h=M//2;o[:h,:h]=q[:h,:h];o[:h,-h:]=q[:h,-h:];o[-h:,:h]=q[-h:,:h];o[-h:,-h:]=q[-h:,-h:];return np.real(np.fft.ifft2(o))*f*f
f=4;GX,GY=up(gx,f),up(gy,f);P=M*f;u,v=np.meshgrid(np.arange(P)/P,np.arange(P)/P);D=float(os.environ.get('D','.030'))
for d,w in((D,.6),(D*1.12,.4)):      # 太陽有大小、波面有厚度：兩個深度疊起來，光紋邊緣才柔
    x=(u+GX*d)%1*N;y=(v+GY*d)%1*N;i=x.astype(int);j=y.astype(int);a=x-i;b=y-j
    for di,dj,q in((0,0,(1-a)*(1-b)),(1,0,a*(1-b)),(0,1,(1-a)*b),(1,1,a*b)):out+=w*np.bincount(((j+dj)%N*N+(i+di)%N).ravel(),q.ravel(),N*N)
o=out.reshape(N,N)*N*N/P/P;print('平均',o.mean(),'最亮',np.percentile(o,99.8));o=np.clip(o/4.2,0,1)**.8
p=sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../models/wonders/tex/caustic.webp');im=Image.fromarray((o*255).astype(np.uint8));im.convert('RGB').save(p,quality=82,method=6);print(os.path.getsize(p)//1024,'KB','圖平均',o.mean().round(3))

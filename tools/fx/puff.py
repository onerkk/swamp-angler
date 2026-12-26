"""水氣貼圖：python3 puff.py  → models/fx/puff.webp（1024²，上半＝右、上、後，下半＝左、下、前；八種形狀，透明度是厚薄）"""
import os,ctypes as C,numpy as np,tempfile
from PIL import Image
from scipy import ndimage as nd
H=os.path.dirname(os.path.abspath(__file__));so=os.path.join(tempfile.gettempdir(),'puff.so');assert os.system(f'gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC {H}/puff.c -o {so} -lm')==0;L=C.CDLL(so);N=256
top=np.zeros((512,1024,4),np.float32);bot=top.copy()
for i in range(8):
    a=np.empty((N,N,7),np.float32);L.puff(i+3,N,C.c_float(.16+.05*(i%3)),C.c_float(7.5),a.ctypes.data_as(C.POINTER(C.c_float)));e=np.ones((N,N));d=np.hypot(*np.meshgrid(np.linspace(-1,1,N),np.linspace(-1,1,N)));e=np.clip((1-d)/.10,0,1);al=a[...,6]*e
    w=al[...,None];c=nd.gaussian_filter(a[...,:6]*w,(6,6,0))/np.maximum(nd.gaussian_filter(w,(6,6,0)),1e-3);c=np.where(w>.02,a[...,:6],c)     # 透明處也填上顏色，縮小時邊緣不發黑
    y,x=(i//4)*N,(i%4)*N;top[y:y+N,x:x+N]=np.dstack([c[...,0],c[...,2],c[...,4],al]);bot[y:y+N,x:x+N]=np.dstack([c[...,1],c[...,3],c[...,5],al])
o=H+'/../../models/fx/puff.webp';Image.fromarray((np.clip(np.concatenate([top,bot]),0,1)*255+.5).astype(np.uint8),'RGBA').save(o,quality=82,method=6,exact=True);print(os.path.getsize(o)//1024,'KB')

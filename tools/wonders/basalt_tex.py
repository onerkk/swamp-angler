"""火山的岩面與岩漿材質：取自美國地質調查局（USGS）公有領域照片，python3 basalt_tex.py 照片資料夾
   entry.jpg＝vhp_img4945（卡莫庫納入海口）、fall.jpg＝vhp_img4742（庫帕帕烏角）。下載網址見 CREDITS.txt"""
import sys,os,numpy as np
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from quilt import *
P=sys.argv[1];O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../models/wonders/tex/')
E=np.asarray(Image.open(P+'/entry.jpg').convert('RGB'));F=np.asarray(Image.open(P+'/fall.jpg').convert('RGB'))
def save(n,a,q=86):Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(O+n,quality=q)
def tone(a,mean,sat):
    l=(a@np.array([.299,.587,.114],np.float32))[...,None];a=l+(a-l)*sat;return np.clip(a*(mean/a.mean()),0,1)
def region(a,y0,y1,x0,x1,N=1244):return np.asarray(Image.fromarray(a[y0:y1,x0:x1]).resize((N,N),Image.LANCZOS))
# 繩狀熔岩（緩坡、平台）：照片是斜著拍的，上下壓扁了，縮放時拉回來
a=tile(flat(region(E,2190,2900,1650,2900),170));n,h=normal(a);save('lava_d.jpg',tone(a,.27,.75));save('lava_n.jpg',n,90)
# 碎屑崖（懸崖、海蝕面）：一層層帶鐵鏽色的渣塊
b=tile(flat(region(E,1290,1760,3150,3990),150));n,h=normal(b,2.6);save('scoria_d.jpg',tone(b,.30,.95));save('scoria_n.jpg',n,90)
print('岩面完成')
# 入海的熔岩：把照片裡兩道熔岩瀑布沿著流向攤平成直條，上下接成循環；透明度＝還紅著的地方
import cv2
def strip(pts,H,W=256,N=1024):
    p=np.array(pts,float);y=np.linspace(p[0,1],p[-1,1],H);c=np.interp(y,p[:,1],p[:,0]);w=np.interp(y,p[:,1],p[:,2]);c=nd.gaussian_filter1d(c,H*.02);w=nd.gaussian_filter1d(w,H*.02);u=np.linspace(-.5,.5,W)
    a=cv2.remap(F,(c[:,None]+u[None]*w[:,None]).astype(np.float32),np.repeat(y[:,None],W,1).astype(np.float32),cv2.INTER_CUBIC).astype(np.float32)/255;h=(H-N)
    return join(a.transpose(1,0,2),N,h).transpose(1,0,2)
def join(x,N,O):
    W=np.array([.5,.4,.1],np.float32);A,B=x[:,:O],x[:,N:N+O];c=cut(((A-B)@W)**2+.4*nd.gaussian_filter((A-B)@W,5)**2+1e-6);t=(np.arange(O)[None]>=c[:,None]).astype(np.float32);w=np.clip(nd.gaussian_filter1d(t,4.,axis=1),0,1)[...,None];y=x[:,:N].copy();y[:,:O]=A*w+B*(1-w);return y
o1,k1=(2850,1050),600/414;o2,k2=(3450,1450),600/571
s1=strip([(o1[0]+x*k1,o1[1]+y*k1,w*k1) for x,y,w in((256,425,200),(258,500,212),(262,600,222),(262,690,212))],1024+420,256,1024)
s2=strip([(o2[0]+x*k2,o2[1]+y*k2,w*k2) for x,y,w in((396,372,176),(362,520,178),(338,640,172),(322,740,168),(312,800,172))],1024+420,256,1024)
a=np.concatenate([s1,s2],1);r=a[...,0]*.75+a[...,1]*.5-a[...,2]*.35;al=np.clip((r-.30)/.22,0,1);al=al*al*(3-2*al);rgb=np.clip(a,0,1)
Image.fromarray((np.dstack([rgb,np.maximum(al,.02)])*255+.5).astype(np.uint8),'RGBA').save(O+'lavafall.webp',quality=84,method=6,exact=True);print('熔岩瀑布',os.path.getsize(O+'lavafall.webp')//1024,'KB')
# 遠景用的小圖
for n in('lava_d.jpg','scoria_d.jpg'):Image.open(O+n).resize((256,256),Image.LANCZOS).save(O+'s/'+n,quality=84)

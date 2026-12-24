"""遠景冷杉貼圖補密：掃描的那兩棵冷杉針葉太疏，縮小後只剩零星黑點。
把兩棵的枝層（左右翻、縮放、上下錯開）疊成一棵枝葉完整的樹，再依縮圖層級保住覆蓋率。改 models/wonders/tex/trees.webp、trees_n.webp 的第 4、5 格
用法：python3 fir_card.py 原圖資料夾 輸出資料夾"""
import sys,os,numpy as np
from PIL import Image,ImageFilter
S,O=sys.argv[1:3];C=np.asarray(Image.open(S+'/trees.webp').convert('RGBA')).astype(np.float32);N=np.asarray(Image.open(S+'/trees_n.webp').convert('RGB')).astype(np.float32);w=C.shape[1]//5;H=C.shape[0]
def cell(k):return C[:,k*w:(k+1)*w].copy(),N[:,k*w:(k+1)*w].copy()
def trunk(c):
    a=c[int(H*.55):int(H*.95),:,3];return float(np.argmax(a.sum(0)))
def move(im,cx,sx,sy,dy,flip):
    """以樹幹為軸翻面、縮放，樹根固定在底邊"""
    i=Image.fromarray(np.clip(im,0,255).astype(np.uint8));s=(-1 if flip else 1)/sx;return np.asarray(i.transform(i.size,Image.AFFINE,(s,0,cx-s*w/2,0,1/sy,H-(H-dy)/sy),Image.BICUBIC)).astype(np.float32)
src=[cell(3),cell(4)];cx=[trunk(c)for c,_ in src];out=C.copy();on=N.copy()
R=[[(0,1.,1.,0,0),(1,1.02,.985,-6,1),(0,.9,.955,-9,1),(1,.86,.93,4,0),(0,.80,.90,8,0),(1,.72,.87,-3,1),(0,.62,.83,3,1),(1,.55,.80,7,0)],[(1,1.05,1.,0,0),(0,.94,.98,-7,1),(1,.90,.95,-8,1),(0,.82,.92,5,0),(1,.74,.88,9,1),(0,.66,.85,-4,0),(1,.56,.80,2,0)]]
for k in(0,1):
    col=np.zeros((H,w,3),np.float32);nor=np.full((H,w,3),(128,128,255),np.float32);al=np.zeros((H,w,1),np.float32)
    for j,(q,sx,sy,dy,fl) in enumerate(reversed(R[k])):
        c=move(src[q][0],cx[q],sx,sy,dy,fl);n=move(src[q][1],cx[q],sx,sy,dy,fl)
        if fl:n[...,0]=255-n[...,0]
        a=c[...,3:]/255;a=np.asarray(Image.fromarray((a[...,0]*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))).astype(np.float32)[...,None]/255*.75+a*.25
        rgb=np.asarray(Image.fromarray(np.clip(c[...,:3],0,255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))).astype(np.float32);sh=.62+.38*(j+1)/len(R[k]);x=np.abs(np.arange(w)-w/2)[None,:,None];green=np.clip((x-5)/8,0,1);rgb=rgb*(1-green)+green*(rgb.mean(2,keepdims=True)*np.array([.80,1.12,.62],np.float32))
        col=col*(1-a)+rgb*sh*a;nor=nor*(1-a)+n*a;al=al+(1-al)*a
    # 底色往外擴散，縮圖時邊緣不會混進黑色
    m=(al[...,0]>.05).astype(np.float32);bl=lambda x,r:np.asarray(Image.fromarray(np.clip(x,0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32)
    fill=bl(col*m[...,None],14)/np.maximum(bl(m*255,14)[...,None]/255,.02);fill=np.where(bl(m*255,14)[...,None]>3,fill,(58,72,34));col=np.where(m[...,None]>0,col/np.maximum(al,.05)*1.,fill);col=np.minimum(col,np.maximum(fill,40)*1.45);t=3+k;out[:,t*w:(t+1)*w,:3]=np.clip(col,0,255);out[:,t*w:(t+1)*w,3]=al[...,0]*255;on[:,t*w:(t+1)*w]=nor
    print(t,'覆蓋率',(al>.42).mean().round(3))
Image.fromarray(np.clip(out,0,255).astype(np.uint8)).save(O+'/trees.webp',quality=80,alpha_quality=60,method=6,exact=True);Image.fromarray(np.clip(on,0,255).astype(np.uint8)).save(O+'/trees_n.webp',quality=78,method=6)

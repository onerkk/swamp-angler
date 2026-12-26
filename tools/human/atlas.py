"""貼圖版面與烘焙工具：臉部放大（同一張圖裡臉佔七成寬）、身體重新排版、每個像素對回三度空間位置後再上色"""
import numpy as np,numba as nb,scipy.sparse as sp,scipy.sparse.csgraph as cg
from scipy.ndimage import distance_transform_edt
def islands(uv,F=None):
    q=np.unique(np.round(uv.reshape(-1,2)*20000).astype(np.int64),axis=0,return_inverse=True)[1].ravel().reshape(-1,3);n=q.max()+1
    A=sp.coo_matrix((np.ones(len(q)*2),(np.r_[q[:,0],q[:,1]],np.r_[q[:,1],q[:,2]])),(n,n));c,l=cg.connected_components(A,False);return l[q[:,0]],c
def head_uv(uv,K=14.,c=(.5,.50)):
    """臉的島往中心放大；口腔、眼皮內側、鼻孔、耳道縮到最下面一條"""
    li,n=islands(uv);k=np.bincount(li);main=int(np.argmax(k));o=np.zeros_like(uv);m=li==main;d=uv[m]-c;r=np.linalg.norm(d,axis=-1,keepdims=True)+1e-9
    w=d/r*np.arcsinh(K*r)/np.arcsinh(K*.5)*.5;lo,hi=w.reshape(-1,2).min(0),w.reshape(-1,2).max(0);s=np.array([.98,.86])/(hi-lo);o[m]=(w-lo)*s+[.01,.01]
    x=.01
    for i in np.argsort(-k):
        if i==main:continue
        u=uv[li==i];a,b=u.reshape(-1,2).min(0),u.reshape(-1,2).max(0);z=min(.105/(b-a)[1],(.34 if k[i]>2000 else .11)/(b-a)[0]);o[li==i]=(u-a)*z+[x,.885];x+=(b-a)[0]*z+.012
    assert x<1.0,x;return o
def pack(uv,area,pad=.006,bias=None):
    """依三度空間面積等比例排版（bias：某些島放大）"""
    li,n=islands(uv);B=[]
    for i in range(n):
        m=li==i;u=uv[m];a,b=u.reshape(-1,2).min(0),u.reshape(-1,2).max(0);e1,e2=u[:,1]-u[:,0],u[:,2]-u[:,0];ua=np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]).sum()/2;s=np.sqrt(area[m].sum()/max(ua,1e-12))*(bias[i] if bias is not None else 1);B.append([a,(b-a)*s,s])
    order=sorted(range(n),key=lambda i:-B[i][1][1]);lo,hi=.05,30
    def tryit(k):
        x=y=pad;row=0;P={}
        for i in order:
            w,h=B[i][1]*k
            if x+w+pad>1:x=pad;y+=row+pad;row=0
            if w+2*pad>1 or y+h+pad>1:return None
            P[i]=(x,y);x+=w+pad;row=max(row,h)
        return P
    for _ in range(40):
        mid=(lo+hi)/2
        if tryit(mid):lo=mid
        else:hi=mid
    P=tryit(lo);o=np.zeros_like(uv)
    for i in range(n):m=li==i;o[m]=(uv[m]-B[i][0])*B[i][2]*lo+P[i]
    return o
@nb.njit(cache=True)
def _ras(T,A,W,H,out,hit):
    for t in range(len(T)):
        x0,y0,x1,y1,x2,y2=T[t,0,0],T[t,0,1],T[t,1,0],T[t,1,1],T[t,2,0],T[t,2,1];D=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(D)<1e-12:continue
        for y in range(max(0,int(min(y0,y1,y2)-1)),min(H-1,int(max(y0,y1,y2)+1))+1):
            for x in range(max(0,int(min(x0,x1,x2)-1)),min(W-1,int(max(x0,x1,x2)+1))+1):
                px,py=x+.5,y+.5;b=((px-x0)*(y2-y0)-(x2-x0)*(py-y0))/D;c=((x1-x0)*(py-y0)-(px-x0)*(y1-y0))/D;a=1-b-c;e=min(a,b,c)
                if e<-.02:continue
                if hit[y,x]>0 and hit[y,x]>=e+2:continue
                hit[y,x]=e+2
                for k in range(A.shape[2]):out[y,x,k]=A[t,0,k]*a+A[t,1,k]*b+A[t,2,k]*c
def raster(uv,attr,W,H=None):
    H=H or W;T=uv*[W,H];out=np.zeros((H,W,attr.shape[2]),np.float32);hit=np.zeros((H,W),np.float32);_ras(T.astype(np.float64),attr.astype(np.float64),W,H,out,hit);return out,hit>0
def fill(img,mask):
    i=distance_transform_edt(~mask,return_distances=False,return_indices=True);return img[i[0],i[1]]
# ---- 三度空間雜訊（單位：公釐）
@nb.njit(cache=True)
def _h(x,y,z,s):
    n=(x*73856093)^(y*19349663)^(z*83492791)^(s*2654435761);n=(n^(n>>13))*1274126177;return ((n^(n>>16))&0xffffff)/16777215.
@nb.njit(parallel=True,cache=True)
def value(P,f,s):
    o=np.empty(len(P),np.float32)
    for i in nb.prange(len(P)):
        x,y,z=P[i,0]*f,P[i,1]*f,P[i,2]*f;a,b,c=int(np.floor(x)),int(np.floor(y)),int(np.floor(z));u,v,w=x-a,y-b,z-c;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);t=0.
        for p in range(2):
            for q in range(2):
                for r in range(2):t+=(u if p else 1-u)*(v if q else 1-v)*(w if r else 1-w)*_h(a+p,b+q,c+r,s)
        o[i]=t
    return o
def fbm(P,f,s=1,o=4):
    t=0;a=.5;n=0
    for k in range(o):t=t+a*value(P,f*2.03**k,s+k*17);n+=a;a*=.5
    return t/n
@nb.njit(parallel=True,cache=True)
def worley(P,f,s):
    """回傳最近、次近的距離與格子亂數"""
    o=np.empty((len(P),3),np.float32)
    for i in nb.prange(len(P)):
        x,y,z=P[i,0]*f,P[i,1]*f,P[i,2]*f;a,b,c=int(np.floor(x)),int(np.floor(y)),int(np.floor(z));d1=9.;d2=9.;id=0.
        for p in range(-1,2):
            for q in range(-1,2):
                for r in range(-1,2):
                    u,v,w=a+p,b+q,c+r;dx=u+_h(u,v,w,s)-x;dy=v+_h(u,v,w,s+7)-y;dz=w+_h(u,v,w,s+13)-z;d=dx*dx+dy*dy+dz*dz
                    if d<d1:d2=d1;d1=d;id=_h(u,v,w,s+23)
                    elif d<d2:d2=d
        o[i,0]=d1**.5;o[i,1]=d2**.5;o[i,2]=id
    return o
def normal(hgt,pos,mask,strength=1.):
    """高度（公釐）＋每像素的實際大小 → 切線空間法線圖。uv 的 v 朝下（glTF），綠色通道朝上"""
    H=fill(hgt,mask);P=fill(pos,mask);dx=lambda a:(np.roll(a,-1,1)-np.roll(a,1,1))/2;dy=lambda a:(np.roll(a,-1,0)-np.roll(a,1,0))/2
    lu=np.linalg.norm(dx(P),axis=-1);lv=np.linalg.norm(dy(P),axis=-1);med=np.median(lu[mask]);lu=np.clip(lu,med*.15,med*8);lv=np.clip(lv,med*.15,med*8)
    nx=-dx(H)/lu*strength;ny=dy(H)/lv*strength;k=np.hypot(nx,ny);c=np.minimum(1,1.2/np.maximum(k,1e-6));nx,ny=nx*c,ny*c;l=np.sqrt(nx*nx+ny*ny+1);return np.stack([nx/l,ny/l,1/l],-1)
def bic(img,uv):
    """雙三次取樣（uv 0～1、v 朝下）"""
    import cv2;h,w=img.shape[:2];return cv2.remap(img.astype(np.float32),(uv[...,0]*w-.5).astype(np.float32),(uv[...,1]*h-.5).astype(np.float32),cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REPLICATE)

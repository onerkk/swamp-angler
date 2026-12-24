"""月光灣六顆石頭的替身：掃描檔還沒下載好時先畫這個，輪廓、顏色都從掃描取樣，碰撞盒完全相同。
用法：proxy.py <工作資料夾>（要先跑過 lake.py），把印出來的 packed 貼進 src/p.js。"""
import sys,json,struct,numpy as np,cv2
from scan import srgb_lab
D=sys.argv[1].rstrip('/')+'/';ORDER=[4,6,2,5,1,3];A='0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_'
b=open(D+'rock_lake.raw.glb','rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=b[28+n:]
def acc(i,t,w):
    a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];return np.frombuffer(B,t,a['count']*w,v['byteOffset']).reshape(-1,w)
tex=cv2.cvtColor(cv2.imread(D+'lake_d.png'),cv2.COLOR_BGR2RGB);tex=cv2.blur(tex,(17,17));h,w=tex.shape[:2]
for k in ORDER:
    m=next(q for q in j['meshes'] if q['name']=='LakeRock%d'%k)['primitives'][0];V=acc(m['attributes']['POSITION'],np.float32,3).astype(float);U=acc(m['attributes']['TEXCOORD_0'],np.float32,2);F=acc(m['indices'],np.uint32,1).reshape(-1,3)
    c=(V.max(0)+V.min(0))/2;V=(V-c)/(np.ptp(V,axis=0)/2);T0,E1,E2=V[F[:,0]],V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]];out=''
    for r in range(11):
        for i in range(1 if r in(0,10) else 18):
            a=2*np.pi*i/18;t=np.pi*r/10;d=np.array([np.sin(t)*np.cos(a),np.cos(t),np.sin(t)*np.sin(a)]);q=np.cross(-d,E2);z=(E1*q).sum(1);z=np.where(abs(z)<1e-12,1e-12,z);o=d*2-T0;u=(o*q).sum(1)/z;x=np.cross(o,E1);v=(x@-d)/z;t2=(E2*x).sum(1)/z;ok=(u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6)&(t2>0);f=np.flatnonzero(ok)[np.argmin(t2[ok])]   # 由外往內打，取最外層
            rad=2-t2[f];uv=U[F[f,0]]*(1-u[f]-v[f])+U[F[f,1]]*u[f]+U[F[f,2]]*v[f];L=tex[int(uv[1]%1*h)%h,int(uv[0]%1*w)%w].max();out+=A[min(63,round(rad*40))]+A[min(63,round(L/3))]
    print("    '"+out+"',")

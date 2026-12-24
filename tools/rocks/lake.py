"""湖岸石：Poly Haven Rock Moss Set 02（Kless Gyzen，CC0）七顆灰岩掃描，貼圖調成和溶洞外牆同一種灰岩的色調，做三級精細度，外加堤腳碎石用的最簡版（rubble）。
用法：lake.py <掃描資料夾> <工作資料夾> <node_modules 所在資料夾>，再跑 node pack.mjs"""
import sys,subprocess,numpy as np,cv2
from scan import load,tex,write_glb,srgb_lab,lab_srgb
P,D,NODE=[a.rstrip('/')+'/' for a in sys.argv[1:4]];hi={};mid={};far={};tiny={}
for i,(name,V,N,U,F) in enumerate(sorted(load(P,'rock_moss_set_02'),key=lambda q:q[0])):
    k='LakeRock%d'%(i+1);q=np.ptp(V,axis=0);c=(V.max(0)+V.min(0))/2;V=(V-c)/max(q[0],q[2]);V.astype(np.float32).tofile(D+k+'.v');F.astype(np.uint32).tofile(D+k+'.f');subprocess.run(['node',NODE+'simp.mjs',D,k,'4600,1500,420,130'],check=True)
    for l,o in enumerate((hi,mid,far,tiny)):
        X=np.fromfile(D+k+'.%d.o'%l,np.uint32).astype(int);u,j=np.unique(X,return_inverse=True);o[k]=(V[u],N[u],U[u],j.reshape(-1,3))
    print(name,k,np.ptp(V,axis=0).round(2),[len(o[k][3]) for o in(hi,mid,far,tiny)])
C=tex(P,'rock_moss_set_02','diff','2k');h,w=C.shape[:2];M=np.zeros((h,w),np.uint8)
for V,N,U,F in hi.values():
    for t in (U[F]%1.0001*[w,h]).astype(np.int32):cv2.fillConvexPoly(M,t,1)
L=srgb_lab(C);m=M>0;mu=L[m].mean(0);print('掃描 Lab',mu.round(1),L[m].std(0).round(1),'覆蓋',m.mean().round(2))
moss=np.clip((L[:,:,2]-13)/9,0,1)[...,None]           # 青苔偏黃綠：留住苔色，只把石頭本身轉成冷灰
G=L.copy();G[:,:,0]=(L[:,:,0]-mu[0])*1.08+41;G[:,:,1:]=np.where(moss>0,L[:,:,1:]*(.45+.40*moss),L[:,:,1:]*.45)+[-.4,1.6]
rgb=lab_srgb(G);far_=cv2.dilate(M,np.ones((13,13),np.uint8))==0;rgb[far_]=rgb[m].mean(0)
cv2.imwrite(D+'lake_d.png',rgb[:,:,::-1]);n=tex(P,'rock_moss_set_02','nor_gl','2k');n[far_]=(128,128,255);cv2.imwrite(D+'lake_n.png',n[:,:,::-1])
for n,o in(('rock_lake',hi),('rock_lake_lod0',mid),('rock_lake_lod1',far),('rubble',tiny)):write_glb(D+n+'.raw.glb',o)

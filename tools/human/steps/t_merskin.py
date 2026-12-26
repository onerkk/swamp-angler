"""霜汐的皮膚：魚尾以下的腿不進貼圖，解析度留給上半身"""
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.dirname(HERE),HERE];WORK=os.environ.get('HUMAN_WORK','./');HEAD=os.environ.get('HUMAN_HEAD','./head_src/')
import sys,time,pickle;pass
import numpy as np,cv2,skin,tail as TL,atlas as A
from hair import SM
R=pickle.load(open('mer_join.pkl','rb'));R['hipz']=950.
def mask(p,no,W,bones):
    """鱗片往皮膚上散開：髖骨兩側、後腰、前臂外側、肩頭零星幾片"""
    q=p/1000;th=np.arctan2(q[:,0],-(q[:,1]+.02));d=q[:,2]-TL.edge(th);trunk=np.abs(q[:,0])<.25;n=A.fbm(p,1/21.,33,3);sd=np.abs(np.sin(th))
    k=SM(.50,.60,n+.42*SM(.075,-.01,d)*(.55+.45*sd))*SM(.115,.02,d)*trunk
    fo=sum(W[:,bones.index(f'Bip01 {s} Forearm')] for s in 'LR');k=np.maximum(k,SM(.60,.68,n+.10*SM(.0,1.,no[:,2]))*fo*(no[:,2]>-.1)*.9)
    sh=SM(1.30,1.345,q[:,2])*SM(.11,.15,np.abs(q[:,0]))*(np.abs(q[:,0])<.23);k=np.maximum(k,SM(.62,.70,n)*sh*(no[:,2]>.1)*.9);return k
R['scalemask']=mask
c=R['v'][R['f']].mean(1);th=np.arctan2(c[:,0],-(c[:,1]+.02));keep=(c[:,2]>TL.edge(th)-.085)|(np.abs(c[:,0])>.25)
o=skin.bake(R,'mer',2048,2048,keep)
for k in('head_c','head_n','body_c','body_n'):cv2.imwrite(f'mer_{k}.png',cv2.cvtColor(o[k],cv2.COLOR_RGB2BGR))
np.savez('mer_uv.npz',uvh=o['uvh'],uvb=o['uvb'],mb=o['mb'])
cv2.imwrite('/tmp/sk_mer.jpg',np.concatenate([cv2.resize(cv2.imread(f'mer_{k}.png'),(800,800),interpolation=cv2.INTER_AREA) for k in('head_c','body_c','body_n')],1))

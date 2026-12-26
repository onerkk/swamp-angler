import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.dirname(HERE),HERE];WORK=os.environ.get('HUMAN_WORK','./');HEAD=os.environ.get('HUMAN_HEAD','./head_src/')
import sys,time,pickle;pass
import numpy as np,cv2,skin
w=sys.argv[1];S=int(sys.argv[2]) if len(sys.argv)>2 else 1024;R=pickle.load(open(f'{w}_join.pkl','rb'));t=time.time();o=skin.bake(R,w,S,S);print(w,'秒',round(time.time()-t,1))
for k in('head_c','head_n','body_c','body_n'):cv2.imwrite(f'{w}_{k}.png',cv2.cvtColor(o[k],cv2.COLOR_RGB2BGR))
np.savez(f'{w}_uv.npz',uvh=o['uvh'],uvb=o['uvb'],mb=o['mb'])
cv2.imwrite(f'/tmp/sk_{w}.jpg',np.concatenate([cv2.resize(cv2.imread(f'{w}_{k}.png'),(700,700),interpolation=cv2.INTER_AREA) for k in('head_c','head_n','body_c')],1))

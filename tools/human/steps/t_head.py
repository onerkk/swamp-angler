import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.dirname(HERE),HERE];WORK=os.environ.get('HUMAN_WORK','./');HEAD=os.environ.get('HUMAN_HEAD','./head_src/')
import sys;pass
from head import *
import rn
h=Head();M=h.morphs();IN=h.inner(M)
print({k:round(float(np.abs(v).max()),2) for k,v in M.items()},[np.round(np.degrees(x[1][[0,12,24]]),0) for x in h.lid],[np.round(np.degrees(x[2][[0,12,24]]),0) for x in h.lid])
ims=[]
from PIL import Image
for nm in sys.argv[1].split(','):
    s=rn.scene(300,340,10);rn.light(s,(-26,-34,24),26000,20,(0,-8,24));rn.light(s,(34,-16,4),6000,24,(0,-8,24),(.75,.85,1))
    P=h.P+(M[nm] if nm!='rest' else 0);rn.add(s,P,h.F,'h')
    for(Q,F,U,low),c in zip(IN,((.5,.16,.17),(.8,.76,.66))):
        d=h.jaw(Q,low,dict(jaw=15,scream=30).get(nm,0),1.3 if nm=='scream' else 0);rn.add(s,Q+d,F,'t',c,.3)
    for Q,F,U in h.eye:rn.add(s,Q,F,'e',(.8,.78,.75),.1)
    rn.shots(s,'/tmp/_h.jpg',23,30,[0,50],cy=-6,fov=18);ims.append(Image.open('/tmp/_h.jpg').copy())
n=len(ims);W=Image.new('RGB',(ims[0].width*((n+1)//2 if n>3 else n),ims[0].height*(2 if n>3 else 1)))
for i,m in enumerate(ims):c=(n+1)//2 if n>3 else n;W.paste(m,((i%c)*m.width,(i//c)*m.height))
W.save('/tmp/h.jpg',quality=88)

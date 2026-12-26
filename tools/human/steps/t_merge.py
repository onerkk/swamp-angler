import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.dirname(HERE),HERE];WORK=os.environ.get('HUMAN_WORK','./');HEAD=os.environ.get('HUMAN_HEAD','./head_src/')
import sys;pass
import numpy as np,merge,rn,pickle
from head import rbf,SM
def sh_mer(P):
    """美人魚：眼睛大一點、下巴收窄、鼻子小巧、嘴唇飽滿"""
    d=rbf(P,[((6.6,-7.5,17.5),4.2,(-.95,-.1,.16),1),((3.4,-14.0,15.4),2.4,(-.52,0,.20),1),((5.4,-10.8,19.6),2.2,(-.26,0,.05),1),((0,-15.6,15.4),1.7,(0,-.06,-.10)),((1.25,-15.9,22.6),1.0,(-.30,.03,.05),1),((0,-17.3,22.7),1.2,(0,.18,.14)),
      ((0,-16.4,19.5),1.05,(0,-.17,.05)),((0,-15.7,17.75),1.15,(0,-.20,-.05)),((1.5,-15.6,19.35),.8,(0,-.08,.05),1),((5.4,-11.6,23.2),2.2,(.10,-.16,.18),1),((3.7,-13.9,31.2),2.0,(0,.0,.22),1),((5.6,-12.2,28.3),1.2,(.05,.02,.17),1)])
    return d
def sh_gh(P):
    """水鬼：臉頰、眼窩、太陽穴凹下去，顴骨和下顎突出，臉拉長，左右有一點不對稱"""
    d=rbf(P,[((5.4,-10.6,19.6),2.5,(-.95,.55,0),1),((3.9,-13.9,25.3),1.5,(0,.42,0),1),((3.8,-14.0,29.4),1.5,(0,.55,0),1),((6.9,-9.0,30.0),2.6,(-.62,.1,0),1),((5.5,-12.3,23.9),1.3,(.18,-.12,.1),1),((0,-15.6,15.6),2.6,(0,.05,-.75)),((2.6,-14.6,16.0),1.8,(-.2,.1,-.5),1),
      ((0,-16.4,19.5),1.1,(0,.30,0)),((0,-15.7,17.75),1.1,(0,.28,0)),((1.2,-16.0,22.5),1.0,(-.14,.05,0),1),((0,-17.2,23.4),1.3,(0,-.05,-.05)),((5.8,-12.0,28.0),1.2,(0,0,.16),1)])
    d+=rbf(P,[((3.0,-13.8,18.6),1.5,(.08,0,-.20)),((-4.0,-13.8,30.6),1.8,(0,0,-.16))]);return d
if __name__=='__main__':
    which=sys.argv[1];B=dict(np.load(f'{which}_body.npz',allow_pickle=True))
    zt=B['v'][:,2].max();nk=dict(zip(B['bones'],B['head']))['Bip01 Neck']
    if which=='mer':
        # 眼袋、法令紋抹平一點：只動那幾塊的皮膚起伏，輪廓不變
        import scipy.sparse as sp;from head import Head
        hh=Head();e=np.concatenate([hh.F[:,[0,1]],hh.F[:,[1,2]],hh.F[:,[2,0]]]);G=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(len(hh.P),)*2).tocsr();G.data[:]=1;D=np.asarray(G.sum(1)).ravel()[:,None]
        g=lambda P,c,r,sy=1:sum(np.exp(-(((P-np.array(c)*[m,1,1])/[r,r,r*sy])**2).sum(1)) for m in(1,-1))
        base=sh_mer
        def sh_mer(P):
            d=base(P);Q=P+d;w=np.clip(g(P,(3.7,-13.6,24.9),1.55,.62)*1.1+g(P,(2.75,-14.5,21.3),1.15,1.25)+g(P,(3.3,-13.9,18.6),.9)*.6,0,1)[:,None]
            for _ in range(26):Q=Q+(G@Q/D-Q)*w*.55
            return Q-P
    R=merge.merge(B,dict(mer=sh_mer,gh=sh_gh)[which],cut=(nk[1],nk[2]+.030),top=zt+dict(mer=.004,gh=.0)[which],scream=dict(mer=22,gh=36)[which],drop=dict(mer=.6,gh=1.9)[which],scale=dict(mer=.0080,gh=.0080)[which])
    pickle.dump(R,open(f'{which}_join.pkl','wb'));print(which,len(R['v']),np.bincount(R['part']),'頭頂',R['v'][:,2].max(),nk)
    s=rn.scene(420,460,14);rn.light(s,(-.5,-.7,.4),12,.35,(0,-.1,zt-.1));rn.light(s,(.7,-.3,0),3,.5,(0,-.1,zt-.1),(.75,.85,1));rn.light(s,(.3,.7,.5),5,.4,(0,0,zt-.1))
    rn.add(s,R['v'],R['f'],'h')
    for q in R['inner']:rn.add(s,q['v'],q['f'],q['name'],(.6,.4,.36),.3)
    for q in R['eyes']:rn.add(s,q['v'],q['f'],'e',(.8,.78,.75),.1)
    rn.shots(s,f'/tmp/j_{which}.jpg',zt-.17,.62,[0,35,90,180],fov=20)

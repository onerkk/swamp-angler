"""頭：Sketchfab「Female Head Textured」by Dessen（CC-BY 4.0）。含牙齦、舌頭、牙齒、眼球。
shape()＝捏臉，morphs()＝表情（張嘴、尖叫、閉眼、瞪大、微笑、嘟嘴、皺眉、嘴角下垂），join()＝把頭接到身體的脖子上"""
import os
import sys,numpy as np,scipy.sparse as sp,scipy.sparse.csgraph as cg
sys.path.insert(0,os.environ.get('HUMAN_WORK','./'))
from dhead import load,weld
SM=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
E0=np.array([3.68,-10.95,27.44])                       # 左眼中心（原始單位，約 8 毫米）
def rbf(P,L):
    """[(中心, 半徑, 位移, 左右對稱?)]：高斯衰減的局部推拉"""
    D=np.zeros_like(P)
    for c,r,d,*s in L:
        for m in((1,-1) if (s and s[0]) else (1,)):
            C=np.array(c,float)*[m,1,1];V=np.array(d,float)*[m,1,1];D+=np.exp(-((P-C)**2).sum(1)/(r*r))[:,None]*V
    return D
class Head:
    def __init__(s):
        H=load();s.P,s.F,s.U=weld(*H['HeadMesh']);s.gum=weld(*H['GumsMesh']);s.teeth=weld(*H['TeethMesh1']);s.eye=[weld(*H['LeftEyeball']),weld(*H['RightEyeball'])];s.drip=[weld(*H['LeftDripMesh']),weld(*H['RightDripMesh'])];s.scl=[weld(*H['LeftSclera']),weld(*H['RightSclera'])]
        q=np.unique(np.round(s.U.reshape(-1,2)*20000).astype(int),axis=0,return_inverse=True)[1].ravel().reshape(-1,3);n=q.max()+1;A=sp.coo_matrix((np.ones(len(q)*2),(np.r_[q[:,0],q[:,1]],np.r_[q[:,1],q[:,2]])),(n,n));c,l=cg.connected_components(A,False);li=l[q[:,0]]
        k=[(li==i).sum() for i in range(c)];s.isl=li;s.main=int(np.argmax(k));cen=lambda i:s.P[s.F[li==i]].reshape(-1,3).mean(0)
        s.bag=[i for i in range(c) if k[i]>2000 and i!=s.main][0];s.rim=[i for i in range(c) if 380<k[i]<440]
        P,F=s.P,s.F;e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);w=np.linalg.norm(P[e[:,0]]-P[e[:,1]],axis=1);G=sp.coo_matrix((w,(e[:,0],e[:,1])),(len(P),)*2).tocsr();s.G=G
        near=lambda p:int(np.argmin(((P-np.array(p))**2).sum(1)))
        lo=cg.dijkstra(G,False,near((0,-15.4,17.3)));up=cg.dijkstra(G,False,near((0,-16.0,20.0)))
        s.low=SM(-1.1,1.1,up-lo)                                   # 1＝跟著下巴走、0＝不動；嘴角剛好在中間
        s.lipd=np.minimum(lo,up)
        # 眼皮邊緣：每個橫向位置的上緣、下緣角度（從眼球中心看）
        s.lid=[]
        for sd in(1,-1):
            r=[i for i in s.rim if np.sign(cen(i)[0])==sd][0];v=np.unique(F[li==r]);C=E0*[sd,1,1];X=(P[v,0]-C[0]);ph=np.arctan2(P[v,2]-C[2],-(P[v,1]-C[1]));xs=np.linspace(X.min(),X.max(),25);u=[];d=[]
            for x in xs:
                m=np.abs(X-x)<.22;u.append(np.percentile(ph[m],92));d.append(np.percentile(ph[m],8))
            s.lid.append((xs,np.array(u),np.array(d)))
    def lidmove(s,P,sd,close):
        """close 1＝閉上、負值＝瞪大。沿著眼球表面轉，不會切進眼球"""
        C=E0*[sd,1,1];xs,u,d=s.lid[0 if sd==1 else 1];Q=P-C;x=Q[:,0];ph=np.arctan2(Q[:,2],-Q[:,1]);r=np.hypot(Q[:,1],Q[:,2]);U=np.interp(x,xs,u);D=np.interp(x,xs,d);R=np.linalg.norm(Q,axis=1)
        side=SM(-.35,.35,x-xs[0])*SM(-.35,.35,xs[-1]-x);near=(1-SM(3.5,5.2,R))*(Q[:,1]<.6)*side;mid=(U+D)/2
        gap=(U-D);wu=np.where(ph>=mid,1-SM(.02,.62,ph-U),0);wl=np.where(ph<mid,1-SM(.02,.42,D-ph),0)
        if close>=0:da=-(gap*.86*wu)*close*near+(gap*.17*wl)*close*near
        else:da=(.16*wu-.07*wl)*(-close)*near
        # 閉眼時上眼皮蓋過眼球：半徑至少要在眼球外面
        n=ph+da;ball=np.sqrt(np.maximum(2.60**2-np.minimum(np.abs(x),2.55)**2,.2));bulge=.30*np.exp(-(x*x)/2.2)*np.exp(-n*n*3.2);k0=np.clip(np.maximum(wu,wl)*1.25,0,1)*near*np.clip(close,0,1)*(1-SM(1.7,2.75,np.abs(x)));r2=(r+(ball+bulge+.06+np.clip(r-np.sqrt(np.maximum(2.95**2-np.minimum(np.abs(x),2.6)**2,.2)),-.32,.07)-r)*k0) if close>0 else r
        o=P.copy();k=near>0;o[k,1]=C[1]-np.cos(n[k])*r2[k];o[k,2]=C[2]+np.sin(n[k])*r2[k];return o-P
    def jaw(s,P,low,deg,drop=0,back=0):
        A=np.array([0,-3.6,25.2]);w=low*(1-SM(-1.2,6.2,13.6+(P[:,1]+14)*.30-P[:,2]))*(1-SM(-7.5,1.0,P[:,1]));a=np.radians(deg)*w;Q=P-A;c,n=np.cos(a),np.sin(a)
        o=P.copy();o[:,1]=A[1]+Q[:,1]*c-Q[:,2]*n*-1*-1;o[:,2]=A[2]+Q[:,2]*c+Q[:,1]*n;o[:,2]-=drop*w;o[:,1]+=back*w;return o-P
    def morphs(s,scream=30,drop=1.3):
        P=s.P;M={};z=np.zeros(len(P));corner=lambda d,r=1.5:rbf(P,[((2.75,-13.7,18.7),r,d,1)])
        M['jaw']=s.jaw(P,s.low,15);j2=s.jaw(P,s.low,scream,drop)
        M['scream']=j2+rbf(P,[((2.75,-13.7,18.5),1.3,(-.55,-.1,-.1),1),((4.7,-11.5,20.5),2.2,(-.5,.45,-.3),1),((1.6,-15.2,21.2),1.3,(.1,-.1,.35),1)])
        M['blink']=s.lidmove(P,1,1)+s.lidmove(P,-1,1)
        M['wide']=s.lidmove(P,1,-1)+s.lidmove(P,-1,-1)+rbf(P,[((3.6,-13.6,30.6),2.2,(0,0,.38),1)])
        M['smile']=corner((.52,.42,.46))+rbf(P,[((4.9,-12.2,22.4),2.1,(.18,-.12,.42),1),((0,-16.2,19.6),1.4,(0,.22,.06)),((0,-15.8,17.8),1.5,(0,.2,.05))])+.18*(s.lidmove(P,1,1)+s.lidmove(P,-1,1))
        M['oo']=corner((-.95,-.42,0),1.4)+rbf(P,[((0,-16.2,19.5),1.5,(0,-.42,.08)),((0,-15.7,17.8),1.5,(0,-.42,-.05))])
        M['sad']=rbf(P,[((1.5,-14.8,30.3),1.35,(.12,-.06,.55),1),((4.8,-12.8,30.2),1.7,(0,.05,-.3),1)])+corner((.1,.05,-.32),1.5)
        M['angry']=rbf(P,[((1.5,-14.8,30.0),1.4,(-.28,-.12,-.52),1),((5.2,-12.4,30.8),1.8,(.05,0,.35),1),((0,-15.4,28.9),1.0,(0,-.16,-.2))])
        return M
    def inner(s,M):
        """牙齒、牙齦、舌頭跟著下巴：上排不動、下排全跟"""
        out=[]
        for(P,F,U)in(s.gum,s.teeth):
            n=len(P);A=sp.coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),(n,n));c,l=cg.connected_components(A,False);z=np.array([P[l==i][:,2].mean() for i in range(c)]);low=(z<19.05)[l].astype(float)
            if c<4:low=1-SM(18.7,19.4,P[:,2])
            out.append((P,F,U,low))
        return out
def loopcut(P,F,A,n,d):
    """用平面 n·p=d 把三角網格切開，留下 n·p>d 那一側；A＝每個角的屬性。回傳 P,F,A,src（新頂點來自哪條邊）,邊界點編號"""
    s=P@n-d;s=np.where(np.abs(s)<1e-7,1e-7,s);keep=(s[F]>0).sum(1);P2=list(P);src={};new={};FF=list(F[keep==3]);AA=list(A[keep==3])
    def cut(a,b):
        k=(min(a,b),max(a,b))
        if k not in new:
            t=s[k[0]]/(s[k[0]]-s[k[1]]);new[k]=len(P2);src[len(P2)]=(k[0],k[1],t);P2.append(P[k[0]]*(1-t)+P[k[1]]*t)
        return new[k]
    for i in np.where((keep==1)|(keep==2))[0]:
        f=F[i];a=A[i];q=[];r=[]
        for u in range(3):
            v=(u+1)%3
            if s[f[u]]>0:q.append(f[u]);r.append(a[u])
            if (s[f[u]]>0)!=(s[f[v]]>0):
                t=s[f[u]]/(s[f[u]]-s[f[v]]);q.append(cut(f[u],f[v]));r.append(a[u]*(1-t)+a[v]*t)
        for u in range(1,len(q)-1):FF.append(np.array([q[0],q[u],q[u+1]]));AA.append(np.array([r[0],r[u],r[u+1]]))
    P2=np.array(P2);FF=np.array(FF);AA=np.array(AA);used=np.unique(FF);mp=-np.ones(len(P2),int);mp[used]=np.arange(len(used));return P2[used],mp[FF],AA,used,{int(mp[k]):v for k,v in src.items() if mp[k]>=0}

"""玄武岩柱：沃羅諾伊柱體，直接建面；海蝕洞為下半部被掏空的柱子"""
import numpy as np,time,json
from scipy.spatial import Voronoi
from scipy import ndimage as nd
from build import *
from common import *
L.set_site(12)
rs=np.random.RandomState(5)
def nz(x,z,s,o=4):
    p=np.stack([x*s,0*x,z*s],1).astype(np.float32);out=np.zeros(len(x));a=.5
    for i in range(o):
        q=p*2**i+i*7.3;k=np.floor(q).astype(int);f=q-k;f=f*f*(3-2*f);h=lambda dx,dz:np.modf(np.abs(np.sin((k[:,0]+dx)*127.1+(k[:,2]+dz)*311.7)*43758.5453))[0]
        out+=a*((h(0,0)*(1-f[:,0])+h(1,0)*f[:,0])*(1-f[:,2])+(h(0,1)*(1-f[:,0])+h(1,1)*f[:,0])*f[:,2]-.5)*2;a*=.5
    return out
def shape(x,z):
    """回傳柱頂高、洞頂高（無洞為 -9）、是否為主體"""
    w=x+7*nz(x,z,.03);v=z+7*nz(x+90,z,.03);e=np.sqrt((w/62)**2+((v+8)/42)**2);cliff=np.clip((1-e)*42/5.5,0,1)
    top=np.where(e<1,8+19*np.clip((1-e)*42/9,0,1)**.6+2.5*nz(x,z,.05),-6.)
    # 東側緩降入海的石階（巨人堤道）
    cx=(x-60)/64;cz=(z-6+.12*x)/24;q=1-cx**2-cz**2;cause=np.where((q>0)&(x>18),-3.6+13*np.clip(q,0,1)**.8*np.clip((130-x)/95,0,1)**1.4+1.6*nz(x,z,.09),-6)
    top=np.maximum(top,cause)
    # 西側離岸石柱群
    for a,b,r,h in((-82,22,9,15),(-95,2,6,9),(-74,40,5,6),(-104,24,4,3.5)):top=np.maximum(top,np.where(np.hypot(x-a+2*nz(x,z,.1),z-b)<r,h*(1-.5*np.hypot(x-a,z-b)/r)+1.4*nz(x,z,.2),-6))
    u=x+6-.10*z+1.6*nz(z*0,z,.06);wd=6.6+1.3*nz(z,x*0,.05);L0=np.clip((z+34)/12,0,1);roof=15.5*np.sqrt(np.clip(1-(u/wd)**2,0,1))*(.62+.38*L0)
    cave=(np.abs(u)<wd)&(z>-32)&(e<1.05);ceil=np.where(cave,np.maximum(roof,.6)+.35*0,-9.)
    return top,ceil,e
def cells():
    s=1.32;I,J=np.meshgrid(np.arange(-88,108),np.arange(-46,50));x=(I+.5*(J&1))*s;z=J*s*.866;x=x.ravel()+rs.uniform(-.21,.21,x.size)*s;z=z.ravel()+rs.uniform(-.21,.21,z.size)*s;return x,z,s
def main():
    t0=time.time();x,z,s=cells();top,ceil,e=shape(x,z);n=len(x);r1=rs.rand(n);top=top+(r1-.5)*np.where(top<9,1.5,.75);cl=nz(x+31,z-12,.16,3);top=np.where(top>9,top-3.4*np.clip(cl-.10,0,1)**.7*(.6+.8*rs.rand(n))*np.clip((e-.80)/.05,0,1)+1.1*nz(x,z,.33,2)*np.clip((e-.80)/.05,0,1),top);   # 柱頂成群斷落，高低不是均勻的鋸齒
    ceil=np.where(ceil>0,ceil+(rs.rand(n)-.5)*1.1,ceil);top=np.where(ceil>0,np.maximum(top,ceil+2.6),top);keep=top>-2.4
    vor=Voronoi(np.stack([x,z],1));V=[];N=[];F=[];U=[];nv=0
    def quad(P,nn,uv):
        nonlocal nv
        V.append(P);N.append(np.tile(nn,(len(P),1)));U.append(uv);F.append(np.array([[0,1,2],[0,2,3]])+nv);nv+=len(P)
    capped=(top>17)&(e<.80)  # 深處由草坡蓋住
    TX=(r1-.5)*.16;TZ=(modf1(r1*7)-.5)*.16;H_=lambda i,y,P:y-(P[0]-x[i])*TX[i]-(P[1]-z[i])*TZ[i]
    # 每柱實心區段 [lo,hi]
    lo=np.where(ceil>0,ceil,-3.);hi=np.where(keep,top,-3.);hi=np.where(hi<=lo+.05,lo,hi)
    for (a,b),rv in zip(vor.ridge_points,vor.ridge_vertices):
        if -1 in rv or not(keep[a] or keep[b]) or (capped[a] and capped[b] and ceil[a]<0 and ceil[b]<0):continue
        p,q=vor.vertices[rv[0]],vor.vertices[rv[1]];ed=q-p;ln=np.hypot(*ed)
        if ln<.002 or ln>4:continue      # 再窄的面也要補上，不然洞裡會看到一條條透光的縫
        for i,j in((a,b),(b,a)):
            if not keep[i]:continue
            nn=np.array([x[j]-x[i],0,z[j]-z[i]]);nn/=np.linalg.norm(nn)
            segs=[];A,B=lo[i],hi[i];C_,D=(lo[j],hi[j]) if keep[j] else (-3.,-3.)
            if D<=A or C_>=B:segs=[(A,B,0,0)]
            else:
                if C_>A+.02:segs.append((A,min(C_,B)+(.22 if C_<B else 0),0,C_<B))
                if D<B-.02:segs.append((max(D,A)-(.22 if D>A else 0),B,D>A,0))
            for y0,y1,n0,n1 in segs:
                if y1-max(y0,-1.4)<.03:continue
                a0=lambda P:max(y0 if (n0 or y0<-2.9) else H_(i,y0,P),-1.4);a1=lambda P:y1 if n1 else H_(i,y1,P)
                P=np.array([[p[0],a0(p),p[1]],[q[0],a0(q),q[1]],[q[0],a1(q),q[1]],[p[0],a1(p),p[1]]]);
                if np.dot(np.cross(P[1]-P[0],P[2]-P[0]),nn)<0:P=P[[1,0,3,2]]
                # 稜邊磨圓：一面切成三條，兩側往內收、法線轉向稜角
                w_=np.linalg.norm(P[1,[0,2]]-P[0,[0,2]])
                if w_<.16:quad(P,nn,np.array([[r1[i],0],[r1[i],1],[r1[i],1],[r1[i],0]]));continue
                bv=min(.085/w_,.2);tg=(P[1]-P[0])*[1,0,1]/w_;A0=P[0]+(P[1]-P[0])*bv;A1=P[0]+(P[1]-P[0])*(1-bv);B0=P[3]+(P[2]-P[3])*bv;B1=P[3]+(P[2]-P[3])*(1-bv);ins=0*nn      # 稜角位置不動，柱與柱之間才不會露出縫，只讓法線轉向
                Q=np.array([P[0]-ins,A0,A1,P[1]-ins,P[3]-ins,B0,B1,P[2]-ins]);NN=np.tile(nn,(8,1)).astype(float);NN[[0,4]]-=tg*.85;NN[[3,7]]+=tg*.85;c_=r1[i];U.append(np.array([[c_,0],[c_,bv],[c_,1-bv],[c_,1],[c_,0],[c_,bv],[c_,1-bv],[c_,1]]));V.append(Q);N.append(NN)
                F.append(np.array([[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6]])+nv);nv+=8
    for i in range(n):
        if not keep[i] or (hi[i]-lo[i]<.05):continue
        reg=vor.regions[vor.point_region[i]]
        if -1 in reg or len(reg)<3:continue
        pg=vor.vertices[reg];c=np.array([x[i],z[i]]);o=np.argsort(np.arctan2(pg[:,1]-c[1],pg[:,0]-c[0]));pg=pg[o];k=len(pg)
        for y,up in((hi[i],1),(lo[i],-1)):
            if up>0 and capped[i]:continue
            if up<0 and ceil[i]<=0:continue
            tl=np.array([TX[i],1,TZ[i]]);P=np.vstack([[c[0],y+.05*up,c[1]],np.stack([pg[:,0],y-(pg[:,0]-c[0])*tl[0]-(pg[:,1]-c[1])*tl[2],pg[:,1]],1)]);nn=tl/np.linalg.norm(tl)*up
            nrm=np.tile(nn,(k+1,1));dd=P[1:]-P[0];dd[:,1]=0;nrm[1:]+=.22*dd/np.linalg.norm(dd,axis=1,keepdims=True)
            f=np.array([[0,(m+1)%k+1,m+1] if up>0 else [0,m+1,(m+1)%k+1] for m in range(k)])
            V.append(P);N.append(nrm);U.append(np.vstack([[r1[i],.5]]+[[r1[i],0]]*k));F.append(f+nv);nv+=k+1
    # 草坡蓋：在柱頂上方的平滑高度場
    gx=np.arange(-66,68,2.2);gz=np.arange(-54,42,2.2);X,Z=np.meshgrid(gx,gz);tp,ce,ee=shape(X.ravel(),Z.ravel());H=(tp+.55+1.6*nz(X.ravel(),Z.ravel(),.07)+3.2*np.clip(.72-ee,0,1)).reshape(X.shape);H=nd.gaussian_filter(H,1);ins=(ee<.86).reshape(X.shape);idx=-np.ones(X.shape,int);idx[ins]=np.arange(ins.sum());P=np.stack([X[ins],np.where(ee[ins.ravel()]>.80,H[ins]-2.2,H[ins]),Z[ins]],1)
    f=[]
    for a in range(X.shape[0]-1):
        for b in range(X.shape[1]-1):
            q=[idx[a,b],idx[a,b+1],idx[a+1,b+1],idx[a+1,b]]
            if min(q)>=0:f+= [[q[0],q[2],q[1]],[q[0],q[3],q[2]]]
    f=np.array(f);nn=np.zeros_like(P);cr=np.cross(P[f[:,1]]-P[f[:,0]],P[f[:,2]]-P[f[:,0]]);
    for k in range(3):np.add.at(nn,f[:,k],cr)
    nn/=np.linalg.norm(nn,axis=1,keepdims=True);V.append(P);N.append(nn);U.append(np.full((len(P),2),2.));F.append(f+nv);nv+=len(P)
    V=np.vstack(V).astype(np.float32);N=np.vstack(N);N/=np.linalg.norm(N,axis=1,keepdims=True);N=N.astype(np.float32);U=np.vstack(U);F=np.vstack(F).astype(np.int32)
    # 熔岩冷卻面不平，整群柱子會一起往不同方向傾斜；水面處不動（航行圖不變）。
    # 只能隨高度成比例地斜：相鄰兩面的邊高低不同，用彎的會各走各的直線，中間裂開透光
    V0=V.copy();hy=V[:,1];a=nz(V[:,0],V[:,2],.017,2);b=nz(V[:,2]+50,V[:,0],.015,2);V[:,0]+=hy*.20*a;V[:,2]+=hy*.18*b
    print('面',len(F),'點',len(V),round(time.time()-t0))
    # 光照用體素：柱體佔據 → 有向距離
    h=.55;o=np.array([-125,-3,-66],np.float32);dim=[int(255/h),int(38/h),int(122/h)];gx=o[0]+np.arange(dim[0])*h;gz=o[2]+np.arange(dim[2])*h;X,Z=np.meshgrid(gx,gz)
    from scipy.spatial import cKDTree;_,ii=cKDTree(np.stack([x,z],1)).query(np.stack([X.ravel(),Z.ravel()],1));LO=np.where(keep,lo,-3)[ii].reshape(X.shape);HI=np.where(keep,hi,-3)[ii].reshape(X.shape);y=o[1]+np.arange(dim[1])*h
    occ=(y[None,:,None]<HI[:,None,:])&((y[None,:,None]>LO[:,None,:])|(LO[:,None,:]<=-2.9)&(y[None,:,None]<HI[:,None,:]));g=((nd.distance_transform_edt(~occ)-nd.distance_transform_edt(occ))*h).astype(np.float32).ravel().copy();G=(g,o,h,dim)
    l=light(G,V0+N*.45,N,72,3,.35);cav=np.ones(len(V));l[:,4]=np.where(U[:,0]>1.5,1,np.clip(.55+.45*l[:,0],0,1))
    res={'near':(V,N,F,colors(l,np.where(U[:,0]>1.5,1.,0.)),octa(l[:,1:4]),U)}
    # 遠景：由體素重建後簡化
    v2,f2=nets(g,o,h,dim);v2,f2=drop_low(v2,f2,-1.4);v2,f2=simp(v2,f2,12000,8);nn=np.zeros_like(v2);cr=np.cross(v2[f2[:,1]]-v2[f2[:,0]],v2[f2[:,2]]-v2[f2[:,0]])
    for k in range(3):np.add.at(nn,f2[:,k],cr)
    nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9;l2=light(G,v2+nn*.3,nn.astype(np.float32),40,2,.35);_,_,e2=shape(v2[:,0],v2[:,2]);gr=((v2[:,1]>17)&(e2<.8)&(nn[:,1]>.4)).astype(float);l2[:,4]=1;res['far']=(v2,nn,f2,colors(l2,gr),octa(l2[:,1:4]),np.stack([np.where(gr>0,2.,.5),np.full(len(v2),.5)],1));print('遠',len(f2))
    glb(RAW+'basalt.glb',res)
    CFG['basalt']=(12,h,0,0,0,0,0,0,0,0,0,0,0,(2,-4),288);c=CFG['basalt'];(cx,cz),S=c[13],c[14];R=512;px=S/R;X,Z=np.meshgrid(cx-S/2+(np.arange(R)+.5)*px,cz-S/2+(np.arange(R)+.5)*px);d,ii=cKDTree(np.stack([x,z],1)).query(np.stack([X.ravel(),Z.ravel()],1));ii=ii.reshape(R,R)
    HI=np.where(keep,hi,-3)[ii];HI[d.reshape(R,R)>2]=-3;solid=(HI>.15)&(ceil[ii]<1.2);dep=np.where(solid,0,np.where(ceil[ii]>0,5.,np.clip(-HI,0,20)));sdo=nd.distance_transform_edt(~solid)*px;dep=nd.gaussian_filter(np.where(HI>-2.4,dep,3+np.clip(sdo*.35,0,14)),2);ce=np.where(ceil[ii]>0,ceil[ii],60.)
    sd,X,Z,irr=seamap('basalt',c,G,solid,dep,ce,[np.zeros_like(dep)]*2);np.savez_compressed(RAW+'basalt.npz',sd=sd,X=X,Z=Z,ce=ce,irr=irr);print('完成',round(time.time()-t0))
def modf1(v):return v-np.floor(v)
if __name__=='__main__':main()

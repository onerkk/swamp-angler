"""珊瑚：史密森尼博物館的標本掃描（CC0，編號見 CREDITS.txt）→ 去掉展示台座、擺正、兩級簡化、烘焙遮光。
用法：coral.py <工作資料夾>（先用 coral.mjs 把 GLB 解成 <名稱>.v／.f）。輸出 raw/coral.glb，再跑 node pack.mjs coral。
頂點色：r 遮光、g 離基部多遠（珊瑚尖端顏色較淺）。顏色由遊戲依種類上，標本本身是漂白過的骨骼。"""
import sys,os,json,struct,subprocess,numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
D=sys.argv[1].rstrip('/')+'/';RAW=os.path.join(os.environ.get('WONDER_WORK','.work'),'raw/')
def nrm(V,F):
    n=np.zeros_like(V);c=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])
    for k in range(3):np.add.at(n,F[:,k],c)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9)
def load(k):return np.fromfile(D+k+'.v',np.float32).reshape(-1,3).astype(float),np.fromfile(D+k+'.f',np.uint32).reshape(-1,3).astype(int)
def keep(V,F,m):
    F=F[m[F].all(1)];g=coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),(len(V),len(V)));_,l=connected_components(g,False);b=np.bincount(l[F[:,0]]).argmax();F=F[l[F[:,0]]==b];u,i=np.unique(F,return_inverse=True);return V[u],i.reshape(F.shape)
def up(V,n):   # 把方向 n 轉成 +y
    n=np.array(n,float);n/=np.linalg.norm(n);t=np.array([1,0,0.]) if abs(n[0])<.8 else np.array([0,0,1.]);a=np.cross(t,n);a/=np.linalg.norm(a);b=np.cross(a,n);return np.stack([V@a,V@n,V@b],1)
def rot(V,ax,a):
    c,s=np.cos(a),np.sin(a);R={'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[ax];return V@np.array(R).T
def unit(V):       # 底部在 0、最大寬度＝1、以基部為中心
    b=V[V[:,1]<np.quantile(V[:,1],.04)].mean(0);V=V-[b[0],np.quantile(V[:,1],.004),b[2]];return V/max(np.ptp(V[:,0]),np.ptp(V[:,2]))
def block(V,F):    # 台座：法線最集中的方向就是它的上面；切在台座上緣
    N=nrm(V,F);best=None
    for _ in range(1500):
        q=N[np.random.randint(len(N))];c=(N@q>.996).sum()
        if best is None or c>best[0]:best=(c,q)
    q=best[1];s=V[N@q>.996];d=V@q
    if (d>np.median(s@q)+1e-4*np.ptp(d)).mean()<.5:q=-q;d=-d
    return q,d
np.random.seed(3);out={}
V,F=load('poc');out['poc']=(unit(V),F)
V,F=load('sec');z=V[:,2];h=np.histogram(z,200);N=nrm(V,F);flat=z[N[:,2]>.995];cut=np.median(flat)+.02*np.ptp(z);A,B=keep(V,F,z>cut);out['sec']=(unit(up(A,(0,0,1))),B)
V,F=load('fav');q,d=block(V,F);N=nrm(V,F);top=np.median(d[N@q>.996]);print('fav 台座法線',q.round(2),(d>top).mean())
A,B=keep(V,F,d>top+.03*np.ptp(d));A=up(A,q);A/=np.ptp(A[:,0])
N=nrm(A,B);H=N[np.abs(N[:,1])<.25];best=max((np.array([np.cos(t),0,np.sin(t)]) for t in np.linspace(0,2*np.pi,720)),key=lambda n:(H@n>.985).sum());side=np.quantile(A@best,.97);print('剖面朝',best.round(2))   # 標本鋸成一半：把兩半背對背合成完整的半球
A=A-best*(side-.05);A[:,1]-=A[:,1].min();A[:,0]-=(A[:,0].max()+A[:,0].min())/2;C=rot(A,'y',np.pi)*[1,.93,1];out['fav']=(unit(np.vstack([A,C])),np.vstack([B,B+len(A)]))
V,F=load('aga');out['aga']=(unit(up(V,(0,0,1))),F)
V,F=load('val');V=V-V[V[:,0]>np.quantile(V[:,0],.985)].mean(0);V=up(V,(-1,0,0));V/=np.ptp(V[:,1]);P=[];Q=[];n=0
for i in range(7):P.append(rot(rot(V*(.78+.22*np.random.rand()),'x',.42+.40*np.random.rand()),'y',i*2.4+np.random.rand()*.5)+[0,-.05,0]);Q.append(F+n);n+=len(V)
V=np.vstack(P);out['val']=(unit(V),np.vstack(Q))
for k,(V,F) in out.items():V.astype(np.float32).tofile(D+k+'_u.v');F.astype(np.uint32).tofile(D+k+'_u.f')
subprocess.run(['node',os.path.join(os.environ['WONDER_NODE'],'coralsimp.mjs'),D,*out],check=True)
def ao(V,N,H):
    n=72;lo=H.min(0)-.02;s=(np.ptp(H,axis=0).max()+.04)/n;g=np.zeros((n,n,n),np.float32);i=((H-lo)/s).astype(int).clip(0,n-1);g[i[:,0],i[:,1],i[:,2]]=1
    r=np.random.RandomState(1);d=r.normal(size=(64,3));d/=np.linalg.norm(d,axis=1,keepdims=True);d[:,1]=np.abs(d[:,1])*1.1;acc=np.zeros(len(V));w=np.zeros(len(V))
    for q in d:
        c=np.clip(N@q,0,1)+.12;hit=np.zeros(len(V),bool);p=V+N*s*1.8
        for t in range(1,26):
            j=((p+q*s*t*1.15-lo)/s).astype(int);ok=((j>=0)&(j<n)).all(1);j=j.clip(0,n-1);hit|=ok&(g[j[:,0],j[:,1],j[:,2]]>0)
        acc+=c*~hit;w+=c
    return acc/w
mesh={}
for k,(V,F) in out.items():
    HN=nrm(V,F);T=cKDTree(V)
    for l in(0,1):
        X=np.fromfile(f'{D}{k}_u.{l}.o',np.uint32).reshape(-1,3).astype(int);u,i=np.unique(X,return_inverse=True);v=V[u];f=i.reshape(X.shape)
        _,nb=T.query(v,24 if l else 10);n=HN[nb].mean(1);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9;a=ao(v,n,V);r=np.linalg.norm(v*[1,.9,1],axis=1);tip=np.clip((r-np.quantile(r,.25))/(np.quantile(r,.985)-np.quantile(r,.25)),0,1)
        mesh[k+str(l)]=(v,n,f,np.stack([np.clip(a*1.25,.05,1),tip,np.ones(len(v)),np.ones(len(v))],1));print(k,l,len(f),'高',v[:,1].max().round(2),'遮光',a.mean().round(2))
def glb(path,ms):
    j=dict(asset=dict(version='2.0',generator='swamp-angler coral.py'),scene=0,scenes=[dict(nodes=list(range(len(ms))))],nodes=[],meshes=[],accessors=[],bufferViews=[],buffers=[{}]);b=b''
    def acc(a,ct,ty,tg,**kw):
        nonlocal b;b+=b'\0'*(-len(b)%4);j['bufferViews'].append(dict(buffer=0,byteOffset=len(b),byteLength=a.nbytes,target=tg));b+=a.tobytes();j['accessors'].append(dict(bufferView=len(j['bufferViews'])-1,componentType=ct,count=len(a) if ty!='SCALAR' else a.size,type=ty,**kw));return len(j['accessors'])-1
    for k,(v,n,f,c) in ms.items():
        v=v.astype(np.float32);p=dict(POSITION=acc(v,5126,'VEC3',34962,min=v.min(0).tolist(),max=v.max(0).tolist()),NORMAL=acc(n.astype(np.float32),5126,'VEC3',34962),COLOR_0=acc((c*255).round().astype(np.uint8),5121,'VEC4',34962,normalized=True));i=acc(f.astype(np.uint32).ravel(),5125,'SCALAR',34963);j['nodes'].append(dict(mesh=len(j['meshes']),name=k));j['meshes'].append(dict(name=k,primitives=[dict(attributes=p,indices=i)]))
    b+=b'\0'*(-len(b)%4);j['buffers'][0]['byteLength']=len(b);t=json.dumps(j,separators=(',',':')).encode();t+=b' '*(-len(t)%4);open(path,'wb').write(struct.pack('<4sIIII',b'glTF',2,28+len(t)+len(b),len(t),0x4E4F534A)+t+struct.pack('<II',len(b),0x004E4942)+b)
NEAR=os.environ.get('CORAL_NEAR')   # 水下鏡頭貼近看用的細緻版：CORAL_NEAR=5 python3 coral.py …（第 0 級 4.5 倍、第 1 級 1.9 倍面數）
f_=RAW+('coral_near.glb' if NEAR else 'coral.glb');glb(f_,mesh);print(os.path.getsize(f_)//1024,'KB')

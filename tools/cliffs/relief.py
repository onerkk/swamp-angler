"""把 Poly Haven 的懸崖掃描（CC0）正投影烘焙成浮雕：一張連續貼圖＋法線＋高度，之後包到秘境地形上。
python3 relief.py            烘焙全部    python3 relief.py look 名稱 …   先看整面掃描再決定裁切範圍
需要 CLIFF_SRC 指向下載好的 gltf（tools/cliffs/README）"""
import json,os,sys,ctypes as C,numpy as np
from PIL import Image
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS=None
HERE=os.path.dirname(os.path.abspath(__file__));SRC=os.environ.get('CLIFF_SRC','/home/claude/work/ph2');WORK=os.environ.get('CLIFF_WORK','/home/claude/work/cliff');os.makedirs(WORK,exist_ok=True)
so=os.path.join(WORK,'raster.so')
if not os.path.exists(so):os.system(f'gcc -O3 -march=native -shared -fPIC -o {so} {HERE}/raster.c -lm')
L=C.CDLL(so);P=lambda a,t:a.ctypes.data_as(C.POINTER(t))
def scan(a,res):
    g=json.load(open(f'{SRC}/{a}/{a}.gltf'));b=open(f'{SRC}/{a}/{a}.bin','rb').read();V=[];U=[];F=[];o=0
    def acc(i):
        A=g['accessors'][i];v=g['bufferViews'][A['bufferView']];n={'SCALAR':1,'VEC2':2,'VEC3':3}[A['type']];t={5126:'<f4',5125:'<u4',5123:'<u2'}[A['componentType']];return np.frombuffer(b,t,A['count']*n,v.get('byteOffset',0)+A.get('byteOffset',0)).reshape(-1,n)
    for m in g['meshes']:
        for p in m['primitives']:
            v=acc(p['attributes']['POSITION']);V.append(v);U.append(acc(p['attributes']['TEXCOORD_0']));F.append(acc(p['indices']).reshape(-1,3).astype(np.int32)+o);o+=len(v)
    im=lambda k:Image.open(next(f'{SRC}/{a}/textures/{a}_{k}_{r}.jpg' for r in(res,'8k','4k','2k') if os.path.exists(f'{SRC}/{a}/textures/{a}_{k}_{r}.jpg'))).convert('RGB')
    return np.vstack(V),np.vstack(U),np.vstack(F),im
def frame(V,F,yaw=0.,pitch=None):
    """朝外的觀看座標：z 軸是岩面平均法線"""
    a=V[F[:,0]];n=np.cross(V[F[:,1]]-a,V[F[:,2]]-a);k=np.abs(n[:,1])<.8*np.linalg.norm(n,axis=1);z=n[k].sum(0);z/=np.linalg.norm(z)
    if pitch is not None:z=np.array([z[0],0,z[2]]);z/=np.linalg.norm(z);c,s=np.cos(np.radians(pitch)),np.sin(np.radians(pitch));z=z*c+np.array([0,s,0])
    c,s=np.cos(np.radians(yaw)),np.sin(np.radians(yaw));z=np.array([z[0]*c+z[2]*s,z[1],-z[0]*s+z[2]*c]);x=np.cross([0,1,0],z);x/=np.linalg.norm(x);y=np.cross(z,x);return np.stack([x,y,z])
def bake(a,R,box,W,H,res='8k'):
    """box=(x0,x1,y0,y1) 公尺（觀看座標）。回傳 顏色、切線空間法線、高度（公尺）、缺洞"""
    V,U,F,im=scan(a,res);Q=(V@R.T).astype(np.float32);x0,x1,y0,y1=box;S=np.stack([(Q[:,0]-x0)/(x1-x0)*W,(y1-Q[:,1])/(y1-y0)*H,Q[:,2]],1).astype(np.float32)
    k=((S[F][:,:,0].max(1)>0)&(S[F][:,:,0].min(1)<W)&(S[F][:,:,1].max(1)>0)&(S[F][:,:,1].min(1)<H));F=np.ascontiguousarray(F[k])
    z=np.empty(W*H,np.float32);I=np.empty(W*H,np.int32);B=np.zeros(W*H*2,np.float32);L.raster(P(S,C.c_float),len(S),P(F,C.c_int32),len(F),W,H,P(z,C.c_float),P(I,C.c_int32),P(B,C.c_float))
    hole=I<0;I=np.maximum(I,0);B=B.reshape(-1,2);w=np.stack([B[:,0],B[:,1],1-B.sum(1)],1);f=F[I];uv=(U[f]*w[:,:,None]).sum(1)
    def tex(k):
        t=im(k);A=np.asarray(t,np.float32)/255;h,q=A.shape[:2];px=[np.clip(uv[:,1]*h-.5,0,h-1),np.clip(uv[:,0]*q-.5,0,q-1)];del t;return np.stack([nd.map_coordinates(A[...,c],px,order=1) for c in range(3)],1)
    col=tex('diff');arm=tex('arm')[:,:1];nm=tex('nor_gl')*2-1
    # 切線基底由三角形的 UV 求得，轉到觀看座標
    p=Q[f];d1,d2=p[:,1]-p[:,0],p[:,2]-p[:,0];u=U[f];a1,a2=u[:,1]-u[:,0],u[:,2]-u[:,0];r=a1[:,0]*a2[:,1]-a1[:,1]*a2[:,0];r=np.where(np.abs(r)<1e-14,1e-14,r)[:,None]
    T=(d1*a2[:,1:]-d2*a1[:,1:])/r;Bt=-(d2*a1[:,:1]-d1*a2[:,:1])/r;N=np.cross(d1,d2)
    nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1e-12);N=nz(N);T=nz(T-N*(T*N).sum(1,keepdims=True));Bt=nz(Bt-N*(Bt*N).sum(1,keepdims=True));n=nz(T*nm[:,:1]+Bt*nm[:,1:2]+N*nm[:,2:]);n[:,2]=np.maximum(n[:,2],.06);n=nz(n)
    sh=(H,W);return col.reshape(H,W,3),arm.reshape(sh),n.reshape(H,W,3),z.reshape(sh),hole.reshape(sh)
def fill(A,hole):
    i=nd.distance_transform_edt(hole,return_distances=False,return_indices=True);return A[i[0],i[1]]
def look(a,**k):
    V,U,F,im=scan(a,'2k');R=frame(V,F,**k);Q=V@R.T;lo,hi=Q.min(0),Q.max(0);W=1600;H=max(200,int(W*(hi[1]-lo[1])/(hi[0]-lo[0])));c,ao,n,z,h=bake(a,R,(lo[0],hi[0],lo[1],hi[1]),W,H,'2k');s=np.clip((n@np.array([-.45,.5,.74]))[...,None],0,1)*1.25+.15;o=np.where(h[...,None],[.3,.5,.9],c**1.0*s);o=np.clip(o,0,1);Image.fromarray((o*255).astype(np.uint8)).save(f'{WORK}/look_{a}.jpg');print(a,'x',lo[0].round(1),hi[0].round(1),'y',lo[1].round(1),hi[1].round(1),'z',lo[2].round(1),hi[2].round(1),(W,H));return f'{WORK}/look_{a}.jpg'
if __name__=='__main__' and len(sys.argv)>1 and sys.argv[1]=='look':
    fs=[look(a) for a in sys.argv[2:]];im=[Image.open(f) for f in fs];o=Image.new('RGB',(1600,sum(i.height for i in im)));y=0
    for i in im:o.paste(i,(0,y));y+=i.height
    o.save(f'{WORK}/_look.jpg',quality=88);print(o.size)

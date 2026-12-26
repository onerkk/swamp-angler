"""把 numpy 的網格、骨架、表情、動作直接寫成 glb（z 朝上的資料，最外層節點轉成 glTF 的 y 朝上）"""
import json,struct,numpy as np,io
from PIL import Image
def quat(m):
    """旋轉矩陣 → (x,y,z,w)"""
    m=np.asarray(m);t=np.trace(m)
    if t>0:s=np.sqrt(t+1)*2;q=[(m[2,1]-m[1,2])/s,(m[0,2]-m[2,0])/s,(m[1,0]-m[0,1])/s,s/4]
    else:
        i=int(np.argmax(np.diag(m)));j,k=(i+1)%3,(i+2)%3;s=np.sqrt(max(1e-12,1+m[i,i]-m[j,j]-m[k,k]))*2;q=[0]*4;q[i]=s/4;q[j]=(m[j,i]+m[i,j])/s;q[k]=(m[k,i]+m[i,k])/s;q[3]=(m[k,j]-m[j,k])/s
    q=np.array(q);return q/np.linalg.norm(q)
def qmul(a,b):
    x1,y1,z1,w1=np.moveaxis(a,-1,0);x2,y2,z2,w2=np.moveaxis(b,-1,0);return np.stack([w1*x2+x1*w2+y1*z2-z1*y2,w1*y2-x1*z2+y1*w2+z1*x2,w1*z2+x1*y2-y1*x2+z1*w2,w1*w2-x1*x2-y1*y2-z1*z2],-1)
qinv=lambda q:q*np.array([-1,-1,-1,1])
class Glb:
    def __init__(s):s.b=bytearray();s.j=dict(asset=dict(version='2.0',generator='swamp-angler tools/human'),scene=0,scenes=[dict(nodes=[0])],nodes=[],meshes=[],materials=[],textures=[],images=[],samplers=[dict(magFilter=9729,minFilter=9987,wrapS=33071,wrapT=33071)],accessors=[],bufferViews=[],skins=[],animations=[])
    def view(s,d,t=None):
        while len(s.b)%4:s.b.append(0)
        v=dict(buffer=0,byteOffset=len(s.b),byteLength=len(d));t and v.update(target=t);s.b+=d;s.j['bufferViews'].append(v);return len(s.j['bufferViews'])-1
    def acc(s,a,kind,t=None,mm=False):
        a=np.ascontiguousarray(a);c={np.dtype(np.float32):5126,np.dtype(np.uint16):5123,np.dtype(np.uint32):5125,np.dtype(np.uint8):5121}[a.dtype];q=dict(bufferView=s.view(a.tobytes(),t),componentType=c,count=len(a),type=kind)
        if mm:q['min']=np.atleast_1d(a.min(0)).astype(float).tolist();q['max']=np.atleast_1d(a.max(0)).astype(float).tolist()
        s.j['accessors'].append(q);return len(s.j['accessors'])-1
    def tex(s,img,q=90,fmt='PNG'):
        if isinstance(img,str):d=open(img,'rb').read();m='image/png' if img.endswith('png') else 'image/webp'
        else:o=io.BytesIO();Image.fromarray(img).save(o,fmt);d=o.getvalue();m='image/png'
        s.j['images'].append(dict(bufferView=s.view(d),mimeType=m));s.j['textures'].append(dict(sampler=0,source=len(s.j['images'])-1));return len(s.j['textures'])-1
    def mat(s,name,color=None,normal=None,alpha=None,double=False,rough=.5,factor=None):
        m=dict(name=name,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=rough))
        if color is not None:m['pbrMetallicRoughness']['baseColorTexture']=dict(index=color)
        if factor:m['pbrMetallicRoughness']['baseColorFactor']=factor
        if normal is not None:m['normalTexture']=dict(index=normal)
        if alpha:m['alphaMode']='MASK';m['alphaCutoff']=alpha
        if double:m['doubleSided']=True
        s.j['materials'].append(m);return len(s.j['materials'])-1
    def node(s,**k):s.j['nodes'].append(k);return len(s.j['nodes'])-1
    def skeleton(s,names,par,head,rot,extra=()):
        """extra：[(名字, 父骨頭, 位置)]，朝向沿用世界座標。回傳 骨頭名 → joint 編號"""
        s.root=s.node(name='figure',rotation=[-.70710678,0,0,.70710678],children=[]);N=list(names)+[e[0] for e in extra];Pp=list(par)+[e[1] for e in extra];Hh=np.concatenate([head,np.array([e[2] for e in extra]).reshape(-1,3)]);Rr=np.concatenate([rot,np.repeat(np.eye(3)[None],len(extra),0)]) if len(extra) else rot
        s.names,s.par,s.head,s.rot=N,Pp,Hh,Rr;ix={n:i for i,n in enumerate(N)};s.ix=ix;first=len(s.j['nodes'])
        for i,n in enumerate(N):
            p=Pp[i];R0=Rr[ix[p]] if p else np.eye(3);h0=Hh[ix[p]] if p else np.zeros(3);s.node(name=n,translation=(R0.T@(Hh[i]-h0)).tolist(),rotation=quat(R0.T@Rr[i]).tolist())
        for i,n in enumerate(N):
            t=s.root if not Pp[i] else first+ix[Pp[i]];s.j['nodes'][t].setdefault('children',[]).append(first+i)
        s.first=first;ib=np.zeros((len(N),4,4),np.float32)
        for i in range(len(N)):M=np.eye(4);M[:3,:3]=Rr[i].T;M[:3,3]=-Rr[i].T@Hh[i];
            # glTF 的節點最外層有轉軸，反綁定矩陣要用同一個座標
        C=np.eye(4);C[:3,:3]=np.array([[1,0,0],[0,0,1],[0,-1,0]])
        for i in range(len(N)):M=np.eye(4);M[:3,:3]=Rr[i].T;M[:3,3]=-Rr[i].T@Hh[i];ib[i]=M.T
        s.j['skins'].append(dict(joints=[first+i for i in range(len(N))],skeleton=s.root,inverseBindMatrices=s.acc(ib.reshape(-1,16),'MAT4')));return ix
    def mesh(s,name,v,f,mat,n=None,uv=None,W=None,morph=None,attrs=None):
        """W：(索引 n×4, 權重 n×4)；morph：{名字: 位移}；attrs：{'_TAN': n×3 …}"""
        at=dict(POSITION=s.acc(v.astype(np.float32),'VEC3',34962,True))
        if n is not None:at['NORMAL']=s.acc(n.astype(np.float32),'VEC3',34962)
        if uv is not None:at['TEXCOORD_0']=s.acc(uv.astype(np.float32),'VEC2',34962)
        if W is not None:at['JOINTS_0']=s.acc(W[0].astype(np.uint8),'VEC4',34962);at['WEIGHTS_0']=s.acc(W[1].astype(np.float32),'VEC4',34962)
        for k,a in (attrs or {}).items():at[k]=s.acc(a.astype(np.float32),{1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4'}[1 if a.ndim==1 else a.shape[1]],34962)
        p=dict(attributes=at,indices=s.acc(f.reshape(-1).astype(np.uint32 if len(v)>65535 else np.uint16),'SCALAR',34963),material=mat);m=dict(name=name,primitives=[p])
        if morph:p['targets']=[dict(POSITION=s.acc(d.astype(np.float32),'VEC3',34962,True)) for d in morph.values()];m['extras']=dict(targetNames=list(morph));m['weights']=[0]*len(morph)
        s.j['meshes'].append(m);k=dict(name=name,mesh=len(s.j['meshes'])-1);W is not None and k.update(skin=0);i=s.node(**k);s.j['nodes'][0 if W is not None else s.root].setdefault('children',[]) ;s.j['scenes'][0]['nodes'].append(i);return i
    def clip(s,name,fps,Q,pel=None,skip=()):
        """Q：{骨頭: n×4 世界朝向}；pel：骨盆位置 n×3"""
        n=len(next(iter(Q.values())));t=s.acc((np.arange(n)/fps).astype(np.float32),'SCALAR',mm=True);ch=[];sm=[]
        for b,q in Q.items():
            if b not in s.ix or b in skip:continue
            p=s.par[s.ix[b]];l=qmul(qinv(Q[p]),q) if p in Q else q;l=l/np.linalg.norm(l,axis=1,keepdims=True)
            for k in range(1,n):
                if (l[k]*l[k-1]).sum()<0:l[k]*=-1
            sm.append(dict(input=t,output=s.acc(l.astype(np.float32),'VEC4'),interpolation='LINEAR'));ch.append(dict(sampler=len(sm)-1,target=dict(node=s.first+s.ix[b],path='rotation')))
        if pel is not None:sm.append(dict(input=t,output=s.acc(pel.astype(np.float32),'VEC3'),interpolation='LINEAR'));ch.append(dict(sampler=len(sm)-1,target=dict(node=s.first+s.ix['Bip01 Pelvis'],path='translation')))
        s.j['animations'].append(dict(name=name,channels=ch,samplers=sm))
    def save(s,f):
        s.j['buffers']=[dict(byteLength=len(s.b))];j={k:v for k,v in s.j.items() if v!=[]};d=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode();d+=b' '*(-len(d)%4);b=bytes(s.b)+b'\0'*(-len(s.b)%4)
        open(f,'wb').write(struct.pack('<III',0x46546C67,2,12+8+len(d)+8+len(b))+struct.pack('<II',len(d),0x4E4F534A)+d+struct.pack('<II',len(b),0x004E4942)+b)
def top4(W):
    """每點最多四根骨頭"""
    i=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,i,1);w=np.where(w<.01,0,w);w/=np.maximum(w.sum(1,keepdims=True),1e-9);return i,w
def corners(f,uv,*per):
    """面的角 uv → 依 (頂點, uv) 拆成獨立頂點。per：每頂點屬性，回傳拆開後的"""
    k=np.concatenate([f.reshape(-1,1),np.round(uv.reshape(-1,2)*65536).astype(np.int64)],1);u,i=np.unique(k,axis=0,return_inverse=True);i=i.ravel();src=u[:,0].astype(int);U=np.zeros((len(u),2));U[i]=uv.reshape(-1,2);return i.reshape(-1,3),src,U,[p[src] for p in per]

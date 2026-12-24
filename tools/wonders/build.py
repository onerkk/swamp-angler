"""產生秘境模型：python3 build.py cave karst …   輸出 models/wonders/<id>.glb、<id>.png（航行圖）、<id>.json（擺設點）"""
import sys,json,struct,math,time,base64,os,numpy as np,ctypes as C
from scipy import ndimage as nd
import fast_simplification as fs
from PIL import Image
from common import *
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../models/wonders/');RAW=os.path.join(WORK,'raw/');os.makedirs(OUT,exist_ok=True);os.makedirs(RAW,exist_ok=True)
#      site voxel  xmin xmax ymin ymax zmin zmax   近 遠 射線 反彈 反照率 地圖中心x,z 邊長
CFG={'cave':(1,.32,-78,92,-3.2,64,-196,30,320000,16000,110,4,.62,(0,-78),256),
'karst':(2,.80,-215,205,-3,114,-215,150,230000,18000,56,1,.4,(-5,-32),448),
'grotto':(3,.42,-76,76,-3.2,42,-72,44,80000,9000,110,4,.6,(0,-10),192),
'arch':(4,.62,-165,165,-3,56,-70,75,180000,14000,64,2,.55,(0,0),384),
'fjord':(5,1.8,-292,292,-3,238,-350,268,150000,19000,56,2,.35,(0,-40),640),
'berg':(6,.9,-188,188,-3,46,-188,152,110000,12000,56,2,.8,(0,-18),416),
'volcano':(7,1.35,-216,216,-3,182,-216,216,120000,14000,56,1,.12,(0,0),512)}
def grid(c):
    h=c[1];o=np.array([c[2],c[4],c[6]],np.float32);n=[int((c[3+i*2]-c[2+i*2])/h)+2 for i in range(3)]
    g=np.empty(n[0]*n[1]*n[2],np.float32);L.sample(*[C.c_float(float(x)) for x in o],C.c_float(h),*n,fp(g));return g,o,h,n
def nets(g,o,h,n):
    mv,mt=6000000,12000000;V=np.empty(mv*3,np.float32);T=np.empty(mt*3,np.int32);nt=C.c_int(0)
    nv=L.nets(fp(g),*[C.c_float(float(x)) for x in o],C.c_float(h),*n,fp(V),T.ctypes.data_as(ip),mv,mt,C.byref(nt));assert nv>0,nv
    return V[:nv*3].reshape(-1,3).copy(),T[:nt.value*3].reshape(-1,3).copy()
def grad(P,e):
    G=np.empty_like(P)
    for a in range(3):
        d=np.zeros(3,np.float32);d[a]=e;G[:,a]=ev(P+d)-ev(P-d)
    l=np.linalg.norm(G,axis=1,keepdims=True);return G/np.maximum(l,1e-9),l[:,0]/(2*e)
def drop_low(V,F,y):
    k=(V[F][:,:,1]>y).any(1);F=F[k];u,i=np.unique(F,return_inverse=True);return V[u],i.reshape(-1,3).astype(np.int32)
def islands(V,F,minf=60):
    """移除飄在空中的小碎塊"""
    from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
    e=np.vstack([F[:,[0,1]],F[:,[1,2]]]);m=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(V),)*2);k,l=cc(m,False)
    c=np.bincount(l[F[:,0]],minlength=k);keep=c[l[F[:,0]]]>=minf;F=F[keep];u,i=np.unique(F,return_inverse=True);return V[u],i.reshape(-1,3).astype(np.int32)
TUBE={'cave':[(0,1.8,14,7.5,6.2),(-1,1.6,-6,6.2,5.2),(-7,1.8,-26,6.5,6),(-14,4.5,-50,17,12.5),(-8,2.4,-76,8,6.4),(4,1.2,-96,6.5,5),(17,1.4,-116,7,5.2),(26,6.5,-146,23,18),(15,2.4,-176,9,7)],'grotto':None}
def inside(name,P):
    """面在洞裡嗎：離通道中心線夠近就算"""
    if name=='grotto':return (np.abs(P[:,0])<27)&(P[:,2]<30)&(P[:,2]>-36)&(P[:,1]<14.5)&~((P[:,2]>26))
    d=np.full(len(P),1e9)
    for a,b in zip(TUBE[name][:-1],TUBE[name][1:]):
        a=np.array(a);b=np.array(b);ab=b[:3]-a[:3];t=np.clip(((P-a[:3])@ab)/(ab@ab),0,1);c=a[:3]+t[:,None]*ab;r=a[3]+(b[3]-a[3])*t;v=a[4]+(b[4]-a[4])*t;q=(P-c)/np.stack([r,v,r],1);d=np.minimum(d,(np.linalg.norm(q,axis=1)-1)*np.minimum(r,v))
    return (d<7)|((np.hypot(P[:,0]-29,P[:,2]+150)<7.5)&(P[:,1]<30))
def simp_zones(name,V,F,tin,tout,tbed):
    import subprocess;c=V[F].mean(1);z=np.where(c[:,1]<-.7,2,np.where(inside(name,c),0,1));p=os.path.join(WORK,'zone_'+name);V.astype(np.float32).tofile(p+'.v')
    for i in range(3):F[z==i].astype(np.uint32).tofile(f'{p}.{i}.f')
    node=os.environ.get('WONDER_NODE',os.path.dirname(os.path.abspath(__file__)));print(subprocess.check_output(['node',os.path.join(node,'simp.mjs'),p,str(tin),str(tout),str(tbed)],text=True).strip())
    f=np.concatenate([np.fromfile(f'{p}.{i}.o',np.uint32).reshape(-1,3) for i in range(3)]);u,i=np.unique(f,return_inverse=True);return V[u],i.reshape(-1,3).astype(np.int32)
ZONES={'cave':(330000,100000,14000),'grotto':(120000,90000,8000)}
def simp(V,F,t,agg=4):
    if len(F)<=t:return V,F
    v,f=fs.simplify(V.astype(np.float32),F,target_reduction=1-t/len(F),agg=agg);return v.astype(np.float32),f.astype(np.int32)
def project(V,h,snap=True):
    for _ in range(3):
        N,g=grad(V,h*.3);d=ev(V);V=V-N*np.clip(d/np.maximum(g,.25),-h*.6,h*.6)[:,None]
    N,_=grad(V,h*.42);return V.astype(np.float32),N.astype(np.float32)
def light(G,P,N,rays,bounce,alb,far=260):
    g,o,h,n=G;out=np.empty((len(P),7),np.float32);p=np.ascontiguousarray(P+N*h*.25,np.float32);N=np.ascontiguousarray(N,np.float32)
    L.light(fp(g),*[C.c_float(float(x)) for x in o],C.c_float(h),*n,fp(p),fp(N),len(p),rays,C.c_float(far),bounce,C.c_float(alb),fp(out));return out
def octa(b):
    n=b/np.maximum(np.abs(b).sum(1,keepdims=True),1e-9);x,y,z=n[:,0],n[:,2],n[:,1];s=lambda v:np.where(v>=0,1,-1)
    ox=np.where(z<0,(1-np.abs(y))*s(x),x);oy=np.where(z<0,(1-np.abs(x))*s(y),y);return np.stack([ox*.5+.5,oy*.5+.5],1).astype(np.float32)
def glb(path,meshes):
    """meshes: {name:(V,N,F,col u8x4,uv,uv2)}"""
    buf=b'';acc=[];bv=[];ms=[];nodes=[]
    def add(a,ct,ty,tgt,norm=False):
        nonlocal buf
        while len(buf)%4:buf+=b'\0'
        bv.append(dict(buffer=0,byteOffset=len(buf),byteLength=a.nbytes,target=tgt));buf+=a.tobytes();d=dict(bufferView=len(bv)-1,componentType=ct,count=len(a) if a.ndim>1 else a.size,type=ty)
        if norm:d['normalized']=True
        if ty=='VEC3' and tgt==34962 and ct==5126 and not norm:d['min']=a.min(0).tolist();d['max']=a.max(0).tolist()
        acc.append(d);return len(acc)-1
    for k,(V,N,F,c,u,u2,*ex) in meshes.items():
        at=dict(POSITION=add(V.astype(np.float32),5126,'VEC3',34962),NORMAL=add(N.astype(np.float32),5126,'VEC3',34962),COLOR_0=add(c.astype(np.uint8),5121,'VEC4',34962,True),TEXCOORD_0=add(u.astype(np.float32),5126,'VEC2',34962))
        if u2 is not None:at['TEXCOORD_1']=add(u2.astype(np.float32),5126,'VEC2',34962)
        if ex:at['_SCAN']=add(ex[0].astype(np.float32),5126,'VEC3',34962)      # 第二層岩壁紋理座標＋比重
        ms.append(dict(name=k,primitives=[dict(attributes=at,indices=add(F.astype(np.uint32).reshape(-1),5125,'SCALAR',34963))]));nodes.append(dict(mesh=len(ms)-1,name=k))
    while len(buf)%4:buf+=b'\0'
    j=json.dumps(dict(asset=dict(version='2.0',generator='swamp-angler wonders'),scene=0,scenes=[dict(nodes=list(range(len(nodes))))],nodes=nodes,meshes=ms,accessors=acc,bufferViews=bv,buffers=[dict(byteLength=len(buf))])).encode()
    j+=b' '*(-len(j)%4);open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+buf)
def colors(l,mask):return (np.clip(np.stack([np.sqrt(np.clip(l[:,5],0,1)),l[:,4],np.clip(l[:,0],0,1),mask],1),0,1)*255+.5).astype(np.uint8)
def u8(a):return np.clip(a*255+.5,0,255).astype(np.uint8)
def seamap(name,c,G,solid,depth,ceil,extra,R=512):
    """solid: bool 水面切片；depth: 公尺；ceil: 水面上方岩頂高度"""
    (cx,cz),S=c[13],c[14];px=S/R;sd=nd.distance_transform_edt(~solid)*px-nd.distance_transform_edt(solid)*px
    xs=cx-S/2+(np.arange(R)+.5)*px;zs=cz-S/2+(np.arange(R)+.5)*px;X,Z=np.meshgrid(xs,zs)
    P=np.stack([X.ravel(),np.full(R*R,.35),Z.ravel()],1).astype(np.float32);N=np.tile(np.array([0,1,0],np.float32),(R*R,1));lt=np.zeros((R*R,7),np.float32);lt[:,0]=lt[:,5]=1
    k=(sd.ravel()>-1.5)&(sd.ravel()<40);lt[k]=light(G,P[k],N[k],64,0,.5);
    irr=nd.gaussian_filter(lt[:,0].reshape(R,R),1.0)
    a=np.stack([u8((nd.gaussian_filter(sd,.7)+8)/32),u8(depth/20),u8(np.sqrt(np.clip(irr,0,1)))],2);b=np.stack([u8(np.clip(ceil,0,40)/40),u8(extra[0]),u8(extra[1])],2)
    Image.fromarray(np.hstack([a,b])).save(OUT+name+'.png',optimize=True);return sd,X,Z,irr
def solidmap(c,R=512):
    (cx,cz),S=c[13],c[14];px=S/R;xs=cx-S/2+(np.arange(R)+.5)*px;zs=cz-S/2+(np.arange(R)+.5)*px;X,Z=np.meshgrid(xs,zs);f=lambda y:ev(np.stack([X.ravel(),np.full(X.size,y),Z.ravel()],1)).reshape(R,R)
    solid=(f(0.15)<0)|(f(.7)<0);dep=np.full((R,R),20.);
    for y in np.arange(-.25,-15,-.5)[::-1]:dep=np.where(f(y)<0,-y,dep)
    ce=np.full((R,R),60.)
    for y in np.arange(1.5,40,1.0)[::-1]:ce=np.where(f(y)<0,y,ce)
    return solid,nd.gaussian_filter(np.where(solid,0,dep),1.5),ce,X,Z
def q16(a,s):return base64.b64encode(np.clip(np.round(a*s),-32767,32767).astype('<i2').tobytes()).decode()
def visible_sets(name,c,G,w=16.,step=6.):
    """每 6 公尺一格相機位置，記下看得到哪些 16 公尺岩壁區塊；執行時只畫看得到的"""
    g,o,h,n=G;x0,x1,z0,z1=c[2],c[3],c[6],c[7];cx,cz=int(np.ceil((x1-x0)/w)),int(np.ceil((z1-z0)/w));ax,az=int(np.ceil((x1-x0)/step)),int(np.ceil((z1+30-z0)/step));cam=[];cell=[]
    for j in range(az):
        for i in range(ax):
            for dx,dz in((.5,.5),(.15,.15),(.85,.85),(.15,.85),(.85,.15)):
                for y in(.7,2.2,4.5,8.,13.):cam.append((x0+(i+dx)*step,y,z0+(j+dz)*step));cell.append(j*ax+i)
    cam=np.array(cam,np.float32);cell=np.array(cell,np.int32);k=ev(cam)>.35;cam,cell=np.ascontiguousarray(cam[k]),np.ascontiguousarray(cell[k]);out=np.zeros(ax*az*cx*cz,np.uint8)
    L.pvs(fp(g),*[C.c_float(float(v)) for v in o],C.c_float(h),*n,fp(cam),cell.ctypes.data_as(ip),len(cam),2600,C.c_float(x0),C.c_float(z0),C.c_float(w),cx,cz,out.ctypes.data_as(C.c_char_p))
    m=out.reshape(ax*az,-1);ok=np.zeros(ax*az,bool);ok[cell]=True;bits=np.packbits(np.hstack([ok[:,None],m]),axis=1,bitorder='little');json.dump(dict(x=x0,z=z0,w=w,nx=cx,nz=cz,s=step,ax=ax,az=az,n=bits.shape[1],b=base64.b64encode(bits.tobytes()).decode()),open(RAW+name+'_pvs.json','w'),separators=(',',':'))
    print('  可見集合：相機格',int(ok.sum()),'平均看得到',round(float(m[ok].sum(1).mean()),1),'/',int((m.sum(0)>0).sum()),'塊')
def main(name):
    t0=time.time();c=CFG[name];init(c[0]);G=grid(c);V,F=nets(*G);V,F=islands(V,F,80);V,F=drop_low(V,F,-1.6);print(name,'原始',len(F),round(time.time()-t0));res={}
    for lod,t in(('near',c[8]),('far',c[9])):
        v,f=simp_zones(name,V,F,*ZONES[name]) if lod=="near" and name in ZONES else simp(V,F,t,6 if lod=="near" else 9)
        if lod=='far' and name=='cave':k=(v[f].mean(1));f=f[(np.abs(k[:,0]-8)/74)**2+(np.abs(k[:,2]+88)/99)**2+((k[:,1]+6)/58)**2>.62];u,i=np.unique(f,return_inverse=True);v,f=v[u],i.reshape(-1,3)
        v,n=project(v,c[1]);l=light(G,v,n,c[10] if lod=='near' else 48,c[11],c[12])
        m=np.clip(l[:,6],0,1)
        if name=='volcano':
            lm=np.empty(len(v),np.float32);L.lava_eval(fp(np.ascontiguousarray(v,np.float32)),len(v),fp(lm));u2=np.stack([lm,np.clip(l[:,6]*3,0,1)],1)
        elif name=='berg':  # 薄的地方透光：往內量厚度
            th=np.zeros(len(v))
            for s in(1.,2.,4.,7.):th+=np.clip(-ev(v-n*s)/s,0,1)*.25
            u2=np.stack([1-th,th],1)
        else:u2=None
        if name=='grotto':m=np.sqrt(np.clip(l[:,6]*1.1,0,1))
        if name=='volcano':m=np.sqrt(np.clip(l[:,6]*2.5,0,1))
        res[lod]=(v,n,f,colors(l,m),octa(l[:,1:4]),u2);print(' ',lod,len(f),len(v),'irr',l[:,5].min().round(3),l[:,5].mean().round(3),round(time.time()-t0))
    glb(RAW+name+'.glb',res)
    solid,dep,ce,X,Z=solidmap(c);ex=[np.zeros_like(dep),np.zeros_like(dep)]
    if name=='grotto':ex[0]=np.where(ce<40,1.25*np.exp(-((X+17)**2+(Z+6)**2)/520)+.35*np.exp(-(X**2+(Z-14)**2)/150),0)*(Z<27)
    if name=='volcano':
        lm=np.empty(X.size,np.float32);P=np.stack([X.ravel()*.97,0*X.ravel(),Z.ravel()*.97],1).astype(np.float32);L.lava_eval(fp(np.ascontiguousarray(P)),X.size,fp(lm));r=np.hypot(X,Z);lm=lm.reshape(X.shape)*(r>150);ex[0]=nd.gaussian_filter(lm,5)*1.5
        l2=np.empty(X.size,np.float32);P=np.stack([X.ravel(),0*X.ravel(),Z.ravel()],1).astype(np.float32);L.lava_eval(fp(np.ascontiguousarray(P)),X.size,fp(l2));ex[1]=l2.reshape(X.shape)   # 熔岩河的位置，著色器逐像素讀
    if name=='cave':visible_sets(name,c,G)
    sd,X,Z,irr=seamap(name,c,G,solid,dep,ce,ex);np.savez_compressed(RAW+name+'.npz',sd=sd,X=X,Z=Z,ce=ce,irr=irr);print('  完成',round(time.time()-t0))
if __name__=='__main__':
    for n in sys.argv[1:]:main(n)

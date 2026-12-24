"""真實掃描樹 → 手機用的立體樹。枝幹：掃描網格簡化；樹冠：真葉片分群，每群拍成葉簇貼圖，再用多片交叉、彎折的葉簇面排回原來的位置。
python3 build.py   需要 WONDER_WORK/ph 下的 Poly Haven 模型（island_tree_01、island_tree_02、searsia_lucida，CC0）與 repo 的 fir_sapling_medium"""
import os,sys,json,struct,ctypes as C,numpy as np,cv2,time
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
import fast_simplification as fs
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__));WORK=os.environ.get('WONDER_WORK',os.path.join(HERE,'.work'));PH=os.path.join(WORK,'ph');RAW=os.path.join(WORK,'raw');OUT=os.path.join(HERE,'../../models/wonders/');os.makedirs(RAW,exist_ok=True)
so=os.path.join(WORK,'raster.so');os.system(f'gcc -O3 -march=native -ffast-math -shared -fPIC -o {so} {HERE}/raster.c -lm');L=C.CDLL(so);fp=lambda a:a.ctypes.data_as(C.POINTER(C.c_float))
CT={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
R=np.random.RandomState(11)
def load(path):
    j=json.load(open(path));d=os.path.dirname(path);B=[open(os.path.join(d,b['uri']),'rb').read() for b in j['buffers']]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);n=NC[a['type']];t=np.dtype(CT[a['componentType']]);st=v.get('byteStride') or t.itemsize*n;raw=np.frombuffer(B[v['buffer']],np.uint8,st*(a['count']-1)+t.itemsize*n,o);ix=(np.arange(a['count'])[:,None]*st+np.arange(t.itemsize*n)[None]);return np.ascontiguousarray(raw[ix]).view(t).reshape(-1,n)
    o=[]
    for nd in j['nodes']:
        if 'mesh' in nd:
            for p in j['meshes'][nd['mesh']]['primitives']:
                A=p['attributes'];o.append((nd.get('name'),j['materials'][p['material']]['name'],acc(A['POSITION']).astype(np.float32),acc(A['NORMAL']).astype(np.float32),acc(A['TEXCOORD_0']).astype(np.float32),acc(p['indices']).reshape(-1,3).astype(np.int32)))
    return o
def tex(*p,alpha=None):
    a=np.asarray(Image.open(os.path.join(*p)).convert('RGBA')).copy();a[...,3]=np.where((a[...,:3].max(2)<26)&(p[-1].endswith('.jpg')),0,a[...,3]);return np.ascontiguousarray(a)   # 葉片網格比葉子大一點，黑底要當透明
def comps(n,F):
    e=np.vstack([F[:,[0,1]],F[:,[1,2]]]);k,l=connected_components(coo_matrix((np.ones(len(e),np.int8),(e[:,0],e[:,1])),shape=(n,n)),False);return k,l
def kmeans(X,k,it=14,w=None):
    i=[R.randint(len(X))];d=((X-X[i[0]])**2).sum(1)
    for _ in range(k-1):j=R.choice(len(X),p=d/d.sum());i.append(j);d=np.minimum(d,((X-X[j])**2).sum(1))
    c=X[i].copy()
    for _ in range(it):
        _,l=cKDTree(c).query(X);n=np.bincount(l,minlength=k);s=np.stack([np.bincount(l,X[:,a],k) for a in range(3)],1);c=np.where(n[:,None]>0,s/np.maximum(n,1)[:,None],c)
    return c,cKDTree(c).query(X)[1]
CELL=(224,256);ATW=1024
def shot(parts,cen,ax,half,size,ss=4,cut=110):
    """把 parts（每項：P,N,U,F,貼圖）投影到 ax 平面拍一張"""
    W,H=size[0]*ss,size[1]*ss;Z=np.full(W*H,-1e9,np.float32);rgb=np.zeros(W*H*3,np.float32);nr=np.zeros(W*H*3,np.float32);A=np.zeros(W*H,np.float32)
    for P,N,U,F,t in parts:
        if not len(F):continue
        q=(P-cen)@ax.T;s=np.stack([(q[:,0]/half[0]*.5+.5)*W,(.5-q[:,1]/half[1]*.5)*H,q[:,2]],1).astype(np.float32);n=(N@ax.T).astype(np.float32);n*=np.where(n[:,2:3]<0,-1,1)
        L.rast(len(F),fp(np.ascontiguousarray(s[F])),fp(np.ascontiguousarray(U[F])),fp(np.ascontiguousarray(n[F])),t.ctypes.data_as(C.c_char_p),t.shape[1],t.shape[0],W,H,cut,fp(Z),fp(rgb),fp(nr),fp(A))
    A=A.reshape(H,W);z=Z.reshape(H,W);dn=lambda a:cv2.resize(a,size,interpolation=cv2.INTER_AREA)
    # 葉簇內部的前後層次：比附近葉片低的地方較暗
    zz=np.where(A>0,z,0);w=cv2.GaussianBlur(A,(0,0),14*ss/4);near=cv2.GaussianBlur(zz,(0,0),14*ss/4)/np.maximum(w,1e-3);occ=np.clip(1-(near-z)/(half[0]*.55),.45,1.12)*(A>0)
    c=(rgb.reshape(H,W,3)**2.2)*occ[...,None];a=dn(A);c=dn(c)/np.maximum(a,1e-3)[...,None];n=dn(nr.reshape(H,W,3)*A[...,None])/np.maximum(a,1e-3)[...,None];return np.clip(c,0,1)**(1/2.2),n,a
def fill(c,n,a):
    """遮罩外的顏色往外延伸，縮小時邊緣才不會變黑"""
    m=(a<.35).astype(np.uint8);_,lab=cv2.distanceTransformWithLabels(m,cv2.DIST_L2,3,labelType=cv2.DIST_LABEL_PIXEL);src=np.zeros(lab.max()+1,np.int64);ys,xs=np.nonzero(m==0);src[lab[ys,xs]]=ys*a.shape[1]+xs;k=src[lab];return c.reshape(-1,3)[k],n.reshape(-1,3)[k]
def species(name,leaf,twig,trunk,K,cells,scale,trunkT,flat=0.):
    """leaf/twig/trunk: (P,N,U,F,tex) 串列；K: 三個距離等級的葉簇數；cells: 分到幾格貼圖"""
    t0=time.time();P=np.vstack([x[0] for x in leaf]);off=np.cumsum([0]+[len(x[0]) for x in leaf]);Fa=np.vstack([x[3]+o for x,o in zip(leaf,off)]);k,l=comps(len(P),Fa)
    cen=np.stack([np.bincount(l,P[:,a],k) for a in range(3)],1)/np.bincount(l,minlength=k)[:,None]      # 每片葉子的中心
    use=np.unique(l[Fa[:,0]]);cen=cen.astype(np.float32);X=cen[use];X=(P[np.unique(Fa)] if flat>.5 else X);X=X[R.permutation(len(X))[:60000]]
    lo,hi=P.min(0),P.max(0);h=(hi[1]-lo[1])/26;g=np.ceil((hi-lo)/h).astype(int)+1;dens=np.zeros((g[2],g[1],g[0]),np.float32);q=((X-lo)/h).astype(int);np.add.at(dens,(q[:,2],q[:,1],q[:,0]),1);dens/=np.percentile(dens[dens>0],70)
    D=R.randn(64,3).astype(np.float32);D/=np.linalg.norm(D,axis=1,keepdims=True)
    def occl(c):
        o=np.zeros(len(c)*4,np.float32);L.occ(len(c),fp(np.ascontiguousarray(c,np.float32)),fp(dens),int(g[0]),int(g[1]),int(g[2]),*[C.c_float(float(v)) for v in lo],C.c_float(float(h)),64,fp(D),C.c_float(.34),fp(o));return o.reshape(-1,4)
    crown=X.mean(0);tiles=[];LODS=[]
    def basis(pts,c):
        v=pts-c;e,V=np.linalg.eigh(v.T@v/len(pts)+np.eye(3)*1e-9);n=V[:,0];out=c-crown;out/=np.linalg.norm(out)+1e-6
        if flat<.5:n=out*.75+n*np.sign(n@out)*.45+np.array([0,.18,0])                    # 闊葉：面朝外
        else:n=n*np.sign(n[1]+1e-6)                                                      # 針葉：順著枝條的平面，朝上
        n/=np.linalg.norm(n);up=np.array([0,1.,0]) if flat<.5 else out;u=np.cross(up,n);u/=np.linalg.norm(u)+1e-6;w=np.cross(n,u);return np.stack([u,w,n]).astype(np.float32)
    # 挑葉片最多、位置分散的葉簇拍照
    c1,lab=kmeans(X,K[1]);tr=cKDTree(c1);big=np.argsort(-np.bincount(lab,minlength=K[1]))[:cells*2];pick=[big[0]]
    while len(pick)<cells:
        d=np.min([np.linalg.norm(c1[big]-c1[p],axis=1) for p in pick],0);pick.append(big[int(np.argmax(d))])
    lcl=tr.query(cen)[1]
    for i in pick:
        ax=basis(X[lab==i],c1[i]);sel=lcl[l]==i;v=(P[sel]-c1[i])@ax.T;half=np.array([np.percentile(np.abs(v[:,0]),99.4),np.percentile(np.abs(v[:,1]),99.4)])*1.04;parts=[]
        for x,o in zip(leaf,off):f=x[3];m=lcl[l[f[:,0]+o]]==i;parts.append((x[0],x[1],x[2],f[m],x[4]))
        for x in twig:f=x[3];m=(np.linalg.norm(x[0][f[:,0]]-c1[i],axis=1)<half.mean()*.95);parts.append((x[0],x[1],x[2],f[m],x[4]))
        tiles.append((shot(parts,c1[i],ax,half,CELL,cut=28 if flat>.5 else 110),half))
    base=tile_base(tiles)
    for li,k_ in enumerate(K):
        c,lb=(c1,lab) if li==1 else kmeans(X,k_);o=occl(c);V=[];Nn=[];U=[];Q=[];T=[]
        for i in range(k_):
            pts=X[lb==i]
            if len(pts)<6:continue
            ax=basis(pts,c[i]);v=(pts-c[i])@ax.T;hw=np.clip(np.percentile(np.abs(v[:,0]),97),.02,9)*1.16;hh=np.clip(np.percentile(np.abs(v[:,1]),97),.02,9)*1.16;hd=np.percentile(np.abs(v[:,2]),95)
            cards=[(ax,hw,hh,hd)]
            if flat<.5:                                                                     # 交叉片：從側面看也有厚度
                a2=R.uniform(.9,1.5)*R.choice([-1,1]);u2=ax[0]*np.cos(a2)+ax[2]*np.sin(a2);n2=np.cross(u2,ax[1]);cards.append((np.stack([u2,ax[1],n2]),max(hd,hw*.7)*1.1,hh*.96,hw*.3))
                if li==0:u3=ax[0];w3=ax[1]*.35-ax[2]*.94;w3/=np.linalg.norm(w3);cards.append((np.stack([u3,w3,np.cross(u3,w3)]),hw*.92,max(hd,hh*.7),hh*.3))
            else:
                a2=1.0;w2=ax[1];u2=ax[0]*np.cos(a2)+ax[2]*np.sin(a2);cards.append((np.stack([u2,w2,np.cross(u2,w2)]),hw*.8,hh,hd))
            for ci,(B,w_,h_,b_) in enumerate(cards):
                cell=base+R.randint(cells);fl=R.choice([-1,1]);bend=min(b_,w_*.55)*.55;n0=len(V);cu=cell%4;cv=cell//4;x0,y0=cu*CELL[0]/ATW,cv*CELL[1]/ATW
                for (x,y) in ((-1,-1),(0,-1),(1,-1),(-1,1),(0,1),(1,1)):
                    p=c[i]+B[0]*x*w_+B[1]*y*h_-B[2]*(bend*(x*x)-bend*.4);V.append(p);nn=o[i,:3]*.62+(p-c[i])/max(w_,h_)*.34+(c[i]-crown)/np.linalg.norm(c[i]-crown)*.30;Nn.append(nn/np.linalg.norm(nn))
                    U.append((x0+(.5+.5*x*fl*.985)*CELL[0]/ATW,y0+(.5-.5*y*.985)*CELL[1]/ATW));Q.append((o[i,3],min(1,(np.hypot(p[0],p[2])/ (hi[0]-lo[0])*1.2+.25*(p[1]/hi[1]))),1,(i*.618+ci*.13)%1))
                a=n0;T+=[(a,a+1,a+3),(a+1,a+4,a+3),(a+1,a+2,a+4),(a+2,a+5,a+4)] if li<2 else [(a,a+2,a+3),(a+2,a+5,a+3)]
        V=np.array(V,np.float32);nl=len(T)
        # 枝幹
        tv=np.vstack([x[0] for x in trunk]);to=np.cumsum([0]+[len(x[0]) for x in trunk]);tf=np.vstack([x[3]+o_ for x,o_ in zip(trunk,to)]);key=np.round(tv*4000).astype(np.int64);_,ui,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.ravel();tv=tv[ui];tf=inv[tf];tf=tf[(tf[:,0]!=tf[:,1])&(tf[:,1]!=tf[:,2])&(tf[:,0]!=tf[:,2])]
        kk,tl=comps(len(tv),tf);sz=np.bincount(tl[tf[:,0]],minlength=kk);tf=tf[sz[tl[tf[:,0]]]>=max(12,sz.max()*.02)]
        order=np.argsort(-sz);keep=len(order)
        for _ in range(9):                                                                  # 太多細碎枝條減不下去時，只留粗的
            f2=tf[np.isin(tl[tf[:,0]],order[:keep])];a,b=fs.simplify(tv.astype(np.float32),f2,target_count=min(trunkT[li],len(f2)-1),agg=6)
            if len(b)<=trunkT[li]*1.25:break
            keep=max(1,int(min(keep,(sz>0).sum())*.55))
        u_,b2=np.unique(b,return_inverse=True);a=a[u_];b=b2.reshape(-1,3)
        fn=np.cross(a[b[:,1]]-a[b[:,0]],a[b[:,2]]-a[b[:,0]]);vn=np.zeros_like(a);[np.add.at(vn,b[:,j],fn) for j in range(3)];vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-9
        to_=occl(a.astype(np.float32));n0=len(V);V=np.vstack([V,a]);Nn=np.vstack([np.array(Nn),vn]);U=np.vstack([np.array(U),np.stack([a[:,0]+a[:,2]*.8,a[:,1]],1)*scale*.5]);Q=np.vstack([np.array(Q),np.stack([np.clip(to_[:,3]*1.1,0,1),np.clip(np.hypot(a[:,0],a[:,2])/(hi[0]-lo[0]),0,1)*.6,np.zeros(len(a)),np.full(len(a),.5)],1)]);T=np.vstack([np.array(T),b+n0])
        top=V[:,1].max();V=V/top                                                            # 樹高正規化為 1，實際高度由實例決定
        LODS.append((V.astype(np.float32),Nn.astype(np.float32),U.astype(np.float32),T.astype(np.uint32),(np.clip(Q,0,1)*255+.5).astype(np.uint8)));print(name,'LOD',li,'葉簇',k_,'三角形',len(T),'枝幹',len(b),'半徑',round(float(np.abs(V[:,[0,2]]).max()),2),round(time.time()-t0),flush=True)
    return LODS
TILES=[]
def tile_base(t):b=len(TILES);TILES.extend(t);return b
def glb(path,meshes):
    bufs=b'';views=[];acc=[];ms=[];nodes=[]
    def add(a,ct,ty,tgt,norm=False):
        nonlocal bufs;bufs+=b'\0'*((-len(bufs))%4);views.append(dict(buffer=0,byteOffset=len(bufs),byteLength=a.nbytes,target=tgt));bufs+=a.tobytes();d=dict(bufferView=len(views)-1,componentType=ct,count=len(a),type=ty)
        if norm:d['normalized']=True
        if ty=='VEC3':d['min']=a.min(0).tolist();d['max']=a.max(0).tolist()
        acc.append(d);return len(acc)-1
    for n,(V,N,U,T,Q) in meshes.items():
        ms.append(dict(name=n,primitives=[dict(attributes=dict(POSITION=add(V,5126,'VEC3',34962),NORMAL=add(N,5126,'VEC3',34962),TEXCOORD_0=add(U,5126,'VEC2',34962),COLOR_0=add(Q,5121,'VEC4',34962,True)),indices=add(T.reshape(-1),5125,'SCALAR',34963))]));nodes.append(dict(mesh=len(ms)-1,name=n))
    bufs+=b'\0'*((-len(bufs))%4);j=json.dumps(dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=list(range(len(nodes))))],nodes=nodes,meshes=ms,accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(bufs))])).encode();j+=b' '*((-len(j))%4)
    open(path,'wb').write(struct.pack('<III',0x46546C67,2,20+len(j)+8+len(bufs))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(bufs),0x004E4942)+bufs)
if __name__=='__main__':
    res={}
    def island(n):
        d=f'{PH}/island_tree_0{n}';o=load(f'{d}/island_tree_0{n}.gltf');T=lambda s:tex(d,'textures',f'island_tree_0{n}{s}_diff_1k.jpg');g={('leaf' if 'leaves' in m else 'twig' if 'branches' in m else 'trunk'):(P,N,U,F) for _,m,P,N,U,F in o};return [(*g['leaf'],T('_leaves'))],[(*g['twig'],T('_branches'))],[(*g['trunk'],T(''))]
    a=island(1);b=island(2)
    d=f'{PH}/searsia_lucida';o=[x for x in load(f'{d}/searsia_lucida.gltf') if x[0].endswith('_a_LOD0')];st=tex(d,'textures','searsia_lucida_diff_1k.jpg');g={('leaf' if 'leaves' in x[1] else 'twig' if 'twigs' in x[1] else 'trunk'):(*x[2:],st) for x in o}
    fd=os.path.join(WORK,'fir');fo=[x for x in load(f'{fd}/fir.gltf') if x[0].startswith('fir_sapling_medium_a')];ft=tex(fd,'twig.png');fb=tex(fd,'bark.png')
    for n,(lf,tw,tr,K,cells,tt,fl) in dict(a=(*a,(150,56,20),5,(1100,260,70),0),b=(*b,(120,46,16),3,(900,220,60),0),c=([g['leaf']],[g['twig'],g['trunk']],[g['trunk']],(90,34,12),4,(900,200,44),0),d=([(*x[2:],ft) for x in fo if 'twigs' in x[1]],[(*x[2:],fb) for x in fo if x[1].endswith('_branches')],[(*x[2:],fb) for x in fo if x[1].endswith('_branches')],(120,44,20),4,(420,120,30),1)).items():
        for li,m in enumerate(species(n,lf,tw,tr,K,cells,1.,tt,fl)):res[f'{n}{li}']=m
    # 藤蔓：從岩簷垂下的枝條，葉簇用灌木那幾格真葉片（長度正規化為 1，往下長）
    for li,(ns,nc) in enumerate(((13,9),(9,5),(6,3))):
        r=np.random.RandomState(5);V=[];N=[];U=[];Q=[];T=[]
        for st in range(ns):
            a=r.rand()*6.283;b=np.array([np.cos(a),0,np.sin(a)*.4])*.46*np.sqrt(r.rand());ln=1.0 if st==0 else .16+.72*r.rand()**1.6;out=np.array([.10*(r.rand()-.5),0,.16*r.rand()]);line=lambda t:b+out*np.sin(t*2.2)+np.array([0,-ln*t+.04,0])+np.array([np.sin(t*7+st)*.018,0,np.cos(t*6+st)*.018])
            for k in range(nc):
                t=(k+.6)/nc;c=line(t);h=ln/nc*.80;w=(.030+.030*r.rand())*(1.15-.55*t);yaw=r.rand()*6.283
                for q in range(2 if li<2 else 1):
                    u=np.array([np.cos(yaw+q*1.57),0,np.sin(yaw+q*1.57)]);n=np.cross(u,[0,1,0]);cell=8+r.randint(4);cu,cv=cell%4,cell//4;n0=len(V);fl=r.choice([-1,1])
                    for x,y in((-1,-1),(1,-1),(1,1),(-1,1)):
                        V.append(c+u*x*w+np.array([0,y*h,0])+n*.012*x*y);nn=np.array([b[0],.25,abs(b[2])+.35])+n*.25*x;N.append(nn/np.linalg.norm(nn));U.append(((cu+.5-.5*x*fl*.98)*CELL[0]/ATW,(cv+.5+.5*y*.98)*CELL[1]/1024));Q.append((.72-.25*t,min(1,.25+t),1,r.rand()))
                    T+=[(n0,n0+1,n0+2),(n0,n0+2,n0+3)]
        res[f'e{li}']=(np.array(V,np.float32),np.array(N,np.float32),np.array(U,np.float32),np.array(T,np.uint32),(np.clip(np.array(Q),0,1)*255).astype(np.uint8));print('藤蔓 LOD',li,'三角形',len(T))
    # 貼圖集：左 4×4 格葉簇、右側 128 像素直條是樹皮（上下可連續）
    alb=np.zeros((1024,ATW,3),np.float32);nm=np.zeros((1024,ATW,3),np.float32);nm[...,:2]=.5
    for i,((c,n,al),half) in enumerate(TILES[:16]):
        al=np.clip(al*2.6,0,1) if i>=12 else al                                               # 針葉太細，縮小後要補覆蓋率
        c,n=fill(c,n,al);x,y=i%4*CELL[0],i//4*CELL[1];e=np.zeros_like(al);e[3:-3,3:-3]=1;al=al*e;alb[y:y+CELL[1],x:x+CELL[0]]=c;n=n/(np.linalg.norm(n,axis=2,keepdims=True)+1e-6);nm[y:y+CELL[1],x:x+CELL[0]]=np.dstack([n[...,0]*.5+.5,n[...,1]*.5+.5,al])
    bark=np.asarray(Image.open(f'{PH}/island_tree_01/textures/island_tree_01_diff_1k.jpg').convert('RGB').resize((1024,1024))).astype(np.float32)/255
    Image.fromarray((np.clip(alb,0,1)*255).astype(np.uint8)).save(OUT+'tex/leaf_d.webp',quality=88,method=6);Image.fromarray((np.clip(nm,0,1)*255).astype(np.uint8)).save(OUT+'tex/leaf_n.webp',quality=92,method=6)
    glb(RAW+'/trees.glb',res);print('貼圖格',len(TILES),[os.path.getsize(OUT+'tex/'+f)//1024 for f in('leaf_d.webp','leaf_n.webp')],'KB')

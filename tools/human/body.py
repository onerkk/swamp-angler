"""人體底稿：MakeHuman（CC0）的身體，用官方體型參數調成想要的身材，
再擺成微軟 Rocketbox（MIT）動作庫骨架的靜止姿勢、權重併成同一套骨頭，之後動作庫的真人動作可以直接套用。
build(體型參數) → dict(v 公尺/z 朝上/臉朝 -y, f 四邊面, uv, fuv, W 權重, bones, head 關節位置, rot 靜止朝向)"""
import json,os,re
import numpy as np
MH=os.environ.get('MH','./makehuman/data/');REST=os.environ.get('RBREST',os.environ.get('HUMAN_WORK','./')+'rb_rest.json')
S='Bip01 '
def parse():
    V,U,F,G=[],[],[],[];g=''
    for l in open(MH+'3dobjs/base.obj'):
        if l[:2]=='v ':V.append([float(x) for x in l.split()[1:4]])
        elif l[:3]=='vt ':U.append([float(x) for x in l.split()[1:3]])
        elif l[:2]=='g ':g=l[2:].strip()
        elif l[:2]=='f ':
            q=[p.split('/') for p in l.split()[1:]];F.append(([int(p[0])-1 for p in q],[int(p[1])-1 for p in q],g))
    return np.array(V),np.array(U),F
def morph(V,name,w):
    for l in open(MH+'targets/'+name+'.target'):
        if l[0]=='#' or not l.strip():continue
        i,x,y,z=l.split()[:4];V[int(i)]+=w*np.array([float(x),float(y),float(z)])
def mats(a,b):
    """把方向 a 轉到 b 的最小旋轉"""
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);c=np.cross(a,b);d=a@b
    if d<-.9999:return -np.eye(3)
    K=np.array([[0,-c[2],c[1]],[c[2],0,-c[0]],[-c[1],c[0],0]]);return np.eye(3)+K+K@K/(1+d)
def frame(x,y):
    x=x/np.linalg.norm(x);z=np.cross(x,y);z/=np.linalg.norm(z);return np.stack([x,np.cross(z,x),z],1)
FING={0:'finger1',1:'finger2',2:'finger3',3:'finger4',4:'finger5'}
def build(P):
    V,U,F=parse()
    for k,w in P.items():
        for n in([k.replace('*',s) for s in('l','r')] if k.split('/')[-1].startswith('*') else [k]):morph(V,n,w)
    sk=json.load(open(MH+'rigs/default.mhskel'));J=lambda n,e='head':V[sk['joints'][sk['bones'][n][e]]].mean(0)
    rb=json.load(open(REST));H={k:np.array(v['h']) for k,v in rb.items()};R={k:np.array(v['m'])[:3,:3]/.01 if abs(np.linalg.det(np.array(v['m'])[:3,:3]))<.5 else np.array(v['m'])[:3,:3] for k,v in rb.items()}
    conv=lambda p:np.stack([p[...,0],-p[...,2],p[...,1]],-1)*.1                     # 公寸、y 朝上、面向 +z → 公尺、z 朝上、面向 -y
    low=V[[i for f in F if f[2]=='body' for i in f[0]]][:,1].min();V[:,1]-=low;X=conv(V);j=lambda n,e='head':X[sk['joints'][sk['bones'][n][e]]].mean(0)
    # ---- 對應的關節
    hip=(j('upperleg01.L')+j('upperleg01.R'))/2;nk=j('neck01');P0={}
    z=lambda k:H[S+k][2];rel=lambda k:(z(k)-z('Pelvis'))/(z('Neck')-z('Pelvis'))
    chain=np.array([j(n) for n in('spine05','spine04','spine03','spine02','spine01','neck01')]);base=np.array([0,hip[1],hip[2]])
    for k in('Pelvis','Spine','Spine1','Spine2'):
        h=hip[2]+rel(k)*(nk[2]-hip[2]);y=np.interp(h,np.r_[hip[2],chain[:,2]],np.r_[hip[1],chain[:,1]]);P0[S+k]=np.array([0,y,h])
    P0[S+'Neck']=nk*[0,1,1];P0[S+'Head']=j('head')*[0,1,1]
    for s in 'LR':
        t='.'+s
        for a,b in(('Clavicle','clavicle'),('UpperArm','upperarm01'),('Forearm','lowerarm01'),('Hand','wrist'),('Thigh','upperleg01'),('Calf','lowerleg01'),('Foot','foot')):P0[f'{S}{s} {a}']=j(b+t)
        P0[f'{S}{s} Toe0']=(j('toe2-1'+t)+j('toe3-1'+t))/2
        for f,n in FING.items():
            for q in range(3):P0[f'{S}{s} Finger{f}'+('' if q==0 else str(q))]=j(f'{n}-{q+1}{t}')
    par={k:(v['p'] if v['p'] in P0 else S+'Pelvis' if v['p'] else None) for k,v in rb.items() if k in P0};names=list(P0)
    order=[];
    while len(order)<len(names):
        for n in names:
            if n not in order and(par[n] is None or par[n] in order):order.append(n)
    # ---- 每段骨頭轉到動作庫的靜止方向（長度不變）
    D={n:np.eye(3) for n in names};N={S+'Pelvis':P0[S+'Pelvis']}
    tip=lambda s,f:j(f'{FING[f]}-3.{s}','tail')
    for n in order:
        p=par[n]
        if p:N[n]=N[p]+D[p]@(P0[n]-P0[p])
        k=n[len(S):];s=k[0]
        if k[2:] in('UpperArm','Forearm','Thigh','Calf','Foot'):
            c=S+s+' '+dict(UpperArm='Forearm',Forearm='Hand',Thigh='Calf',Calf='Foot',Foot='Toe0')[k[2:]];D[n]=mats(D[p]@(P0[c]-P0[n]),H[c]-H[n])@D[p]
        elif k[2:]=='Clavicle':D[n]=np.eye(3)
        elif k[2:]=='Hand':
            q=lambda M,o:frame(M[f'{S}{s} Finger2']-M[o],M[f'{S}{s} Finger1']-M[f'{S}{s} Finger4']);D[n]=q(H,n)@q(P0,n).T
        elif 'Finger' in k:
            f=k.split('Finger')[1];c=S+s+' Finger'+f[0]+{'':'1','1':'2'}.get(f[1:],'x')
            D[n]=mats(D[p]@(P0[c]-P0[n]),H[c]-H[n])@D[p] if c in H else D[p]
    # ---- 權重併成同一套骨頭
    M={'root':'Pelvis','spine05':'Pelvis','spine04':'Spine','spine03':'Spine1','spine02':'Spine2','spine01':'Spine2','neck01':'Neck','neck02':'Neck','neck03':'Neck'}
    def to(b):
        if b in M:return S+M[b]
        s=b[-1] if b[-2:-1]=='.' else '';q=b[:-2] if s else b
        for a,c in(('pelvis','Pelvis'),('breast','Spine2')):
            if q==a:return S+c
        if s:
            for a,c in(('clavicle','Clavicle'),('shoulder','UpperArm'),('upperarm','UpperArm'),('lowerarm','Forearm'),('wrist','Hand'),('metacarpal','Hand'),('upperleg','Thigh'),('lowerleg','Calf'),('foot','Foot'),('toe','Toe0')):
                if q.startswith(a):return f'{S}{s} {c}'
            m=re.match(r'finger(\d)-(\d)',q)
            if m:return f'{S}{s} Finger{int(m[1])-1}'+('' if m[2]=='1' else str(int(m[2])-1))
        return S+'Head'
    ix={n:i for i,n in enumerate(names)};W=np.zeros((len(V),len(names)))
    for b,L in json.load(open(MH+'rigs/default_weights.mhw'))['weights'].items():
        for i,w in L:W[i,ix[to(b)]]+=w
    W/=np.maximum(W.sum(1,keepdims=True),1e-9)
    Y=np.zeros_like(X)
    for n in names:Y+=W[:,ix[n]][:,None]*((X-P0[n])@D[n].T+N[n])
    body=[f for f in F if f[2]=='body' and len(f[0])==4];used=np.unique([i for f in body for i in f[0]]);mp=-np.ones(len(V),int);mp[used]=np.arange(len(used))
    f=mp[np.array([q[0] for q in body])];fuv=np.array([q[1] for q in body])
    lift=Y[used][:,2].min();
    for n in N:N[n]=N[n]-[0,0,lift]
    return dict(v=Y[used]-[0,0,lift],f=f,uv=U,fuv=fuv,W=W[used],bones=names,par=[par[n] or '' for n in names],head=np.array([N[n] for n in names]),rot=np.array([R[n] for n in names]),breast=None)

"""霜汐：真人比例的上半身＋魚尾、尾鰭、貝殼與珍珠、銀白長髮，合成一個 glb"""
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.dirname(HERE),HERE];WORK=os.environ.get('HUMAN_WORK','./');HEAD=os.environ.get('HUMAN_HEAD','./head_src/')
import sys,os,pickle,numpy as np;pass
from gltf import *
from hair import vnormals,nz,SM
from scipy.spatial import cKDTree
import tail as TL,lashes
OUT=sys.argv[1] if len(sys.argv)>1 else 'mermaid_raw.glb'
R=pickle.load(open('mer_join.pkl','rb'));U=np.load('mer_uv.npz');H=pickle.load(open('mer_hair.pkl','rb'));Q=pickle.load(open('mer_tail.pkl','rb'));MC=np.load('mer_mocap.npz')
v,f,W=R['v'].copy(),R['f'],R['W'];B0=list(R['bones']);nv=vnormals(v,f)
# 尾巴蓋住的皮膚往內縮一點，兩層才不會互相穿出來
th=np.arctan2(v[:,0],-(v[:,1]+.02));trunk=np.abs(v[:,0])<.25;v-=nv*(.007*SM(.003,.018,TL.edge(th)-v[:,2])*trunk)[:,None]
leg=lambda b:any(k in b for k in('Thigh','Calf','Foot','Toe'));keepb=[i for i,b in enumerate(B0) if not leg(b)];B=[B0[i] for i in keepb];par=[R['par'][i] or None for i in keepb];hd=B.index('Bip01 Head');TB=TL.bones()
extra=[('EyeL','Bip01 Head',R['eyec'][0]),('EyeR','Bip01 Head',R['eyec'][1])]
for k in range(len(H['J'])):
    for j in range(H['J'].shape[1]):extra.append((f'h{k}_{j}','Bip01 Head' if j==0 else f'h{k}_{j-1}',H['J'][k,j]))
extra+=TB;g=Glb();ix=g.skeleton(B,par,R['head'][keepb],R['rot'][keepb],extra);nb=len(g.names);pv=ix['Bip01 Pelvis'];TI=[pv]+[ix[f't{k}'] for k in range(10)]+[ix['fc']]
def weights(W,z):
    O,C=TL.legless(W,B0,z);o=np.zeros((len(z),nb));o[:,:len(B)]=O[:,keepb]
    for c,i in enumerate(TI):o[:,i]+=C[:,c]
    return o
def chainw(u,n):
    c=np.clip(u*n-.5,0,n-1);a=np.floor(c).astype(int);b=np.minimum(a+1,n-1);return a,b,c-a
T=lambda p:g.tex(p)
M=dict(head=g.mat('skin_head',T('mer_head_c.png'),T('mer_head_n.png')),body=g.mat('skin_body',T('mer_body_c.png'),T('mer_body_n.png')),mouth=g.mat('mouth',T('mer_mouth.png'),rough=.2),eye=g.mat('eye',T('mer_eye.png'),rough=.05),hair=g.mat('hair',T('hair_dry.png'),alpha=.4,double=True,rough=.3),tail=g.mat('tail',T('mer_scale_c.png'),T('mer_scale_n.png')),fin=g.mat('fin',T('mer_fin_c.png'),T('mer_fin_n.png'),alpha=.4,double=True),shell=g.mat('shell',factor=[.86,.78,.77,1],rough=.24,double=True),pearl=g.mat('pearl',factor=[.92,.88,.86,1],rough=.12),lash=g.mat('lash',T('mer_lash.png'),alpha=.4,double=True,rough=.6))
Wf=weights(W,v[:,2])
h=R['part']==0;F,src,uv,(P,N)=corners(f[h],U['uvh'],v,nv);keep=['jaw','blink','wide','smile','oo','sad'];g.mesh('head',P,F,M['head'],N,uv,top4(Wf[src]),{k:R['morph'][k][src] for k in keep})
mb=U['mb'];fb=f[mb];c=v[fb].mean(1);tc=np.arctan2(c[:,0],-(c[:,1]+.02));ok=(c[:,2]>TL.edge(tc)-.075)|(np.abs(c[:,0])>.25);F,src,uv,(P,N)=corners(fb[ok],U['uvb'][ok],v,nv);print('身體面',len(fb),'→',len(F));g.mesh('body',P,F,M['body'],N,uv,top4(Wf[src]))
# 嘴、眼
V=[];FF=[];UU=[];jw=[];o=0
for q in R['inner']:V.append(q['v']);FF.append(q['f']+o);UU.append(q['uv']);jw.append(q['jaw']);o+=len(q['v'])
V,FF,UU,jw=map(np.concatenate,(V,FF,UU,jw));F,src,uv,(P,N)=corners(FF,UU,V,vnormals(V,FF));Wm=np.zeros((len(P),nb));Wm[:,hd]=1;g.mesh('mouth',P,F,M['mouth'],N,uv,top4(Wm),{'jaw':jw[src]})
V=[];FF=[];UU=[];side=[];o=0
for i,q in enumerate(R['eyes']):V.append(q['v']);FF.append(q['f']+o);UU.append(q['uv']);side+=[i]*len(q['v']);o+=len(q['v'])
V,FF,UU=map(np.concatenate,(V,FF,UU));side=np.array(side);F,src,uv,(P,N)=corners(FF,UU,V,vnormals(V,FF));We=np.zeros((len(P),nb));We[np.arange(len(P)),[ix['EyeL'] if side[s]==0 else ix['EyeR'] for s in src]]=1;g.mesh('eyes',P,F,M['eye'],N,uv,top4(We))
L=lashes.build(R);Wl=np.zeros((len(L['v']),nb));Wl[:,hd]=1;g.mesh('lash',L['v'],L['f'],M['lash'],L['n'],L['uv'],top4(Wl),{k:L['morph'][k] for k in('blink','wide','smile')})
# 頭髮
n=len(H['v']);Wh=np.zeros((n,nb));a,b,k=chainw(H['t'],H['J'].shape[1]-1);root=SM(.34,.12,H['t'])
for q in range(2):
    ch=H['own'][H['id'],q];w=H['ow'][H['id'],q]*(1-root)
    for j,kk in((a,1-k),(b,k)):Wh[np.arange(n),[ix[f'h{c_}_{j_}'] for c_,j_ in zip(ch,j)]]+=w*kk
Wh[:,hd]+=root;g.mesh('hair',H['v'],H['f'],M['hair'],H['n'],H['uv'],top4(Wh),None,{'_TAN':np.concatenate([H['tan'],H['t'][:,None]],1)})
# 尾巴：上緣一圈鱗片稀疏的帶子另外一層（半透明），下面是整條尾巴
kb=cKDTree(R['v']);t=Q['tube'];d,i=kb.query(t['v'],k=4);w=1/(d+.003);w/=w.sum(1,keepdims=True);Wt=weights((W[i]*w[...,None]).sum(1)*(t['v'][:,2]>.62)[:,None]+(t['v'][:,2]<=.62)[:,None]*np.eye(len(B0))[B0.index('Bip01 Pelvis')],t['v'][:,2]);dd=t['d'][t['f']]
tot=t['d'].max();at={'_TD':np.stack([t['d'],tot-t['d'],t['th']],1)}
for nm,m in(('tailband',(dd.min(1)<.050)|(dd.max(1)>tot-.075)),('tail',(dd.max(1)>.040)&(dd.min(1)<tot-.060))):
    q=np.unique(t['f'][m]);r=np.full(len(t['v']),-1);r[q]=np.arange(len(q));g.mesh(nm,t['v'][q],r[t['f'][m]],M['tail'],t['n'][q],t['uv'][q]/[8.,16.],top4(Wt[q]),None,{'_TD':at['_TD'][q]})
# 尾鰭：根部跟著尾柄，往外交給左右各三節
k=Q['fluke'];Wk=np.zeros((len(k['v']),nb));bb=np.clip(k['b']*22,0,22);J=np.array([0,2.5,8,15,22.])
c=np.interp(bb,J,[0,.5,1.5,2.5,2.999]);a=np.minimum(np.floor(c).astype(int),2);fr=SM(0,1,c-a);s=np.where(k['s']>0,'L','R')
for q_,(lo,hi) in enumerate([(0,1),(1,2),(2,3)]):
    m=a==q_
    for e,sg in(('L',s=='L'),('R',s=='R')):
        mm=np.where(m&sg)[0];A=ix['fc'] if lo==0 else ix[f'f{e}{lo-1}'];Bq=ix[f'f{e}{hi-1}'];Wk[mm,A]+=1-fr[mm];Wk[mm,Bq]+=fr[mm]
Wk[:,ix['t9']]+=0;g.mesh('fluke',k['v'],k['f'],M['fin'],k['n'],k['uv'],top4(Wk),None,{'_SD':k['s'].astype(float)})
# 貝殼、珍珠：跟著胸口，整顆一起動
def near(P,kn=6):d,i=kb.query(P,k=kn);w=1/(d+.004);w/=w.sum(1,keepdims=True);return weights((W[i]*w[...,None]).sum(1),P[:,2])
sh=Q['shell'];Ws=near(sh['v']);hf=len(Ws)//2
for q in(slice(0,hf),slice(hf,None)):Ws[q]=.45*Ws[q]+.55*Ws[q].mean(0)
sp=sh['uv'];g.mesh('shell',sh['v'],sh['f'],M['shell'],sh['n'],sp,top4(Ws))
p=Q['pearl'];Wp=near(p['c'],4)
ks=cKDTree(sh['v']);ds,js=ks.query(p['c']);on=ds<.012;Wp[on]=Ws[js[on]];g.mesh('pearl',p['v'],p['f'],M['pearl'],p['n'],np.stack([p['id']*.0137%1,p['n'][:,2]*.5+.5],1),top4(Wp[p['id']]))
# 真人動作：只取骨盆以上，相對於骨盆的部分
up=[b for b in B if b not in('Bip01',)];CL=dict(idle=(0,8),talk=(0,9),talk2=(3,12),hair=(0,4.8),wave=(0,5.5),laugh=(1,6),listen=(2,8),sit=(0,5.5),look=(0,4.4),breathe=(0,8))
for name,(s0,s1) in CL.items():
    q={b:MC[f'{name}|{b}'].astype(float) for b in up if f'{name}|{b}' in MC};n=len(next(iter(q.values())));a0,a1=int(s0*20),min(n,int(s1*20)+1);q={b:x[a0:a1].copy() for b,x in q.items()};n=a1-a0;e=10
    for kq in range(e):
        tt=(kq+1)/e
        for b in q:
            q1=q[b][n-e+kq];q0=q[b][0];q0=q0 if (q0*q1).sum()>0 else -q0;m=q1*(1-tt)+q0*tt;q[b][n-e+kq]=m/np.linalg.norm(m)
    g.clip(name,20,q,None,('Bip01 Pelvis',));print(name,n)
g.save(OUT);print(OUT,os.path.getsize(OUT)//1024,'KB 骨頭',nb)

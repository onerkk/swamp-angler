"""赤焰火山：由距離場取出細網格、簡化、烘光照，沿崖面算出入海的熔岩瀑布，再重算航行圖。
python3 volcano.py    讀 geo.c 的 volc()，寫 <WONDER_WORK>/raw/volcano{,_nav}.npz、volcano_clad.glb（pack.mjs 會優先用它）、models/wonders/volcano.png、volcano_falls.json
做法與其他秘境不同：這裡的岩石是一層層的繩狀熔岩和碎屑崖，貼掃描的花崗岩片反而不像，所以不走 tools/cliffs/clad.py"""
from build import *
import subprocess
def main():
    t0=time.time();tm=lambda m:print('  ',m,round(time.time()-t0),'秒',flush=True);c=list(CFG['volcano']);init(7);G=grid(c);cf=list(c);cf[1]=.72;cf[5]=128;g,o,h,n=grid(cf);V,F=nets(g,o,h,n);V,F=islands(V,F,500);V,F=drop_low(V,F,-1.6);tm(f'網格 {len(F)}')
    del g
    r=np.hypot(V[:,0],V[:,2]);a=np.arctan2(V[:,2],V[:,0]);k=V[F].mean(1);rr=np.hypot(k[:,0],k[:,2]);co=np.empty(len(k),np.float32);L.volc_coast(fp(np.ascontiguousarray(k,np.float32)),len(k),fp(co));s=co-rr
    # 靠海的崖面最近看得到，三角形多給；愈往山上愈少
    zone=np.digitize(s+np.maximum(0,k[:,1]-14)*.8,[13,44]);p=os.path.join(WORK,'volc');np.hstack([V,np.zeros((len(V),3),np.float32)]).astype(np.float32).tofile(p+'.v')
    for q in range(3):F[zone==q].astype(np.uint32).tofile(f'{p}.{q}.f')
    node=os.environ.get('WONDER_NODE',os.path.dirname(os.path.abspath(__file__)));cnt=[int((zone==q).sum()) for q in range(3)];qt=[min(m,x) for m,x in zip(cnt,(108000,46000,34000))];print(cnt,subprocess.check_output(['node',os.path.join(node,'simp2.mjs'),p]+[str(q) for q in qt],text=True).strip())
    f=np.concatenate([np.fromfile(f'{p}.{q}.o',np.uint32).reshape(-1,3) for q in range(3)]);out={}
    def dress(v,f,name,rays):
        u,i=np.unique(f,return_inverse=True);v=v[u];f=i.reshape(-1,3).astype(np.int32);v,nn=project(v,.6);l=light(G,v,nn,rays,1,.10);lm=np.empty(len(v),np.float32);L.lava_eval(fp(np.ascontiguousarray(v,np.float32)),len(v),fp(lm))
        cc=np.empty(len(v),np.float32);L.volc_coast(fp(np.ascontiguousarray(v,np.float32)),len(v),fp(cc));m=np.sqrt(np.clip(l[:,6]*2.5,0,1));out[name]=(v,nn,f,colors(l,m),octa(l[:,1:4]),np.stack([lm,np.clip((cc-np.hypot(v[:,0],v[:,2]))/60,0,1)],1));tm(f'{name} {len(f)} 三角形 {len(v)} 頂點 天光 {l[:,5].mean():.2f}')
    dress(V,f,'near',64);v,ff=simp(V,F,15000,8);dress(v,ff,'far',48);glb(RAW+'volcano_clad.glb',out);glb(RAW+'volcano.glb',out)
    solid,dep,ce,X,Z=solidmap(c);q=np.stack([X.ravel()*.985,0*X.ravel(),Z.ravel()*.985],1).astype(np.float32);lm=np.empty(len(q),np.float32);L.lava_eval(fp(np.ascontiguousarray(q)),len(q),fp(lm));lm=lm.reshape(X.shape);R_=np.hypot(X,Z)
    l2=np.empty(len(q),np.float32);q=np.stack([X.ravel(),0*X.ravel(),Z.ravel()],1).astype(np.float32);L.lava_eval(fp(np.ascontiguousarray(q)),len(q),fp(l2))
    lab,_=nd.label(~solid);big=np.argmax(np.bincount(lab.ravel())[1:])+1;solid|=(lab!=big)&(lab>0)
    sd,X,Z,irr=seamap('volcano',c,G,solid,dep,ce,[nd.gaussian_filter(lm*(R_>150),5)*1.5,l2.reshape(X.shape)]);np.savez_compressed(RAW+'volcano.npz',sd=sd,X=X,Z=Z,ce=ce,irr=irr);np.savez_compressed(RAW+'volcano_nav.npz',sd=sd,X=X,Z=Z,ce=ce,irr=irr);tm('航行圖')
    json.dump(falls(),open(RAW+'volcano_falls.json','w'),separators=(',',':'));tm('熔岩瀑布')
def falls():
    """入海的熔岩：從崖頂沿著最陡的方向貼著岩面往下走，走到水裡。每一點帶岩面法線、寬度、流到這裡花的時間（紋理用時間捲動，愈往下愈快、愈拉長）"""
    rs=np.random.RandomState(5);out=[];ang=np.empty(2,np.float32);L.volc_mouths(fp(ang))
    for i,A in enumerate(ang):
        for d,w,top in[(-7.5,1.1,9),(-3.6,2.5,20),(1.2,3.6,30),(5.2,1.7,13),(9.6,2.2,17),(13.5,.8,5)][:6 if i==0 else 5]:
            co=np.empty(1,np.float32);a=A+d/178;P=np.array([[np.cos(a)*178,0,np.sin(a)*178]],np.float32);L.volc_coast(fp(P),1,fp(co));r=co[0]-top;p=np.array([np.cos(a)*r,60.,np.sin(a)*r],np.float32)
            for _ in range(90):p[1]-=max(.05,ev(p[None])[0]*.8)
            path=[];v=.9;t=0;dirn=np.array([np.cos(a),0,np.sin(a)]);last=p.copy();side=rs.rand()*6
            far,fk,hop=0,0,0
            for k in range(1400):
                rr=float(np.hypot(p[0],p[2]));far,fk=(rr,k) if rr>far+.05 else (far,fk)
                if k-fk>45 and rr<co[0]-1.5:             # 卡在凹處：熔岩會積滿再溢出去，直接翻過去
                    hop+=1;p=p+(dirn*(.5+.6*hop)).astype(np.float32);p[1]+=5
                    for _ in range(40):p[1]-=max(.03,ev(p[None])[0]*.8)
                    fk=k
                N,_=grad(p[None],.45);N=N[0];M,_=grad(p[None],1.5);M=M[0];g=np.array([0,-1.,0]);g=g-M*(g@M);sl=np.linalg.norm(g);g=g/max(sl,1e-4);wob=np.cross(M,g)*.20*np.sin(k*.07+side)
                out_=dirn-N*(dirn@N);gg=g*sl*1.25+out_*(.75*(1-sl)+.12)+wob;gg/=max(1e-6,np.linalg.norm(gg));st=.2
                if sl>.93 and N[1]<.2:gg=np.array([0,-1.,0])+dirn*.06           # 直直掉下去
                p=(p+gg*st).astype(np.float32);q=ev(p[None])[0]
                if q<.10 or (N[1]>.2 and q>.14):N2,_=grad(p[None],.45);p=(p+N2[0]*np.clip(.11-q,-.3,.3)).astype(np.float32)
                v=max(.7,min(9.,v+(9.8*sl*.16-v*.22)*st/v));t+=st/v
                if np.linalg.norm(p-last)>.62 or p[1]<-.35:
                    path.append([round(float(x),2) for x in(*p,*N,t)]);last=p.copy()
                if p[1]<-.4:break
            print('    ',i,d,'終點高',round(float(p[1]),2),'步',k,'離岸',round(float(np.hypot(p[0],p[2])-co[0]),1))
            if p[1]<-.3 and len(path)>6:out.append(dict(w=w,s=round(float(rs.rand()),3),m=i,p=path))
    print('   熔岩瀑布',[(x['w'],len(x['p']),x['p'][0][1]) for x in out]);return out
if __name__=='__main__':
    if '--falls' in sys.argv:init(7);json.dump(falls(),open(RAW+'volcano_falls.json','w'),separators=(',',':'))
    else:main()

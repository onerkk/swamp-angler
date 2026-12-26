"""滄龍：身體＝FreddyFoxFreddy「Tylosaurus」，頭＝同作者「Tylosaurus Head」（口腔、舌頭、牙齒齊全）。皆 CC-BY 4.0。
python3 mosasaur.py  → TMP/mosasaur.glb（之後用 pack.mjs 壓縮）"""
from lib import *
LEN=16.5
def main():
    s=fresh();L=load('17a0332e');get=lambda k:[o for o in L if o.type=='MESH' and k in o.name]
    A,B=get('base_head')[0],get('base_body')[0];hi=join([A,B],'bodyhi');weld(hi,.004);outward(hi);P=co(hi);lo,top=P[:,1].min(),P[:,1].max();Y,X,Z=centerline(P,lo,top,70);Q=straighten(P,Y,X);k0=LEN/Q[:,1].max();setco(hi,Q*k0);Q=Q*k0;print('身長',Q[:,1].max(),'頂點',len(Q))
    for o in list(bpy.data.objects):
        if o.name!='bodyhi':bpy.data.objects.remove(o)
    # 高解析的頭：接在頸部，尾端縮到身體表面上
    H=load('0aad75ba');sk=[o for o in H if o.type=='MESH' and 'head' in o.name];te=[o for o in H if o.type=='MESH' and 'teeth' in o.name];ey=[o for o in H if o.type=='MESH' and 'eye' in o.name]
    head=join(sk,'m_headhi');weld(head,.02);teeth=join(te,'m_teeth');eye=join(ey,'m_eye');K=.0036*k0*1.02;hl=430.5
    neck=lambda y:(Q[np.abs(Q[:,1]-y)<.12])
    zt=neck(2.35*k0)[:,2];zc=(zt.max()+zt.min())/2
    def place(o):
        p=co(o);y=(hl-p[:,1])*K;z=(p[:,2]-62)*K+zc-.05*k0;return np.stack([-p[:,0]*K,y,z],1)
    # 口腔裡的點不能被縮到身體表面：只動外皮（離中軸夠遠的）
    PH=place(head);end=PH[:,1].max();print('頭長',end)
    from mathutils.bvhtree import BVHTree
    hi.data.calc_loop_triangles();bv=BVHTree.FromPolygons([tuple(v) for v in Q],[tuple(t.vertices) for t in hi.data.loop_triangles]);t=ss(end-.95,end-.10,PH[:,1])
    ax=np.stack([0*PH[:,0],PH[:,1],np.full(len(PH),zc)],1);r=np.linalg.norm((PH-ax)[:,[0,2]],axis=1)
    out=PH.copy()
    for i in np.where(t>.001)[0]:
        c=Vector(ax[i]);d=Vector((PH[i,0],0,PH[i,2]-zc));l=d.length
        if l<1e-4:continue
        d/=l;h=bv.ray_cast(c+d*3.5,-d,3.5)
        if h[0] is None:continue
        R=(h[0]-c).length+.012*(1-t[i]);
        if l>R*.55:out[i]=PH[i]*(1-t[i])+np.array(c+d*(R*(l/ max(l,R) if l<R*.92 else 1)))*t[i]
    setco(head,out);setco(teeth,place(teeth));setco(eye,place(eye));smooth(head);smooth(hi)
    body=copy(hi,'m_body');keep(body,Q[:,1]>1.95*k0);decimate(body,15000);smooth(body)
    # 近看的是頭：眼、嘴緣多留面
    h2=copy(head,'m_head');p=co(h2);keep(h2,p[:,1]<end+1);p=co(h2);decimate(h2,23000);smooth(h2);decimate(teeth,5200);decimate(eye,700);smooth(teeth);smooth(eye);print('面數',tris(body),tris(h2),tris(teeth),tris(eye))
    n=image('hn',2048,data=True);bake(h2,[head],'NORMAL',n,.05);save_np(pixels(n),TMP+'mosa_head_n.jpg',92)
    c=image('hc',2048);bake(h2,[head],'DIFFUSE',c,.05);save_np(pixels(c),TMP+'mosa_head_d.jpg',90)
    # 頸部接縫：頭的尾端顏色慢慢過渡到身體的顏色
    from scipy.spatial import cKDTree
    ih=pixels(bpy.data.images['hc']);pb,p=co(hi),co(h2);cb=skin_color(hi,9);ch=sample(ih,uvs(h2),22);d,j=cKDTree(pb).query(p,k=12);cb=cb[j].mean(1);tk=ss(end-1.25,end-.22,p[:,1])*(p[:,1]>1.9)
    _,jj=cKDTree(p).query(p,k=60);ch=ch[jj].mean(1);ratio=np.clip(cb/np.maximum(ch,.004),.25,2.2);G=.5;vcol(h2,G*(1+(ratio-1)*tk[:,None]));vcol(body,np.full((len(body.data.vertices),3),G))
    [plain(m,.42,'skin%d'%i) for i,m in enumerate(body.data.materials)];[plain(m,.3,'mouth%d'%i) for i,m in enumerate(list(teeth.data.materials)+list(eye.data.materials))];mat(h2,'head',TMP+'mosa_head_d.jpg',TMP+'mosa_head_n.jpg',.42)
    # 骨架：原點放在胸腹之間，頭朝 -Y（輸出後是 +Z）
    C0=6.0;OB=[body,h2,teeth,eye];zz=.50
    for o in OB:p=co(o);p[:,1]-=C0;p[:,2]-=zz;setco(o,p)
    Yb=np.linspace(co(body)[:,1].min()+.1,co(body)[:,1].max()-.05,60);zc_,rx,rz=hull(co(body),Yb);print('斷面',[(round(a+C0,1),round(b,2),round(c,2)) for a,b,c in zip(Yb[::8],rx[::8],rz[::8])])
    zat=lambda y:float(np.interp(y,Yb,zc_));hinge=np.array([0,(hl+34)*K-C0,(78-62)*K+zc-.05*k0-zz]);SP=[2.55,3.7,4.9,6.0,7.3,8.6,9.8,11.,12.1,13.2,14.2,15.2];SN=['skull','neck','fore','root','t1','t2','t3','t4','t5','t6','t7','t8'];J=[('root',None,(0,0,zat(0)))]
    pos=lambda y:(0,y-C0,zat(y-C0))
    J+=[('fore','root',pos(4.9)),('neck','fore',pos(3.7)),('skull','neck',(0,2.55-C0,zat(3.-C0)+.08)),('jaw','skull',tuple(hinge))]+[(SN[i],SN[i-1],pos(SP[i])) for i in range(4,12)]
    names=[j[0] for j in J];FL={}
    P=co(body);e=np.hypot(P[:,0]/np.interp(P[:,1],Yb,rx),(P[:,2]-np.interp(P[:,1],Yb,zc_))/np.interp(P[:,1],Yb,rz));fin=np.zeros((len(P),8))
    for f,(a,b) in enumerate(((3.3,6.8),(8.1,11.4))):
        for sd in(0,1):
            m=(P[:,1]>a-C0)&(P[:,1]<b-C0)&(P[:,2]<np.interp(P[:,1],Yb,zc_)+.1)&((P[:,0]>0)==(sd==0))&(e>1.12);q=P[m];wt=ss(1.06,1.34,e)*(P[:,1]>a-C0)*(P[:,1]<b-C0)*(P[:,2]<np.interp(P[:,1],Yb,zc_)+.1)*((P[:,0]>0)==(sd==0));r=q[q[:,1]<np.percentile(q[:,1],30)].mean(0);far=np.linalg.norm(q-r,axis=1);tip=q[far>np.percentile(far,92)].mean(0);n0=('f' if f==0 else 'r')+('l' if sd==0 else 'r');pr='fore' if f==0 else 't2';mid=r+(tip-r)*.46;J+=[(n0+'1',pr,tuple(r)),(n0+'2',n0+'1',tuple(mid))];u=((P-r)@(tip-r))/((tip-r)@(tip-r));k=ss(.28,.66,u);fin[:,(f*2+sd)*2]=wt*(1-k);fin[:,(f*2+sd)*2+1]=wt*k;print(n0,r.round(2),tip.round(2),len(q))
    names=[j[0] for j in J];W={}
    for o in OB:
        p=co(o);w=np.zeros((len(p),len(J)));c=chain(p[:,1]+C0,SP)
        for i,n in enumerate(SN):w[:,names.index(n)]=c[:,i]
        if o is body:
            s_=fin.sum(1,keepdims=True);w*=1-np.clip(s_,0,1)
            for i,n in enumerate(('fl1','fl2','fr1','fr2','rl1','rl2','rr1','rr2')):w[:,names.index(n)]=fin[:,i]
        else:
            yn=hl-(p[:,1]+C0)/K;zn=(p[:,2]+zz+.05*k0-zc)/K+62      # 換回頭部原始座標看是不是下顎
            line=np.interp(yn,[-60,0,24,48,72,96,144,216,288,360,430],[84,98,108,106,103.5,101,99,93,91,87,83]);below=line-zn;jw=ss(-14,12,below)*ss(-105,14,yn)
            if o is eye:jw*=0
            if o is teeth:
                g=parts(o);n=g.max()+1;c=np.bincount(g,minlength=n);mid=np.bincount(g,line-zn,n)/c;jw=(mid[g]>0).astype(float)       # 一顆牙整顆跟著上顎或下顎
            if o is h2:jw=np.where(yn>40,(below>0).astype(float),jw)
            w*=1-jw[:,None];w[:,names.index('jaw')]=jw
        W[o.name]=w
    R=rig('mosasaur',J,W,OB);export(TMP+'mosasaur.glb',[R]+OB)
    np.savez(TMP+'mosa.npz',k0=k0,K=K,zc=zc,end=end);bpy.ops.wm.save_as_mainfile(filepath=TMP+'mosa.blend')
main()

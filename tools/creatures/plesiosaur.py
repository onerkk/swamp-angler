"""蛇頸龍：ricksticky「Pistosaur Animated」（CC-BY 4.0）。拿掉原本骨架，脖子拉長成薄板龍的比例，重調體色，換成自己的骨架"""
from lib import *
LEN=12.8;JAW=34
def main():
    s=fresh();L=load('77366757');A=next(o for o in L if o.type=='ARMATURE');bpy.context.scene.frame_set(0)
    if A.animation_data:A.animation_data_clear()
    for b in A.pose.bones:b.matrix_basis.identity()
    b=A.pose.bones['joint27_036'];M=(A.matrix_world@b.matrix).to_3x3();ax=M.inverted()@Vector((1,0,0));from_=b.matrix_basis.copy()
    from mathutils import Matrix
    b.matrix_basis=Matrix.Rotation(math.radians(-JAW),4,ax);bpy.context.view_layer.update();HG=np.array(A.matrix_world@A.pose.bones['joint27_036'].head);JB={'joint27_036','joint28_037','joint51_038','joint23_039','joint24_040','joint25_041','joint26_042'}
    for q in L:           # 記住哪些點跟著下顎與舌頭動
        if q.type=='MESH':
            at=q.data.attributes.new('jawW','FLOAT','POINT');gi={g.index for g in q.vertex_groups if g.name in JB};w_=np.array([sum(g.weight for g in v.groups if g.group in gi) for v in q.data.vertices],np.float32);w_=np.ones_like(w_) if q.name.startswith('polySurface50') else np.zeros_like(w_) if q.name.startswith(('Upper','Eyes')) else w_;at.data.foreach_set('value',w_)
    o=freeze([q for q in L if q.type=='MESH' and len(q.data.vertices)>200 and q.name!='Icosphere' and not q.name.startswith('Object_9')],'p_body')      # 原本靜止時嘴巴張開，先闔上
    def tone(k,a):
        l=(a@np.array([.299,.587,.114]))[...,None]
        if k=='lambert2':return np.clip(l*np.array([1.5,1.38,1.08])+.16,0,.86)       # 牙齒：象牙色
        if k=='blinn3':return l*np.array([.95,.42,.38])+np.array([.05,.01,.01])
        if k!='blinn4':return a
        t=l+(a-l)*.16;t=t*np.array([.98,.98,.94])*.92+np.array([.012,.012,.006]);return np.where(l>.62,t*np.array([1.06,1.0,.88]),t)      # 深石板灰背、奶白腹，斑紋保留但不要青藍
    atlas(o,{'blinn4':(0,0,1024,1024),'blinn3':(1024,0,512,512),'lambert2':(1024,512,256,256),'blinn2':(1280,512,256,256)},TMP+'ples_d.jpg',1536,1024,tone)
    weld(o,.002);P=np.vstack([co(o),HG]);print('原本',P.min(0).round(2),P.max(0).round(2),tris(o));lo,hi=P[:,1].min(),P[:,1].max();Y,X,Z=centerline(P,lo,hi,60);Q=straighten(P,Y,X);T=Q[:,1].max();Q[:,1]-=Q[:,1].min()
    # 脖子：頭後到肩前這一段拉長 2.5 倍，鰭與軀幹不變形
    a,b=.55,1.95;f=2.5;y=Q[:,1];e=np.linspace(0,T+1,4000);g=1+(f-1)*ss(a-.12,a+.12,e)*(1-ss(b-.25,b+.25,e));acc=np.r_[0,np.cumsum((g[1:]+g[:-1])/2*np.diff(e))];Q[:,1]=np.interp(y,e,acc);k=LEN/Q[:,1].max();neckend=np.interp(b,e,acc)*k;headend=np.interp(a,e,acc)*k;Q*=k;print('全長',Q[:,1].max(),'頭',headend,'脖子到',neckend)
    Yb=np.linspace(.1,LEN-.1,70);c=np.array([np.median(Q[np.abs(Q[:,1]-v)<.2][:,2]) if (np.abs(Q[:,1]-v)<.2).sum()>3 else np.nan for v in Yb]);n=~np.isnan(c);c=np.interp(Yb,Yb[n],c[n])
    from scipy.ndimage import gaussian_filter1d as gf
    c=gf(c,3,mode='nearest');neck=ss(neckend+1.2,neckend-.6,Q[:,1]);z0=float(np.interp(neckend+1.6,Yb,c));Q[:,2]-=z0;c=c-z0;Q[:,2]-=np.interp(Q[:,1],Yb,c)*neck;c=c*(1-ss(neckend+1.2,neckend-.6,Yb))          # 脖子也拉平，彎曲交給骨架
    Q[:,1]-=neckend+2.2;C0=neckend+2.2;HJ=Q[-1].copy();setco(o,Q[:-1]);smooth(o);outward(o);decimate(o,15500);P=co(o);nj=9
    SP=list(np.linspace(HJ[1]+C0+.16,neckend,nj))+[neckend+1.0,C0,C0+1.4,C0+2.3,C0+3.1,C0+3.8];SN=['skull']+['n%d'%i for i in range(nj-1,0,-1)]+['fore','root','t1','t2','t3','t4'];SP=np.array(SP)-C0;zat=lambda v:float(np.interp(v+C0,Yb,c))
    ri=SN.index('root');J=[('root',None,(0,0,zat(0)))];J+=[(SN[i],SN[i+1],(0,SP[i],zat(SP[i]))) for i in range(ri-1,-1,-1)];hinge=(0,float(HJ[1]),float(HJ[2]));J+=[('jaw','skull',hinge)]+[(SN[i],SN[i-1],(0,SP[i],zat(SP[i]))) for i in range(ri+1,len(SN))]
    w0=chain(P[:,1],SP);zc_,rx,rz=hull(P[(np.abs(P[:,0])<1.3)],Yb-C0);e=np.hypot(P[:,0]/np.interp(P[:,1],Yb-C0,np.minimum(rx,1.25)),(P[:,2]-np.interp(P[:,1],Yb-C0,zc_))/np.interp(P[:,1],Yb-C0,rz));A=np.abs(P[:,0]);bw=np.array([np.percentile(np.abs(P[(np.abs(P[:,1]-v)<.15)&(P[:,2]>np.interp(v,Yb-C0,zc_))][:,0]),90) if ((np.abs(P[:,1]-v)<.15)).sum()>6 else .3 for v in Yb-C0]);bw=np.minimum(gf(bw,3),1.35);out=A/np.interp(P[:,1],Yb-C0,bw);print('半寬',bw[::7].round(2))
    fin=np.zeros((len(P),8));cand=out>1.06
    ys=P[cand&(P[:,1]>-2.5)][:,1];cut=float(np.median(ys));print('鰭分界',cut,'前',P[cand&(P[:,1]<cut)].min(0).round(2),P[cand&(P[:,1]<cut)].max(0).round(2),'後',P[cand&(P[:,1]>cut)].min(0).round(2),P[cand&(P[:,1]>cut)].max(0).round(2))
    for f_ in(0,1):
        for sd in(0,1):
            sel=(P[:,1]>-2.6)&((P[:,1]<cut) if f_==0 else (P[:,1]>=cut))&((P[:,0]>0)==(sd==0));m=sel&(out>1.15);q=P[m];r=q[A[m]<np.percentile(A[m],18)].mean(0);d=np.linalg.norm(q-r,axis=1);tip=q[d>np.percentile(d,94)].mean(0);n0=('f' if f_==0 else 'r')+('l' if sd==0 else 'r');mid=r+(tip-r)*.42;J+=[(n0+'1','fore' if f_==0 else 't1',tuple(r)),(n0+'2',n0+'1',tuple(mid))];u=((P-r)@(tip-r))/((tip-r)@(tip-r));wt=ss(1.0,1.30,out)*sel;kk=ss(.26,.62,u);fin[:,(f_*2+sd)*2]=wt*(1-kk);fin[:,(f_*2+sd)*2+1]=wt*kk;print(n0,r.round(2),tip.round(2),len(q))
    N=[j[0] for j in J];W=np.zeros((len(P),len(J)));s_=np.clip(fin.sum(1,keepdims=True),0,1)
    for i,n in enumerate(SN):W[:,N.index(n)]=w0[:,i]*(1-s_[:,0])
    for i,n in enumerate(('fl1','fl2','fr1','fr2','rl1','rl2','rr1','rr2')):W[:,N.index(n)]=fin[:,i]
    jw=np.empty(len(P),np.float32);o.data.attributes['jawW'].data.foreach_get('value',jw);jw=np.clip(jw,0,1);fr_=P[:,1]<hinge[1]-.16;jw=np.where(fr_,(jw>.22).astype(float),jw);print('下顎點',int((jw>.5).sum()),'關節',np.round(hinge,2));W*=1-jw[:,None];W[:,N.index('jaw')]=jw;o.data.attributes.remove(o.data.attributes['jawW'])
    vcol(o,np.full((len(P),3),.5));mat(o,'skin',TMP+'ples_d.jpg',None,.38);R=rig('plesiosaur',J,{o.name:W},[o]);export(TMP+'plesiosaur.glb',[R,o]);bpy.ops.wm.save_as_mainfile(filepath=TMP+'ples.blend')
main()

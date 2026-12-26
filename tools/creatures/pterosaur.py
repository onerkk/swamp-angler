"""翼龍：featherdragonheartman18「Geosternbergia」（CC-BY 4.0，素模）。毛皮、翼膜紋理、喙與頭冠顏色用程式畫好烘成貼圖，加上翅膀骨架
翼展約 6 公尺（無齒翼龍大型個體的實際尺寸）"""
from lib import *
SPAN=6.4
def main():
    s=fresh();L=load('f86483ed');o=join([q for q in L if q.type=='MESH'],'q_body')
    for q in list(bpy.data.objects):
        if q is not o:bpy.data.objects.remove(q)
    weld(o,.01);P=co(o);k=SPAN/(P[:,0].max()-P[:,0].min());c=np.array([(P[:,0].max()+P[:,0].min())/2,0,0]);P=(P-c)*k;setco(o,P);outward(o);smooth(o);decimate(o,13000);P=co(o);x,y,z=P.T;ax=np.abs(x)
    # 骨架：root 在胸口。頸椎沿著模型原本偏向左邊的脖子走，執行時再擺正
    J=[('root',None,(0,.25,.02)),('neck1','root',(0,-.02,.05)),('neck2','neck1',(-.02,-.26,.10)),('skull','neck2',(-.09,-.44,.16)),('jaw','skull',(-.13,-.52,.08)),('hip','root',(0,.62,-.10))]
    X=[(.16,.10,.10),(.62,.16,.30),(1.12,.02,.46),(2.15,.02,.46)]          # 肩、肘、腕（翼指根）、翼指中段
    for sd,n in((1,'l'),(-1,'r')):
        for i,(a,b,c_) in enumerate(X):J.append((f'w{n}{i+1}','root' if i==0 else f'w{n}{i}',(sd*a,b,c_)))
        J.append((f'leg{n}','hip',(sd*.17,.66,-.14)))
    N=[j[0] for j in J];W=np.zeros((len(P),len(J)));wing=np.maximum(ss(.15,.34,ax+.25*ss(.62,.9,y)*0),0)*(z>-.12)*(y>-.32);leg=ss(.60,.80,y)*(ax>.05)*ss(.30,.18,ax-.0)*(z<.02)
    e=[.16,.62,1.12,2.15];c0=[np.ones(len(P))]+[ss(v-.12 if i else v-.02,v+.12 if i else v+.16,ax) for i,v in enumerate(e)]+[np.zeros(len(P))]
    for i in range(4):
        wi=(c0[i+1]-c0[i+2])*wing
        for sd,n in((1,'l'),(-1,'r')):W[:,N.index(f'w{n}{i+1}')]=wi*((x>0)==(sd>0))
    lw=leg*(1-np.minimum(1,W.sum(1)))
    for sd,n in((1,'l'),(-1,'r')):W[:,N.index(f'leg{n}')]=lw*((x>0)==(sd>0))
    r=1-np.minimum(1,W.sum(1));f=-(y-.05);n1=ss(.0,.16,f);n2=ss(.24,.40,f);sk=np.maximum(ss(.44,.56,f+.35*np.maximum(0,z-.18)),ss(.28,.36,z)*(ax<.26)*(y<.32));hip=ss(.5,.75,y);W[:,N.index('root')]=r*(1-n1)*(1-hip);W[:,N.index('hip')]=r*hip;W[:,N.index('neck1')]=r*n1*(1-n2);W[:,N.index('neck2')]=r*n2*(1-sk);W[:,N.index('skull')]=r*sk
    # 嘴：上下喙之間的縫，沿著喙的方向算
    d=np.array([-.665,-1.41])-np.array([-.13,-.52]);l=np.linalg.norm(d);d/=l;t=((x+.13)*d[0]+(y+.52)*d[1])/l;gap=np.interp(t,[0,.25,.6,1.],[.085,.115,.15,.21]);jw=((z<gap)&(t>.10)&(ax>0)&(y<-.45)).astype(float)*1.;jw=np.maximum(jw,ss(-.05,.12,t)*ss(.02,-.03,z-.05)*(y<-.42));jw*=(wing<.5);W*=1-jw[:,None];W[:,N.index('jaw')]=jw
    print('喙',P[(y<-.5)&(ax<.75)].min(0).round(2),P[(y<-.5)&(ax<.75)].max(0).round(2),'下喙點',int((jw>.5).sum()))
    # 體色（線性）：背部深褐短毛、腹面灰白；翼膜有放射狀纖維與血管；喙黃褐、尖端深；頭冠磚紅帶深紋
    rs=np.random.RandomState(4)
    def noise(p,f,seed):
        q=np.floor(p*f).astype(int);a=p*f-q;a=a*a*(3-2*a);h=lambda i,j,k_:np.modf(np.abs(np.sin(i*127.1+j*311.7+k_*74.7+seed*13.1)*43758.5453))[0];v=0
        for i in(0,1):
            for j in(0,1):
                for m in(0,1):v=v+h(q[:,0]+i,q[:,1]+j,q[:,2]+m)*(a[:,0] if i else 1-a[:,0])*(a[:,1] if j else 1-a[:,1])*(a[:,2] if m else 1-a[:,2])
        return v
    pick(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.004);bpy.ops.object.mode_set(mode='OBJECT')
    # 每個貼圖像素反算它在身上的位置，再上色
    NT=1536;import cv2;o.data.calc_loop_triangles();T=np.empty(len(o.data.loop_triangles)*3,np.int32);o.data.loop_triangles.foreach_get('loops',T);T=T.reshape(-1,3);lv=np.empty(len(o.data.loops),np.int32);o.data.loops.foreach_get('vertex_index',lv);uv=np.empty(len(lv)*2,np.float32);o.data.uv_layers.active.data.foreach_get('uv',uv);uv=uv.reshape(-1,2);px=np.stack([uv[:,0]*NT,(1-uv[:,1])*NT],1);nv=np.empty(len(P)*3,np.float32);o.data.vertex_normals.foreach_get('vector',nv);nv=nv.reshape(-1,3)
    pos=np.zeros((NT,NT,3),np.float32);nor=np.zeros((NT,NT,3),np.float32);ww=np.zeros((NT,NT,2),np.float32);hit=np.zeros((NT,NT),bool);wm=np.stack([W[:,[N.index(q) for q in N if q[0]=='w']].sum(1),W[:,[N.index('skull'),N.index('jaw')]].sum(1)],1)
    for t3 in T:
        a=px[t3];lo=np.floor(a.min(0)-1.5).astype(int).clip(0,NT-1);hi_=np.ceil(a.max(0)+1.5).astype(int).clip(0,NT-1);g=np.stack(np.meshgrid(np.arange(lo[0],hi_[0]+1),np.arange(lo[1],hi_[1]+1)),2).reshape(-1,2)+.5;A=np.array([a[1]-a[0],a[2]-a[0]]).T
        if abs(np.linalg.det(A))<1e-6:continue
        b=np.linalg.solve(A,(g-a[0]).T).T;m=(b[:,0]>-.12)&(b[:,1]>-.12)&(b.sum(1)<1.12)
        if not m.any():continue
        B=np.stack([1-b[m].sum(1),b[m,0],b[m,1]],1);iy,ix=(g[m,1]-.5).astype(int),(g[m,0]-.5).astype(int);v=lv[t3];pos[iy,ix]=B@P[v];nor[iy,ix]=B@nv[v];ww[iy,ix]=B@wm[v];hit[iy,ix]=True
    I=np.where(hit);p=pos[I].astype(np.float64);n=nor[I];w=ww[I];X_,Y_,Z_=p.T;A_=np.abs(X_);up=ss(-.25,.45,n[:,2]);n1_,n2_,n3_=noise(p,3.1,1),noise(p,11,2),noise(p,46,3);fur=noise(p*np.array([60,14,60]),1,5)*.6+noise(p*np.array([130,30,130]),1,6)*.4
    back=np.array([.060,.042,.030]);belly=np.array([.36,.32,.27]);c_=belly+(back-belly)*up[:,None];c_*=(.62+.55*fur+.35*(n1_-.5))[:,None]
    # 翼膜
    lead=np.interp(A_,[0,.45,.9,1.33,1.77,2.2,2.66,3.2],[-.05,-.08,-.24,-.19,-.2,-.15,-.07,.13]);trail=np.interp(A_,[0,.45,.9,1.33,1.77,2.2,2.66,3.2],[.62,.61,.47,.40,.34,.29,.26,.27]);v=np.clip((Y_-lead)/np.maximum(trail-lead,.05),0,1);fi=.5+.5*np.sin((A_*11+v*9.5)*6+3*n2_);vein=np.exp(-((np.modf(A_*5.2+v*2.1+.7*n1_)[0]-.5)/.045)**2)*ss(.12,.3,v)
    mem=np.array([.185,.120,.078])*(.72+.30*fi+.30*(n2_-.5)+.35*(n1_-.5))[:,None];mem=mem*(1-.45*vein[:,None])+np.array([.10,.028,.02])*(.35*vein[:,None]);mem=mem+(np.array([.055,.036,.026])-mem)*(ss(.22,.04,v)*.8)[:,None];bars=ss(.55,.75,np.sin(A_*5.5+1.2*n1_)*.5+.5)*ss(.35,.8,v);mem*=(1-.38*bars)[:,None];mem*=np.where(up>.5,1.,1.25)[:,None]
    wk=ss(.35,.75,w[:,0]);c_=c_*(1-wk[:,None])+mem*wk[:,None]
    # 頭：喙、臉、冠
    hd=ss(.4,.8,w[:,1]);t=((X_+.13)*d[0]+(Y_+.52)*d[1])/l;bk=np.array([.42,.27,.105])*(.75+.5*n2_)[:,None];bk=bk+(np.array([.055,.035,.025])-bk)*ss(.62,1.,t+.12*(n1_-.5))[:,None];bk*=(1-.35*ss(.35,.0,np.abs(np.sin(t*24+3*n2_))))[:,None]
    crest=ss(.27,.38,Z_)*ss(.16,.02,t);cr=np.array([.40,.070,.030])*(.7+.6*n2_)[:,None];st=ss(.45,.7,np.sin(Z_*26+Y_*13+2.4*n1_)*.5+.5);cr=cr+(np.array([.05,.030,.035])-cr)*(st*.75)[:,None];cr=cr+(np.array([.50,.30,.10])-cr)*ss(.62,.68,Z_)[:,None];hc=bk+(cr-bk)*crest[:,None];face=ss(.02,.16,t)*(1-crest)+crest;hc=c_+(hc-c_)*face[:,None];c_=c_*(1-hd[:,None])+hc*hd[:,None]
    ey=np.array([[-.155,-.475,.235],[-.075,-.505,.235]]);E=np.min([np.linalg.norm(p-q,axis=1) for q in ey],0);c_=np.where((E<.026)[:,None],np.array([.55,.30,.02]),c_);c_=np.where((E<.012)[:,None],.004,c_)
    c_*=(.86+.28*n3_)[:,None];im=np.zeros((NT,NT,3),np.float32);im[I]=np.clip(c_,0,1);im=np.where(im<=.0031308,im*12.92,1.055*np.maximum(im,1e-9)**(1/2.4)-.055).astype(np.float32);ker=np.ones((3,3),np.uint8);h=hit.copy()
    for _ in range(10):dil=cv2.dilate(im,ker);im=np.where(h[...,None],im,dil);h=cv2.dilate(h.astype(np.uint8),ker)>0
    save_np(im,TMP+'pter_d.jpg',90);vcol(o,np.stack([np.full(len(P),.5)]*3,1));cc=np.stack([np.full(len(P),.5)]*3,1);cc[:,2]=np.where(wm[:,0]>.6,ss(.10,.35,np.interp(ax,[0,3.2],[0,1])*0+1)*1.,.5)
    mat(o,'skin',TMP+'pter_d.jpg',None,.62);R=rig('pterosaur',J,{o.name:W},[o]);export(TMP+'pterosaur.glb',[R,o]);bpy.ops.wm.save_as_mainfile(filepath=TMP+'pter.blend')
main()

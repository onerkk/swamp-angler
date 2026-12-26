"""魚尾與尾鰭的貼圖。
鱗片：可無縫重複的一塊（8 片寬 × 16 排），R 明暗、G 每片的亂數、B 鱗緣；法線圖藍色通道＝粗糙度
尾鰭：一葉一張，鰭條往外分叉，薄膜半透明、邊緣參差"""
import sys,numpy as np,cv2
import atlas as A
from hair import SM
COLS,ROWS=8,16
def scales(S=1024,wid=19.,row=.62):
    """wid＝一片鱗的寬（公釐）；row＝排距÷寬"""
    y,x=np.meshgrid((np.arange(S)+.5)/S*ROWS,(np.arange(S)+.5)/S*COLS,indexing='ij');r0=np.floor(y);H=1.05                      # H：圓弧邊往下凸出幾排
    best=np.zeros((S,S),bool);V=np.zeros((S,S));DX=np.zeros((S,S));ID=np.zeros((S,S));ED=np.zeros((S,S));RR=np.zeros((S,S))
    rng=np.random.default_rng(5);ids=rng.random((ROWS,COLS))
    for k in(2,1,0):
        r=r0-k;off=.5*(np.mod(r,2));cx=np.floor(x-off);dx=x-off-cx-.5;e=np.sqrt(np.maximum(0,1-(np.abs(dx)*2)**2.3));lim=r+1.+H*e          # 這片鱗的下緣
        m=(~best)&(y<lim);best|=m;v=(y-r)/(1+H*e);V=np.where(m,v,V);DX=np.where(m,dx,DX);ID=np.where(m,ids[np.mod(r,ROWS).astype(int),np.mod(cx,COLS).astype(int)],ID);d=(lim-y);nrm=np.sqrt(1+(H*2.3*np.abs(dx*2)**1.3/np.maximum(e,.18)*1.)**2*(row**2));ED=np.where(m,d/nrm,ED);RR=np.where(m,r,RR)
    # 離蓋在上面那排的邊多遠（陰影）
    sh=np.full((S,S),9.)
    for k in(1,2):
        r=RR-k;off=.5*(np.mod(r,2));cx=np.floor(x-off);dx=x-off-cx-.5;e=np.sqrt(np.maximum(0,1-(np.abs(dx)*2)**2.3));sh=np.minimum(sh,np.where(y-(r+1+H*e)>=0,y-(r+1+H*e),9.))
    ang=np.arctan2(DX*1.,V+.35);rad=np.hypot(DX,(V+.35)*.8);fan=np.sin(ang*42+ID*20)*.5+.5;ring=np.sin(rad*52+ID*9)*.5+.5
    h=V*.62+.30*np.sqrt(np.maximum(0,1-(DX*1.9)**2))-.30*SM(.13,.0,ED)+.035*fan*SM(.2,.7,V)+.030*ring*SM(.35,.9,V)                         # 公釐
    p=np.stack([x*wid,y*wid*row,0*x],-1).astype(np.float32);per=np.stack([np.cos(x/COLS*6.2832)*24,np.sin(x/COLS*6.2832)*24,np.cos(y/ROWS*6.2832)*24+np.sin(y/ROWS*6.2832)*9],-1).reshape(-1,3).astype(np.float32);g=A.fbm(per,.35,3,4).reshape(S,S);h+=.05*(g-.5)
    dx=lambda a:(np.roll(a,-1,1)-np.roll(a,1,1))/2/(COLS*wid/S);dy=lambda a:(np.roll(a,-1,0)-np.roll(a,1,0))/2/(ROWS*wid*row/S);nx,ny=-dx(h)*2.0,dy(h)*2.0;k=np.hypot(nx,ny);c=np.minimum(1,1.5/np.maximum(k,1e-6));nx,ny=nx*c,ny*c;l=np.sqrt(nx*nx+ny*ny+1)
    rough=np.clip(.20+.16*(1-V)+.10*ring*(1-SM(.0,.1,ED))+.12*(g-.5)+.10*SM(.05,0,ED),.08,.6);ao=np.clip(.42+.58*SM(.0,.42,sh),0,1);shade=ao*(.70+.30*V)*(1-.22*SM(.045,.0,ED)*0)*(.93+.14*g)*(.97+.06*fan);rim=SM(.16,.03,ED)*SM(0,.02,ED)
    f=lambda a:np.clip(a*255+.5,0,255).astype(np.uint8);return np.stack([f(shade),f(ID),f(rim)],-1),np.stack([f(nx/l*.5+.5),f(ny/l*.5+.5),f(rough)],-1)
def fin(W=1024,H=1024,n=19,seed=4):
    """u 橫跨鰭條（0 外緣）、v 沿著鰭條往外。回傳 RGBA（RGB 顏色 sRGB、A 覆蓋率）與法線＋透光度"""
    import cairocffi as cairo
    rng=np.random.default_rng(seed);c=cairo.ImageSurface(cairo.FORMAT_A8,W,H);x=cairo.Context(c);x.set_line_cap(cairo.LINE_CAP_ROUND);tips=[]
    def ln(u0,v0,u1,v1,w0,w1,bow=0):
        N=26;t=np.linspace(0,1,N);uu=u0+(u1-u0)*SM(0,1,t)+bow*np.sin(t*np.pi);vv=v0+(v1-v0)*t
        for i in range(N-1):x.set_line_width(w0+(w1-w0)*t[i]);x.move_to(uu[i]*W,vv[i]*H);x.line_to(uu[i+1]*W,vv[i+1]*H);x.stroke()
    us=(np.arange(n)+.5+rng.normal(0,.13,n))/n;gap=1/n
    for i,u in enumerate(us):
        w=W/n*(.8+.45*rng.random());b1=.18+.24*rng.random();b2=.50+.22*rng.random();ln(u,-.02,u,b1,w*.30,w*.20)
        for s in(-1,1):
            um=u+s*gap*.235;ln(u,b1-.02,um,b2,w*.17,w*.11)
            for q in(-1,1):
                e=um+q*gap*.115+rng.normal(0,gap*.02);ln(um,b2-.02,e,1.02,w*.09,w*.035);tips.append(e)
    a=np.ndarray((H,c.get_stride()),np.uint8,c.get_data())[:,:W].astype(np.float32)/255;soft=cv2.GaussianBlur(a,(0,0),W/n*.045);wide=cv2.GaussianBlur(a,(0,0),W/n*.16);v,u=np.meshgrid((np.arange(H)+.5)/H,(np.arange(W)+.5)/W,indexing='ij')
    P=np.stack([u*300,v*520,0*u],-1).reshape(-1,3).astype(np.float32);g=A.fbm(P,1/38.,3,4).reshape(H,W);g2=A.fbm((P*[1,.12,1]).astype(np.float32),1/9.,13,3).reshape(H,W);g3=A.fbm(P,1/5.,23,3).reshape(H,W)
    # 邊緣：膜在鰭條之間往內縮，尖端參差
    tips=np.sort(np.array(tips));dt=np.min(np.abs(u[0][None]-tips[:,None]),0)/gap;ragged=.985-.030*SM(.02,.14,dt)-.055*SM(.45,.75,A.fbm(np.stack([u[0]*300,0*u[0],0*u[0]],1).astype(np.float32),1/22.,41,3))[None];edge=SM(.0,.012,ragged-v)*SM(0,.006,u)*1.;tear=0*g3
    lin=lambda *q:(np.array(q,float)/255)**2.2;mix=lambda p,q,t:p+(q-p)*t[...,None]
    base=np.repeat(lin(34,124,146)[None,None],H,0).repeat(W,1);t=mix(base,lin(112,192,204),SM(.02,.42,v+.10*(g-.5)));t=mix(t,lin(196,214,228),SM(.36,.88,v+.16*(g-.5))*.85);t=mix(t,lin(226,186,214),SM(.52,.78,g)*SM(.35,.9,v)*.55);t=mix(t,lin(58,120,168),SM(.56,.78,g2)*SM(.12,.45,v)*SM(1.0,.70,v)*.40);t=mix(t,t*.55,soft*SM(1.0,.25,v)*.55);t=mix(t,lin(236,240,244),soft*SM(.35,.95,v)*.45);t=t*(.88+.24*g3)[...,None]
    thin=np.clip(SM(.05,.95,v)*(1-soft*.75)*(.85+.3*g2),0,1);al=np.clip(edge*(1-tear)*(1-.34*thin*(1-soft)),0,1)
    h=1.5*soft*(1-.55*v)+.55*wide+.18*(g3-.5)+.25*(g2-.5);dx=(np.roll(h,-1,1)-np.roll(h,1,1))/2/(300/W);dy=(np.roll(h,-1,0)-np.roll(h,1,0))/2/(520/H);nx,ny=-dx*1.6,dy*1.6;k=np.hypot(nx,ny);q=np.minimum(1,1.3/np.maximum(k,1e-6));nx,ny=nx*q,ny*q;l=np.sqrt(nx*nx+ny*ny+1)
    f=lambda z:np.clip(z*255+.5,0,255).astype(np.uint8);col=np.clip(t,0,1)**(1/2.2);return np.dstack([f(col),f(al)]),np.stack([f(nx/l*.5+.5),f(ny/l*.5+.5),f(thin)],-1)
if __name__=='__main__':
    D=sys.argv[1];c,n=scales();cv2.imwrite(D+'mer_scale_c.png',c[...,::-1]);cv2.imwrite(D+'mer_scale_n.png',n[...,::-1]);c,n=fin();cv2.imwrite(D+'mer_fin_c.png',cv2.cvtColor(c,cv2.COLOR_RGBA2BGRA));cv2.imwrite(D+'mer_fin_n.png',n[...,::-1])

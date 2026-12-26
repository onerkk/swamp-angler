"""眼球與口腔貼圖。gh：混濁發白的眼睛、暗紫的牙齦、髒牙；mer：藍綠色的眼睛、乾淨的口腔"""
import os
import sys,numpy as np,cv2
D=os.environ.get('HUMAN_HEAD','./head_src/');O=os.environ.get('HUMAN_WORK','./')
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def noise(h,w,f,s):
    g=np.random.default_rng(s).random((max(2,int(h/f)+2),max(2,int(w/f)+2))).astype(np.float32);return cv2.resize(g,(w,h),interpolation=cv2.INTER_CUBIC)
def eye(kind,S=2048):
    im=cv2.cvtColor(cv2.imread(D+'4.png'),cv2.COLOR_BGR2RGB).astype(np.float32)/255;im=cv2.resize(im,(S,S),interpolation=cv2.INTER_CUBIC);Y,X=np.mgrid[0:S,0:S].astype(np.float32)/S;out=im.copy();g=im.mean(2);bl=cv2.GaussianBlur(g,(0,0),S/50);vein=np.clip((bl-g)*7,0,1)
    if kind=='gh':
        base=np.array([.70,.68,.61])*(.86+.2*noise(S,S,60,1))[...,None];out=base*(1-vein[...,None]*np.array([.35,.75,.72]));out=out*(1-.09*sm(.45,.85,noise(S,S,70,5)))[...,None]
    else:out=np.clip(im*1.06+.015,0,1);l=out.mean(2,keepdims=True);out=l+(out-l)*.45;out*=np.array([.83,.82,.83])
    for cx,cy in((.2636,.2636),(.2903,.7345)):
        # 在原圖上找瞳孔中心
        x0,y0=int((cx-.03)*1024),int((cy-.03)*1024);src=cv2.cvtColor(cv2.imread(D+'4.png'),cv2.COLOR_BGR2GRAY)[y0:y0+62,x0:x0+62].astype(float);w=np.clip(60-src,0,None);yy,xx=np.mgrid[0:62,0:62];cx=(x0+(w*xx).sum()/w.sum()+.5)/1024;cy=(y0+(w*yy).sum()/w.sum()+.5)/1024
        dx,dy=X-cx,Y-cy;R=.0435*(1.0 if kind=='gh' else 1.10);r=np.hypot(dx,dy)/R;a=np.arctan2(dy,dx);u=((a/(2*np.pi)+.5)*720).astype(np.float32);v=(np.clip(r,0,1.3)*60).astype(np.float32)
        f1=noise(80,740,5,int(cx*999));f2=noise(80,740,2.2,int(cx*999)+3);fib=cv2.remap(f1*.5+f2*.5,u,v,cv2.INTER_LINEAR);fib=np.clip((fib-.5)*2.2+.5,0,1)
        if kind=='gh':iris=np.array([.60,.64,.62])*(.74+.34*fib)[...,None];iris=iris*(1-.42*sm(.72,1.0,r))[...,None];pup=1-sm(.20,.34,r);iris=iris*(1-pup[...,None]*.72);milk=.34*(1-sm(.2,1.1,r));iris=iris+(np.array([.80,.82,.80])-iris)*milk[...,None];edge=1-sm(.90,1.10,r)
        else:
            iris=np.array([.11,.31,.36])*(.52+.85*fib)[...,None];gold=np.exp(-((r-.42)/.13)**2)*(.4+.8*fib);iris=iris+(np.array([.72,.66,.30])-iris)*np.clip(gold*.62,0,1)[...,None];lit=sm(-.2,1.0,dy/(R*1.0))*sm(.35,.7,r)*(1-sm(.75,.95,r));iris=iris*(1+.5*lit)[...,None];iris*=(1-.80*sm(.74,1.0,r))[...,None];pup=1-sm(.31,.36,r);iris*=(1-pup)[...,None];edge=1-sm(.95,1.04,r)
        out=out+(iris-out)*edge[...,None]
    cv2.imwrite(O+kind+'_eye.png',cv2.cvtColor((np.clip(out,0,1)*255+.5).astype(np.uint8),cv2.COLOR_RGB2BGR))
def mouth(kind):
    im=cv2.cvtColor(cv2.imread(D+'2.png'),cv2.COLOR_BGR2RGB).astype(np.float32)/255;l=im.mean(2);red=sm(.10,.22,im[...,0]-im[...,1])
    if kind=='gh':t=np.array([.60,.50,.33])*(l/.86)[...,None]**1.6*(.72+.45*noise(1024,1024,26,3))[...,None];g=np.array([.27,.10,.15])*(l/.55)[...,None]**1.5*(.7+.5*noise(1024,1024,18,9))[...,None];out=t+(g-t)*red[...,None]
    else:t=im*np.array([.98,.965,.93]);g=im*np.array([.86,.72,.74]);out=t+(g-t)*red[...,None]
    cv2.imwrite(O+kind+'_mouth.png',cv2.cvtColor((np.clip(out,0,1)*255+.5).astype(np.uint8),cv2.COLOR_RGB2BGR))
for k in sys.argv[1:]:eye(k);mouth(k)

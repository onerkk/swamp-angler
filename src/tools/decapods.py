"""Build two decapod body GLBs for the animated appendages in src/crust.js.
Run with the same Python dependencies as fins.py. No borrowed body geometry.
"""
from fins import glb, Parts, grid, norm, soften, bump, np, PchipInterpolator, gaussian_filter

def generate(lob):
    rng=np.random.default_rng(247 if lob else 299)
    # Indexed shells separate the six abdominal plates so their posterior edges
    # cast their own silhouette. UV bands are contiguous within each plate.
    atlas=np.zeros((1024,1024,3),dtype=float)
    grain=rng.normal(0,1,atlas.shape[:2])
    base=grain*7+gaussian_filter(grain,3)*74+gaussian_filter(grain,20)*310
    patches=[(0,360)]+[(360+i*73,73) for i in range(6)]+[(798,103),(901,46),(947,43),(990,34)]
    def uv(i,s,t):
        y,h=patches[i]
        return np.stack([(.005+.99*t),(y+2+s*(h-4))/1024],axis=-1)
    def tint(dst,t,rgb):
        dst[:]=dst+(np.array(rgb)-dst)*np.clip(t,0,1)[...,None]
    for k,(y,h) in enumerate(patches):
        im=atlas[y:y+h]
        s,t=grid(h,1024)
        f=np.abs(2*t-1)
        im[:]=[53,106,101] if lob else [99,102,78]
        tint(im,soften((f-.48)*2.7),[200,139,72] if lob else [176,137,97])
        if k==0:
            veins=.5+.5*np.cos(22*f+1.6*np.sin(10*s)+np.cos(7*s)+s*4)
            tint(im,veins**3,[92,136,116] if lob else [146,136,91])
            tint(im,soften((s-.89)*10),[26,31,36])
            tint(im,soften((s-.935)*16),[215,163,73])
            for j in range(8):
                for a in [0,.17,.33,.5,.64,.75]:
                    x=(j+.28+rng.random()*.45)/8
                    w=.023*(1+rng.random())
                    spot=bump(s,f,x,a,w,.026)
                    tint(im,spot*2,[12,42,43])
                    tint(im,spot**3,[229,192,112] if lob else [136,140,120])
        elif k<7:
            tint(im,soften((s-.63)*3.7),[28,50,56] if lob else [58,59,51])
            tint(im,soften((s-.79)*9),[220,167,56] if lob else [96,74,53])
            tint(im,soften((s-.93)*16),[19,29,34])
            if lob:
                spot=bump(s,f,.48,.5,.29,.074)
                tint(im,spot*2,[28,35,38])
                tint(im,spot**1.4,[252,215,115])
                tint(im,bump(s,f,.38,.7,.13,.05),[255,218,146])
            else:
                tint(im,bump(s,f,.1+.5*f,.2,.18,.38),[54,62,68])
                tint(im,bump(s,f,.42+.4*f,.42,.09,.4),[174,153,119])
        elif k==7:
            tint(im,soften((s-.35)*2),[203,123,64] if lob else [100,118,133])
            tint(im,soften((s-.72)*5),[36,59,54] if lob else [218,151,101])
            im+=np.cos(85*t)[...,None]*13
        elif k==8:
            tint(im,.2+.8*s,[221,156,75] if lob else [208,156,97])
        elif k==9:
            im[:]=[9,14,17]
            tint(im,.7*bump(s,t,.29,.54,.08,.16),[139,165,172])
        else:
            tint(im,s,[245,209,153] if lob else [182,155,118])
    atlas[:990]+=base[:990,...,None]*.8
    atlas[947:990]=np.maximum(6,atlas[947:990]-.6*base[947:990,...,None])
    parts=Parts()
    # t runs from the ventral seam over the dorsal crest and back.
    def shell(i,profile,ns=24,nr=33):
        s,t=grid(ns,nr)
        a=(t-.5)*2*np.pi
        x,h,w,r=PchipInterpolator(np.linspace(0,1,len(profile)),np.array(profile),axis=0)(s).transpose(2,0,1)
        growth=(1+.025*np.sin(14*a)*np.sin(7*s)) if i==0 else 1
        x-=.015*(1-np.cos(a))*np.sin(np.pi*s) if i==0 else .016*np.sin(a)**2*s
        parts.add(np.stack([x,h+np.cos(a)*r*growth,np.sin(a)*w*growth],axis=-1),uv(i,s,t),
                  custom=norm(np.stack([np.gradient(r,axis=0)/np.maximum(.00001,-np.gradient(x,axis=0)),
                        np.cos(a),np.sin(a)],axis=-1)))
    if lob:
        shell(0,[[.474,.012,.008,.005],[.44,.009,.083,.071],[.39,.008,.121,.1],
                 [.31,.009,.139,.12],[.22,.012,.141,.122],[.119,.015,.128,.107],
                 [.07,.018,.114,.098],[.056,.017,.096,.078]],42,49)
        links=[[.092,.018,.119,.089],[.012,.021,.112,.082],[-.062,.019,.104,.077],
               [-.133,.01,.098,.072],[-.194,-.003,.091,.062],[-.256,-.029,.081,.054],[-.326,-.044,.069,.034]]
    else:
        shell(0,[[.397,-.022,.008,.005],[.359,-.012,.041,.045],[.304,-.008,.066,.069],
                 [.235,.004,.071,.086],[.158,.013,.069,.082],[.106,.019,.059,.068],
                 [.067,.022,.051,.059]],42,45)
        links=[[.098,.024,.057,.068],[.035,.036,.06,.067],[-.043,.04,.058,.061],
               [-.125,.032,.055,.056],[-.205,.01,.047,.054],[-.281,-.031,.037,.035],[-.376,-.067,.024,.023]]
    for i,(aa,bb) in enumerate(zip(links,links[1:])):
        a=np.array(aa);b=np.array(bb)
        shell(i+1,[a*[1,1,.87,.87],a*.75+b*.25,(a+b)*[.5,.5,.54,.555],
                   b*[1,1,1.035,1.04],b*[1,1,.9,.89]+[-.007,0,0,0]],17,33)
    def segment(a,b,r0,r1,k=8):
        p=np.array(a);d=np.array(b)-p
        m=norm(np.cross(d,[0.,0.,1.]));l=norm(np.cross(m,d))
        s,t=grid(4,10)
        n=np.cos(t[...,None]*2*np.pi)*m+np.sin(t[...,None]*2*np.pi)*l
        pts=p+s[...,None]*d+((1-s)*r0+s*r1)[...,None]*n
        parts.add(pts,uv(k,s,t),custom=norm(n+norm(d)*(r0-r1)/(np.linalg.norm(d)+1e-6)))
    # Uropods and central telson as five separate narrowing shell fans.
    s,t=grid(16,12)
    for side in [-2,-1,0,1,2]:
        x,y,r,_=links[-1]
        spread=.073 if lob else .037
        dx=(.172 if lob else .123)*(1-.039*side**2)
        z=r*.31*side+s*side*spread*.77+(t-.5)*spread*(.58+np.sin(s*np.pi)**.44)
        fanx=x+.012-dx*s-.012*np.sin(t*np.pi)*s
        fany=y+.012*(1-abs(side))-.018*s+.009*np.sin(t*np.pi)
        parts.add(np.stack([fanx,fany,z],axis=-1),uv(7,s,t),axis=1)
    # Matched stalks, spherical compound eyes and protective supraorbital spines.
    for sign in [-1,1]:
        eye=np.array([.435,.094,.091*sign] if lob else [.351,.05,.044*sign])
        segment(eye-[.048,.06,.048*sign],eye,.017 if lob else .011,.011 if lob else .008)
        s,t=grid(13,15)
        n=np.stack([np.cos(s*np.pi),np.sin(t*2*np.pi)*np.sin(s*np.pi),np.cos(t*2*np.pi)*np.sin(s*np.pi)],axis=-1)
        parts.add(eye+n*(.021 if lob else .013),uv(9,s,t),custom=n)
        if lob:
            segment([.348,.094,.053*sign],[.463,.162,.062*sign],.034,.001,10)
            for y,z in [(.01,.97),(.57,.80),(.86,.47),(.99,.09)]:
                for i in range(6):
                    x=.105+.048*i
                    segment([x,.013+.111*y,.128*z*sign],[x+.039,.008+.139*y,.15*z*sign],.013,.0001,10)
            for i,(x,h,w,r) in enumerate(links[:6]):
                segment([x-.029,h-.012,.81*w*sign],[x-.05,h-.043,1.18*w*sign],.016,.001,10)
        segment([.36 if lob else .3,-.04,.029*sign],[.455 if lob else .37,-.054,.023*sign],.015,.003,8)
    if not lob:
        # A raised serrated rostrum with teeth both above and below.
        def rostrum(t):
            return np.array([.286+.214*t,.044+.021*t+.035*t**3,0])
        for i in range(14):
            a=i/14;b=(i+1)/14
            segment(rostrum(a),rostrum(b),.014-.013*a,.014-.013*b)
            segment(rostrum(a),rostrum(a)+[.011,.023-.013*a,0],.005,.0002,10)
            if i>4:segment(rostrum(a),rostrum(a)+[.008,-.016+.008*a,0],.004,.0002,10)
    parts.write('crust_'+('lobster' if lob else 'prawn'),atlas.clip(0,255))

if __name__=='__main__':
    for lobster in [True,False]:generate(lobster)

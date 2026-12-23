"""Procedural albedo and tangent relief for the lofted fish. No photo inputs."""
import numpy as np
from numpy import pi, sin, cos, exp, abs, sqrt, maximum, minimum
from scipy.ndimage import zoom
rect={'body':(7,7,1522,612),'back':(7,636,601,180),'anal':(7,834,601,180),
      'tail':(624,636,381,378),'pectoral':(1021,636,266,180),'pelvic':(1021,834,266,180),
      'eye':(1305,636,218,218),'gill':(1305,876,100,132)}
for i,k in enumerate(('lip','upper','cleft','silver','ivory')):
    rect[k]=(1426,872+i*30,76,20)

def sat(x):return np.clip(x,0,1)
def smooth(x):
    x=sat(x);return x*x*(3-2*x)
def rgb(hexstr):return np.array(list(bytes.fromhex(hexstr)),dtype='f')
def lerp(a,b,t):
    return (rgb(a) if isinstance(a,str) else a)+(np.asarray(t,dtype='f')[...,None])*((rgb(b) if isinstance(b,str) else b)-(rgb(a) if isinstance(a,str) else a))
def skin(d,section):
    id=d['id'];head=d['head'];end=d['stations'][-1][0]
    rng=np.random.default_rng(sum(ord(c)**2 for c in id))
    atlas=np.full((1024,1536,3),98,dtype='f');normal=np.full_like(atlas,[128,128,255])
    dorsal,flank,belly,fin,pelvic=map(rgb,d['palette'].split())
    def canvas(k):
        _,_,w,h=rect[k]
        return np.meshgrid(np.linspace(0,1,w,dtype='f'),np.linspace(0,1,h,dtype='f'))
    def put(k,c,relief=0):
        x,y,w,h=rect[k]
        def paste(out,im):
            im=np.broadcast_to(im,(h,w,3))
            out[y-5:y+h+5,x-5:x+w+5]=np.pad(im,((5,5),(5,5),(0,0)),mode='edge')
        paste(atlas,c)
        if np.ndim(relief):
            dy,dx=np.gradient(relief)
            # In glTF image V grows towards the bottom of the image.
            n=np.stack([-dx,dy,1+0*dx],axis=-1)
            paste(normal,127.5+127.5*n/np.linalg.norm(n,axis=2,keepdims=True))
    def noise(shape,h,w):
        return zoom(rng.normal(size=(h,w)).astype('f'),(shape[0]/h,shape[1]/w),order=3)
    a,b=canvas('body');u=a*end
    top,base,_=section(u[0]);r=cos(b*pi)
    height=(top+base).astype('f')*.5+(top-base).astype('f')*.5*r
    grain=rng.normal(size=u.shape).astype('f')
    n=noise(u.shape,22,53);medium=noise(u.shape,51,126);small=noise(u.shape,139,316)
    m=n+.54*medium+.25*small;wav=height+.0023*m
    mask=smooth((u-head+.01)*38);ax=u+.002*n
    # Local elliptical sections make pigment wrap continuously over both flanks.
    c=lerp(flank,dorsal,smooth((r+.013*m+.038)*1.17))
    c=lerp(c,belly,smooth((-r+.031*m-.092)*1.14))
    def paint(col,t):
        nonlocal c
        c=lerp(c,col,sat(t))
    def mark(x,y,w,h,sharp=5):return smooth((1-((u-x)/w)**2-((height-y)/h)**2)*sharp)
    def spots(spacing,size,seed=0):
        # Jittered sites in physical units, uniformly sized across the tapered body.
        i=(u+.22*spacing*seed)/spacing
        j=(height+.11*spacing*seed)/spacing
        tx,ty=np.floor(i),np.floor(j)
        h=sin(tx*42.21+ty*17.12+seed)*133.13
        k=cos(tx*32.58+ty*71.19)*185.31
        x=i-tx-.5-.52*(h%1-.5);y=j-ty-.5-.52*(k%1-.5)
        return smooth((size*(.86+.25*sin(h*4))-sqrt(x*x+y*y)+.016*small)*21)
    if id=='char':
        paint('b03d1e',smooth((-r-.12)*1.24)*mask*.78)
        paint('eed6ac',spots(.028,.18)*smooth((r+.59)*9)*(.65+.24*sin(29*u))*mask)
        paint('e7946a',spots(.043,.129,1)*smooth((.55-abs(r))*9)*mask*.86)
        paint('83928e',.28*mark(.15,0,.063,.047,1))
    elif id=='burbot':
        paint('302e1c',smooth((m+.43)*1.33)*smooth((r+.94)*1.49)*.93)
        paint('e2c88e',smooth((-m-.34)*1.55)*.76)
        paint('342a19',smooth((medium+small-1)*1.63)*.37)
    elif id=='grouper':
        z=cos((u+.046*height+.016*n+.013*sin(wav*64))*2*pi*5.96)
        paint('4c422e',smooth((z+.18)*1.2)*smooth((r+.91)*1.2)*.62)
        paint('663414',spots(.021,.216)*.75)
        paint('d26d20',spots(.021,.175)*smooth((r+1)*1.1)*.97)
    elif id=='grouper2':
        paint('272621',smooth((m+.24)*1.73)*.76)
        paint('aaa382',smooth((-n+.16)*1.53)*.69)
        paint('ccc6a7',smooth((-medium-.66)*1.44)*.39)
        paint('1a1e19',spots(.027,.159,2)*.31)
    elif id=='blackcarp':
        paint('172022',smooth((r+.74)*1.3)*.19)
        paint('73674d',mark(.17,-.015,.053,.045,1)*.37)
    elif id=='threadfin':
        paint('d1d6ce',smooth((.71-r)*1.51)*.47)
        paint('314b5b',(.5+.5*cos(2*pi*8.1*ax))**5*mask*smooth((.83-u)*4.8)*.43)
        paint('ccedf3',mark(.18,.027,.081,.14,1)*.26)
    elif id=='maori':
        line=sin(327*(height+.017*sin(29*u+height*21)+.0018*n))
        paint('3d3431',smooth((line-.13)*2.64)*(1-mask))
        paint('59adbf',smooth((line-.51)*3)*(1-mask)*.97)
        paint('3a2a23',mark(.317,.02,.046,.117,1.4)*.76)
        paint('7cb2bc',spots(.017,.174)*mask*.76)
    elif id=='puffer':
        paint('e1d9be',smooth((.72+r)*4)*spots(.031,.178,1))
        paint('372e21',smooth((sin(260*(height-.056*sin(u*9)))-.33)*6)*smooth((-.35-r)*5)*.86)
        paint('221f17',mark(.318,.036,.05,.088,3))
        paint('fff6d8',spots(.028,.151,3)*mark(.318,.04,.061,.092,3))
    elif id in ('wahoo','sawara'):
        wahoo=id=='wahoo'
        phase=u*(44 if wahoo else 86)+sin(height*116+u*23)*.139+sin(height*247-u*29)*.049+.031*n
        paint('163e66' if wahoo else '2b454d',smooth((cos(phase*2*pi)-(.14 if wahoo else .49))*2.8)*mask*smooth((r+.21+.16*n)*2.22)*.83)
        paint('417b84',smooth((r-.63)*2)*.33)
        paint('99c1c8',exp(-((r+.18)/.113)**2)*.4)
    elif id=='clarias':
        paint('282828',smooth((m+.2)*1.5)*.24)
        paint('a99677',spots(.024,.103)*.57)
    elif id=='snakehead':
        paint('292318',smooth((sin(138*(u+wav*.54)+.24*n)+.25)*1.7)*smooth((.51-abs(r+.33))*5)*mask)
        paint('211f18',smooth((m+.08)*1.27)*smooth((r+.71)*1.37)*.7)
        paint('bf9657',spots(.026,.092)*.36)
    elif id=='perch':
        paint('26271f',smooth((sin((u+.072*r+.021*m)*40)+.003)*3)*smooth((r+.86)*1.2)*mask*.82)
        paint('292923',smooth((m-.86)*2.7)*.74)
        paint('1c2019',spots(.048,.166,2)*.63)
        paint('231d17',smooth((.020-abs(u+.49*wav-.148))*166)*smooth((.28-u)*23)*.69)
    elif id=='whitefish':
        paint('c5d4d6',exp(-((r+.046)/.314)**2)*.39)
        paint('798489',mark(.17,.004,.039,.052,1)*.52)
    elif id=='parrot':
        paint('e2a988',smooth((.59-r)*1.7)*mask*.63)
        paint('5dccc1',smooth((sin(90*(height-.027*sin(21*u)))-.02)*3.7)*(1-mask)*.91)
        paint('217673',smooth((.062-u)*58)*.87)
    elif id=='emperor':
        paint('683725',smooth((sin((height+.4*u)*89)-.21)*3)*(1-mask)*.27)
        paint('58b5c4',spots(.024,.205)*.84)
        paint('66a9b2',mark(.042,-.018,.057,.033,2)*.85)
    elif id=='bluegill':
        paint('17241d',smooth((sin(2*pi*(11*u+.006*cos(97*height)+.015*n))-.028)*1.25)*mask*smooth((.66-abs(r-.056))*2.2)*.57)
        paint('d2611e',mark(.273,-.117,.211,.086,1)*.75)
        paint('347d88',mark(.156,-.016,.126,.082,1))
        paint('77a9a6',exp(-((height+.01+.025*sin(u*23))/.008)**2)*(1-mask)*.7)
        paint('0b1413',mark(.245,.025,.053,.042,5))
    elif id=='crappie':
        paint('182121',smooth((medium+.69*n+.31*small-.18)*3)*smooth((r+1)*1.35)*(.29+.67*mask))
        paint('171b12',smooth((n+.51*medium-.75)*3)*mask*.61)
        paint('3e8e84',mark(.197,-.055,.061,.068,1)*.47)
    # Branchial cover, supraorbital shading, lateral sensory canal and scales.
    x0,y0,r0=d['eyes']
    paint('231c13',.52*mark(x0,y0,r0*1.35,r0*1.25,1.2))
    gfrac=(.59*section(head)[0]-height)/(.59*section(head)[0]-.82*section(head)[1])
    gcurve=head-.007-.079*(gfrac-.41)**2-.057*gfrac**5
    gmask=smooth((.52-abs(gfrac-.5))*11)
    paint('262120',.58*exp(-((u-gcurve-.004)/.005)**2)*gmask)
    paint('e6d5ad',.26*exp(-((u-gcurve+.008)/.004)**2)*gmask)
    paint('3e3429',.44*exp(-((u-gcurve+.04)/.003)**2)*gmask)
    paint('1a1e1c',exp(-((height-.032)/.026)**2)*exp(-((u-head-.013)/.015)**2)*.31)
    # Thin, warm vessels at the jaw, soft muscle shading behind the skull.
    t=sat(u/d['jaw'])
    mouth=(1-t)*d['stations'][0][1]+t*section(d['jaw'])[1]*.41-sin(t*pi)*.006
    paint('612e20',exp(-((height-mouth)/.011)**2)*smooth((1.16-u/d['jaw'])*4)*.58)
    paint('e3bd9d',exp(-((height-mouth+.013)/.009)**2)*smooth((1.21-u/d['jaw'])*4)*.36)
    paint('61432e',.41*exp(-((u-head-.026)/.033)**2-(r+.31)**2/.132))
    if id in ('grouper','grouper2','perch','clarias','maori','snakehead'):
        c*=1+(.049*m+sin(31*u+7*r)*.038)[...,None]
    if id in ('perch','grouper2','snakehead','burbot'):
        paint('463e28',smooth((.3+r)*1.2)*.18)
    relief=.025*grain+.082*small
    if d['scale']:
        count=d['scale']
        slope=.11*sin(4.7*u)+.06
        if id=='sawara':slope-=.53*smooth((u-.568)*12)
        canal=height-slope*(top-base).astype('f')*.5
        t=(height-.48*slope*(top-base).astype('f')*.5)*count*.93+.043*n
        k=(u+.012*r**2)*count+.03*medium+.047*small+.5*(np.floor(t)%2)
        sx=k%1-.5;sy=t%1-.5
        rim=exp(-((sqrt((sx+.293)**2+sy**2)-.677)/.079)**2)
        dome=exp(-(sx*sx+sy*sy)*10)
        relief+=(.47*dome-.32*rim)*mask
        a0=.54 if count>=90 else 1
        c*=1+((.091*dome-.214*rim+.06*cos(3*sy+1.3)+.045*small)*mask*a0)[...,None]
        if id=='parrot':paint('20958d',mask*dome*.91)
        paint('221f1e',mask*exp(-(canal/.00162)**2)*(.26+.21*sin(482*u)))
        paint('dfdbca',mask*exp(-((canal-.0021)/.0012)**2)*.34)
    c*=1+(.045*m+.039*small+.035*grain)[...,None]
    put('body',c,relief)
    put('upper',.51*flank+.49*dorsal);put('lip',.6*belly+.4*flank)
    put('cleft',rgb('201910'));put('silver',rgb('abbcc6'));put('ivory',rgb('d7d4ba'))
    a,b=canvas('gill')
    c=lerp(dorsal,belly,b)*(.84+.17*sin(a*4.7))[...,None]
    if id=='bluegill':c=lerp(c,'152425',smooth((.31-abs(b-.38))*12))
    put('gill',c)
    a,b=canvas('eye');x=2*a-1;y=2*b-1;radius=np.hypot(x,y);phase=np.arctan2(x,y)
    iris='aa9563' if id not in ('parrot','grouper2','puffer','bluegill','perch','maori') else 'b07437'
    c=lerp('303329',iris,smooth((.86-radius)*25))
    c*=1+(.16*sin(phase*93+radius*4)+.084*sin(phase*53)+.122*rng.normal(size=x.shape)+.16*y)[...,None]
    c=lerp(c,'e5ca8e',exp(-((radius-.52)/.025)**2)*.81)
    c=lerp(c,'080e10',smooth((.53-radius)*52))
    c=lerp(c,'465861',smooth((-y+.15)*2)*smooth((.57-radius)*6)*.43)
    c=lerp(c,'e4f1eb',exp(-((x+.23)**2+(y+.31)**2)/.004)*.81)
    put('eye',c)
    for kind,rays in [('tail',18),('back',d['dorsal'][0][-1]),('anal',d['anal'][0][-1]),('pectoral',13),('pelvic',11)]:
        a,b=canvas(kind)
        bottom=kind in ['anal','pectoral','pelvic']
        base=pelvic if bottom else fin
        t=a*max(6,rays)+.075*sin(a*25+1.3*b)+.1*sin(b*3)*sin(14*a)+.36*sin(pi*b)*(a-.51)
        rib=cos(2*pi*t);fork=cos(4*pi*t)
        tip=smooth((b-.56)*4)
        f=lerp(base,flank,.34*(1-b))
        f=lerp(f,'d7cdb7',(.25 if bottom else .14)*b)
        if id in ('grouper2','perch','crappie','grouper','burbot','snakehead','puffer','clarias'):
            zz=noise(a.shape,11,27)+noise(a.shape,20,42)*.42
            f=lerp(f,'222219' if id!='grouper' else '97420e',smooth((zz-.64)*3.6)*.82)
        if id=='char' and bottom:
            f=lerp(f,'1c2221',smooth((.162-a)*64))
            f=lerp(f,'faf2da',smooth((.092-a)*69))
        if id=='bluegill' and kind=='back':f=lerp(f,'132022',smooth((1-((a-.83)/.098)**2-((b-.394)/.46)**2)*3.7))
        if id=='parrot':f=lerp(f,'32d3c6',smooth((b-.82)*8))
        if id=='clarias':f=lerp(f,'ac6549',smooth((b-.88)*10))
        # Semi-translucent-looking edges baked in the pigment, opaque depth test.
        if kind=='tail':
            f=lerp(f,flank,smooth((.46-b)*2.2)*.56)
        if kind=='pectoral':f=lerp(f,flank,.44)
        if id in ('grouper','grouper2','crappie','perch'):
            f=lerp(f,base,.21)
        f=lerp(f,dorsal,(1-smooth((b-.03)*3))*.41)
        f=lerp(f,belly,smooth((b-.919+.011*sin(a*21))*23)*.184)
        z=.081*rib+.18*smooth((rib-.725)*3.9)+.024*fork+.053*tip*cos(4*pi*t+1.4)+.041*rng.normal(size=b.shape)
        z+=.075*noise(a.shape,9,27)+.038*noise(a.shape,39,91)
        f*=1+(z-.19*smooth((b-.947)*20))[...,None]
        put(kind,f,.155*rib+.038*fork)
    return atlas,normal

"""Rebuild the three legendary freshwater GLBs. Python 3, NumPy, SciPy, Pillow.

Distances are fractions of total length, s increasing from snout to tail.
Art direction follows src/c.js. Carp anatomy adapted from FAO's Cyprinus
carpio species fact sheet. No source mesh, photo or lighting is baked in.
"""
from pathlib import Path
from io import BytesIO
from math import pi
import json
import struct

import numpy as np
from numpy import sin, cos, exp, sqrt, abs
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
# Independent stations. At each station: s, dorsal edge, ventral edge, half girth.
SHAPES = {
    'golden': [
        (.005,-.028,-.046,.010),(.023,.001,-.068,.031),(.067,.034,-.079,.054),
        (.126,.080,-.091,.075),(.19,.107,-.103,.086),(.26,.141,-.119,.094),
        (.345,.156,-.128,.098),(.43,.147,-.124,.091),(.547,.121,-.099,.073),
        (.669,.077,-.053,.045),(.751,.055,-.038,.027),(.804,.059,-.041,.015),
        (.823,.043,-.032,.008),(.84,.009,.003,.002)],
    'moonkoi': [
        (.005,-.016,-.036,.009),(.022,.007,-.050,.027),(.057,.040,-.060,.043),
        (.118,.078,-.083,.065),(.175,.093,-.094,.072),(.242,.115,-.104,.078),
        (.315,.124,-.108,.081),(.41,.114,-.099,.070),(.508,.09,-.071,.054),
        (.59,.060,-.047,.037),(.665,.044,-.033,.022),(.699,.049,-.036,.012),
        (.714,.042,-.027,.007),(.728,.009,.004,.002)],
    'ghost': [
        (.004,.027,.011,.011),(.026,.037,-.009,.022),(.053,.052,-.034,.031),
        (.105,.069,-.067,.043),(.177,.084,-.087,.05),(.244,.098,-.093,.051),
        (.32,.104,-.092,.048),(.417,.093,-.076,.042),(.505,.075,-.050,.034),
        (.588,.051,-.029,.022),(.67,.028,-.019,.013),(.724,.032,-.022,.008),
        (.739,.023,-.016,.004),(.747,.008,.002,.002)]
}
# Palette in sRGB. Three stops for body and two for rays, iris, lips.
COLORS = {
    'golden': [[152,79,14],[246,176,39],[249,227,164],[180,68,12],[255,192,56],[238,157,51],[221,144,71]],
    'moonkoi': [[39,79,121],[172,209,228],[233,235,235],[44,92,138],[196,220,244],[142,209,227],[191,168,171]],
    'ghost': [[11,40,70],[68,137,174],[169,211,225],[20,51,96],[76,181,226],[72,233,235],[122,166,187]]
}

def sat(a):
    return np.clip(a, 0., 1.)

def fade(a,b,x):
    t = sat((x-a)/(b-a))
    return t*t*(3.-2.*t)

def bell(a,w):
    return exp(-np.square(a/w))

def blend(a,b,t):
    return a+(b-a)*np.asarray(t)[...,None]

def unit(a):
    return a / np.maximum(1.e-14,np.linalg.norm(a,axis=-1,keepdims=True))

def v3(x,y,z):
    return np.stack(np.broadcast_arrays(x,y,z),axis=-1)

def jpeg(arr, size=None, quality=93):
    im = Image.fromarray(np.uint8(np.clip(arr,0,255)))
    if size:
        im=im.resize((size,size),Image.Resampling.LANCZOS)
    out=BytesIO()
    im.save(out,'JPEG',quality=quality,subsampling=0,optimize=True)
    return out.getvalue()

class Fish:
    def __init__(self,key):
        self.key=key
        self.gold,self.moon,self.ghost=(key==x for x in SHAPES)
        self.rng=np.random.default_rng(456+list(SHAPES).index(key))
        table=np.array(SHAPES[key])
        self.body=PchipInterpolator(table[:,0],table[:,1:])
        self.L=table[-1,0]
        self.dye=np.array(COLORS[key],dtype=float)
        self.sections=[]
        self.xyz=[]
        self.uv=[]
        self.faces=[]
        self.n=0

    def pick(self,a,b,c):
        return a if self.gold else (b if self.moon else c)

    def gill(self,t):
        return self.pick(.222,.195,.176)-.225*(t-.475)**2-.055*fade(.60,.87,t)

    def pigment(self,N=1024):
        # UV atlas top is one uninterrupted face and flank, mapped along
        # a half ellipse so dorsal markings continue over the crest.
        v,u=(np.mgrid[:N,:N].astype(np.float32)+.5)/N
        s=(u-.02)/.96*self.L
        t=sat((v-.02)/.54)
        dorsal,flank,belly,membrane,ray,iris,lips=self.dye
        grain=self.rng.normal(size=u.shape).astype(np.float32)
        def noise(radius):
            n=gaussian_filter(grain,radius)
            return n/np.std(n)
        small,medium,big=noise(1.15),noise(4.7),noise(14.)
        g=self.gill(t)
        post=fade(g+.003,g+.021,s)
        back=fade(.08,.51,t)
        pale=fade(.49,.85,t)
        rgb=blend(blend(dorsal,flank,back),belly,pale)
        height=.017*small+.012*grain
        metal=.74-.35*pale
        rough=.97+.058*medium
        # Overlapping cycloid pockets with offset rows. Scales follow the
        # lateral line and diminish in depth on the caudal peduncle.
        bend=.035*cos(s*8+.55)*sin(t*pi)
        row=(t+bend-.5)*self.pick(21.,19.,26.)+.035*medium+.035*big
        col=(s-.18)/(self.L-.18)*self.pick(35.,33.,48.)+.032*medium+.08*big
        row_index=np.floor(row+.5)
        vert=row-row_index
        phase=col+row_index*.5+.24*vert**2*5+.23*(t-.48)
        dx=(phase+.5)%1.-.5
        pocket=self.rng.normal(size=(64,96))[row_index.astype(int)+31,np.floor(phase+.5).astype(int)+24]
        edge=bell(dx,.072)
        ridge=bell(dx+.115,.085)
        ring=bell(dx-.113,.18)
        mask=post*fade(.015,.12,t)*fade(.98,.89,t)*fade(self.L,self.L-.044,s)
        lightness=mask*(15*ridge-27*edge-23*ring+7*pocket-22*vert**2)
        height+=mask*(.21*ridge-.38*edge-.20*ring+.021*pocket-.32*vert**2)
        metal+=mask*(.23*ridge-.29*ring)
        rough+=mask*(.15*edge-.16*ridge)
        # Irregular pigment, flecks of reflective guanine, lateral pores.
        freckles=fade(1.25,2.9,small+.23*medium)
        mica=fade(.99,2.28,pocket+.22*medium)*mask*bell(vert,.29)
        if self.gold:
            amber=fade(-.7,1.1,big+.18*medium)*fade(.62,.08,t)
            rgb+=amber[...,None]*np.array([28,19,-6])
            rgb+=lightness[...,None]*np.array([1.05,1.28,.83])
            mask_head=fade(.198,.143,s)*fade(.52,.14,t)
            patina=fade(-1.3,.79,big+.29*medium+.28*small)*mask_head
            rgb-=patina[...,None]*np.array([39,49,16])
            rgb+=.58*mask_head[...,None]*np.array([32,19,11])
            rgb+=mica[...,None]*np.array([19,26,38])
            rgb-=12*(1+medium*.4)[...,None]*freckles[...,None]
            rgb+=blend(np.array([0,0,0]),np.array([37,29,6]),bell(t-.20,.10)*bell(s-.144,.12))
        elif self.moon:
            # Indigo saddles and pearl rosettes. A crescent of pale scales
            # just aft of the operculum identifies the guardian at a distance.
            cloud=sin(26*s+2.6*t+.33*big)+.63*cos(53*s-7*t+.16*medium)+.32*big
            patches=fade(-.12,.69,cloud)*fade(.59,.27,t+.03*big)
            rgb=blend(rgb,np.array([49,88,141]),patches*.76)
            rgb+=lightness[...,None]*np.array([1.32,1.1,.96])
            rgb+=mica[...,None]*np.array([32,32,28])
            moon=bell(s-.302,.054)*bell(t-.382,.121)
            cut=bell(s-.285,.052)*bell(t-.356,.112)
            arc=fade(.29,.51,moon+.04*pocket)*fade(.40,.23,cut+.025*pocket)
            rgb=blend(rgb,np.array([37,62,107]),moon*.77)
            rgb=blend(rgb,np.array([238,235,223]),arc*.91)
            metal+=arc*.33
            rgb+=22*freckles[...,None]
        else:
            # The ghost's smaller silvery scales fade along the tip. Curved
            # myomeres and punctate photophores shine through the flank.
            film=fade(.59,.36,t)*fade(.02,.19,t)*sin(39*s+16*t+.2*medium)
            rgb+=film[...,None]*np.array([20,-12,14])
            rgb+=lightness[...,None]*np.array([.37,.49,.46])
            rib=bell((s*44+1.23*abs(t-.50)+.025*medium)%1.-.5,.14)*post*bell(t-.52,.225)
            rgb+=bell(t-.471+bend,.016)[...,None]*post[...,None]*np.array([31,49,66])
            rgb-=bell(t-.493+bend,.016)[...,None]*post[...,None]*np.array([18,24,30])
            rgb+=rib[...,None]*np.array([17,26,29])
            for y,x,num in [(.635,.16,29),(.735,.31,19),(.318,.18,17)]:
                glow=bell(t-y+.04*cos(8*s)+.003*medium,.014)*bell((num*s+x)%1.-.5,.083)
                glow*=fade(.17,.27,s)*fade(.714,.627,s)
                rgb=blend(rgb,np.array([176,252,237]),np.minimum(1,glow*1.9))
            rgb+=23*freckles[...,None]
        canal=bell(t-.515+bend,.006)*post
        pores=bell((col+.09)%1-.5,.082)*bell(t-.517+bend,.008)*post
        rgb-=(18*canal+76*pores)[...,None]
        height-=.15*pores
        # Gill cover with opercular groove, pearly cheek and scalloped edge.
        ds=s-g
        mask=fade(.15,.33,t)*fade(.88,.74,t)
        ridge=bell(ds+.009,.005)*mask
        groove=bell(ds-.001,.0028)*mask
        cheek=bell(ds+.046,.048)*bell(t-.561,.185)
        rgb+=cheek[...,None]*np.array([22,2,4])
        line=bell(ds+.031-.007*sin(11*t),.002)*mask
        fleck=fade(.3,.95,small+.2*big)*line
        rgb-=(12*line+21*fleck)[...,None]
        rgb-=(bell(ds+.045,.025)*bell(t-.72,.045))[...,None]*np.array([9,16,19])
        socket=bell(s-self.pick(.115,.099,.094),.038)*bell(t-.40,.13)
        rgb-=socket[...,None]*np.array([62,53,35])
        height-=.28*socket
        for pos,offset in [(.77,.045),(.25,.015),(.63,-.097)]:
            pore=bell(t-pos+offset*cos((s-.07)*23.),.008)*bell((s*91.)%1.-.5,.1)*fade(.15,.08,s)
            rgb-=pore[...,None]*np.array([38,43,36])
            height-=.12*pore
        rgb+=(19*ridge-66*groove-21*bell(ds+.031,.003)*mask+3.4*small+2.4*grain+4.1*medium)[...,None]
        height+=.25*ridge-.52*groove
        # Shared fin strip. Compress along U per fin to set the true ray count.
        # Each branch bifurcates distally. Joints become finer toward the edge.
        z=(u-.021)/.57*24.
        span=(v-.619)/.351
        split=.21*fade(.45,.76,span)
        rib=(z+.5+.013*small)%1.-.5
        beams=bell(abs(rib)-split,.073+.055*fade(1,0,span))
        veins=bell(abs(rib)-.25,.022)*fade(.19,.69,span)
        joints=bell((span*24+.18*cos(z*3))%1-.5,.083)
        fin=blend(membrane,ray,sat(.13+.64*beams+.244*veins+.33*span+.066*big))
        fin+=(5.3*small+4*grain-24*beams*joints+7*medium)[...,None]
        fin=blend(fin,np.array([240,238,206]),fade(.88,1,span)*.42)
        zone=(v>.592)&(u<.612)
        rgb[zone]=fin[zone]
        height[zone]=(.22*beams+.09*veins-.06*joints*beams+.018*small)[zone]
        rough[zone]=(.92-.18*beams)[zone]
        metal[zone]=.26
        # Spherical eye, iris striae, pupil and limbal ring. Catchlights are
        # supplied by the game, not painted into the pupil.
        ex,ey=(u-.745)/.092,(v-.778)/.138
        radius=np.hypot(ex,ey)
        angle=np.arctan2(ey,ex)
        iris_zone=(v>.592)&(u>=.612)&(u<.871)
        streak=cos(67*angle+1.5*sin(radius*7))+sin(91*angle+sin(angle*32))+sin(angle*113)
        col=iris+(16*streak+16*medium+9*grain-31*ey)[...,None]
        col=blend(col,np.array([14,13,16]),fade(.69,.83,radius))
        col=blend(col,np.array([4,9,13]),fade(.535,.49,np.hypot(ex+.046,ey-.026)))
        col=blend(col,np.array([235,219,161]),.29*bell(radius-.862,.038))
        # A softer shaded orbital margin. Avoid a hard, circular pasted-on edge.
        orbital=blend(flank,dorsal,fade(.46,-.75,ey))
        orbital+=np.stack([10*small,9*small,7*small],axis=-1)
        orbital-=18.*bell(radius-.96,.058)[...,None]
        col=blend(col,orbital,fade(.825,.94,radius))
        rgb[iris_zone]=col[iris_zone]
        height[iris_zone]=0
        metal[iris_zone]=0
        rough[iris_zone]=(.27+.6*fade(.78,.93,radius))[iris_zone]
        # Small colour swatches for raised lips, mouth, barbels and rim.
        for k,ink in enumerate([lips,[27,12,14],ray,belly,[63,34,24]]):
            zone=(u>.871)&(v>=.594+k*.08)&(v<.674+k*.08)
            rgb[zone]=np.array(ink)+(6*small[zone]+4*grain[zone])[...,None]
            if k==0:
                rgb[zone]+=((v[zone]-.624)*1200.)[...,None]
            metal[zone]=.19
            rough[zone]=.88
            height[zone]=0
        # Compute normals in the UV frame. Texture V increases downward in
        # glTF, tangent space uses +Y up when sampled by GLTFLoader.
        dy,dx=np.gradient(gaussian_filter(height,.8))
        normal=unit(v3(-dx*1.52,dy*1.52,1.))
        return [jpeg(rgb),jpeg(127.5*(normal+1.),quality=92),
                jpeg(255*v3(1.,sat(rough),sat(metal)),size=512,quality=88)]

    def grid(self,name,p,uv,wrap=False,flip=False):
        a,b=p.shape[:2]
        face=self.n+np.arange(a*b,dtype=np.uint32).reshape(a,b)
        i=face[:-1] if wrap else face[:-1,:-1]
        j=np.roll(face,-1,axis=1)[:-1] if wrap else face[:-1,1:]
        idx=np.stack([i,i+b,j,j,i+b,j+b],axis=-1).reshape(-1,3)
        self.sections.append(dict(part=name,first=self.n,count=a*b))
        self.xyz.append(p.reshape(-1,3))
        self.uv.append(np.broadcast_to(uv,(a,b,2)).reshape(-1,2))
        self.faces.append(idx[:,::-1] if flip else idx)
        self.n+=a*b

    def side(self,s,t,sign=1):
        # 't' travels from the dorsal seam to the belly around either cheek.
        top,bottom,w=np.moveaxis(self.body(np.clip(s,self.body.x[0],self.L)),-1,0)
        y=.5*(top+bottom)+.5*(top-bottom)*cos(pi*t)
        z=w*sin(pi*t)*(1-.065*cos(pi*t))
        ds=s-self.gill(t)
        z+=(.0029*bell(ds+.012,.012)-.002*bell(ds,.005))*bell(t-.5,.21)
        return v3(s,y,sign*z)

    def flank_uv(self,s,t):
        return np.stack(np.broadcast_arrays(.02+.96*s/self.L,.02+.54*t),axis=-1)

    def swatch(self,i,a,b):
        return np.stack(np.broadcast_arrays(.918+.033*a,.619+i*.08+.028*b),axis=-1)

    def body_geometry(self):
        sections=self.pick(103,94,90)
        s=np.linspace(self.body.x[0],self.L,sections)[:,None]
        q=np.arange(52)[None,:]/26.
        t=np.minimum(q,2.-q)
        p=self.side(s,t,np.where(q>1,-1,1))
        self.grid('trunk',p,self.flank_uv(s,t),True)
        # Seal both ends under the lips and under the caudal fin. Deliberately
        # keep seams under the appendages to protect the flank's smooth normals.
        for k in [0,-1]:
            rim=p[k]
            center=rim.mean(axis=0,keepdims=True)
            self.sections.append(dict(part='throat' if k==0 else 'peduncle',first=self.n,count=len(rim)+1))
            self.xyz.append(np.vstack([center,rim]))
            circle=np.column_stack([np.r_[.35,.35+.31*cos(q[0]*pi)],np.r_[.35,.35+.31*sin(q[0]*pi)]])
            self.uv.append(self.swatch(1 if k==0 else 2,circle[:,0],circle[:,1]))
            indices=self.n+1+np.arange(len(rim))
            fan=np.column_stack([np.full_like(indices,self.n),indices,np.roll(indices,-1)])
            self.faces.append(fan if k==0 else fan[:,::-1])
            self.n+=len(indices)+1

    def tube(self,name,path,w,swatch,detail=21,res=8):
        """Parallel sweep with transverse and longitudinal radii."""
        t=np.linspace(0,1,detail)
        axis=PchipInterpolator(np.linspace(0,1,len(path)),np.array(path),axis=0)(t)
        tangent=unit(np.gradient(axis,axis=0))
        init=np.eye(3)[np.argmin(abs(tangent[0]))]
        n=[]
        for d in tangent:
            init=unit(init-np.dot(init,d)*d)
            n.append(init)
        n=np.array(n)
        r=PchipInterpolator(np.linspace(0,1,len(w)),np.array(w))(t)
        if r.ndim==1:
            r=np.column_stack([r,r])
        angle=np.arange(res)[None,:,None]*2*pi/res
        p=axis[:,None,:]+sin(angle)*(r[:,0,None]*n)[:,None,:]+cos(angle)*(r[:,1,None]*np.cross(tangent,n))[:,None,:]
        self.grid(name,p,self.swatch(swatch,t[:,None],.5+.42*sin(angle[...,0])),True,True)

    def face(self):
        pupil_s,pupil_t,r=self.pick((.115,.433,.0202),(.099,.440,.018),(.094,.454,.0233))
        for sign in [-1,1]:
            # Rim follows the cheek contour. Raised corneal centre with
            # specular response from the roughness atlas.
            center=self.side(pupil_s,pupil_t,sign)
            tangent=unit(self.side(pupil_s+.002,pupil_t,sign)-self.side(pupil_s-.002,pupil_t,sign))
            up=unit(self.side(pupil_s,pupil_t-.01,sign)-self.side(pupil_s,pupil_t+.01,sign))
            axis=unit(np.cross(tangent,up))*sign
            up=unit(np.cross(axis,tangent))*sign
            radius=np.array([.001,.22,.44,.62,.76,.81,.855,.885,.93,.987,1.,1.06,1.16,1.23])[:,None]
            depth=np.array([.47,.452,.39,.307,.181,.11,.075,.113,.149,.134,.109,.077,.001,-.21])[:,None]
            if self.ghost:
                depth[:7]+=.049
                depth[7:]=np.array([.145,.134,.12,.111,.099,.07,.048])[:,None]
            phi=np.arange(40)[None,:]*2*pi/40
            x,y=radius*cos(phi),radius*sin(phi)
            p=center+r*(x[...,None]*tangent+y[...,None]*up+depth[...,None]*axis)
            uv=np.stack([.745+.092*x,.778-.138*y],axis=-1)
            self.grid('eye',p,uv,True,sign==1)
            # Paired nasal pits. A folded rim follows the surface with a dark aperture.
            sn,tn=self.pick((.067,.346),(.053,.35),(.041,.298))
            k=np.array([.006,.38,.58,.71,.80,.96,1.09])[:,None]
            st=sn+.0057*k*cos(phi[:,::2])
            tt=tn+.019*k*sin(phi[:,::2])
            p=self.side(st,tt,sign)
            p[...,2]+=sign*np.array([.0007,.0008,.0011,.0025,.003,.0013,-.0011])[:,None]
            uv=self.swatch(4,st,tt)
            uv[3:]=self.swatch(2,st[3:],tt[3:])
            self.grid('naris',p,uv,True,sign==1)
            # Opercular lip follows the same curve as the texture channels.
            t=np.linspace(.246,.829,45)[:,None]
            s=self.gill(t)+np.array([-.027,-.018,-.008,-.004,-.001,.001])[None,:]
            p=self.side(s,t,sign)
            k=np.array([-.002,.001,.0023,.0026,.0025,-.003])
            p[...,2]+=sign*(.0004+k*fade(.24,.34,t)*fade(.83,.73,t)-.0014*(1-fade(.24,.34,t)*fade(.83,.73,t)))
            if not self.ghost:
                self.grid('operculum',p,self.flank_uv(s,t),False,sign==-1)
        h=self.pick(-.037,-.026,.019)
        width=self.pick(.047,.041,.026)
        slit=self.pick(.0093,.0083,.006)
        # A forward-projecting pair of lips with the corners swept back into the cheek.
        for sign in [-1,1]:
            q=np.linspace(-1,1,37)
            sweep=.039 if not self.ghost else .028
            curve=.004+sweep*q*q+(sign<0)*.0027
            y=h+sign*slit*(.95-.61*q*q)+self.pick(-.013,-.011,-.024)*q*q
            p=np.stack([curve,y,width*q],axis=-1)
            r=self.pick(.007,.0064,.0041)
            self.tube('lip',p,[.0006,.77*r,r,.77*r,.0006],0,37,11)
        q=np.linspace(-1,1,31)[:,None]
        u=np.linspace(-1,1,7)[None,:]
        mouth=v3(.001+sweep*q*q-.0005*u,h+slit*u*(.82-.39*q*q)+self.pick(-.013,-.011,-.024)*q*q,width*q)
        self.grid('mouth',mouth,self.swatch(1,.5+.42*q,.5+.42*u),False,True)
        if self.ghost:
            return
        for sign in [-1,1]:
            # Short anterior and longer rictal barbels. Endpoints touch the
            # lips at the root, with a soft taper to their freely trailing tips.
            k=self.pick(1.,1.24,1.)
            self.tube('rostral',[(.011,h+.009,sign*.017),(.017,h+.003,sign*.033),(.029,h-.022,sign*.043),(.054*k,h-.042,sign*.049)],
                      [.0035,.0033,.0019,.00042],0)
            self.tube('maxillary',[(.024,h-.001,sign*.026),(.034,h-.005,sign*.045),(.056,h-.028,sign*.060),(.088*k,h-.054,sign*.070),(.127*k,h-.058,sign*.073)],
                      [.0038,.0036,.0029,.0017,.00035],0,26,8)

    def fan(self,name,a,b,base,rays=18,side=1,bend=0.,fray=.002):
        """Membrane stretched between the fin base and a hand-shaped edge.
        The branch ridges and soft undulation are part of the actual mesh.
        """
        n=rays*4+1
        t=np.linspace(0,1,n)[:,None]
        u=np.linspace(0,1,13 if name=='caudal' else 9)[None,:]
        edge=PchipInterpolator(a,b,axis=0)(t)
        if edge.shape[-1]==2:
            edge=v3(edge[...,0],edge[...,1],0)
        root=base(t)
        dist=u*(1-fray*(.5-.5*cos(2*pi*t*rays))*u**3)
        p=blend(root,edge,dist)
        wave=sin(pi*u)
        arc=cos(2*pi*t*rays)*.00073
        if name in ['pectoral','pelvic']:
            p[...,1]+=wave*(.013*cos(2.8*t)+arc)
            p[...,2]+=side*wave*(.009+.003*cos(5.*t))
        else:
            p[...,2]+=wave*arc+bend*u**1.55*sin(t*6.5+u*3.89)
        uv=np.stack(np.broadcast_arrays(.021+.57*t*rays/24.,.619+.351*u),axis=-1)
        self.grid(name,p,uv,False,side<0)

    def fins(self):
        # Tail profiles are independently drawn rather than scaled copies.
        edge=self.pick(
            [[.993,.154],[.999,.143],[.981,.106],[.938,.052],[.914,.012],[.927,-.030],[.981,-.101],[.993,-.132],[.986,-.145]],
            [[.988,.191],[1.,.177],[.919,.115],[.875,.065],[.856,.009],[.886,-.038],[.918,-.105],[.956,-.149],[.981,-.202]],
            [[.995,.194],[1.,.173],[.894,.097],[.841,.045],[.82,.008],[.852,-.034],[.934,-.086],[.961,-.151],[.959,-.178]])
        def tail(t):
            return v3(self.L-.052+.024*sin(pi*t),.006+self.pick(.036,.029,.016)*(1.-2*t),0)
        self.fan('caudal',np.linspace(0,1,9),edge,tail,self.pick(20,22,18),bend=self.pick(.005,.023,.014),fray=self.pick(.011,.017,.014))
        # Dorsal crest. Long concave dorsal base in carp, divided swept
        # sail and a lengthened anal skirt for the translucent ghost.
        def mid(name,sgn,base,outline,rays,bend):
            def basefn(t):
                s=base[0]+(base[1]-base[0])*t
                y=self.body(s)[...,0 if sgn==1 else 1]
                return v3(s,y*.93,0.)
            self.fan(name,np.linspace(0,1,len(outline)),outline,basefn,rays,sgn,bend,.022)
        mid('dorsal',1,self.pick((.308,.668),(.267,.571),(.238,.533)),
            self.pick(
                [[.345,.238],[.388,.218],[.443,.193],[.508,.175],[.565,.158],[.613,.138],[.664,.119],[.703,.095],[.69,.074]],
                [[.351,.236],[.414,.190],[.461,.171],[.491,.160],[.554,.142],[.6,.124],[.658,.105],[.679,.084],[.617,.049]],
                [[.395,.225],[.413,.178],[.416,.147],[.42,.131],[.446,.124],[.479,.122],[.527,.126],[.593,.138],[.55,.067]]),
            self.pick(21,19,15),self.pick(.004,.015,.010))
        mid('anal',-1,self.pick((.591,.682),(.51,.591),(.395,.618)),
            self.pick(
                [[.652,-.146],[.678,-.139],[.711,-.108],[.727,-.079],[.703,-.045]],
                [[.611,-.166],[.653,-.151],[.667,-.113],[.654,-.077],[.624,-.038]],
                [[.533,-.165],[.54,-.123],[.574,-.103],[.65,-.081],[.679,-.087],[.637,-.029]]),
            self.pick(7,7,14),self.pick(.006,.016,.012))
        for sign in [-1,1]:
            def pectoral(t):
                s=self.pick(.232,.209,.181)-.012*cos(pi*t)
                p=self.side(s,.544+.115*t,sign)
                p[...,2]*=.958
                return p
            def pelvic(t):
                s=self.pick(.417,.364,.332)+.039*t
                p=self.side(s,.812+.094*t,sign)
                p[...,2]*=.91
                return p
            def mirror(a):
                p=np.array(a)
                p[:,2]*=sign
                return p
            self.fan('pectoral',np.linspace(0,1,6),mirror(self.pick(
                [[.392,-.044,.163],[.391,-.061,.173],[.376,-.085,.174],[.346,-.105,.164],[.304,-.116,.14],[.273,-.109,.118]],
                [[.498,-.047,.196],[.455,-.068,.209],[.411,-.086,.199],[.378,-.11,.181],[.346,-.141,.153],[.302,-.135,.116]],
                [[.388,-.009,.124],[.352,-.026,.142],[.307,-.047,.157],[.273,-.07,.144],[.246,-.086,.124],[.234,-.093,.09]])),
                pectoral,self.pick(16,16,13),sign,fray=.025)
            self.fan('pelvic',np.linspace(0,1,5),mirror(self.pick(
                [[.538,-.157,.105],[.548,-.171,.091],[.541,-.18,.076],[.522,-.181,.056],[.487,-.164,.036]],
                [[.564,-.169,.109],[.567,-.184,.091],[.526,-.191,.075],[.481,-.181,.049],[.455,-.147,.036]],
                [[.46,-.157,.063],[.47,-.162,.055],[.452,-.165,.049],[.407,-.127,.032],[.393,-.106,.023]])),
                pelvic,10,sign,fray=.023)

    def write(self,destination):
        # Draw the ghost's membranes before the body and eyes. The game keeps
        # its depth writes off to let the water show through this one material.
        if self.ghost:
            self.fins()
        self.body_geometry()
        self.face()
        if not self.ghost:
            self.fins()
        p=np.concatenate(self.xyz)
        p[:,0]=.5-p[:,0]
        # Unit-length bind pose with the mouth along +X.
        p[:,0]-=.5*(p[:,0].min()+p[:,0].max())
        p/=np.ptp(p[:,0])
        uv=np.concatenate(self.uv)
        tri=np.concatenate(self.faces)
        a,b,c=p[tri].transpose(1,0,2)
        area=np.cross(b-a,c-a)
        assert np.min(np.linalg.norm(area,axis=1))>1.e-15
        normals=np.zeros_like(p)
        for i in tri.T:
            np.add.at(normals,i,area)
        normals=unit(normals)
        assert np.all(np.linalg.norm(normals,axis=1)>.99)
        assert np.isfinite(p).all() and np.isfinite(uv).all()
        assert uv.min()>=0 and uv.max()<=1
        assert len(p)<65535
        data=bytearray()
        views,accessors=[],[]
        def push(raw):
            views.append(dict(buffer=0,byteLength=len(raw),byteOffset=len(data)))
            data.extend(raw)
            data.extend(bytes(-len(data)%4))
            return len(views)-1
        def add(a,kind):
            index=kind=='SCALAR'
            view=push(a.astype('<u2' if index else '<f4').tobytes())
            accessors.append(dict(bufferView=view,componentType=5123 if index else 5126,
                                  count=len(a),type=kind))
            return len(accessors)-1
        attrs=dict(POSITION=add(p,'VEC3'),NORMAL=add(normals,'VEC3'),TEXCOORD_0=add(uv,'VEC2'))
        accessors[0].update(min=p.astype('<f4').min(axis=0).tolist(),max=p.astype('<f4').max(axis=0).tolist())
        primitive=dict(attributes=attrs,material=0,indices=add(tri.ravel(),'SCALAR'))
        material=dict(name=self.key+' nacre',doubleSided=True,
                      normalTexture=dict(index=1,scale=.9),
                      pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),
                          metallicRoughnessTexture=dict(index=2),
                          metallicFactor=self.pick(.34,.21,.04),roughnessFactor=.39))
        images=[dict(bufferView=push(image),mimeType='image/jpeg') for image in self.pigment()]
        doc=dict(asset=dict(version='2.0',generator='Swamp Angler / legend_koi.py'),
                 scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0,name=self.key)],
                 meshes=[dict(primitives=[primitive],extras=dict(anatomy=self.sections))],
                 materials=[material],textures=[dict(source=i) for i in range(3)],images=images,
                 buffers=[dict(byteLength=len(data))],bufferViews=views,accessors=accessors)
        raw=json.dumps(doc,separators=(',',':')).encode('ascii')
        raw+=b' '*(-len(raw)%4)
        blob=struct.pack('<4sIII4s',b'glTF',2,28+len(raw)+len(data),len(raw),b'JSON')
        blob+=raw+struct.pack('<I4s',len(data),b'BIN\0')+data
        destination.write_bytes(blob)
        print(self.key,len(p),'vertices',len(tri),'triangles',len(blob),'bytes',flush=True)

if __name__=='__main__':
    for name in SHAPES:
        Fish(name).write(ROOT/'models'/('fish_'+name+'.glb'))

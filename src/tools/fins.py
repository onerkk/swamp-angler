"""Offline anatomical retopology. Python 3.12, numpy/scipy, Pillow and DracoPy 2.2.
Run from project root. Original pigment atlases are read from git revision 1167577a
or from an optional directory containing the original GLBs. No runtime imports.
"""
import io
import json
from pathlib import Path
from struct import pack
import subprocess
import sys
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image
import DracoPy

def source(id):
    name='fish_'+id+'.glb'
    data=(Path(sys.argv[1])/name).read_bytes() if len(sys.argv)>1 else subprocess.check_output(
        ['git','show','1167577a:models/'+name])
    length=int.from_bytes(data[12:16],'little')
    doc=json.loads(data[20:20+length])
    binary=data[28+length:]
    def extract(index):
        view=doc['bufferViews'][index]
        return binary[view.get('byteOffset',0):][:view['byteLength']]
    image=np.array(Image.open(io.BytesIO(extract(doc['images'][0]['bufferView']))).convert('RGB'))
    return image,extract,doc

def norm(a):
    return a/np.maximum(1e-10,np.linalg.norm(a,axis=-1,keepdims=True))

def glb(name,xyz,tri,uv,n,texture):
    # GLTF +Z faces forward for all upright fish. The decapods face -X.
    if name.startswith('crust'):
        def axes(v): return v*[-1,1,-1]
    else:
        def axes(v): return v[:,[2,1,0]]*[-1,1,1]
    x=axes(xyz)
    x-=(x.max(0)+x.min(0))/2
    x/=np.ptp(x,axis=0)[0 if name.startswith('crust') else 2]
    good=np.linalg.norm(np.cross(x[tri[:,1]]-x[tri[:,0]],x[tri[:,2]]-x[tri[:,0]]),axis=1)>1e-10
    blob=DracoPy.encode(x.astype(float),tri[good].astype('uint32'),quantization_bits=16,
            normals=axes(n).astype(float),tex_coord=uv.clip(0,1).astype(float),
            tex_coord_quantization_bits=15,normal_quantization_bits=11,compression_level=8)
    raw=DracoPy.decode(blob)
    fields={['POSITION','NORMAL','COLOR_0','TEXCOORD_0'][a['attribute_type']]:a['unique_id'] for a in raw.attributes}
    acc=[dict(type='SCALAR',componentType=5123,count=raw.faces.size)]
    for i in ['VEC3','VEC2','VEC3']:
        acc.append(dict(type=i,componentType=5126,count=len(raw.points)))
    acc[1].update(min=raw.points.min(0).tolist(),max=raw.points.max(0).tolist())
    jpeg=io.BytesIO()
    Image.fromarray(texture.astype('uint8')).save(jpeg,'JPEG',quality=96,subsampling=0,optimize=True)
    def pad(x,b=b'\0'):return x+b*((-len(x))%4)
    pic=jpeg.getvalue()
    binary=pad(blob)+pad(pic)
    ext='KHR_draco_mesh_compression'
    doc=dict(asset=dict(version='2.0',generator='Swamp Angler / fins.py'),
      extensionsUsed=[ext],extensionsRequired=[ext],scene=0,scenes=[dict(nodes=[0])],nodes=[dict(name=name,mesh=0)],
      meshes=[dict(name=name,primitives=[dict(attributes=dict(POSITION=1,TEXCOORD_0=2,NORMAL=3),indices=0,
                 material=0,extensions={ext:dict(bufferView=0,attributes=fields)})])],
      accessors=acc,buffers=[dict(byteLength=len(binary))],
      bufferViews=[dict(buffer=0,byteLength=len(blob)),dict(buffer=0,byteOffset=len(pad(blob)),byteLength=len(pic))],
      images=[dict(bufferView=1,mimeType='image/jpeg')],textures=[dict(source=0)],
      materials=[dict(name=name+'-skin',doubleSided=True,pbrMetallicRoughness=dict(
              metallicFactor=.025,roughnessFactor=.5,baseColorTexture=dict(index=0)))])
    header=pad(json.dumps(doc,separators=(',',':')).encode(),b' ')
    out=pack('<4sIII4s',b'glTF',2,len(binary)+len(header)+28,len(header),b'JSON')+header+pack('<I4s',len(binary),b'BIN\0')+binary
    Path('models/'+name+'.glb').write_bytes(out)
    print(name,len(out),len(raw.faces),len(raw.points))

class Parts:
    """Collect shell grids into a single indexed primitive, preserving UV seams."""
    def __init__(self):
        self.items=[]
        self.offset=0

    def add(self,pts,uv,axis=2,side=1,custom=None):
        rows,cols=pts.shape[:2]
        a=(np.arange(rows-1)[:,None]*cols+np.arange(cols-1)).ravel()
        faces=np.vstack((np.stack([a,a+cols,a+1],axis=1),np.stack([a+1,a+cols,a+cols+1],axis=1)))
        if custom is None:
            normal=norm(np.cross(*np.gradient(pts,axis=(0,1))))
            invert=side*np.median(normal[:,:,axis])<0
            if invert:normal=-normal
        else:
            normal=custom
            invert=(np.sum(normal*np.cross(*np.gradient(pts,axis=(0,1))),axis=2).mean()<0)
        if invert:faces=faces[:,::-1]
        self.items.append((pts.reshape(-1,3),faces+self.offset,uv.reshape(-1,2),normal.reshape(-1,3)))
        self.offset+=rows*cols

    def write(self,name,image):
        glb(name,*(np.concatenate(q) for q in zip(*self.items)),image)

def grid(n,m):
    return np.meshgrid(np.linspace(0,1,n),np.linspace(0,1,m),indexing='ij')

def curve(path,s):
    a=np.array(path,float)
    return PchipInterpolator(np.linspace(0,1,len(path)),a,axis=0)(s)

def soften(x):
    return np.sin(np.clip(x,0,1)*np.pi/2)**2

def bump(x,y,a,b,r,s):
    return np.exp(-((x-a)/r)**2-((y-b)/s)**2)

def flatfish(ray):
    """The two surfaces share rim positions, but the blind side has its own tissue and gills."""
    name='stingray' if ray else 'halibut'
    img=source(name)[0]
    size=img.shape[0]
    mid=212 if ray else 197
    hemi=2*mid
    # Stations along the nose, wings, pelvic girdle and caudal peduncle.
    if ray:
        stations=[[1,1,1],[23,32,8],[58,72,26],[95,148,34],[120,188,33],
         [154,210,31],[175,207,30],[203,196,28],[250,164,24],[285,131,20],
         [307,98,16],[319,76,14],[322,65,14],[322.5,53,13]]
    else:
        stations=[[2,5,2],[16,19,10],[50,38,26],[95,68,37],[130,103,42],[180,137,45],
            [260,174,47],[328,195,45],[360,187,41],[430,138,37],[510,79,29],[549,49,23],[569,32,18],[580,27,16],[599,32,12]]
    w,h=PchipInterpolator(np.array(stations)[:,0],np.array(stations)[:,1:],axis=0,extrapolate=False)(
        np.clip(np.arange(size),stations[0][0],stations[-1][0])).T
    yy,xx=np.mgrid[0:size,0:hemi]
    dist=np.abs(xx-mid)
    rim=dist/(w[:,None]+.1)
    rng=np.random.default_rng(34)
    silk=rng.normal(0,2,xx.shape)
    pearl=gaussian_filter(silk,6)*27+silk
    belly=np.zeros(xx.shape+(3,))+[211,206,191]
    if ray:
        belly+=soften((rim-.71)/.34)[...,None]*[3,-51,-111]
        belly+=((1-rim.clip(0,1))*10+pearl)[...,None]
        # Nasal openings, curved mouth, paired gill apertures. No mirrored eyes.
        marks=bump(dist,yy,19,59,5,4)+bump(dist,yy-0.008*dist**2,0,79,27,2)
        for j in range(5):
            marks+=bump(dist,yy-.005*(dist-50)**2,52-j*2,104+j*13,12-j*.95,2.5)
        belly-=marks[...,None]*[137,145,132]
        belly+=(.35*rng.normal(0,1,xx.shape)+3*np.sin(dist*.55)*soften(rim-.3))[...,None]
    else:
        # The white side retains the translucent rays, not a washed-out second face.
        fin=soften((rim-.67)/.25)*soften((yy-95)/90)
        fin=np.maximum(fin,soften((yy-575)/36))
        pigment=img[:,:hemi].mean(2)
        belly+=(pearl+fin*(pigment-145)*.57)[...,None]
        belly-=bump(dist,yy+.009*dist**2,33,110,33,3)[...,None]*[23,28,27]
    atlas=np.concatenate((img[:,:hemi],belly.clip(0,255)),axis=1)
    def tex(t,q,sign):
        return np.stack([(q+mid+(hemi if sign<0 else 0)+.5)/(2*hemi),(t+.5)/size],axis=-1)
    parts=Parts()
    a,b=grid(110,39)
    t=stations[0][0]+a*(stations[-1][0]-stations[0][0])
    widths,heights=PchipInterpolator(np.array(stations)[:,0],np.array(stations)[:,1:],axis=0)(t).transpose(2,0,1)
    q=widths*np.sin(np.pi*(b-.5))
    for sign in [1,-1]:
        if ray:
            thick=(.19+.81*np.exp(-(q/56)**2))*heights
            thick+=sign*(6*bump(abs(q),t,34,75,10,14)-3*bump(abs(q),t,43,97,6,9))
            bend=3*np.sin(q/38)*np.sin(t/93)
        else:
            thick=heights*(1-.82*soften((abs(q/widths)-.54)/.34))
            if sign>0:thick+=9*bump(q,t,-9,51,9,9)+9*bump(q,t,7,51,9,9)
            bend=2*np.sin(q/46)*np.sin(t/70)
        seal=soften(a*110)*soften((1-a)*30)
        y=bend+sign*np.maximum(0,thick)*np.sin(b*np.pi)*seal
        # Terminate the ray around the paired rear fins, taper the halibut towards the tail.
        end=t-(a**6)*(41*np.exp(-(q/30)**2) if ray else 0)
        xyz=np.stack([-end,y,q],axis=-1)
        parts.add(xyz,tex(end,q,sign),1,sign)
    if ray:
        # Closed, gently tapering whiptail with a basal sting and separate pelvic fins.
        s,u=grid(77,14)
        for ty in (0,1):
            if ty:
                v=345+s*64;r=2.7*(1-s)+.05;z=3*s;y=3+12*s;tx=363+s*12
            else:
                v=258+s*380;r=1.15+13*np.exp(-s*9)+2.8*(1-s)
                z=8*np.sin(s*6)*s;y=3+2*np.sin(s*6);tx=np.minimum(v,483)
            angle=u*2*np.pi
            normal=np.stack([u*0,np.sin(angle),np.cos(angle)],axis=-1)
            parts.add(np.stack([-v,y+r*np.sin(angle),z+r*np.cos(angle)],axis=-1),
                      tex(tx,r*np.cos(angle)*.55,1),custom=normal)
        for sign in [1,-1]:
            s,u=grid(14,8)
            t=278+s*64;q=sign*(31+(u-.5)*37*np.sin(np.pi*(.1+.9*s))**.48)
            parts.add(np.stack([-t,-2-3*s+np.sin(u*4),q],axis=-1),tex(t,q,1),1)
    else:
        s,u=grid(24,33)
        q=(u-.5)*(47+179*s)
        t=573+s*(113+43*np.abs(2*u-1)**1.4)
        for sign in [1,-1]:
            y=sign*(9*(1-s)+2)*np.sin(u*np.pi)
            parts.add(np.stack([-t,y,q],axis=-1),tex(t,q,sign),1,sign)
    parts.write('fish_'+name,atlas)

# Coordinates in each original lateral pigment projection (origin at the snout).
# Body station entries are length, belly, back and half beam. The body owns neither
# the extended fins nor their shadows. The tail spans separate upper/lower lobes.
LATERAL={
 'bigeye':dict(
   body=[[2,689,693,1],[21,675,709,8],[52,659,725,20],[94,646,742,32],
         [156,636,757,43],[211,635,760,45],[258,643,755,40],[315,661,740,30],
         [355,677,722,19],[404,692,706,8],[418,690,707,6],[434,691,706,4]],
   eye=(52,707,12),
   tail=[[414,697],[418,682],[440,650],[475,620],[488,615],[467,639],[451,675],[448,698]],
   back=[[115,748],[152,782],[174,795],[185,772],[207,758],[216,754]],
   anal=[[262,647],[286,621],[310,614],[304,630],[313,664]],
   shoulder=[[139,695],[157,681],[196,692],[238,702],[265,704],[232,709],[171,711],[143,703]],
   pelvic=[[135,640],[155,603],[177,597],[166,619],[158,639]],
   finlets=[302,317,333,348,362,376,389,401]),
 'amberjack':dict(
   body=[[1,679,684,1],[20,661,697,9],[50,646,713,18],[90,636,732,29],
         [138,630,745,35],[197,629,753,37],[263,631,746,33],[313,637,734,26],
         [354,651,720,17],[399,672,701,11],[429,679,695,7],[449,678,695,6]],
   eye=(51,690,11),
   tail=[[437,686],[449,663],[484,617],[507,605],[517,599],[498,629],[482,659],[475,686]],
   back=[[197,750],[219,758],[240,785],[248,795],[253,770],[292,748],[335,723],[382,705],[401,699]],
   anal=[[297,637],[328,611],[348,605],[342,630],[367,661]],
   shoulder=[[131,677],[156,662],[187,675],[214,686],[225,689],[206,691],[163,690],[144,683]],
   pelvic=[[139,632],[150,598],[170,582],[169,606],[168,630]],
   spine=(143,195)),
 'barracuda':dict(
   body=[[2,645,654,1],[20,636,655,7],[45,631,683,14],[110,620,699,25],
        [157,612,710,32],[211,608,718,37],[285,607,726,39],[352,605,730,41],
        [442,603,726,38],[551,608,715,35],[627,624,701,28],[693,638,688,20],
        [731,642,681,15],[751,640,687,14],[775,637,691,12]],
   eye=(129,682,14),
   tail=[[742,662],[745,635],[816,587],[855,570],[876,565],[860,584],[833,628],[822,663]],
   back=[[342,724],[372,732],[408,779],[419,780],[406,748],[421,726]],
   anal=[[579,619],[619,569],[647,564],[634,590],[652,634]],
   shoulder=[[239,653],[274,635],[306,644],[318,645],[327,646],[302,670],[272,665],[245,661]],
   pelvic=[[282,609],[304,569],[333,555],[331,582],[348,605]],
   spine=(591,650)),
 'knifejaw':dict(
   body=[[2,594,617,2],[15,579,636,11],[49,558,675,26],[88,546,701,37],
         [137,538,711,43],[182,534,709,41],[229,536,699,37],[271,556,680,29],
         [301,585,650,21],[322,589,634,13],[341,592,634,9],[354,586,637,8]],
   eye=(46,636,10),
   tail=[[340,611],[351,589],[388,550],[412,543],[422,543],[418,570],[409,600],[394,611]],
   back=[[104,704],[130,725],[177,740],[236,711],[285,695],[310,690],[320,685],[326,655],[320,636]],
   anal=[[229,538],[267,516],[303,516],[330,553],[331,578],[312,589]],
   shoulder=[[115,586],[136,570],[172,579],[193,599],[200,609],[181,615],[138,608],[114,599]],
   pelvic=[[119,546],[137,498],[169,484],[164,518],[174,539]])
}

def lateral(name,custom=None):
    if custom is None:
        image=source(name)[0]
        cfg=LATERAL[name]
    else:
        image,cfg=custom
    length,span=image.shape[:2]
    # Crop both original plates to a clean, padded UV island; the rest of the
    # multi-view image contains the old duplicate projections.
    margin=54
    top=max(0,min(q[1] for q in cfg['body'])-margin)
    end=min(span,max(q[2] for q in cfg['body'])+margin)
    if name=='sail':top=0;end=span
    atlas=np.concatenate((image,image.copy()),axis=1)
    parts=Parts()
    body=cfg['body']
    stations=np.array(body)
    sections=PchipInterpolator(stations[:,0],stations[:,1:],axis=0)
    # The original plate painted a pectoral fin in place. Replace its footprint on
    # the trunk with a local pigment sample, preserving the independent fin layer.
    wing=np.array(cfg['shoulder'])
    for j in range(wing[:,0].min(),wing[:,0].max()):
        a,b=curve(wing[:5],np.linspace(0,1,300)),curve(wing[:3:-1],np.linspace(0,1,300))
        lo=int(np.interp(j,a[:,0],a[:,1]))-1
        hi=int(np.interp(j,b[:,0],b[:,1]))+1
        if hi<=lo: continue
        x=np.arange(lo,hi)
        k=((x-lo)/(hi-lo))[:,None]
        atlas[j,x]=image[j,lo-2]*(1-k)+image[j,hi+2]*k
    # A dedicated set of rays is used for the fins previously projected on
    # background paper. These occupy separate guarded rectangles in one atlas.
    palettes={
      'bigeye':[(198,157,55),(249,196,63),(66,68,64),(249,191,58)],
      'amberjack':[(176,141,38),(244,193,65),(178,139,39),(220,153,32)],
      'barracuda':[(74,81,85),(139,146,140),(60,64,71),(132,139,147)],
      'knifejaw':[(95,85,77),(85,80,78),(67,67,71),(93,88,87)],
      'sail':[(26,64,99),(33,68,109),(12,32,62),(28,53,83)]}
    sheets=[]
    yy,xx=np.mgrid[:length,:76]
    for col in palettes[name]:
        x,y=xx/75,yy/length
        rays=np.cos(2*np.pi*(10*y-x*.8*np.sin(y*np.pi)))**16
        base=np.asarray(col)[None,None,:]*(.61+.49*soften(1-x))[...,None]
        shade=base+rays[...,None]*[39,47,54]+np.sin(y*155)[...,None]*5
        shade*=1-.48*soften((x-.82)/.16)[...,None]
        sheets.append(shade.clip(0,255))
    atlas=np.concatenate((atlas[:,top:end],atlas[:,span+top:span+end],*sheets),axis=1)
    def tex(t,h,secondary=False):
        return np.stack([(np.clip(h+.5-top,2,end-top-2)+secondary*(end-top))/atlas.shape[1],(t+.5)/length],axis=-1)
    def skin(t,h):
        if name!='sail':return h
        return h-.5*sum(sections(t.clip(body[0][0],body[-1][0])).transpose(2,0,1)[:2])
    a,b=grid(124,37)
    t=PchipInterpolator(np.linspace(0,1,len(body)),stations[:,0])(a)
    lo,hi,r=sections(t).transpose(2,0,1)
    # Parameterize both flanks from ventral to dorsal with a raised eye contour.
    y=lo+(hi-lo)*(.5-.5*np.cos(np.pi*b))
    et,eh,er=cfg['eye']
    z=r*np.sin(np.pi*b)*(1+.015*np.sin(b*4*np.pi))
    z+=.28*er*bump(t,y,et,eh,er,er)*np.sin(np.pi*b)
    z*=soften(a*120)*soften((1-a)*50)
    axis=-t
    if name=='sail':
        axis=axis+64*soften((117-t)/116)
        atlas[:103,183:208]=np.maximum(atlas[:103,183:208],[25,45,65])
    for side in [-1,1]:
        xyz=np.stack([axis,skin(t,y),z*side],axis=-1)
        parts.add(xyz,tex(t,y),side=side)
    # Recessed rays form a swept ribbon between the two profiles of each fin.
    def fin(edge,tip,n=20,m=11,beam=None,side=1,secondary=True,scallop=0,palette=None):
        s,u=grid(n,m)
        x,y=(curve(edge,s)*(1-u[...,None])+curve(tip,s)*u[...,None]).transpose(2,0,1)
        depth=(np.sin(s*np.pi)*np.sin(u*np.pi))**.52
        z=depth*.8
        if beam is not None:
            z+=np.interp(s,[0,.18,.85,1],beam)*side
        y+=scallop*(np.sin(7*np.pi*s)**2)*u
        coords=tex(x,y,secondary)
        if palette is not None:
            coords=np.stack([(2*(end-top)+76*palette+3+u*70)/atlas.shape[1],.03+.94*s],axis=-1)
        if name=='sail' and palette is None and beam is None and x.max()>730:
            # Curved caudal peduncle is already straightened at the last station.
            yy=y-128
        else:yy=skin(x,y)
        if name=='sail' and x.max()>480 and palette is None:
            # Sharply projecting rays at the outer edge of the sail.
            yy+=8*u*np.sin(s*15*np.pi)**8
        parts.add(np.stack([-x,yy,z],axis=-1),coords,side=side)
    for key,sign in [('back',1),('anal',-1)]:
        edge=np.asarray(cfg[key],float)
        root=edge.copy()
        root[:,1]=sections(np.clip(root[:,0],body[0][0],body[-1][0]))[:,int(sign>0)]-sign*2.5
        fin(root,edge,n=52,m=11,scallop=-sign*1.2 if name=='knifejaw' else 0,palette=None if name=='knifejaw' or (name=='sail' and sign>0) else int(sign<0))
    if 'spine' in cfg:
        e=cfg['spine']
        # Compact first or second dorsal, leaning backward and tapering into rays.
        ts=np.linspace(e[0],e[1],5)
        hs=sections(ts)[:,1]
        root=np.stack((ts,hs-2),axis=1)
        edge=root+np.array([[0,2],[10,13],[10,9],[6,6],[0,2]])
        fin(root,edge,n=19,m=6,scallop=-1,palette=0)
    if name=='sail':
        for side in (1,-1):
            k=1 if side>0 else 0
            ts=np.array([636,652,669,680])
            h=sections(ts)[:,k]
            fin(np.stack((ts,h-side*2),axis=1),np.stack((ts+np.array([0,9,1,0]),h+side*np.array([0,17,6,0])),axis=1),n=13,m=7,palette=0)
    if name=='bigeye':
        # Separate the yellow first dorsal from the second sickle.
        ts=np.linspace(234,292,6)
        h=sections(ts)[:,1]
        fin(np.stack((ts,h-3),axis=1),[[234,753],[245,761],[270,765],[289,768],[281,748],[283,743]],palette=0)
        for i,j in enumerate(cfg['finlets']):
            for s in [1,-1]:
                base=sections(j)[int(s>0)]
                xt=np.array([j-7,j+1,j+6])
                yt=sections(xt)[:,int(s>0)]-s
                tip=np.array([j+2,base+s*(8.8-i*.5)])
                fin(np.stack((xt,yt),axis=1),[tip+[-1,-s],tip,tip+[1,-s]],n=6,m=4,palette=3)
    for side in [1,-1]:
        ta=np.array(cfg['tail'],float)
        ta[:,1]=ta[0,1]+side*(ta[:,1]-ta[0,1])
        # Split at the curved tip to preserve a narrow, concave trailing edge.
        # Texture both halves from one complete lobe to avoid projection bleed.
        a,b=grid(26,12)
        x,y=(curve(ta[:5],a)*(1-b[...,None])+curve(ta[:3:-1],a)*b[...,None]).transpose(2,0,1)
        yy=y-128 if name=='sail' else y
        corners=np.array(cfg['tail'])
        q=corners[0,1]+.94*side*(y-ta[0,1])
        z=np.sin(np.pi*a)*np.sin(np.pi*b)*2.2
        enduv=tex(x*.98+.02*ta[0,0],q,True)
        for half in [1,-1]:
            parts.add(np.stack([-x,yy,half*z],axis=-1),enduv,side=half)
        a=cfg['shoulder']
        width=float(sections(a[0][0])[-1])
        fin(a[:5],a[:3:-1],n=23,m=11,beam=[width*.85,width*1.06,width*1.4,width*1.45],side=side)
        e=cfg['pelvic']
        fin(e[:3],e[:1:-1],n=13,m=6,beam=[0,width*.3,width*.67,width*.79],side=side,palette=2)
    parts.write('fish_'+name,atlas)

def sail_projection():
    # Resolve the baked triangle atlas into a lateral pigment sheet without lights.
    img,view,doc=source('sail')
    primitive=doc['meshes'][0]['primitives'][0]['extensions']['KHR_draco_mesh_compression']
    data=DracoPy.decode(view(primitive['bufferView']))
    xyz=data.points.copy()
    xyz-=np.average([xyz.max(0),xyz.min(0)],axis=0)
    xyz*=840/np.ptp(xyz[:,2])
    xyz=xyz[:,[1,2,0]]*[1,-1,-1]+[200,420,0]
    uv=data.tex_coord*1024-.5
    canvas=np.zeros((841,401,3))
    depth=np.full(canvas.shape[:2],-np.inf)
    for face in data.faces:
        attrs=xyz[face]
        a,b,c=attrs
        b=b-a;c=c-a
        det=b[0]*c[1]-b[1]*c[0]
        if abs(det)<1e-7:continue
        x0,y0=np.maximum(0,np.ceil(attrs[:,:2].min(0)).astype(int))
        x1,y1=np.minimum([401,841],np.floor(attrs[:,:2].max(0)).astype(int)+1)
        if x0>=x1 or y0>=y1:continue
        y,x=np.mgrid[y0:y1,x0:x1]
        v=((x-a[0])*c[1]-(y-a[1])*c[0])/det
        w=((y-a[1])*b[0]-(x-a[0])*b[1])/det
        z=a[2]+v*b[2]+w*c[2]
        ok=(v>=0)&(w>=0)&(v+w<=1)&(z>depth[y,x])
        if not ok.any():continue
        uvt=uv[face]
        tex=uvt[0]+v[ok,None]*(uvt[1]-uvt[0])+w[ok,None]*(uvt[2]-uvt[0])
        tex=.86*tex+.14*uvt.mean(0)
        col=np.array([map_coordinates(img[:,:,i],tex[:,::-1].T,order=1) for i in range(3)]).T
        depth[y[ok],x[ok]]=z[ok]
        canvas[y[ok],x[ok]]=col
    return canvas.clip(0,255).astype('uint8')

def sail():
    img=sail_projection()
    # Extend bill and its round section forward, follow the original texture
    # and remove the broad curve of the reference pose at export, before rigging.
    cfg=dict(
      body=[[1,193,196,1],[54,193,198,2],[103,190,204,5],[129,174,213,12],
            [166,148,230,22],[208,129,245,32],[272,112,263,43],[318,105,260,45],
            [413,84,230,44],[491,78,201,35],[547,78,178,28],[602,90,156,21],
            [685,109,140,12],[732,113,138,9],[749,114,142,8]],
      eye=(198,208,13),
      tail=[[740,128],[752,111],[775,69],[806,32],[823,19],[802,51],[789,92],[779,128]],
      back=[[275,256],[298,301],[326,341],[370,364],[435,375],[488,377],[536,367],
            [587,305],[611,232],[604,180],[602,152]],
      anal=[[503,78],[518,55],[549,36],[556,54],[568,83]],
      shoulder=[[292,151],[322,138],[369,150],[407,155],[421,158],[383,168],[336,168],[302,162]],
      pelvic=[[267,115],[294,65],[335,30],[313,75],[295,109]])
    lateral('sail',(img,cfg))

if __name__=='__main__':
    for name in LATERAL:lateral(name)
    for ray in (True,False):flatfish(ray)
    sail()

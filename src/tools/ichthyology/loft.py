"""Offline fish modeller. Python 3, NumPy, Pillow, SciPy and DracoPy. No online dependency."""
import sys,io,json,struct
import DracoPy
from pathlib import Path
import numpy as np
from numpy import sin,cos,pi,sqrt,abs
from scipy.interpolate import PchipInterpolator as curve
from PIL import Image
from species import profiles
from pigments import skin, rect

ROOT=Path(__file__).resolve().parents[3]
def unit(v):
    return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def grid(u,v):return np.meshgrid(np.linspace(0,1,u+1),np.linspace(0,1,v+1))
def xyz(x,y,z):return np.stack(np.broadcast_arrays(x,y,z),axis=-1)
def tex(channel,u=.5,v=.5):
    x,y,w,h=rect[channel]
    return ((x+w*u)/1536,(y+h*v)/1024)
def build(id):
    d=profiles[id]
    sta=np.array(d['stations'])
    end=sta[-1,0];st=curve(sta[:,0],sta[:,1:])
    def section(u):return np.moveaxis(st(u),-1,0)
    def skinZ(u,y):
        top,base,w=section(u)
        return w*sqrt(np.clip(1-((2*y-top-base)/(top-base+1e-6))**2,0,1))
    meshes=[];indices=[];details={}
    def patch(name,p,uv,sign=1,wrap=False):
        nv,nu=p.shape[:2]
        dy,dx=np.gradient(p,axis=(0,1))
        if wrap:dy[0]=dy[-1]=.5*(p[1]-p[-2])
        n=unit(np.cross(dx,dy))*sign
        g=np.arange(nv*nu).reshape((nv,nu))[:-1,:-1].ravel()+sum(len(m) for m in meshes)
        a=np.stack([g,g+1,g+nu,g+1,g+1+nu,g+nu],axis=-1).reshape(-1,3)
        indices.append(a if sign>0 else a[:,::-1])
        meshes.append(np.concatenate((p,n,xyz(uv[0]+0*p[...,0],uv[1]+0*p[...,0],0)[...,:2]),axis=-1).reshape(-1,8))
        details[name]=details.get(name,0)+len(a)
    def filament(name,path,radius,c='lip',segments=16):
        # Rotation-minimising cross section along a swept curve
        s,t=grid(segments,7)
        path=np.array(path)
        mid=curve(np.linspace(0,1,len(path)),path)(s[0])
        tangent=unit(np.gradient(mid,axis=0))
        n=[unit(np.cross(tangent[0],np.eye(3)[np.argmin(abs(tangent[0]))]))]
        for v in tangent[1:]: n.append(unit(n[-1]-v*np.dot(v,n[-1])))
        b=np.cross(tangent,n);r=np.interp(s,np.linspace(0,1,len(radius)),radius)
        patch(name,mid+r[...,None]*(np.array(n)*cos(2*pi*t)[...,None]+b*sin(2*pi*t)[...,None]),tex(c),-1,True)
    # Longitude sections are crowded towards the lips. Tuck the base of the
    # caudal fin well inside the peduncle to avoid a visible gap under flexion.
    u,v=grid(104,48);u=end*(.26*u+.74*(1-cos(pi*u))*.5)
    top,base,w=section(u);a=v*2*pi
    # Closed lips sit in an incised commissure. Model an uneven lower lip
    # and a wider premaxilla on the predatory species.
    def jaw_y(u):
        t=u/d['jaw']
        return (1-t)*sta[0,1]+t*section(d['jaw'])[1]*.41-sin(t*pi)*.006
    def recess(u,y):
        return (1-.124*np.exp(-((y-jaw_y(u))/.006)**2)*np.clip(4*(1-u/d['jaw']),0,1))
    latitude=(top+base)/2+(top-base)/2*cos(a)
    p=xyz(.5-u,latitude,w*sin(a)*recess(u,latitude))
    uvs=tex('body',u/end,abs(v*2-1)*-1+1)
    patch('flank',p,uvs,1,True)
    verts=meshes[-1].reshape((*u.shape,8));verts[:,0,3:6]=[1,0,0]
    # Rounded caudal closure
    s,t=grid(3,48);a=2*pi*t
    top,base,w=section(end)
    patch('cap',xyz(.5-end-s*.01,(top+base)/2+(top-base)/2*cos(a)*(1-s),w*sin(a)*(1-s)),tex('body',1,1-abs(t*2-1)),1,True)
    meshes[-1].reshape((*s.shape,8))[:,-1,3:6]=[-1,0,0]
    # Tail rays sweep radially from the vertebra to the scalloped trailing edge
    h,fork=d['tail'];s,t=grid(72,12);y=2*s-1;cy=(top+base)/2
    ry=y*(top-base)*.435
    if fork>0:
        power=1.42 if id in ('wahoo','sawara','threadfin') else 1.66
        tip=1-fork*(1-abs(y)**power)-.008*abs(y)**22
    else:
        tip=1+fork*(.6*y**2+.4*abs(y)**7)
    tip+=.002*sin(s*36*pi+1.3)+.0016*sin(s*69*pi)+.0029*sin(s*5*pi)
    uu=(end-.048)*(1-t)+tip*t
    yy=cy+ry*(1-t)+y*h*t
    patch('tail',xyz(.5-uu,yy,.00175*sin(s*2*pi*18)*sin(t*pi)+.006*y*t*t+.0015*sin(3*pi*t)*sin(pi*s)),tex('tail',s,t),1)
    for face in [1,-1]:
        for i,(x0,x1,heights,sweep,rays) in enumerate(d['dorsal' if face>0 else 'anal']):
            s,t=grid(max(22,3*rays),9)
            x=x0+s*(x1-x0)
            base=section(x)[0 if face>0 else 1]
            ht=curve(np.linspace(0,1,len(heights)),heights)(s)
            # Stiffer isolated spines anteriorly, fine rays and membrane aft.
            spiky=id in ['grouper','grouper2','bluegill','crappie','perch','emperor','maori']
            nick=np.where(s<.47,.18,.05) if spiky else .044
            ht*=1-nick*np.sin(s*rays*pi)**2
            back=x+sweep*(.88+.28*s)*t
            ybase=section(np.minimum(end,back))[0 if face>0 else 1]
            yy=base*(1-t)+t*(.51*base+.49*ybase)+face*(t*ht-(1-t)*.012)
            # A rounded trailing margin and flexible soft rays, even in the resting pose.
            back+=.015*sin(t*pi)*s**6+.011*(1-s)*t*t
            yy+=face*(.0016*sin(s*31)+.0011*sin(s*72))*t*t
            patch('dorsal' if face>0 else 'anal',xyz(.5-back,yy,.0017*sin(2*pi*s*rays)*sin(pi*t)+.002*t*t*sin(4*s)),tex('back' if face>0 else 'anal',s,t),face)
            if id=='threadfin':
                for k in range(3 if face>0 else 2):
                    a0=.097+k*.018
                    start=np.array([.5-x0-(x1-x0)*a0-sweep*.87,section(x0+(x1-x0)*a0)[0 if face>0 else 1]+face*.84*curve(np.linspace(0,1,len(heights)),heights)(a0),0.])
                    filament('streamers',[start,start+[-.065,.072*face,.01*k],start+[-.22,.087*face-.034*k,.024],start+[-.385+.057*k,-.036*face-.019*k,.054],start+[-.48+.064*k,-.101*face-.016*k,.043]],[.0027,.0019,.0011,.0003],'silver',29)
        if id in ('wahoo','sawara'):
            count=9 if id=='wahoo' else 8
            for x in np.linspace(.668 if id=='wahoo' else .665,end-.04,count):
                s,t=grid(6,4);b=section(x)[0 if face>0 else 1]
                patch('finlets',xyz(.5-x-.011*s-.011*t,b+face*(t*(.011+.005*sin(pi*s))-.004*(1-t)-.002*s),0),tex('back',s,t),face)
    for side in [1,-1]:
        for pelvic in (False,True):
            params=d['pelvic' if pelvic else 'pectoral']
            if not params:continue
            root,span,height=params
            top,base,w=section(root)
            s,t=grid(40,10);slope=sin(s*pi)
            if pelvic:
                u=root+s*.022+(span*(.86+.14*slope-.18*s))*t
                yy=base+.012+s*.003-t*(height*(.19+.47*slope+.44*s)+.013)
                zz=w*.36+(.027+.022*s)*t
            else:
                rake=.33 if id in ('bluegill','threadfin','maori','emperor','wahoo','sawara') else .12
                u=root+.013*s+span*t*(.822+.173*slope-rake*s**2-.082*(1-s)**6)
                u+=.025*sin(t*pi)*(s-.45)+.0023*sin(s*26*pi)*t*t
                yy=base*.26+.016-.038*s+t*height*(.36-1.04*s-.18*sin(pi*s))-.017*sin(pi*t)
                if id in ('wahoo','sawara','char','whitefish','blackcarp'):yy+=.024*t*s-.013*t
                if id=='puffer':yy+=.011*t+.013*sin(pi*t)
                if id in ('bluegill','threadfin','maori'):yy+=.046*t*t*(1-s*.4)
                zz=skinZ(root+.013*s,base*.26+.016-.038*s)-.005+.047*sin(1.7*t)+.018*t*(1-s)
            zz+=.0015*sin(2*pi*s*13)*sin(pi*t)
            patch('pelvic' if pelvic else 'pectoral',xyz(.5-u,yy,side*zz),tex('pelvic' if pelvic else 'pectoral',s,t),side)
        # Eyelids, cornea and iris have true curvature. Iris is sampled radially.
        x0,y0,r=d['eyes']
        s,t=grid(10,32)
        a=t*2*pi;u=x0-r*s*cos(a);ey=y0+sin(a)*s*r
        zbase=skinZ(x0,y0)
        # A sphere tangent to the skull, with an eyelid blending into the cheek.
        z=skinZ(u,ey)
        z=z+(zbase-z)*.56*(1-s**4)
        p=xyz(.5-u,ey,side*(z+r*(.37*(1-s*s)+.079*np.exp(-((s-.85)/.105)**2))+.0003))
        patch('iris',p,tex('eye',.5+.491*s*cos(a),.5+.491*s*sin(a)),side,True)
        verts=meshes[-1].reshape((*s.shape,8));verts[:,0,3:6]=unit(verts[:,1,3:6].mean(0))
        # Lateral line of the preoperculum meets the lower jaw. Form a raised
        # trailing edge rather than relying on an ink outline.
        head=d['head'];s,t=grid(6,30);y0=section(head)[0];y1=section(head)[1]
        y=y0*.59-t*(y0*.59-y1*.82)
        u=head-.007-.079*(t-.41)**2-.057*t**5+.011*s
        y=np.maximum(y,section(u)[1]*.942)
        z=skinZ(u,y)
        patch('gill',xyz(.5-u,y,side*(z+.0029*sin(pi*s)*sin(pi*t)+.00023)),tex('gill',s,t),side)
        # Jaw line follows the curved surface of the snout
        for layer in range(3):
            factor=1.56 if id in ('perch','grouper','grouper2','parrot','maori') else 1
            sizes=[.0045*factor,.0034*factor,.0022*factor]
            u=np.linspace(.0003,d['jaw'],22)
            y=jaw_y(u)
            y+=(-1 if layer==0 else 1 if layer==1 else 0)*.0035*factor
            path=xyz(.5-u,y,(skinZ(u,y)*recess(u,y)+.00027)*side)
            filament('lips',path,[sizes[layer],sizes[layer]*.9,.0005],['lip','upper','cleft'][layer],24)
        # A paired set of nare apertures, anterior to the eye.
        for k in [0,1]:
            x=x0*.54+.009*k
            y=min(section(x)[0]*.8,d['eyes'][1]*.64+.005*k+sta[0,1]*.36)
            s,t=grid(2,10);u=x+.003*cos(2*pi*t)*s;yy=y+.002*sin(2*pi*t)*s
            patch('nares',xyz(.5-u,yy,side*(skinZ(u,yy)+.00049)),tex('cleft'),-side,True)
            meshes[-1].reshape((*s.shape,8))[:,0,3:6]=[0,0,side]
        if id=='parrot':
            q,v=grid(8,8)
            for sign in (1,-1):
                u=.001+.025*q-.006*sin(pi*v)*(1-q)
                yy=-.03+sign*(v*.018*(1-.89*q*q)+.001)
                z=.001+q*.032+.003*sin(pi*q)
                patch('beak',xyz(.5-u,yy,side*z),tex('ivory'),side*sign)
        if id=='clarias':
            for j,(x,y,z,length,fall,reach) in enumerate([(.054,.028,.049,.145,-.031,.049),(.055,-.007,.072,.257,.081,.089),(.028,-.019,.036,.166,.113,.075),(.03,-.025,.018,.109,.117,.043)]):
                f=np.linspace(0,1,13)
                path=xyz(.5-x-length*f,y-fall*f**1.45+.024*sin(f*pi),side*(z+reach*sin(2.35*f)))
                filament('barbels',path,[.0038,.0025,.0012,.00033],'lip' if j>=2 else 'upper',22)
    if id=='burbot':
        filament('chin barbel',[[.477,-.023,0],[.473,-.043,.003],[.46,-.072,.009],[.43,-.099,.013],[.411,-.105,.01]],[.0049,.004,.003,.002,.0006],'lip',24)
    data=np.concatenate(meshes).astype('<f4')
    triangles=np.concatenate(indices)
    area=np.cross(data[triangles[:,1],:3]-data[triangles[:,0],:3],data[triangles[:,2],:3]-data[triangles[:,0],:3])
    ix=triangles[np.linalg.norm(area,axis=1)>1e-12]
    assert len(data)<65535 and np.isfinite(data).all() and (np.linalg.norm(data[:,3:6],axis=-1)>.98).all()
    return data,ix.astype('<u2'),details,skin(d,section)

def write(id):
    d=profiles[id];m,ix,detail,images=build(id)
    blob=bytearray();views=[];acc=[]
    def chunk(raw):
        view=dict(buffer=0,byteOffset=len(blob),byteLength=len(raw))
        views.append(view);blob.extend(raw);blob.extend(bytes(-len(blob)%4))
        return len(views)-1
    ext='KHR_draco_mesh_compression'
    encoded=DracoPy.encode(m[:,:3].astype(float),ix.astype('uint32'),normals=m[:,3:6].astype(float),
        tex_coord=m[:,6:].astype(float),quantization_bits=18,normal_quantization_bits=12,
        tex_coord_quantization_bits=16,compression_level=8)
    raw=DracoPy.decode(encoded)
    fields={['POSITION','NORMAL','COLOR_0','TEXCOORD_0'][a['attribute_type']]:a['unique_id'] for a in raw.attributes}
    assert raw.faces.size==ix.size and len(raw.points)<65536
    for typ in ['VEC3','VEC3','VEC2']:
        acc.append(dict(type=typ,componentType=5126,count=len(raw.points)))
    acc[0].update(min=raw.points.min(0).tolist(),max=raw.points.max(0).tolist())
    acc.append(dict(type='SCALAR',componentType=5123,count=raw.faces.size))
    extData={ext:dict(bufferView=chunk(encoded),attributes=fields)}
    textures=[]
    for ar in images:
        buf=io.BytesIO()
        Image.fromarray(np.uint8(np.clip(ar,0,255))).save(buf,format='JPEG',quality=92,subsampling=0,optimize=True)
        textures.append(dict(bufferView=chunk(buf.getvalue()),mimeType='image/jpeg'))
    mat=dict(name=id+' integument',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),roughnessFactor=.49,metallicFactor=.1 if d['scale'] else 0),
            normalTexture=dict(index=1,scale=.74),doubleSided=True)
    doc=dict(asset=dict(version='2.0',generator='Swamp Angler / ichthyology loft',extras=dict(species=id,features=detail)),
            extensionsUsed=[ext],extensionsRequired=[ext],scenes=[dict(nodes=[0])],scene=0,nodes=[dict(mesh=0,name=id)],meshes=[dict(primitives=[dict(indices=3,material=0,extensions=extData,attributes=dict(POSITION=0,NORMAL=1,TEXCOORD_0=2))])],
            images=textures,textures=[dict(source=i) for i in range(len(textures))],materials=[mat],buffers=[dict(byteLength=len(blob))],bufferViews=views,accessors=acc)
    j=json.dumps(doc,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
    raw=struct.pack('<4sIII4s',b'glTF',2,len(j)+len(blob)+28,len(j),b'JSON')+j+struct.pack('<I4s',len(blob),b'BIN\0')+blob
    (ROOT/'models'/(d['file']+'.glb')).write_bytes(raw)
    print(id,len(m),len(ix),len(raw),flush=True)
if __name__=='__main__':
    for name in sys.argv[1:] or profiles:write(name)

"""Adaptive curved edge reconstruction, preserving embedded licences and animation.
Run in the game root. Optional argv[1] points to original GLBs at commit 1167577a.
Requires numpy, scipy, Pillow, DracoPy 2.2.
"""
import io
import json
from pathlib import Path
from struct import pack
import subprocess
import sys
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image
import DracoPy

def unit(n):
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1.e-9)

def reconstruct(geo,attr,weight,budget,id):
    p=geo.points.astype(float)
    n=unit(geo.normals.astype(float))
    tex=geo.tex_coord.astype(float)
    tri=geo.faces.astype(np.int32)
    # Calculate a single midpoint offset for geometric neighbours even where UV
    # seam vertices have different normals or different position indices.
    positions,shared=np.unique(p,axis=0,return_inverse=True)
    shared=shared.reshape(-1)
    mean=np.zeros_like(positions)
    np.add.at(mean,shared,n)
    mean=unit(mean)
    ends,inverse=np.unique(np.sort(np.stack((tri,np.roll(tri,-1,axis=1)),axis=2).reshape(-1,2),axis=1),axis=0,return_inverse=True)
    inverse=inverse.reshape(-1,3)
    a,b=ends.T
    u,v=mean[shared[a]],mean[shared[b]]
    edge=p[b]-p[a]
    score=np.linalg.norm(edge,axis=1)*(1+.95*np.linalg.norm(u-v,axis=1))
    limit=max(.00015*np.ptp(p,axis=0).max(),np.quantile(score,1.-budget))
    selected=score>=limit
    ends=ends[selected]
    a,b=ends.T
    u,v,edge=u[selected],v[selected],edge[selected]
    delta=((v*edge).sum(1,keepdims=True)*v-(u*edge).sum(1,keepdims=True)*u)*.125
    # Never smooth teeth, sharp gill slits, or the join between opposed fin surfaces.
    delta*=np.clip(2*((u*v).sum(1,keepdims=True)-.42),0,1)*weight
    add=(p[a]+p[b])*.5+delta
    q=np.concatenate((p,add))
    nm=unit(n[a]+n[b])
    zero=np.linalg.norm(nm,axis=1)<.5
    nm[zero]=n[a[zero]]
    nr=np.concatenate((n,nm))
    uv=np.concatenate((tex,(tex[a]+tex[b])*.5))
    # Adjacent triangles must agree on split edges; support all eight patterns.
    lookup=np.full(len(selected),-1)
    lookup[selected]=np.arange(len(a))+len(p)
    mid=lookup[inverse]
    faces=[]
    for (i,j,k),(x,y,z) in zip(tri,mid):
        if x<0 and y<0 and z<0:
            faces.append((i,j,k));continue
        if min(x,y,z)>=0:
            faces.extend(((i,x,z),(x,j,y),(z,y,k),(z,x,y)));continue
        while x<0 or z>=0:
            i,j,k=j,k,i
            x,y,z=y,z,x
        if y<0:faces.extend(((i,x,k),(x,j,k)))
        else:faces.extend(((i,x,k),(x,j,y),(x,y,k)))
    faces=np.array(faces,np.uint32)
    if id=='channel':
        # Pull the *centre*, not the whole tail, forward. The caudal peduncle
        # remains unchanged. The terminal edge moves monotonically in local Y.
        root=np.clip((-q[:,1]-.65)/.31,0,1)
        fork=np.maximum(0,1-np.abs((q[:,2]+.338)/.15))
        q[:,1]+=.137*root*fork
        q[:,2]+=(q[:,2]+.338)*root*.26
    elif id=='flathead':
        # Broaden the skull near the operculum and flatten the crown.
        head=np.sin(np.clip((q[:,1]-.33)/.45,0,1)*1.570796)**2
        q[:,0]*=1+.18*head
        q[:,2]-=(q[:,2]+.303)*.066*head
    extra={}
    if 'WEIGHTS_0' in attr:
        # Preserve the four strongest *bone indices*, not the largest slot values.
        # Bone 0 at one endpoint need not occupy slot 0 at the other endpoint.
        data={a['unique_id']:a['data'] for a in geo.attributes}
        joints=data[attr['JOINTS_0']].astype(np.uint16)
        weights=data[attr['WEIGHTS_0']]
        w=np.zeros((len(a),int(joints.max())+1))
        for v in [a,b]:
            np.add.at(w,(np.arange(len(a))[:,None],joints[v]),weights[v])
        take=np.argsort(-w,axis=1)[:,:4]
        vals=np.take_along_axis(w,take,axis=1)
        vals/=np.maximum(1e-8,vals.sum(1,keepdims=True))
        if take.shape[1]<4:
            pad=((0,0),(0,4-take.shape[1]))
            vals=np.pad(vals,pad)
            take=np.pad(take,pad)
        extra[5]=np.concatenate((joints,take.astype(np.uint16)))
        extra[6]=np.concatenate((weights,vals)).astype('float32')
    encoded=DracoPy.encode(q,faces,normals=nr,tex_coord=uv,quantization_bits=16,
                       tex_coord_quantization_bits=16,normal_quantization_bits=12,
                       compression_level=8,generic_attributes=extra or None)
    check=DracoPy.decode(encoded)
    fields={['POSITION','NORMAL','COLOR','TEXCOORD_0'][a['attribute_type']]:a['unique_id']
        for a in check.attributes if a['attribute_type']!=4}
    if extra:
        fields.update(JOINTS_0=5,WEIGHTS_0=6)
        data={a['unique_id']:a['data'] for a in check.attributes}
        assert data[5].max()<=joints.max()
        assert np.allclose(data[6].sum(1),1,atol=.001)
    if 'TEXCOORD_1' in attr:
        assert data[6].shape[1]==4
        fields['TEXCOORD_1']=fields['TEXCOORD_0']
    return encoded,fields,check

def stain(id,pic):
    raw=Image.open(io.BytesIO(pic)).convert('RGB')
    # Sample at the output size so irregular pigment edges and interleaved
    # ganoid-scale ridges are stored in the existing albedo texture only.
    w,h=raw.size
    if w<1024:w,h=2*w,2*h
    x=np.asarray(raw.resize((w,h),Image.Resampling.LANCZOS),float)
    t,s=np.mgrid[:h,:w]
    u=s/w;v=t/h
    rng=np.random.default_rng(611)
    noise=rng.normal(size=(h,w))
    grain=gaussian_filter(noise,1.3)*4.4
    clouds=gaussian_filter(noise,8)*26
    mist=gaussian_filter(noise,3)*10
    lum=x.mean(2)
    def blend(y,mask):
        x[:]+=(y-x)*np.clip(mask,0,1)[...,None]
    if id=='gar':
        # The former rose-pink fin and flank atlas is shifted toward olive.
        red=np.clip((x[:,:,0]-x[:,:,1]+8)/50,0,1)
        shade=lum[...,None]*[.87,.85,.65]
        blend(shade,red*.91)
        a=(u+v)*77+.032*clouds
        b=(u-v)*46+.05*mist
        edge=(np.sin(np.pi*a)**12+np.sin(np.pi*b)**12)*.5
        body=(u<.81)&(v>.07)&(v<.84)
        x+=((5*mist+5*clouds-24*edge+3*grain)*body)[...,None]
        x*=.89
    elif id in ('lmbass','smbass'):
        large=id=='lmbass'
        x*=[.81,.83,.88] if large else [.85,.79,.71]
        # Pigment follows each side of the portrait atlas and stops at the eye,
        # the base of the caudal fin, and the folded fin islands on the right.
        inside=(u<(.5 if large else .49))& (v>.26)&(v<.81)
        if large:
            line=.145+.012*np.sin(21*v)+.005*clouds
            transverse=np.minimum(abs(u-line),abs(u-(.47-line)))
            stripe=np.exp(-(transverse/.028)**2)*(.76+.17*np.sin(120*v+clouds*.3)+.2*mist)
            blend(x*[.39,.44,.47],stripe*inside)
        else:
            stripe=np.maximum(0,np.sin(v*136+u*7+clouds*.62))**2
            fade=np.clip((.18-abs(u-.23))*7,0,1)
            blend(x*[.54,.49,.43],stripe*inside*fade*.73)
        x+=((5*grain+7*clouds+4*mist)*(.39+.61*inside))[...,None]
    elif id=='channel':
        # Restore a slate/olive cast to the gold sides. Keep the ventral panel light.
        blend(lum[...,None]*[.79,.87,.89],.83*np.ones_like(lum))
        x+=(noise*2+mist*3+clouds*4)[...,None]
        for j in range(33):
            row=rng.uniform(.31,.76)
            col=rng.uniform(.033,.112)
            r=rng.uniform(.002,.006)
            for center in [col,.44-col]:
                mask=np.exp(-((u-center)/r)**2-((v-row)/r)**2)
                blend(x*.16,np.clip(mask*1.9,0,1))
    elif id=='flathead':
        blend(lum[...,None]*[1.04,.91,.68],.73*np.ones_like(lum))
        x+=(mist*4+noise*2+clouds*8)[...,None]
        spots=gaussian_filter(noise,18)*67
        blend(x*[.57,.62,.53],np.clip(spots+.12,0,1)*.81)
    elif id=='barra':
        blend(lum[...,None]*[.86,.95,.99],.67*np.ones_like(lum))
        x+=(mist*3+noise*2+clouds*4)[...,None]
        x*=.87
    elif id in ('tigershark','gwhite'):
        # Keep the mapped gills, whites and existing stripe layout. Surface
        # variation fades near the jaws, teeth and eyes.
        body=np.clip((193-lum)/53,0,1)*np.clip((lum-14)/33,0,1)
        blend(lum[...,None]*[.82,.93,1.02],.69*body)
        x+=((1.4*mist+2*noise+1.25*clouds)*body)[...,None]
    elif id=='marlin':
        # Continue iridescent lateral bars below the dark dorsal edge.
        mask=(u>.34)&(u<.72)&(((v>.32)&(v<.46))|((v>.63)&(v<.76)))
        bars=np.clip(np.cos(160*u+v*4+.15*clouds),0.,1.)**4
        blend(x*[.52,.96,1.35],mask*bars*.55)
        x+=((noise*2+mist*3)*mask)[...,None]
    elif id=='tuna':
        blend(lum[...,None]*[.64,.84,1.15],np.clip((153-lum)/150,0,.44))
        x+=((2*mist+2*noise)*np.clip(lum/150,0,1))[...,None]
    else:
        x+=((2*noise+3*mist)*np.clip(lum/150,0,1))[...,None]
    jpg=io.BytesIO()
    Image.fromarray(x.clip(0,255).astype('uint8')).save(jpg,'JPEG',quality=94,subsampling=0,optimize=True)
    return jpg.getvalue()

def detail(id):
    name=id+'.glb'
    data=(Path(sys.argv[1])/name).read_bytes() if len(sys.argv)>1 else subprocess.check_output(
        ['git','show','1167577a:models/'+name])
    length=int.from_bytes(data[12:16],'little')
    doc=json.loads(data[20:20+length])
    binary=data[28+length:]
    views=[binary[v.get('byteOffset',0):][:v['byteLength']] for v in doc['bufferViews']]
    if id=='barra':
        # The barra is an interleaved, uncompressed source asset. Read it first
        # before replacing the two geometry views with a Draco primitive.
        prim=doc['meshes'][0]['primitives'][0]
        src=np.frombuffer(views[1],'<f4').reshape(-1,8).astype(float)
        tri=np.frombuffer(views[2],'<u4').reshape(-1,3)
        views[1]=DracoPy.encode(src[:,:3].copy(),tri,normals=src[:,3:6].copy(),tex_coord=src[:,6:8].copy(),
                                 quantization_bits=18,normal_quantization_bits=14,tex_coord_quantization_bits=16)
        ext='KHR_draco_mesh_compression'
        prim['extensions']={ext:dict(bufferView=1,attributes=dict(POSITION=2,NORMAL=1,TEXCOORD_0=0))}
        doc['extensionsUsed'].append(ext)
        doc.setdefault('extensionsRequired',[]).append(ext)
        for a in doc['accessors']:
            a.pop('bufferView',None);a.pop('byteOffset',None)
        doc['accessors'][3]['componentType']=5123
        doc['bufferViews'][1]={'buffer':0}
        doc['bufferViews'].pop()
        views.pop()
    counts=[0,0]
    for mesh in doc['meshes']:
        for prim in mesh['primitives']:
            ext=prim['extensions']['KHR_draco_mesh_compression']
            i=ext['bufferView']
            geo=DracoPy.decode(views[i])
            counts[0]+=len(geo.faces)
            if len(geo.faces)<180 or (id=='gar' and prim['material']==1):
                counts[1]+=len(geo.faces)
                continue
            budget={'channel':.27,'flathead':.27,'lmbass':.29,'smbass':.29,'marlin':.28,'tigershark':.75,'gar':.76}.get(id,1.)
            blob,fields,new=reconstruct(geo,ext['attributes'],.86,budget,id)
            views[i]=blob
            ext['attributes']=fields
            counts[1]+=len(new.faces)
            for key,k in prim['attributes'].items():
                a=doc['accessors'][k];a['count']=len(new.points)
                if key=='POSITION':
                    a['max']=new.points.max(0).tolist()
                    a['min']=new.points.min(0).tolist()
            doc['accessors'][prim['indices']]['count']=new.faces.size
    image=doc['images'][1 if id=='tuna' else 0]
    i=image['bufferView']
    views[i]=stain(id,views[i])
    image['mimeType']='image/jpeg'
    doc['asset']['generator']='Swamp Angler / specimen_detail.py; '+doc['asset'].get('generator','')
    def pad(b,tail=b'\0'):return b+tail*((-len(b))%4)
    binary=b''
    for v,b in zip(doc['bufferViews'],views):
        v.update(byteOffset=len(binary),byteLength=len(b));binary+=pad(b)
    doc['buffers'][0]['byteLength']=len(binary)
    header=pad(json.dumps(doc,separators=(',',':')).encode(),b' ')
    out=pack('<4sIII4s',b'glTF',2,len(binary)+len(header)+28,len(header),b'JSON')+header+pack('<I4s',len(binary),b'BIN\0')+binary
    Path('models/'+name).write_bytes(out)
    print(id,counts,len(out))

if __name__=='__main__':
    for species in ['gar','lmbass','smbass','tigershark','gwhite','tuna','trout','marlin','channel','flathead','barra']:
        detail(species)

"""Repair reference-generated fish with split UV islands. Python, NumPy, DracoPy 2.2.
Run from repository root. Optional directory containing unmodified GLBs from 1167577a.
"""
import sys,subprocess,json,struct
from pathlib import Path
import numpy as np
import DracoPy

ids='clownfish bluetang copperband mekong yperch laketrout taimen swordfish cobia wrasse tilapia peacock reba mahi scat rabbit'.split()
ext='KHR_draco_mesh_compression'

def normalise(arr):
    return arr/np.maximum(1e-12,np.linalg.norm(arr,axis=-1,keepdims=True))

def repair(id):
    name='fish_'+id+'.glb'
    org=(Path(sys.argv[1])/name).read_bytes() if len(sys.argv)>1 else subprocess.check_output(['git','show','1167577a:models/'+name])
    size=int.from_bytes(org[12:16],'little')
    doc=json.loads(org[20:20+size]);data=org[28+size:]
    def view(i):
        b=doc['bufferViews'][i];start=b.get('byteOffset',0)
        return data[start:start+b['byteLength']]
    im=view(doc['images'][0]['bufferView'])
    pr=doc['meshes'][0]['primitives'][0]
    if 'extensions' in pr:
        m=DracoPy.decode(view(pr['extensions'][ext]['bufferView']))
        pos=m.points;normals=m.normals;tex=m.tex_coord;idx=m.faces
    else:
        assert id in ('scat','rabbit')
        g=np.frombuffer(view(2),'<f4').reshape(-1,8)
        pos=g[:,:3];tex=g[:,3:5];normals=g[:,5:8]
        idx=np.frombuffer(view(1),'<u4').reshape(-1,3)
    # Weld for neighbourhood queries only. Keep each corner's own pigment UV.
    points,back=np.unique(pos.astype(float),axis=0,return_inverse=True)
    tri=back.reshape(-1)[idx]
    def area(p):
        a,b,c=p[tri].transpose((1,0,2))
        return np.cross(b-a,c-a)
    normals0=area(points)
    keep=np.linalg.norm(normals0,axis=1)>1.e-11
    tri=tri[keep];idx=idx[keep];normals0=normals0[keep]
    # Two passes of displacement along the surface normal only, bounded by
    # local edge length. Never collapse a thin fin or flip a triangle.
    src=points.copy()
    left,right=tri.ravel(),np.roll(tri,1,axis=1).ravel()
    length=np.linalg.norm(points[left]-points[right],axis=1)
    shortest=np.ones(len(points));np.minimum.at(shortest,left,length)
    def adjacent(p):
        face=area(p)
        vn=np.zeros_like(p)
        np.add.at(vn,left,np.repeat(face,3,axis=0))
        return normalise(vn)
    for amp in [.37,-.13,.32]:
        out=np.zeros_like(points)
        np.add.at(out,left,points[right]-points[left])
        na=adjacent(points)
        d=(na*out).sum(axis=1)/np.maximum(1,np.bincount(left,minlength=len(points)))
        bound=shortest*.075
        nxt=points+np.clip(d*amp,-bound,bound)[:,None]*na
        for _ in range(6):
            agreement=(area(nxt)*normals0).sum(axis=1)
            unsafe=agreement<.56*(normals0**2).sum(axis=1)
            if not unsafe.any():break
            nxt[tri[unsafe]]=src[tri[unsafe]]
        assert ((area(nxt)*normals0).sum(axis=1)>0).all()
        points=nxt
    new=adjacent(points)[tri]
    n=normals[idx]
    close=(n*new).sum(axis=2)
    aligned=np.where((close<0)[...,None],-new,new)
    # Preserve the original hard edges, replace invalid normals using adjacent faces.
    n=normalise(np.where((abs(close)>.72)[...,None],.72*n+.28*aligned,n))
    invalid=np.linalg.norm(n,axis=2)<.95
    n[invalid]=aligned[invalid]
    if not (np.linalg.norm(n,axis=2)>.99).all():
        n=np.where((np.linalg.norm(n,axis=2)>.99)[...,None],n,normalise(area(points))[:,None,:])
    assert (np.linalg.norm(n,axis=2)>.99).all()
    # Each face still owns its UVs and the JPEG bytes stay unchanged.
    xyz=points[tri].reshape(-1,3)
    raw=DracoPy.encode(xyz,np.arange(len(xyz),dtype='uint32').reshape(-1,3),normals=n.reshape(-1,3).astype(float),
        tex_coord=tex[idx].reshape(-1,2).astype(float),quantization_bits=19,tex_coord_quantization_bits=17,normal_quantization_bits=13,compression_level=8,preserve_order=id in ('scat','rabbit'))
    m=DracoPy.decode(raw)
    assert len(m.faces)==len(tri) and len(m.points)==len(xyz)
    fields={['POSITION','NORMAL','COLOR_0','TEXCOORD_0'][a['attribute_type']]:a['unique_id'] for a in m.attributes}
    pr.update(extensions={ext:{'bufferView':1,'attributes':fields}},attributes=dict(POSITION=1,TEXCOORD_0=2,NORMAL=3),indices=0)
    accessors=[dict(componentType=5123,type='SCALAR',count=m.faces.size)]
    for t in ['VEC3','VEC2','VEC3']:
        accessors.append(dict(componentType=5126,type=t,count=len(m.points)))
    accessors[1].update(min=m.points.min(0).tolist(),max=m.points.max(0).tolist())
    def pad(a,ch=b'\0'):return a+ch*(-len(a)%4)
    blob=pad(im)+pad(raw)
    doc.update(extensionsUsed=[ext],extensionsRequired=[ext],accessors=accessors,
        buffers=[dict(byteLength=len(blob))],bufferViews=[dict(buffer=0,byteLength=len(im)),dict(buffer=0,byteOffset=len(pad(im)),byteLength=len(raw))])
    doc['images'][0]['bufferView']=0
    doc['asset']['generator']='Swamp Angler / restore.py / '+doc['asset'].get('generator','')
    j=pad(json.dumps(doc,separators=(',',':')).encode(),b' ')
    (Path('models')/name).write_bytes(struct.pack('<4sIII4s',b'glTF',2,len(j)+len(blob)+28,len(j),b'JSON')+j+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
    print(id,len(idx),invalid.sum(),np.linalg.norm(src-points,axis=1).max().round(5),flush=True)
if __name__=='__main__':
    for id in ids:repair(id)

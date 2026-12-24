"""讀 Poly Haven 的 glTF 掃描、寫簡單的 GLB、sRGB 與 Lab 互轉"""
import json,struct,numpy as np,cv2
def load(P,a):
    d=P+a+'/';g=json.load(open(d+a+'.gltf'));B=open(d+g['buffers'][0]['uri'],'rb').read();out=[]
    def acc(i):
        c=g['accessors'][i];v=g['bufferViews'][c['bufferView']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[c['type']];t={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8}[c['componentType']];o=v.get('byteOffset',0)+c.get('byteOffset',0);s=v.get('byteStride',0);z=np.dtype(t).itemsize*n
        if s and s!=z:return np.lib.stride_tricks.as_strided(np.frombuffer(B,np.uint8,offset=o,count=s*(c['count']-1)+z),(c['count'],z),(s,1)).copy().view(t).reshape(-1,n)
        return np.frombuffer(B,t,count=c['count']*n,offset=o).reshape(-1,n)
    for n in g['nodes']:
        if 'mesh' in n:
            p=g['meshes'][n['mesh']]['primitives'][0];q=p['attributes'];out.append((n['name'],acc(q['POSITION']).astype(float),acc(q['NORMAL']).astype(float),acc(q['TEXCOORD_0']).astype(float),acc(p['indices']).reshape(-1,3).astype(int)))
    return out
def tex(P,a,k,r):return cv2.cvtColor(cv2.imread(P+a+'/textures/%s_%s_%s.jpg'%(a,k,r)),cv2.COLOR_BGR2RGB)
def srgb_lab(i):return cv2.cvtColor(i.astype(np.float32)/255,cv2.COLOR_RGB2LAB)
def lab_srgb(i):return (cv2.cvtColor(i.astype(np.float32),cv2.COLOR_LAB2RGB).clip(0,1)*255).round().astype(np.uint8)
def write_glb(path,ms):
    j=dict(asset=dict(version='2.0',generator='swamp-angler tools/rocks'),scene=0,scenes=[dict(nodes=list(range(len(ms))))],nodes=[],meshes=[],accessors=[],bufferViews=[],buffers=[{}]);b=b''
    def acc(a,ct,ty,tg,**kw):
        nonlocal b;b+=b'\0'*(-len(b)%4);j['bufferViews'].append(dict(buffer=0,byteOffset=len(b),byteLength=a.nbytes,target=tg));b+=a.tobytes();j['accessors'].append(dict(bufferView=len(j['bufferViews'])-1,componentType=ct,count=len(a) if ty!='SCALAR' else a.size,type=ty,**kw));return len(j['accessors'])-1
    for k,(v,n,u,f) in ms.items():
        v=v.astype(np.float32);p=dict(POSITION=acc(v,5126,'VEC3',34962,min=v.min(0).tolist(),max=v.max(0).tolist()),NORMAL=acc(n.astype(np.float32),5126,'VEC3',34962),TEXCOORD_0=acc(u.astype(np.float32),5126,'VEC2',34962));i=acc(f.astype(np.uint32).ravel(),5125,'SCALAR',34963);j['nodes'].append(dict(mesh=len(j['meshes']),name=k));j['meshes'].append(dict(name=k,primitives=[dict(attributes=p,indices=i)]))
    b+=b'\0'*(-len(b)%4);j['buffers'][0]['byteLength']=len(b);t=json.dumps(j,separators=(',',':')).encode();t+=b' '*(-len(t)%4);open(path,'wb').write(struct.pack('<4sIIII',b'glTF',2,28+len(t)+len(b),len(t),0x4E4F534A)+t+struct.pack('<II',len(b),0x004E4942)+b)

"""檢查地形是不是封閉的：水面以上不能有開口邊，否則船繞到背後會看到空殼。python3 check.py [id…]"""
import json,os,struct,sys,numpy as np
RAW=os.path.join(os.environ.get('WONDER_WORK',os.path.join(os.path.dirname(os.path.abspath(__file__)),'.work')),'raw')
bad=0
def load(p):
    b=open(p,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bn=b[20+n+8:];out={}
    for nd in j['nodes']:
        if 'mesh' not in nd:continue
        for pr in j['meshes'][nd['mesh']]['primitives']:
            def acc(i):
                a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);k={'SCALAR':1,'VEC3':3}[a['type']];t={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']];return np.frombuffer(bn,t,a['count']*k,o).reshape(-1,k)
            P=acc(pr['attributes']['POSITION']);F=acc(pr['indices']).reshape(-1,3).astype(int);out.setdefault(nd.get('name','?'),[]).append((P,F))
    return out
for s in sys.argv[1:] or 'cave arch grotto karst fjord berg volcano atoll'.split():   # 玄武岩一根柱子一個網格，不適用
    for lod,L in load(os.path.join(RAW,s+'.glb')).items():
        V=[];F=[];o=0
        for P,f in L:V.append(P);F.append(f+o);o+=len(P)
        V=np.vstack(V);F=np.vstack(F);_,w=np.unique(np.round(V*200).astype(int),axis=0,return_inverse=True);w=w.ravel();F=w[F];Y=np.zeros(w.max()+1);Y[w]=V[:,1]
        E=np.sort(np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1);u,c=np.unique(E,axis=0,return_counts=True);b=u[c==1];hi=Y[b].min(1)>.6;print(s,lod,'edges',len(b),'open above water',int(hi.sum()),'max y',round(float(Y[b][hi].max()),1) if hi.any() else '-');bad+=hi.sum() if (s,lod)!=('cave','far') else 0   # 溶洞遠景故意挖掉內部
sys.exit(bool(bad))

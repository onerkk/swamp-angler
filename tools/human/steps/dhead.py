"""讀 Dessen 的頭（CC-BY）：各部件合併頂點、座標轉成 z 朝上臉朝 -y"""
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[os.path.dirname(HERE),HERE];WORK=os.environ.get('HUMAN_WORK','./');HEAD=os.environ.get('HUMAN_HEAD','./head_src/')
import json,struct,numpy as np
def load(f=HEAD+'head.glb'):
    b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=b[28+n:]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];t={5126:np.float32,5123:np.uint16,5125:np.uint32}[a['componentType']];c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',0);sz=np.dtype(t).itemsize*c
        if st and st!=sz:return np.stack([np.frombuffer(B,t,c,o+k*st) for k in range(a['count'])])
        return np.frombuffer(B,t,a['count']*c,o).reshape(-1,c)
    out={}
    def walk(i,M):
        n=j['nodes'][i];L=np.array(n['matrix']).reshape(4,4).T if 'matrix' in n else np.eye(4);M=M@L
        if 'mesh' in n:
            for p in j['meshes'][n['mesh']]['primitives']:
                P=acc(p['attributes']['POSITION']).astype(float);P=P@M[:3,:3].T+M[:3,3];uv=acc(p['attributes']['TEXCOORD_0']).astype(float);F=acc(p['indices']).reshape(-1,3).astype(int)
                P=np.stack([P[:,0],-P[:,2],P[:,1]],1);out[j['meshes'][n['mesh']]['name'].split('_')[0]]=(P,uv,F)
        for c in n.get('children',[]):walk(c,M)
    for r in j['scenes'][0]['nodes']:walk(r,np.eye(4))
    return out
def weld(P,uv,F,eps=1e-4):
    k=np.round(P/eps).astype(np.int64);_,first,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);inv=inv.ravel();G=inv[F];ok=(G[:,0]!=G[:,1])&(G[:,1]!=G[:,2])&(G[:,0]!=G[:,2]);return P[first],G[ok],uv[F][ok]   # 頂點、面、每角 uv
if __name__=='__main__':
    H=load()
    for k,(P,uv,F) in H.items():print(k,len(P),len(F),np.round(P.min(0),2),np.round(P.max(0),2))
    P,F,U=weld(*H['HeadMesh']);print('頭',len(P),len(F))
    import scipy.sparse as sp,scipy.sparse.csgraph as cg
    # uv 島
    q=np.unique(np.round(U.reshape(-1,2)*20000).astype(int),axis=0,return_inverse=True)[1].ravel().reshape(-1,3);n=q.max()+1;A=sp.coo_matrix((np.ones(len(q)*2),(np.r_[q[:,0],q[:,1]],np.r_[q[:,1],q[:,2]])),(n,n));c,l=cg.connected_components(A,False);li=l[q[:,0]]
    for i in range(c):
        m=li==i;print('島',i,m.sum(),'uv',np.round(U[m].reshape(-1,2).min(0),3),np.round(U[m].reshape(-1,2).max(0),3),'位置',np.round(P[F[m]].reshape(-1,3).min(0),1),np.round(P[F[m]].reshape(-1,3).max(0),1))
    e=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1);_,ct=np.unique(e,axis=0,return_counts=True);print('邊界邊',(ct==1).sum())
    m=np.abs(P[:,0])<.35;Q=P[m];Q=Q[Q[:,1]<0];Q=Q[np.argsort(-Q[:,2])];print('中線側面 z,y',[(round(a[2],1),round(a[1],1)) for a in Q[::6]])

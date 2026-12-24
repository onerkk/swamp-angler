"""環景路線離岩壁多遠：python3 tourcheck.py [地點…]。讀 src/explore.js 的 PATHS 與包好的岩面，印出每段最近距離與鏡頭正前方第一面牆的距離"""
import os,re,sys,json,numpy as np
from scipy.spatial import cKDTree
import place
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/explore.js')).read();blk=src[src.index('const PATHS={'):];blk=blk[:blk.index('};')]
P={k:json.loads(re.sub(r'(?<![\d])\.(\d)',r'0.\1',v)) for k,v in re.findall(r'\b(\w+):(\[\[.*?\]\])',blk)}
def curve(p,n=12):
    """three.js 的 centripetal Catmull-Rom"""
    p=np.array(p,float);q=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]);out=[]
    for i in range(1,len(q)-2):
        a,b,c,d=q[i-1:i+3];t=[max(1e-4,np.linalg.norm(y-x)**.5) for x,y in((a,b),(b,c),(c,d))]
        m1=((b-a)/t[0]-(c-a)/(t[0]+t[1])+(c-b)/t[1])*t[1];m2=((c-b)/t[1]-(d-b)/(t[1]+t[2])+(d-c)/t[2])*t[1]
        for s in np.linspace(0,1,n,endpoint=False):out.append(b+m1*s+(-3*b+3*c-2*m1-m2)*s*s+(2*b-2*c+m1+m2)*s**3)
    out.append(p[-1]);return np.array(out)
if __name__=='__main__':
    for k in sys.argv[1:] or P:
        V,N,F,_=place.load(k);t=cKDTree(V);A=curve([q[:3] for q in P[k]]);B=curve([q[3:] for q in P[k]]);d,_=t.query(A);L=B-A;L/=np.linalg.norm(L,axis=1,keepdims=True)+1e-9;s=np.arange(1,160,1.);ah=[]
        for a,l in zip(A,L):
            q=t.query(a+l*s[:,None])[0];h=np.where(q<1.)[0];ah.append(s[h[0]] if len(h) else 999)
        print(k,'最近',d.min().round(1),'｜每段最近',[float(d[i*12:i*12+12].min().round(1)) for i in range(len(P[k])-1)],'｜前方',[int(min(ah[i*12:i*12+12])) for i in range(len(P[k])-1)])

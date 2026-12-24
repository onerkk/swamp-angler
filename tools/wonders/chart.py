"""整片外海的障礙圖：把每處秘境的航行圖縮成 4 公尺一格，分四級淨空，給自動巡航規劃航線。輸出 models/wonders/chart.json
python3 chart.py    （航行圖改過就要重跑；tests/route.test.js 會檢查是否一致）"""
import base64,json,os,subprocess,numpy as np
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__));M=os.path.join(HERE,'../../models/wonders/');CELL=4;R=2112;N=2*R//CELL
js="const fs=require('fs'),s=fs.readFileSync('src/wonders.js','utf8');console.log(JSON.stringify(eval('('+s.slice(s.indexOf('const WONDERS=[')+14,s.indexOf('];',s.indexOf('const WONDERS=['))+1)+')')))"
W=json.loads(subprocess.check_output(['node','-e',js],cwd=os.path.join(HERE,'../..'),text=True));g=np.full((N,N),3,np.uint8)
for w in W:
    if w['loc']!='sea':continue
    a=np.asarray(Image.open(M+w['id']+'.png').convert('RGB'),np.float32);n=a.shape[0];d=w.get('turn',1);S=w['map'][2];cx=w['at'][0]+d*w['map'][0];cz=w['at'][1]+d*w['map'][1]
    sd=a[:,:n,0]/255*32-8;ce=a[:,n:,0]/255*40;sd=np.where(ce<3.4,np.minimum(sd,(ce-2.4)*1.6+1.1),sd)
    if d<0:sd=sd[::-1,::-1]
    q=(np.arange(n)+.5)/n*S-S/2;ix=((cx+q+R)/CELL).astype(int);iz=((cz+q+R)/CELL).astype(int);lv=np.digitize(sd,[2.6,6.,14.]).astype(np.uint8);t=np.full((N,N),3,np.uint8);X,Z=np.meshgrid(ix,iz);np.minimum.at(t,(Z.ravel(),X.ravel()),lv.ravel());g=np.minimum(g,t)
f=g.ravel();e=np.flatnonzero(np.diff(f))+1;s=np.r_[0,e];l=np.diff(np.r_[s,len(f)]);o=bytearray()
for v,k in zip(f[s],l):          # 每段：高 2 位元是級別，低 6 位元是長度；長度 63 之後接續
    k=int(k)
    while k>=63+65535:o+=bytes([v<<6|63,255,255]);k-=63+65535      # 門檻要等於一次能寫下的長度，少一點就會多寫、整張圖錯位
    while k>0:
        if k<=62:o.append(v<<6|k);k=0
        else:m=min(k-63,65535);o+=bytes([v<<6|63,m&255,m>>8]);k-=63+m
json.dump(dict(cell=CELL,r=R,n=N,b=base64.b64encode(bytes(o)).decode()),open(M+'chart.json','w'),separators=(',',':'));print('障礙圖',N,'格，擋住',int((g==0).sum()),'格，',os.path.getsize(M+'chart.json')//1024,'KB')

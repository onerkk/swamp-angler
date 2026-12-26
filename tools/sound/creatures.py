#!/usr/bin/env python3
"""古生物的聲音：和電影音效一樣，拿真實動物的錄音降速、疊合。素材全是 sfx/scene 裡已有的 CC0 錄音（鱷魚低吼、蒼鷺、鷹、鯨歌、冰山低鳴、雷、落水、湧浪）。
用法：python3 tools/sound/creatures.py   輸出 sfx/scene/s_{roar,moan,screech,deep,breach}N.mp3，並登記到 src/sound-bank.js"""
import os,json,subprocess,re,numpy as np
from scipy.signal import butter,sosfiltfilt,resample_poly,fftconvolve
from fractions import Fraction
SR=44100;ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'));D=ROOT+'/sfx/scene/'
def read(n):
    b=subprocess.run(['ffmpeg','-v','error','-i',D+n+'.mp3','-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True,check=True).stdout;x=np.frombuffer(b,np.float32).astype(np.float64);return x/max(1e-9,np.abs(x).max())
def slow(x,k):f=Fraction(1/k).limit_denominator(60);return resample_poly(x,f.numerator,f.denominator)       # 降速＝音高和長度一起變，像大型動物的喉嚨
def band(x,lo=0,hi=0):
    if lo:x=sosfiltfilt(butter(2,lo/(SR/2),'high',output='sos'),x)
    if hi:x=sosfiltfilt(butter(2,hi/(SR/2),'low',output='sos'),x)
    return x
def fit(x,L,at=0,a=.02,r=.25):
    n=int(L*SR);o=np.zeros(n);s=int(at*SR);y=x[:max(0,n-s)].copy();e=np.ones(len(y));i=min(len(y),int(a*SR));j=min(len(y),int(r*SR));e[:i]*=np.linspace(0,1,i)**.6;e[-j:]*=np.linspace(1,0,j)**1.5;o[s:s+len(y)]=y*e;return o
def room(x,T=1.6,wet=.25,seed=1):
    r=np.random.RandomState(seed);n=int(T*SR);h=r.randn(n)*np.exp(-np.arange(n)/SR*6.9/T);h=band(h,120,3200);h/=np.sqrt((h**2).sum());y=fftconvolve(x,h)[:len(x)+int(.6*T*SR)];o=np.zeros(len(y));o[:len(x)]=x;y/=max(1e-9,np.abs(y).max());return o/max(1e-9,np.abs(o).max())+y*wet
def grit(x,k):return np.tanh(x/max(1e-9,np.abs(x).max())*k)/np.tanh(k)
def phone(x,g=1.6):return x+g*band(grit(x,3.),320,3200)*np.abs(x).max()       # 手機喇叭放不出低音：補上中頻的泛音，聽起來才有份量
def mix(L,*P):
    o=np.zeros(int(L*SR))
    for x,g in P:o+=fit(x,L)*g if len(x)!=len(o) else x*g
    return o
def out(n,x,q=96):
    x=x/max(1e-9,np.abs(x).max())*.93;p=subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ac','1','-ar',str(SR),'-i','-','-b:a',f'{q}k',D+n+'.mp3'],input=x.astype(np.float32).tobytes(),check=True);print(n,round(len(x)/SR,2),'秒',os.path.getsize(D+n+'.mp3')//1024,'KB')
def main():
    g1,g2,h1,h2,e1,e2=[read('s_'+k) for k in('gator1','gator2','heron1','heron2','eagle1','eagle2')];gr,p1,p2,sf,w1,w2,w3=[read('s_'+k) for k in('groan1','plunge1','plunge2','surf','whale1','whale2','whale3')];th=read('thunder')
    L=3.4;env=lambda x,p:x*np.interp(np.arange(len(x))/len(x),[0,.10,.35,.62,1],p)
    r1=mix(L,(fit(band(slow(g1,.60),38,1500),L,0),1.),(fit(grit(band(slow(h1,.27),70,1900),2.4),L,.12),.55),(fit(grit(band(slow(h2,.22),60,1200),2.),L,.7),.42),(fit(band(th,28,170),L,0),.7),(fit(band(slow(gr,.55),40,420),L,.05),.35));out('s_roar1',room(phone(grit(env(r1,[.2,1,1,.7,.0]),2.1)),2.2,.22,3),112)
    r2=mix(2.6,(fit(band(slow(g2,.55),38,1400),2.6,0),1.),(fit(grit(band(slow(h2,.30),80,2100),2.6),2.6,.06),.62),(fit(band(th[int(.8*SR):],28,150),2.6,0),.5));out('s_roar2',room(phone(grit(env(r2,[.3,1,.9,.6,.0]),2.3)),1.9,.20,4),112)
    for i,(a,k,b,m) in enumerate(((w1,.60,gr,.5),(w3,.52,w2,.45))):
        L=5.2;x=mix(L,(fit(band(slow(a,k),45,900),L,0,.4,1.4),1.),(fit(band(slow(b,m),40,360),L,.4,.5,1.2),.45));out(f's_moan{i+1}',room(phone(x,.9),3.4,.55,7+i),96)
    for i,(a,k,b,m,L) in enumerate(((h1,.66,e1,.40,1.3),(h2,.58,e2,.36,1.5),(h1,.52,e2,.44,1.1))):
        x=mix(L,(fit(grit(band(slow(a,k),220,5200),2.6),L,0,.01,.3),1.),(fit(grit(band(slow(b,m),400,5200),1.8),L,.03,.02,.4),.55));out(f's_screech{i+1}',room(x,1.9,.20,11+i),96)
    L=4.2;x=mix(L,(fit(band(th,24,95),L,0,1.6,.5),1.),(fit(band(slow(gr,.40),26,130),L,.3,1.8,.6),.9),(fit(band(slow(sf[SR*4:],.5),30,240),L,0,2.4,.4),.7));out('s_deep1',x,80)
    for i,(a,b,o_) in enumerate(((p1,p2,2),(p2,p1,9))):
        L=5.4;x=mix(L,(fit(band(slow(a,.46),30,5200),L,0,.004,1.2),1.),(fit(band(slow(b,.60),50,7000),L,.10,.004,1.),.8),(fit(band(slow(a,.8),300,9000),L,.32,.01,1.),.95),(fit(band(sf[SR*o_:],120,8000),L,.15,.5,3.2),.62),(fit(band(th,26,130),L,0,.01,1.5),.85));out(f's_breach{i+1}',room(phone(grit(x,1.5),1.1),1.8,.14,21+i),112)
    p=ROOT+'/src/sound-bank.js';t=open(p,encoding='utf8').read();m=re.search(r'/\*表\*/(\{.*?\})/\*表\*/',t);T=json.loads(m.group(1));T.update(roar=dict(n=2),moan=dict(n=2),screech=dict(n=3),deep=dict(n=1),breach=dict(n=2));open(p,'w',encoding='utf8').write(t[:m.start(1)]+json.dumps(T,ensure_ascii=False,separators=(',',':'))+t[m.end(1):])
if __name__=='__main__':main()

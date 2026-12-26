#!/usr/bin/env python3
"""把 Freesound／NOAA 原始錄音剪成遊戲用的環繞音效。

用法：python3 tools/sound/cut.py <原始錄音資料夾> [只剪這些名稱…]
原始檔名是 <Freesound 編號>.mp3 或 noaa_*.wav，不放進 repo（授權與連結見 sfx/scene/README.md）。
輸出 sfx/scene/s_<名稱>.mp3，並重寫 src/sound-bank.js（循環長度、聲道）。

循環段：把結尾和開頭等功率交疊成週期訊號，檔案前後再各多錄 .15 秒同一段週期。
播放時用 loopStart／loopEnd 只繞中間那一圈，MP3 編碼器補的空白落在圈外，接縫聽不到。
"""
import sys,os,json,subprocess
import numpy as np
from scipy.signal import butter,sosfiltfilt
SR=44100
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'))
# 名稱:(來源, 起, 長, 選項)   ch=2 立體聲環境床；split=秒 → 單聲道來源改用相隔若干秒的兩段當左右耳
LOOPS={
 'cave':('476318',52,17,dict(ch=2,hp=90)),
 'seacave':('376710',44,20,dict(ch=2,hp=60)),
 'sea':('525029',112,19,dict(ch=2,hp=70)),
 'beach':('808726',44,21,dict(ch=2,hp=70)),
 'leaves':('817192',4,15,dict(ch=2,hp=90,split=26)),
 'palms':('423800',86,15,dict(ch=2,hp=110)),
 'gale':('656680',62,19,dict(ch=2,hp=60)),
 'howl':('147599',20,18,dict(ch=2,hp=70)),
 'wetland':('826445',4,17,dict(ch=2,hp=160)),
 'rainleaf':('865323',40,14,dict(ch=2,hp=120)),
 'rainlake':('667775',4,14,dict(ch=2,hp=120)),
 'bergs':('342448',2.5,17,dict(ch=2,hp=70)),
 'reef':('328307',60,18,dict(ch=2,hp=60)),
 'falls':('760050',4,11,dict(hp=50)),
 'cascade':('463265',10,11,dict(hp=60)),
 'slap':('195878',2,26,dict(hp=55)),
 'surf':('648860',30,20,dict(hp=55)),
 'pebble':('450637',28,20,dict(hp=60)),
 'hull':('637206',4,31,dict(hp=80)),
 'idle':('454201',20,8,dict(hp=45)),
 'cruise':('690161',30,8,dict(hp=45)),
 'full':('637744',40,8,dict(hp=45)),
 'lava':('883450',3,17,dict(hp=40)),
 'bubble':('436905',12,14,dict(hp=60)),
 'frogs':('591364',4,12,dict(hp=250)),
 'cicada':('567943',52,14,dict(hp=1500)),
 'bats':('404152',44,20,dict(hp=1200)),
 # 水下探索：都是水下麥克風錄的
 'pond':('271673',9,16,dict(ch=2,hp=70)),
 'thrust':('249758',18.7,6.4,dict(hp=60)),
 'seep':('349883',6,12,dict(hp=80)),
}
# 單發：名稱:[(來源, 起, 長, 選項)…]，每一段是一個版本
SHOTS={
 'gull':[('479595',.45,.75,dict(hp=600)),('479595',1.82,1.15,dict(hp=600)),('479595',3.48,1.35,dict(hp=600)),('836859',.38,.95,dict(hp=900))],
 'eagle':[('832476',.2,5.6,dict(hp=700)),('832476',12.6,3.3,dict(hp=700))],
 'owl':[('864872',1.5,1.9,dict(hp=350,lp=2500)),('864872',6.1,2.9,dict(hp=350,lp=2500)),('735744',4.1,1.9,dict(hp=600))],
 'bullfrog':[('799266',.6,2.05,dict(hp=110,lp=2600,nr=14)),('799266',3,2.1,dict(hp=110,lp=2600,nr=14)),('799266',12.2,1.0,dict(hp=110,lp=2600,nr=14))],
 'gator':[('527844',.35,3.5,dict(hp=45)),('527844',4.25,2.8,dict(hp=45))],
 'song':[('346853',6.2,2.9,dict(hp=1000)),('346853',32.6,3.1,dict(hp=1000)),('346853',83.2,3.2,dict(hp=1000)),('854987',.72,3.1,dict(hp=900))],
 'cuckoo':[('841810',.2,2.4,dict(hp=600))],
 'dove':[('479589',.72,2.5,dict(hp=300)),('479589',5.9,2.4,dict(hp=300))],
 'yaffle':[('338824',.5,2.9,dict(hp=900,nr=12))],
 'heron':[('825293',5,1.45,dict(hp=350,nr=12)),('825293',7.05,1.6,dict(hp=350,nr=12))],
 'gibbon':[('437955',2,5.6,dict(hp=450)),('437955',20.6,5.6,dict(hp=450))],
 'icecrack':[('342546',.42,.5,dict(hp=90)),('342546',1.26,.62,dict(hp=90)),('342546',3.9,1.2,dict(hp=90))],
 'iceboom':[('737896',8,1.3,dict(hp=35)),('737896',9.2,1.6,dict(hp=35)),('737896',22.8,3.4,dict(hp=35)),('737896',52.3,3.6,dict(hp=35))],
 'blow':[('533985',8.6,2.2,dict(hp=500))],
 'whale':[('noaa_hb-ship-amsnp',.05,1.75,dict(hp=180,nr=14)),('noaa_hb-ship-amsnp',2.9,1.8,dict(hp=180,nr=14)),('noaa_hb-ship-amsnp',6.1,1.9,dict(hp=180,nr=14))],
 'whistle':[('385796',88,3.2,dict(hp=2200)),('385796',120,3.2,dict(hp=2200))],
 'groan':[('675785',2.55,1.95,dict(hp=120))],
 'plunge':[('507091',.75,2.1,dict(hp=90)),('507092',.05,1.6,dict(hp=90))],
 'ping':[('653896',0,2.7,dict(hp=200))],
 'dip':[('679407',1.35,2.35,dict(hp=60))],
 'shutter':[('249750',0,.52,dict(hp=150))],
 'roll':[('574386',.8,5.4,dict(hp=35)),('574386',8.3,7.2,dict(hp=35))],
}
def read(src,folder,nr=0):
    f=next(p for p in (os.path.join(folder,src+e) for e in('.mp3','.wav')) if os.path.exists(p))
    flt=['-af',f'afftdn=nr={nr}:nf=-45:tn=1'] if nr else []
    raw=subprocess.run(['ffmpeg','-v','error','-i',f,*flt,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout
    return np.frombuffer(raw,np.float32).reshape(-1,2).astype(np.float64)
def band(x,o):
    if o.get('hp'):x=sosfiltfilt(butter(2,o['hp'],'high',fs=SR,output='sos'),x,axis=0)
    if o.get('lp'):x=sosfiltfilt(butter(4,o['lp'],'low',fs=SR,output='sos'),x,axis=0)
    return x
def loud(x):
    """人耳較敏感的 200 Hz 以上能量，避免低頻把音量估得過大"""
    y=sosfiltfilt(butter(1,200,'high',fs=SR,output='sos'),x,axis=0);return np.sqrt((y**2).mean()+1e-12)
def limit(x,top=.80):
    """只壓超過的尖峰，前後各 4 毫秒平滑"""
    p=np.abs(x).max(1);g=np.minimum(1,top/np.maximum(p,1e-9));n=int(.004*SR)
    from scipy.ndimage import minimum_filter1d,uniform_filter1d
    return x*uniform_filter1d(minimum_filter1d(g,2*n+1),2*n+1)[:,None]
def encode(x,out,rate,kbps):
    ch=x.shape[1]
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac',str(ch),'-i','-','-ar',str(rate),'-c:a','libmp3lame','-b:a',f'{kbps}k','-compression_level','0','-map_metadata','-1',out],input=x.astype(np.float32).tobytes(),check=True)
def loop(name,folder,out):
    src,a,L,o=LOOPS[name];X=min(2.2,L*.18);n=int(round(L*SR));k=int(X*SR);x=read(src,folder,o.get('nr',0));i=int(a*SR)
    x=band(x,o)
    if o.get('split'):j=i+int(o['split']*SR);x=np.stack([x[i:i+n+k,0],x[j:j+n+k,0]],1)
    else:x=x[i:i+n+k]
    assert len(x)==n+k,(name,'原始錄音不夠長',len(x)/SR)
    if o.get('ch')!=2:x=x.mean(1,keepdims=True)
    t=np.linspace(0,np.pi/2,k)[:,None];y=x[:n].copy();y[:k]=x[:k]*np.sin(t)+x[n:n+k]*np.cos(t)
    y=limit(y*(.078/loud(y)));pad=int(.15*SR);y=np.concatenate([y[-pad:],y,y[:pad]])
    st=y.shape[1]==2;encode(y,out,32000,64 if st else 48)
    return dict(l=round(n/SR,4),c=y.shape[1])
def shot(name,i,folder,out):
    src,a,L,o=SHOTS[name][i];x=band(read(src,folder,o.get('nr',0)),o)[int(a*SR):int((a+L)*SR)].mean(1,keepdims=True)
    n=len(x);f=int(min(.03,L*.05)*SR);g=int(min(.35,L*.22)*SR);e=np.ones(n);e[:f]=np.linspace(0,1,f)**2;e[-g:]=np.cos(np.linspace(0,np.pi/2,g))**2
    x=x*e[:,None];x*=min(.86/np.abs(x).max(),.24/loud(x));encode(limit(x,.88),out,32000,56)
def main():
    folder=sys.argv[1];only=set(sys.argv[2:]);bank=os.path.join(ROOT,'src/sound-bank.js');out=os.path.join(ROOT,'sfx/scene');table={}
    if os.path.exists(bank):table=json.loads(open(bank,encoding='utf8').read().split('/*表*/')[1])
    for k in list(table):
        if k not in LOOPS and k not in SHOTS and k not in('roar','moan','screech','deep','breach'):del table[k]   # 後五個由 creatures.py 產生
    size=0
    for k in LOOPS:
        f=f'{out}/s_{k}.mp3'
        if not only or k in only:table[k]=loop(k,folder,f)
        size+=os.path.getsize(f);print(f'{k:9s} {table[k]} {os.path.getsize(f)//1024} KB')
    for k in SHOTS:
        for i in range(len(SHOTS[k])):
            f=f'{out}/s_{k}{i+1}.mp3'
            if not only or k in only:shot(k,i,folder,f)
            size+=os.path.getsize(f)
        table[k]=dict(n=len(SHOTS[k]))
    print('合計',size//1024,'KB')
    open(bank,'w',encoding='utf8').write("/* 由 tools/sound/cut.py 產生：l＝循環秒數、c＝聲道、n＝單發版本數 */\nconst SOUND_BANK=/*表*/"+json.dumps(table,separators=(',',':'))+"/*表*/;\nif(typeof module!=='undefined'&&module.exports)module.exports=SOUND_BANK;\n")
main()

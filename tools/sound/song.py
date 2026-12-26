"""霜汐在月光灣哼的歌：原創旋律（A 大調五聲，56 拍），單一女聲「嗚」。
取樣：FluidR3_GM 的 voice_oohs（MIT，Frank Wen；github.com/gleitz/midi-js-soundfonts），取穩定段做成長音，
再照旋律連續改變音高：起音慢、換音用滑的、尾巴才有抖音，最後疊氣音與長殘響。
用法：python3 tools/sound/song.py <取樣暫存資料夾> <輸出資料夾>"""
import sys,os,subprocess,urllib.request,numpy as np,soundfile as sf
from scipy.signal import fftconvolve,butter,sosfilt
SR=44100;W,O=sys.argv[1:3];os.makedirs(W,exist_ok=True)
N={'C':0,'Db':1,'D':2,'Eb':3,'E':4,'F':5,'Gb':6,'G':7,'Ab':8,'A':9,'Bb':10,'B':11}
def midi(n):return N[n[:-1]]+12*(int(n[-1])+1)
names=[a+str(o) for o in(3,4,5) for a in N]
def sample(m):
    n=next(x for x in names if midi(x)==m);p=f'{W}/{n}.mp3'
    if not os.path.exists(p):urllib.request.urlretrieve(f'https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/FluidR3_GM/voice_oohs-mp3/{n}.mp3',p)
    raw=subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True,check=True).stdout;return np.frombuffer(raw,np.float32).astype(float)
def steady(m):
    """穩定段首尾交疊，變成可以一直唱下去的長音"""
    x=sample(m);a,b=int(.55*SR),min(len(x),int(1.75*SR));y=x[a:b].copy();e=np.sqrt(np.convolve(y*y,np.ones(4410)/4410,'same'))+1e-5;y/=e/e.mean();k=int(.28*SR);f=np.sin(np.linspace(0,np.pi/2,k));z=y[:-k].copy();z[:k]=z[:k]*f+y[-k:]*f[::-1];return z/np.abs(z).max()
def line(notes,bpm,shift=0,seed=1):
    """notes：[(音名或 None, 拍)]。同一句連著唱（圓滑），None 換氣"""
    rng=np.random.default_rng(seed);T=sum(b for _,b in notes)*60/bpm+3;n=int(T*SR);out=np.zeros(n);t0=.3;i=0
    while i<len(notes):
        if notes[i][0] is None:t0+=notes[i][1]*60/bpm;i+=1;continue
        ph=[]
        while i<len(notes) and notes[i][0] is not None:ph.append(notes[i]);i+=1
        dur=sum(b for _,b in ph)*60/bpm;L=int((dur+.55)*SR);t=np.arange(L)/SR;pit=np.zeros(L);s=0;vib=np.zeros(L);amp=np.zeros(L)
        for k,(nm,b) in enumerate(ph):
            d=b*60/bpm;m=midi(nm)+shift;a=s-(.09 if k else 0);g=1/(1+np.exp(-(t-a-.05)/.028));pit=pit*(1-g)+m*g if k else np.full(L,m-.55)+.55*(1-np.exp(-t/.11));q=np.clip((t-s-.55)/.9,0,1)*(t<s+d);vib=np.maximum(vib,q*np.clip(d-.6,0,1));sw=.72+.28*np.sin(np.clip((t-s)/d,0,1)*np.pi);amp=np.where((t>=s)&(t<s+d),sw,amp);s+=d
        amp=np.where(t>=dur,amp[int(dur*SR)-2],amp);amp=np.convolve(np.pad(amp,(4000,4000),'edge'),np.hanning(8001)/np.hanning(8001).sum(),'valid')[:L];env=np.clip(t/.34,0,1)**1.4*np.clip((dur+.5-t)/.62,0,1)**1.3;wob=np.cumsum(rng.normal(0,1,L//441+2));wob=np.interp(np.arange(L)/441,np.arange(len(wob)),(wob-wob.mean())/(wob.std()+1e-6))*.035;rate=5.1+.25*np.sin(t*.7);pit=pit+wob+.24*vib*np.sin(2*np.pi*np.cumsum(rate)/SR)
        c=int(round(np.median(pit)));smp=steady(c);pos=np.cumsum(2**((pit-c)/12));x=np.interp(pos%len(smp),np.arange(len(smp)),smp);a=int(t0*SR);e=min(n,a+L);out[a:e]+=(x*amp*env)[:e-a]
        # 換氣聲
        br=rng.normal(0,1,int(.42*SR));br=sosfilt(butter(2,[1600,5200],'band',fs=SR,output='sos'),br)*np.hanning(len(br))*.035;b0=max(0,a-int(.36*SR));out[b0:b0+len(br)]+=br;t0+=dur
    return out
def hall(x,sec=3.4,seed=5):
    n=int(sec*SR);r=np.random.default_rng(seed);t=np.arange(n)/SR;L=[]
    for c in range(2):
        w=r.normal(0,1,n);lo=sosfilt(butter(1,900,'low',fs=SR,output='sos'),w);ir=(w*.35*np.exp(-t*5.2)+lo*1.6*np.exp(-t*2.1))*np.clip(t/.03,0,1);ir/=np.sqrt((ir**2).sum());L.append(fftconvolve(x,ir)[:len(x)+n])
    return np.stack(L,1)
A=[('E4',2),('Gb4',1),('A4',3),(None,1),('B4',1.5),('A4',.5),('Gb4',4),(None,1),('E4',1),('Gb4',1),('Db5',3),('B4',1),('A4',3.5),(None,1.2),('A4',1),('B4',1),('E5',3),('Db5',1),('B4',1.5),('A4',1),('Gb4',4.5)]
B=[(None,14),('A4',5),(None,2.2),('Gb4',5),(None,1.4),('A4',4),('E4',5)]
m=line(A,56,0,1);h=line(B,56,-12,2)*.34;n=max(len(m),len(h));d=np.zeros(n);d[:len(m)]+=m;d[:len(h)]+=h
d=sosfilt(butter(2,[170,7200],'band',fs=SR,output='sos'),d);wet=hall(d);y=wet*.62;y[:n]+=d[:,None]*.40;y=y[:int(np.where(np.abs(y).max(1)>2e-3*np.abs(y).max())[0][-1])];f=int(1.2*SR);y[-f:]*=np.linspace(1,0,f)[:,None]**1.5;y/=np.abs(y).max()*1.25
sf.write(W+'/song.wav',y.mean(1) if False else y,SR);os.makedirs(O,exist_ok=True)
subprocess.run(['ffmpeg','-y','-v','error','-i',W+'/song.wav','-af','loudnorm=I=-20:TP=-2:LRA=11','-ar','44100','-ac','1','-c:a','libmp3lame','-b:a','80k',O+'/siren.mp3'],check=True);print(round(len(y)/SR,1),'秒',os.path.getsize(O+'/siren.mp3')//1024,'KB')

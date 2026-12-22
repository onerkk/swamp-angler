"""Rebuild voice takes from the in-game script, offline. See voices/README.md.
Run from the repo root. Only the approved renders are in the game bundle.
"""
from pathlib import Path
import argparse, json, math, os, re, subprocess, time, hashlib
import numpy as np
import soundfile as sf
import sherpa_onnx as sherpa
from opencc import OpenCC
from scipy import signal

cc=OpenCC('t2s')
roles={'girl':(3,1.03),'mermaid':(4,1.08),'narrator':(13,1.13),
       'player':(96,1.10),'king':(101,1.12),'old':(94,1.15)}
def spoken(text):
    # Mandarin readings. Preserve the original Traditional Chinese captions.
    text=cc.convert(text).replace('著','着').replace('妳','你').replace('牠','它')
    for before,after in [('一行字','一航字'),('长的虾','常的虾'),('好长','好常'),('交差','交拆'),('一只','一支'),('这只','这支'),('那只','那支'),('只箱','支箱'),('鲔鱼','伟鱼'),('一竿','一杆'),('手记','手寄'),('欸','诶'),('划回','华回'),('划着','华着'),('划了','华了'),('划船','华船')]:
        text=text.replace(before,after)
    return re.sub('[；、…]+','，',text).strip('，')
def readscript():
    return json.loads(subprocess.check_output(['node','-e',"""process.stdout.write(JSON.stringify([...require('./src/voice-script.js').all,...require('./src/catch-voice.js').lines]))"""]))
def get_engine(folder,n):
    k=sherpa.OfflineTtsKokoroModelConfig(model=str(folder/'model.onnx'),voices=str(folder/'voices.bin'),
        tokens=str(folder/'tokens.txt'),lexicon=str(folder/'lexicon-zh.txt'),data_dir=str(folder/'espeak-ng-data'),lang='zh')
    return sherpa.OfflineTts(sherpa.OfflineTtsConfig(model=sherpa.OfflineTtsModelConfig(kokoro=k,num_threads=n),silence_scale=.35))
def scriptparts(phrase):
    # Keep clauses intact. Avoid exceeding the usable length of a Kokoro input.
    if len(phrase)<=52:return [phrase]
    chunks=[];tail=''
    for part in re.findall('[^，。！？]+[，。！？]?',phrase):
        if len(tail)+len(part)>48 and tail:chunks.append(tail);tail=''
        tail+=part
    return chunks+[tail]
def prepare(data):
    i=data['id'];sid,speed=roles[data['role']];line=spoken(data['text'])
    if i.startswith('fish-'):speed=1.03 if '！' in line else 1.07
    if i.startswith(('ending-','intro-','invite-','letter-','bay-','lantern-','mer-')):
        speed=max(speed,min(1.32,len(line)/data['seconds']*.26))
    if i=='mer-0':speed=.99
    if i=='mer-5':speed=1.02
    key=hashlib.sha1(str((line,sid,speed)).encode()).hexdigest()[:10]
    return sid,speed,line,key
def takes(args):
    engine=get_engine(args.model,args.threads)
    data=readscript()
    for item in data:
        if args.only and not re.search(args.only,item['id']):continue
        sid,speed,line,key=prepare(item)
        wav=args.work/(item['id']+'-'+key+'.wav')
        lock=wav.with_suffix('.lock')
        if wav.exists():continue
        try:lock.touch(exist_ok=False)
        except FileExistsError:continue
        try:
            if wav.exists():continue
            audio=[]
            for sentence in scriptparts(line):
                a=engine.generate(sentence, sid=sid,speed=speed)
                if not len(a.samples):raise ValueError(sentence)
                audio.extend(a.samples)
            tmp=wav.with_suffix('.part.wav')
            sf.write(tmp,audio,engine.sample_rate,subtype='FLOAT')
            tmp.replace(wav)
            print(item['id'],round(len(audio)/engine.sample_rate,2),flush=True)
        finally:lock.unlink(missing_ok=True)
def main():
    p=argparse.ArgumentParser();p.add_argument('command');p.add_argument('--work',type=Path,required=True)
    p.add_argument('--model',type=Path);p.add_argument('--threads',type=int,default=1);p.add_argument('--only')
    args=p.parse_args();args.work.mkdir(exist_ok=True,parents=True)
    if args.command=='takes':takes(args)
    elif args.command=='mix':mix(args)

def compact(x,sr,c):
    # Tighten long synthetic pauses without removing quiet consonants.
    hop=sr//100
    y=np.pad(x,(0,(-len(x))%hop)).reshape(-1,hop)
    live=np.where(np.max(abs(y),axis=1)>max(.0018,abs(x).max()*.006))[0]
    if len(live)<3:raise ValueError('Empty take')
    pos=max(0,live[0]-4);pieces=[]
    for left in np.where(np.diff(live)>c)[0]:
        a,b=live[left],live[left+1]
        pieces.append(y[pos:a+c//2].flatten())
        pos=b-(c-c//2)
    pieces.append(y[pos:live[-1]+7].flatten())
    return np.concatenate(pieces)

def ff(x,filters):
    return np.frombuffer(subprocess.check_output(['ffmpeg','-loglevel','error','-threads','1','-filter_threads','1',
        '-f','f32le','-ar','24000','-ac','1','-i','-','-af',filters,'-f','f32le','-'],input=x.astype('<f4').tobytes()),dtype='<f4').copy()

def inflect(x,sr,exclaim,name):
    # Pitch-synchronous overlap-add leaves consonants and formants in place.
    # A short accent near the opening followed by a second, softer crest.
    from parselmouth import Sound
    from parselmouth.praat import call
    man=call(Sound(np.ascontiguousarray(x,dtype=np.float64),sr),'To Manipulation',.01,72,360)
    pitch=call(man,'Extract pitch tier')
    count=call(pitch,'Get number of points')
    points=[]
    for i in range(count):
        t=call(pitch,'Get time from index',i+1)
        hz=call(pitch,'Get value at index',i+1)
        u=t/(len(x)/sr)
        scale=(1.04+.135*np.exp(-((u-.155)/.12)**2)+.100*np.exp(-((u-.64)/.15)**2)+.025*u if exclaim else .99+.021*np.sin(2*np.pi*u))
        # The first catch and the opening 哇 of a personal best have specific stress marks.
        if name=='fish-record-1':scale=np.interp(t,[0,.06,.16,.24,.315,.4,.92,1.16,1.32,1.51,1.67,1.89,2.1],[.91,1.,1.29,1.47,1.22,1.025,1.02,1.075,1.185,1.2,1.26,1.28,1.13])
        if name=='fish-first-1':scale=np.interp(t,[0,.07,.20,.31,.44,.56,.64,.78,.92,1.15,1.41,1.72],[.99,1.045,1.05,1.24,1.15,1.17,1.34,1.22,1.15,1.1,1.17,1.11])
        points.append((t,hz*scale))
    if len(points)<5:return x
    call(pitch,'Remove points between',0,len(x)/sr+1)
    for t,hz in points:call(pitch,'Add point',t,hz)
    call([pitch,man],'Replace pitch tier')
    return call(man,'Get resynthesis (overlap-add)').values[0].copy()

def render(take,item):
    x,sr=sf.read(take,dtype='float32');assert sr==24000
    who=item['role'];i=item['id'];short=i.startswith('fish-')
    x=compact(x,sr,21 if short else 37)
    # A small local change in pace moves the emphasis to the exclamation,
    # keeping the end soft on release and on quiet lines.
    if short:
        x=inflect(x,sr,'！' in item['text'],i)
        u=np.linspace(0,1,len(x))
        lift=.026 if '！' in item['text'] else .025
        if i.startswith(('fish-release','fish-protected')):lift=-.013
        r=1+lift*(.48+np.sin(np.pi*(u+.16)))+.018*np.sin(3*np.pi*u)
        x=np.interp(np.arange(int(r.sum())),np.cumsum(r),x)
        x=ff(x,'atempo=1.075')
    # Darker low mids for the king, the softer grain of a distant memory for the father.
    if who in ('old','king'):
        x=signal.resample(x,int(len(x)*(1.068 if who=='old' else 1.108)))
    timed=i.startswith(('ending-','intro-','invite-','letter-','bay-','lantern-','mer-','fish-'))
    deadline=item['seconds']-(.16 if timed else 0)
    if timed and len(x)/sr>deadline-.045:
        rate=len(x)/sr/(deadline-.045)
        if rate>1.36:print('Check pace',i,rate,flush=True)
        x=ff(x,'atempo=%.6f'%rate)
    # No high gain in sub-bass. Preserve headroom for water and score.
    x=signal.sosfilt(signal.butter(2,65 if who=='king' else 79,'highpass',fs=sr,output='sos'),x)
    x+=.16*signal.sosfilt(signal.butter(1,[1300,3600],'bandpass',fs=sr,output='sos'),x)
    x[:144]*=np.linspace(0,1,144);x[-300:]*=np.linspace(1,0,300)
    if who in ('king','mermaid','girl','old'):
        decay={'mermaid':.43,'girl':.32,'king':.66,'old':.27}[who]
        wet={'mermaid':.085,'girl':.078,'king':.151,'old':.061}[who]
        t=np.arange(int(sr*decay))/sr
        ir=np.random.default_rng(183).normal(0,1,len(t))*np.exp(-5*t/decay)
        ir[t<.024]=0
        ir=signal.sosfilt(signal.butter(2,[210,5100],'bandpass',fs=sr,output='sos'),ir)
        ir*=wet/np.linalg.norm(ir);ir[0]=1
        if who=='king':ir[int(.091*sr)]+=.088
        x=signal.fftconvolve(x,ir)
        if timed:x=x[:round(deadline*sr)]
        x[-720:]*=np.linspace(1,0,720)
    powers=np.mean(np.pad(x,(0,(-len(x))%1200)).reshape(-1,1200)**2,axis=1)
    active=np.sqrt(np.mean(powers[powers>max(powers)*.003]))
    x=.83*np.tanh((.157 if short else .15)*x/(active*.83))
    return x.astype('<f4')

def mix(args):
    Path('voices').mkdir(exist_ok=True)
    for line in readscript():
        name=line['id']
        if args.only and not re.search(args.only,name):continue
        wav=args.work/(name+'-'+prepare(line)[3]+'.wav')
        if not wav.exists():
            print('missing',name,flush=True);continue
        dest=Path('voices')/(name+'.mp3')
        if dest.exists() and dest.stat().st_mtime>max(wav.stat().st_mtime,Path(__file__).stat().st_mtime):continue
        x=render(wav,line)
        temp=dest.with_suffix('.part.mp3')
        subprocess.run(['ffmpeg','-loglevel','error','-y','-threads','1','-f','f32le','-ar','24000','-ac','1','-i','-',
                        '-c:a','libmp3lame','-b:a','64k','-map_metadata','-1',str(temp)],input=x.tobytes(),check=True)
        temp.replace(dest)
        print(name,round(len(x)/24000,3),flush=True)
if __name__=='__main__':main()

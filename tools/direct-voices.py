"""Run from the game root. See voices/README.md for production and test notes."""
import argparse,hashlib,json,subprocess,sys,re,os,math
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import soundfile as sf
from scipy import signal
from voice_engine import Voice,phrasing,ACT,RATE,ROLES
ROLES.update({'pickup-king':(101,1.), 'pickup-mermaid':(4,1.), 'pickup-narrator':(13,1.)})
HERE=Path(__file__).parent
P=argparse.ArgumentParser()
P.add_argument('action',choices=['record','mix','audit'])
P.add_argument('--model',type=Path)
P.add_argument('--work',type=Path,required=True)
P.add_argument('--only',default='.')
P.add_argument('--jobs',type=int,default=4)
P.add_argument('--force',action='store_true')
args=P.parse_args()
wk=args.work;wk.mkdir(parents=True,exist_ok=True)
items=json.loads(subprocess.check_output(['node','-p','JSON.stringify([...require("./src/voice-script.js").all,...require("./src/catch-voice.js").lines])']))
direct=json.loads((HERE/'story-direction.json').read_text())
if (HERE/'catch-direction.json').exists():direct.update(json.loads((HERE/'catch-direction.json').read_text()))
turns={
 'ending-33':[('sad','是我不好。',.44),('memory','四十年，',.26),('sad','我把整片海都翻了過來……',0)],
 'ending-36':[('stern','人類……',.44),('grateful','謝謝你。',0)],
 'ending-27':[('afraid','燈，',.45),('sad','熄了。',0)],
 'mer-1':[('warm','我叫霜汐。',.22),('curious','你呢？',0)],
 'ending-30':[('warm','幫我跟爸爸說，',.26),('relief','我不怪他。',0)],
 'mer-0':[('wonder','你這盞燈……',.28),('warm','好溫暖。',0)],
}
def phrases(item):
    text=item['text'];name=item['id']
    mood,focus,power=direct[name]
    assert focus in text,(name,focus,text)
    if name in turns:
        assert ''.join(t for m,t,p in turns[name])==text,name
        chunks=turns[name]
    else:
        chunks=[];buf=''
        for part in re.findall('[^。！？；，、…]+[。！？；，、…]*',text):
            buf+=part
            if len(buf)>=38 or buf[-1] in '。！？；' and len(buf)>3:
                pause=.24 if mood in ('memory','grateful','sad','whisper') else .165
                if name.startswith('fish-'):pause=.095
                chunks.append((mood,buf,pause));buf=''
        if buf:chunks.append((mood,buf,0))
        assert ''.join(t for m,t,p in chunks)==text,name
    for k,(emotion,chunk,pause) in enumerate(chunks):
        level=power
        if focus not in chunk and len(chunks)>1:
            level=max(1,power-1)
            if name not in turns and chunk.endswith('？'):emotion='curious'
            elif name not in turns and chunk.endswith('！'):emotion='joy' if mood in ('playful','joy') else 'resolve'
        yield chunk,(emotion,focus,level),pause if k+1<len(chunks) else 0

# On a very short prompt some voices add a syllable after the line. Render
# with enough context for the desired cadence, then retain just that phrase.
# Each window is in the source 24 kHz take before levelling.
pickups={
 'ending-31': [('爸爸……真的是你嗎？',.22,.997,0)],
 'ending-27': [('那盞燈，熄了。',.955,2.28,0)],
 'ending-33': [('是我不好。',.57,1.935,.12),('四十年，我把整片海都翻了過來。',.52,3.97,0)],
 'ending-36': [('人類，謝謝你，替他守住了承諾。',.56,1.93,0)]
}
def recorded_pickup(item):
    role=item['role'];name=item['id']
    parts=[]
    for txt,a,b,gap in pickups[name]:
        cue=direct[name if name in ('ending-31','ending-27') else 'ending-36']
        x=phrasing(eng,dict(item,text=txt,role='pickup-'+role,id=name if name in ('ending-31','ending-27') else 'ending-36',seconds=3.4),txt,cue)
        y=x[round(a*RATE):round(b*RATE)].copy()
        y[:312]*=np.linspace(0,1,312);y[-1250:]*=np.linspace(1,0,1250)
        parts.extend([y,np.zeros(round(gap*RATE),np.float32)])
    return np.concatenate(parts)

def key(item):
    return wk/(item['id']+'-'+hashlib.sha256(repr(list(phrases(item))+pickups.get(item['id'],[])).encode()).hexdigest()[:10]+'.wav')
def trim(x):
    hop=120
    peaks=np.max(np.abs(np.pad(x,(0,-len(x)%hop))).reshape(-1,hop),axis=1)
    parts=np.where(peaks>max(.002,peaks.max()*.009))[0]
    if len(parts)<6:raise ValueError('empty audio')
    x=x[max(0,parts[0]-8)*hop:(parts[-1]+14)*hop].copy()
    x[:144]*=np.linspace(0,1,144);x[-576:]*=np.linspace(1,0,576)
    return x
def record(item):
    dest=key(item)
    if dest.is_file() and not args.force:return
    manual=item['id'] in pickups
    waves=[recorded_pickup(item)] if manual else []
    for chunk,role,rest in ([] if manual else phrases(item)):
        y=trim(phrasing(eng,item,chunk,role))
        waves.extend([y,np.zeros(round(rest*RATE),np.float32)])
    x=np.concatenate(waves)
    temp=dest.with_suffix('.tmp.wav')
    sf.write(temp,x,RATE,subtype='FLOAT');temp.replace(dest)
    print('record',item['id'],len(x)/RATE,flush=True)
def run(fn):
    rows=[l for l in items if re.search(args.only,l['id'])]
    for l in rows:list(phrases(l))
    with ThreadPoolExecutor(args.jobs) as pool:list(pool.map(fn,rows))
if args.action=='record':
    eng=Voice(args.model,wk)
    run(record)

# Short, nonlinguistic studio takes. No source speaker was cloned. Place
# reactions around the words, leave most ordinary lines unadorned.
insert={
 'fish-first-1':('smile',.70,1.08,'lead'),
 'fish-record-1':('delight',.68,1.10,'tail'),
 'fish-record-2':('bright',.61,1.09,'lead'),
 'fish-record-3':('smile',.6,1.0,'tail'),
 'fish-boss-1':('delight',.74,1.12,'lead'),
 'fish-boss-2':('effort',.52,1.03,'lead'),
 'fish-long-1':('phew',.58,.96,'lead'),
 'fish-runs-1':('pant',.42,1.04,'lead'),
 'fish-variant-1':('maleinhale',.41,1.09,'lead'),
 'fish-fresh-2':('hey',.68,1.1,'lead'),
 'fish-fresh-3':('softgrin',.51,1.03,'tail'),
 'fish-king-1':('maleinhale',.55,.95,'lead'),
 'fish-fantasy-1':('surprise',.33,.96,'lead'),
 'fish-fantasy-2':('maleinhale',.55,1.,'lead'),
 'fish-rare-1':('smile',.59,1.04,'tail'),
 'fish-rare-3':('maleinhale',.44,1.03,'lead'),
 'fish-streak-1':('bright',.59,1.,'tail'),
 'fish-catch-1':('hey',.65,1.13,'lead'),
 'fish-catch-6':('smile',.56,1.11,'tail'),
 'fish-metre-1':('surprise',.39,1.,'lead'),
 'fish-tilapia-1':('softgrin',.56,1.08,'lead'),
 'fish-ice-1':('malehale',.53,1.06,'lead'),
 'fish-quest-1':('smile',.6,1.15,'tail'),
 'fish-shark-1':('maleinhale',.44,.96,'lead'),
 'fish-release-2':('hey',.43,.98,'lead'),
 'mer-0':('femalelight',.33,1.05,'lead'),
 'mer-2':('femaleair',.24,.96,'lead'),
 'mer-6':('femaleair',.24,.99,'lead'),
 'ending-23':('femaleair',.22,.98,'lead'),
 'ending-25':('femaleair',.29,1.05,'lead'),
 'ending-28':('femaleair',.35,.93,'lead'),
 'ending-31':('femalelight',.40,.96,'lead'),
 'ending-33':('oldbreath',.39,.93,'lead'),
 'ending-36':('malehale',.25,.84,'lead'),
 'ending-45':('femaleair',.28,1.03,'lead'),
 'lantern-1':('femalelight',.39,1.13,'lead'),
 'lantern-3':('femaleair',.26,1.06,'lead'),
 'invite-1':('femaleair',.24,1,'lead'),
 'letter-old':('oldbreath',.31,1,'lead'),
 'gift-8':('femaleair',.25,.95,'lead')
}
def active_rms(x):
    powers=np.mean(np.pad(x,(0,(-len(x))%1200)).reshape(-1,1200)**2,axis=1)
    return np.sqrt(np.mean(powers[powers>max(powers)*.005]))
def scaled(x,rate):
    if rate==1:return x
    return signal.resample(x,round(len(x)/rate))
def tempo(x,s):
    return np.frombuffer(subprocess.check_output(['ffmpeg','-loglevel','error','-threads','1','-filter_threads','1',
        '-f','f32le','-ar','24000','-ac','1','-i','-','-af',f'atempo={s:.6f}','-f','f32le','-'],
        input=x.astype('<f4').tobytes()),dtype='<f4').copy()
def cheer(x,name):
 from parselmouth.praat import call
 import parselmouth as pm
 sr=24000
 m=call(pm.Sound(x,sr),'To Manipulation',.01,75,430);p=call(m,'Extract pitch tier')
 n=call(p,'Get number of points');wp=[]
 for i in range(n):
  t=call(p,'Get time from index',i+1);hz=call(p,'Get value at index',i+1);u=t/(len(x)/sr)
  g=np.interp(u,[0,.08,.19,.28,.38,.48,.56,.64,.76,.82,.92,1],[1.,1.12,1.,.96,1.14,1.12,1.05,.94,1.17,1.11,1.19,1.25])
  if name=='fish-first-1':
   g=np.interp(t,[0,.06,.16,.26,.33,.44,.58,.71,1.23,1.41,1.54,1.65,1.76,1.95,2.06,2.22,2.38],[1.,1.,.945,1.12,1.17,1.21,1.37,1.42,1.,.96,1.01,1.02,1.18,1.14,1.05,1.24,1.32])
  if name=='fish-record-1':
   g=np.interp(u,[0,.05,.11,.16,.27,.44,.62,.74,.87,.96,1],[.88,.94,1.14,1.32,1.04,1.0,1.08,1.03,1.23,1.30,1.03])
  wp.append((t,min(338,hz*g)))
 if n>5:
  call(p,'Remove points between',0,len(x)/sr+1)
  for t,hz in wp:call(p,'Add point',t,hz)
  call([p,m],'Replace pitch tier')
  x=call(m,'Get resynthesis (overlap-add)').values[0]
 return x

def process(item):
    name=item['id'];role=item['role'];short=name.startswith('fish-')
    x,s=sf.read(key(item));assert s==RATE
    mood,focus,amount=direct[name]
    quiet=mood in ('sad','memory','whisper','grateful','relief')
    # Bright, lightly smiling resonance on the fisher. Distinct vocal sizes
    # for the two fathers, and a much closer, softer sound in private scenes.
    rate={'king':.917,'old':.942,'player':1.02 if mood in ('joy','playful') else 1.0,
          'mermaid':.982,'girl':1.022,'narrator':.988}[role]
    if short and mood in ('joy','playful'):x=cheer(x,name)
    x=scaled(x,rate)
    x=signal.sosfilt(signal.butter(2,66 if role=='king' else 87,'highpass',fs=RATE,output='sos'),x)
    x+=(.22 if short else .11)*signal.sosfilt(signal.butter(1,[1650,3850],'bandpass',fs=RATE,output='sos'),x)
    if quiet:
        x+=.13*signal.sosfilt(signal.butter(2,[160,780],'bandpass',fs=RATE,output='sos'),x)
    u=np.linspace(0,1,len(x))
    if mood in ('sad','whisper','relief','grateful'):x*=1-(.1+.05*amount)*u**2
    if short and mood in ('joy','playful'):
        x=tempo(x,1.055)
    x*= (.158 if short else .136 if quiet else .148)/active_rms(x)
    budget=item['seconds']-.145
    if short:budget=3.25
    if name=='mer-0':budget=3.03
    if name in insert:
        clip,level,speed,position=insert[name]
        add,s=sf.read(HERE/'performance'/(clip+'.wav'))
        assert s==RATE and add.ndim==1
        add=scaled(add,speed);add*=.153*level/active_rms(add)
        if name=='fish-first-1':
            # Laugh in the natural break between seeing the fish and
            # realizing this is the first one. Keep the attack immediate.
            x=np.r_[x[:round(.735*RATE)],add,x[round(1.075*RATE):]]
        elif (len(add)+len(x))/RATE < budget*1.26:
            space=np.zeros(round(RATE*(.075 if not quiet else .105)))
            x=np.r_[add,space,x] if position=='lead' else np.r_[x,space,add]
    factor=len(x)/RATE/(budget-.034)
    if factor>1:x=tempo(x,factor)
    if factor>1.30:print('pace',name,round(factor,3),flush=True)
    if role in ('king','old','mermaid','girl'):
        decay,wet={'king':(.64,.135),'old':(.29,.054),'mermaid':(.4,.078),'girl':(.34,.072)}[role]
        t=np.arange(round(RATE*decay))/RATE
        ir=np.random.default_rng(129).normal(0,1,len(t))*np.exp(-5*t/decay)
        ir[t<.021]=0
        ir=signal.sosfilt(signal.butter(2,[245,4850],'bandpass',fs=RATE,output='sos'),ir)
        ir*=wet/np.linalg.norm(ir);ir[0]=1
        if role=='king':ir[int(.082*RATE)]+=.082
        x=signal.fftconvolve(x,ir)
    x=x[:round(RATE*budget)]
    x[:140]*=np.linspace(0,1,140);x[-600:]*=np.linspace(1,0,600)
    return .795*np.tanh(x/.795)
def mix(item):
    path=key(item)
    if not path.exists():raise FileNotFoundError(path)
    name=item['id'];x=process(item);d=Path('voices')/(name+'.mp3')
    dest=d.with_suffix('.tmp.mp3')
    subprocess.run(['ffmpeg','-loglevel','error','-y','-threads','1','-f','f32le','-ar','24000','-ac','1','-i','-',
        '-c:a','libmp3lame','-b:a','64k','-map_metadata','-1',str(dest)],input=x.astype('<f4').tobytes(),check=True)
    dest.replace(d)
    print('mix',name,round(len(x)/RATE,3),flush=True)
def audit(item):
    y,s=sf.read(Path('voices')/(item['id']+'.mp3'))
    assert y.ndim==1 and np.isfinite(y).all() and .05<np.max(abs(y))<1,item['id']
    assert s==RATE and .25<len(y)/s<=item['seconds']-.08,item['id']
if args.action=='mix':run(mix)
if args.action=='audit':run(audit)

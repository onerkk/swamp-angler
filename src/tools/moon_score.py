"""Original score 潮汐的信. Run with Python 3, NumPy, SciPy and FFmpeg.
    python3 src/tools/moon_score.py [track names]
All instruments and atmospheric sounds are synthesised here except the game's
existing CC0 piano attack, wood creaks, boat splash and footsteps. See music/README.md.
"""
from functools import lru_cache
from pathlib import Path
import math, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, oaconvolve
from scipy.ndimage import uniform_filter1d

ROOT=Path(__file__).resolve().parents[2]
RATE=32000
PI=np.pi
rnd=np.random.default_rng(713)
r=rnd.uniform

def sec(t):
    return round(t*RATE)

def clock(d):
    return np.arange(sec(d),dtype=np.float32)/RATE

def noise(n):
    return rnd.standard_normal(n,dtype=np.float32)

def filt(x,f,kind='lowpass',order=2):
    return sosfilt(butter(order,f,fs=RATE,btype=kind,output='sos'),x,axis=0).astype('f')

def norm(x):
    return x/max(.00001,np.max(abs(x)))

def rms(x):
    return float(np.mean(x*x)**.5)

def db(x):
    return 10**(x/20)

def fade(x):
    return .5-.5*np.cos(PI*np.clip(x,0,1))

def pitch(s):
    if type(s)!=str:return int(s)
    return 12*(int(s[-1])+1)+dict(C=0,D=2,E=4,F=5,G=7,A=9,B=11)[s[0]]+(1 if '#' in s else -1 if 'b' in s else 0)

def hz(m):
    return 440*2**((m-69)/12)

def wobble(t,rate):
    n=int(t[-1]*rate)+3
    return np.interp(t,np.linspace(0,t[-1],n),r(-1,1,n)).astype('f')

@lru_cache(maxsize=100)
def felt(m):
    """Three coupled, slightly mistuned strings with beating and stiff partials.
    Soft attack noise through a soundboard with separate high-mode damping.
    """
    f=hz(m)
    t=clock(7.8)
    low=np.clip((63-m)/32,0,1)
    bright=(m-62)/32
    stiff=.000121*2**(abs((m-59)/17))
    spread=.375*(f/218)**.49
    a=np.zeros_like(t)
    prng=np.random.default_rng(m)
    for j in range(1,min(28,int(13600/f))):
        freq=j*f*math.sqrt((1+stiff*j*j)/(1+stiff))
        main=[1,.35,.24,.19,.065,.083,.067,.034,.016,.024,.015,.013]
        gain=(main[j-1] if j<=len(main) else .013*(12/j)**1.47)
        gain*=j**(.59*low-.12*bright)
        gain*=.98+.126*math.cos(freq*.009)
        gain*=1/(1+(freq/3300)**2)
        if j==1:gain*=1.025-.61*low
        w=PI*2*freq
        # A felt hammer excites the body gently before the soundboard peaks.
        env=np.exp(-t*((.37+.15*j**1.035)*(1+.39*bright)))
        env*=.42/j**.22+(.58+.018*j)*np.exp(-t*(3.6+.34*j))
        env*=1-np.exp(-t*(270+4*j+9*bright))
        phi=prng.uniform(-1.18,1.18)
        strings=np.sin(t*w+phi)
        if low<.85:
            strings+=.48*np.sin(t*(w+2*PI*spread*j)+phi)
        if low<.65:
            strings+=.32*np.sin(t*(w-2*PI*spread*.81*j)+phi)
        a+=gain*env*strings
    a=norm(a)
    h=clock(.32)
    hammer=filt(prng.standard_normal(len(h),dtype=np.float32),[480,6420],'bandpass')
    board=filt(prng.standard_normal(len(h),dtype=np.float32),[123,410],'bandpass')
    strike=norm(hammer)*np.exp(-h*77)*.092+norm(board)*np.exp(-h*37)*.198
    a[:len(h)]+=strike
    a*=1-np.exp(-t*(1100+f*.2))
    # A single isolated Eb strike from the existing CC0 solo supplements
    # the attack. Align the fundamental with our sustained strings before mixing.
    if 49<=m<=84:
        strike=sample('end_piano')[sec(.18):sec(.735)]
        src=norm(filt(strike,201,'highpass'))
        step=f/hz(63)
        m1=np.interp(np.arange(0,len(src),step),np.arange(len(src)),src)
        shift=np.argmax([np.dot(m1[:2048],a[i:i+2048]) for i in range(0,round(RATE/f),2)])*2
        m1*=fade((len(m1)-np.arange(len(m1)))/len(m1)*1.62)
        m1*=fade(np.arange(len(m1))/sec(.008))
        a=np.roll(a,-int(shift))*fade(t/.003)
        a[-220:]=0
        a*=.43+.571*fade(t/(len(m1)/RATE))
        a[:len(m1)]+=.76*m1
    return a

@lru_cache(maxsize=128)
def body(m,kind):
    """Single-cycle bowed or blown source, shaped by stationary body resonances."""
    table=np.arange(8192)/8192*2*PI
    f=hz(m)
    w=np.zeros_like(table)
    for i in range(1,min(72,int(11100/f))):
        v=i*f
        if kind=='air':
            g=[1,.18,.083,.035,.024,.01,.006,.002][min(7,i-1)]/(1+(v/2700)**2)
        else:
            # Formant regions stay at body pitch while strings change.
            def peak(c,q):
                return 1/(1+((v-c)/q)**2)
            timber=.57+.98*peak(286,62)+1.3*peak(470,90)+.84*peak(1095,250)+.35*peak(2470,470)
            g=timber*(.32+.68*abs(math.sin(i*.37)))/i**1.16/(1+(v/3150)**2)
        w+=g*np.sin(table*i+.26*math.sin(i*1.9))
    return (w/rms(w)).astype('f')

def held(m,d,kind,atk):
    f=hz(m)
    tail=.38 if kind=='air' else .64
    t=clock(d+tail)
    ensemble=np.zeros((len(t),2),dtype='f')
    wood=kind=='air'
    count=1 if wood else 5
    for j in range(count):
        cycle=2*PI*t*r(4.46,5.32)
        drift=wobble(t,2.1)
        vib=(.0037 if wood else .0051)*np.sin(cycle+.74*drift)*fade(t/.58)
        detune=0 if wood else (j-2)*.0015
        increment=f*(1+vib+detune+.0016*drift-.004*np.exp(-t*16))
        phase=np.cumsum(increment,dtype=np.float64)/RATE+r(0,1)
        sig=body(m,kind)[(phase*8192).astype(np.int32)&8191]
        sig*=.9+.08*wobble(t,3)+.072*np.sin(cycle+.83)
        driftPan=(j-2)*.18 if not wood else -.18
        ensemble[:,0]+=sig*np.sqrt(1-driftPan)
        ensemble[:,1]+=sig*np.sqrt(1+driftPan)
    ensemble*=.31/(count**.5)
    rosin=filt(noise((len(t),2)),[650,4560],'bandpass')
    ensemble+=rosin*(.048 if wood else .02)
    env=fade(t/min(d*.71,atk))*fade((d+tail-t)/tail)
    env*=.77+.24*np.sin(t*PI/(d+tail))
    return ensemble*env[:,None]

@lru_cache(maxsize=20)
def sample(name):
    raw=subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(ROOT/(name+'.mp3')),'-ac','1','-ar',str(RATE),'-f','f32le','-'])
    return norm(np.frombuffer(raw,dtype='f'))

class Piece:
    def __init__(self,length):
        self.d=length
        self.n=sec(length)
        self.music=np.zeros((self.n,2),dtype='f')
        self.effects=np.zeros_like(self.music)
        self.mix_curve=[(0,1)]
    def add(self,t,x,vol,pan=0,fx=False):
        pos=sec(t)
        if pos<0:x=x[-pos:];pos=0
        n=min(len(x),self.n-pos)
        if n<=0:return
        a=self.effects if fx else self.music
        if x.ndim==1:x=x[:,None]
        a[pos:pos+n]+=x[:n]*np.array([math.sqrt(1-pan),math.sqrt(1+pan)],dtype='f')*vol
    def key(self,t,n,v=.38,d=3.9):
        m=pitch(n)
        a=felt(m)[:sec(d+.46)].copy()
        a*=fade((len(a)/RATE-np.arange(len(a))/RATE)/.52)
        self.add(t+r(-.013,.013),a,v*r(.89,1.09),np.clip((m-61)*.012,-.31,.38))
    def wind(self,t,n,d,v=.25):
        self.add(t,held(pitch(n),d,'air',.22),v,-.12)
    def bow(self,t,n,d,v=.18,atk=1.2):
        m=pitch(n)
        self.add(t,held(m,d,'bow',atk),v,np.clip((56-m)*.019,-.42,.38))
    def chime(self,t,n,v=.09):
        f=hz(pitch(n))
        a=clock(5.9)
        s=np.zeros_like(a)
        for h,g in [(1,1),(2,.52),(2.756,.28),(4.073,.16),(6.72,.036)]:
            s+=g*np.sin(2*PI*f*h*a)*np.exp(-a*h*.88)
        self.add(t,s*fade(a/.009),v,r(-.52,.52))
    def play(self,t,beat,line,v=.34,sound='key'):
        # Pitch@length in beats. Silent '-' leaves room for a line of dialogue.
        for word in line.split():
            note,_,length=word.partition('@')
            d=float(length or 1)*beat
            if note!='-':
                for n in note.split('+'):
                    if sound=='key':self.key(t,n,v,min(5.1,d+1.9))
                    elif sound=='air':self.wind(t,n,d*.94,v)
                    elif sound=='bow':self.bow(t,n,d*.99,v,min(.54,.3*d))
                    elif sound=='chime':self.chime(t,n,v)
            t+=d
    def changes(self,t,bar,line,level=.16,pulse=.12,spread=0,atk=1.2):
        for i,label in enumerate(line.split()):
            if label!='-':
                chord=VOICING[label].split()
                amp=level if not isinstance(level,list) else level[i]
                if amp:
                    for j,n in enumerate(chord):
                        self.bow(t+r(0,.16),n,bar+r(-.17,.03),amp*(1.2 if not j else .8),atk*r(.84,1.15))
                if pulse:
                    mode=(i+spread)%4
                    for j,(at,k) in enumerate(ARPS[mode]):
                        self.key(t+at*bar,pitch(chord[k])+12*(k==0 and j>0),pulse*(1.55 if j==0 else .87),bar*(1.06-at))
            t+=bar
    def field(self,t,d,freq,v,attack=.02,release=.72,pan=0,var=.25):
        tm=clock(d)
        a=filt(noise(len(tm)),freq,'bandpass')
        a*=fade(tm/attack)*fade((d-tm)/release)*(1+var*wobble(tm,4))
        self.add(t,a/max(rms(a),.00001),v,pan,True)
    def hit(self,t,v,f=73,pan=0):
        a=clock(4.1)
        drum=np.sin(2*PI*f*(a+.065*(1-np.exp(-a*22))))*np.exp(-a*2.9)
        drum+=.23*np.sin(2*PI*f*1.493*a)*np.exp(-a*3.6)
        drum+=filt(noise(len(a)),460)*np.exp(-a*4.2)*2
        self.add(t,drum*fade(a/.009),v,pan,True)
        self.field(t,.52,[200,2200],.063*v,.005,.44,pan)
    def recording(self,t,name,v=.2,speed=1,pan=0):
        sig=sample(name)
        a=np.interp(np.arange(0,len(sig),speed),np.arange(len(sig)),sig)
        self.add(t,a,v,pan,True)
    def splash(self,t,v=.25,speed=.87,pan=0):
        self.recording(t,'sfx_splash',v,speed,pan)
    def creak(self,t,v=.16,speed=.83,pan=-.19):
        n='sfx/creak_'+str(rnd.integers(0,3))
        src=sample(n)
        self.add(t,filt(np.interp(np.arange(0,len(src),speed*.63),np.arange(len(src)),src),745),v*.61,pan,True)
    def wash(self,t,d,v):
        for p in (-.76,.76):
            self.field(t,d,[118,960],v*.74,.54,1.5,p,.39)
            self.field(t,d,[620,4720],v*.29,.69,1.72,p,.41)
    def render(self,name,loud):
        t=clock(self.d)
        dry=self.music
        # A first reflection from each wall, then diffuse early/late reverb with
        # faster high-frequency decay. Asymmetry keeps a solid mono centre.
        aux=dry*.96+self.effects*.41
        wet=np.zeros_like(dry)
        for j in range(2):
            u=clock(4.25)
            ir=noise(len(u))*np.exp(-u*2.4)+filt(noise(len(u)),2200)*np.exp(-u*1.75)*1.8
            ir*=fade((u-.023)/.064)
            ir*=.41/np.sqrt(np.sum(ir*ir))
            for step,g in [(.031,.12),(.063,.093),(.083,.071),(.116,.051)]:
                ir[sec(step+r(-.007,.007))]+=g
            wet[:,j]=oaconvolve(aux[:,j]*.68+aux[:,1-j]*.32,ir)[:len(dry)]
        x=filt(dry+wet+self.effects,35,'highpass')
        x*=np.interp(t,*zip(*self.mix_curve))[:,None]
        x*=fade(t/.08)[:,None]*fade((self.d-t)/.88)[:,None]
        # Compress transients softly without levelling out deliberate rests.
        e=uniform_filter1d(np.mean(x*x,axis=1),sec(.21))
        x/=np.power(1+e/.074,.25)[:,None]
        x=np.tanh(x*1.26).astype('f')
        basic=['ffmpeg','-hide_banner','-loglevel','error','-f','f32le','-ar',str(RATE),'-ac','2','-i','pipe:0']
        import json
        report=subprocess.run(basic+['-loglevel','info','-af','loudnorm=print_format=json','-f','null','-'],input=x.tobytes(),stderr=subprocess.PIPE,check=True)
        stats=json.JSONDecoder().raw_decode(report.stderr.decode().split('[Parsed_loudnorm')[-1].split(']',1)[1].strip())[0]
        gain=min(loud-float(stats['input_i']),-2.4-float(stats['input_tp']))
        print(name,round(float(stats['input_i'])+gain,1),'LUFS, peak',round(float(stats['input_tp'])+gain,1),'dBTP',flush=True)
        subprocess.run(basic+['-af',f'volume={gain}dB','-codec:a','libmp3lame','-b:a','112k',
            '-metadata','title=潮汐的信 · '+name,'-metadata','album=月潮','-y',str(ROOT/'music'/(name+'.mp3'))],input=x.tobytes(),check=True)

# Voicings share inner tones to keep the string sections moving by small steps.
VOICING={
 'd':'D2 A2 F3 E4','d7':'D2 A2 F3 C4','d9':'D3 A3 C4 E4','dp':'D2 A2 D3 A3',
 'b':'Bb1 F3 A3 D4','b6':'Bb2 F3 G3 D4','f':'F2 C3 A3 C4','fa':'A2 F3 A3 C4',
 'g':'G2 D3 Bb3 F4','g6':'G2 D3 Bb3 E4','c':'C2 G3 C4 E4','ce':'E2 C3 G3 C4',
 'a':'A1 E3 A3 C#4','as':'A1 E3 G3 D4','am':'A2 E3 G3 C4','e':'E2 Bb2 G3 D4',
 'D':'D2 A2 F#3 D4','D9':'D2 A3 E4 F#4','Db':'F#2 A2 D3 A3','G':'G2 D3 B3 D4',
 'G9':'G2 D3 A3 B3','A':'A2 E3 A3 C#4','h':'B2 F#3 B3 D4','em':'E2 B2 G3 D4'
}
ARPS=[
 [(0,0),(.17,1),(.33,2),(.66,3),(.83,2)],
 [(0,0),(.25,2),(.5,1),(.75,3)],
 [(0,0),(.16,1),(.33,2),(.5,3),(.66,2),(.83,1)],
 [(0,0),(.33,1),(.5,2),(.83,3)]
]

def prologue(s):
    # A handwritten invitation; introduce the A–D–E–F rising cell in piano,
    # leave an open fifth under the final "begin" prompt.
    s.creak(.57,.095)
    s.wash(.03,7.8,.009)
    s.changes(.15,3.65,'d7 b f c g6 as dp',[.047,.064,.086,.104,.074,.064,.045],.135)
    s.play(1.1,.9125,'A4 D5@1.5 E5@.5 F5@2.5 E5@.5 D5 C5@2 A4@.5 C5@.5 G4@2',.32)
    s.play(13.15,.9125,'A4 Bb4@2 A4@.5 G4@.5 E4@2 D4@3',.185,'air')
    s.play(18.57,.9125,'A4 D5@1.5 E5@.5 A5@2 D5',.27)
    s.chime(22.16,'D6',.045)

def title(s):
    # The image can stay on black while assets arrive; let this sound decay.
    s.field(.1,5.7,[100,480],.025,1,3)
    s.hit(.52,.21,73.42)
    s.chime(.82,'A4',.127)
    s.chime(1.77,'D5',.116)
    s.chime(2.74,'E5',.074)
    s.bow(.24,'D2',5.2,.16,2.2)
    s.bow(.54,'A3',4.7,.1,2.6)

def king(s):
    s.wash(0,9.8,.016)
    s.bow(.05,'D2',11,.2,1.7)
    s.bow(.28,'A2',8.6,.12,2.5)
    s.bow(1.2,'E3',6,.115,2.7)
    s.play(1.1,1.11,'A3@1.5 D4@1.5 F4 E4@2',.17,'bow')
    s.chime(8,'A5',.083)
    s.play(8.58,.83,'A4@1.5 D5@1.5 E5 F5@2 - C5 A4',.28)
    s.creak(9.6,.08,.9)
    s.changes(11.6,3,'b g6 as dp',[.09,.12,.17,.14],.094)
    s.play(15.15,.75,'D4@2 F4@1.5 G4@.5 A4@2 - E4 D4@3',.19,'air')
    s.chime(19.15,'A4',.081)
    s.field(19.9,4.2,[130,1500],.016,3,1.1)

def breach(s):
    # Main beam breaks 8.61 seconds into the second shot of this cue.
    s.changes(0,3,'dp b g as',[.15,.18,.2,.22],.12)
    s.play(.32,.75,'A4@1.5 D5@1.5 E5 F5@2 A5@2 G5@1.5 F5@.5 E5@2 D5@2',.177,'bow')
    s.chime(1.67,'D6',.078)
    s.bow(8,'D2',12,.13)
    for i in range(8):
        s.key(7+i*.75,['D3','A3','D4','E4'][i%4],.123,.43)
    s.field(5.5,9.2,[96,761],.043,6.1,3)
    s.wash(9.5,8,.021)
    s.hit(12,.37,73.4)
    s.changes(12.2,2.1,'e as b a',[.15,.21,.235,.31],0,atk=.42)
    for i in range(15):
        n=['D3','A3','D3','F3'][i%4]
        s.bow(12.3+i*.52,n,.27,.105+.009*i,.09)
    for a in [14.43,15.37,16.85,17.76,18.91,19.68]:
        s.creak(a,.19,r(.4,.7),r(-.61,.63))
        s.field(a,.22,[175,2400],.026,.004,.21,r(-.59,.52))
        s.hit(a+.035,.295,r(81,125))
    s.field(18.02,2.55,[132,3400],.038,2.4,.08)
    s.hit(20.61,.81,58.27)
    s.hit(20.694,.52,87.31,.46)
    for _ in range(19):
        a=r(20.65,22.48)
        s.field(a,r(.14,.65),[290,5700],r(.019,.038),.003,.14,r(-.81,.8))
        s.hit(a,r(.034,.135),r(95,225),r(-.76,.7))
    for a,p in [(20.79,.54),(21.13,-.55),(21.74,.01),(22.7,-.33)]:
        s.splash(a,.265,.72,p)
    s.wash(20.66,6.9,.054)
    s.changes(21,4.8,'D9',.21,0)
    s.play(21.42,.69,'D5 E5 A5 D6',.134)
    s.chime(23.6,'D6',.057)

def current(s):
    # First answer, by a solo wooden flute in 6/8.
    s.wash(0,8,.026)
    s.changes(.01,3,'b c d7 fa b c g6 as',[.18,.18,.16,.13,.165,.172,.13,.105],.128)
    s.play(.6,.5,'A4 D5@2 E5 F5@2 G5@3 E5 D5 C5 D5@4 -@2 C5@2 A4@3',.204,'air')
    s.play(9.38,.5,'C5 F5 A5@2 G5@2 F5@3 E5 D5 C5 G4@2 C5@2 E5 G5 F5@2 D5@3 A4 E5@2 D5@2 A4@2',.243)
    for i,n in enumerate(['A5','C6','D6','A6','D6']):
        s.chime(12.66+i*1.4,n,.053)
    s.bow(14.2,'D4',5,.18,1)
    s.field(20.1,4.3,[460,2100],.008,3,1)
    s.changes(24.24,3.65,'d9 b g6 dp',[.087,.108,.091,.057],.071)
    s.chime(25,'A5',.074)
    s.play(25.3,.902,'A4 D5@1.5 E5@.5 F5@2 -@.5 D5@.5 A4@2',.223)
    s.play(32,.924,'G4@2 E4@2 D4@3',.163,'air')
    s.chime(36.5,'D5',.066)

def memory(s):
    s.changes(.24,3.69,'d7 am b f g6 d7 b as',[.071,.075,.099,.071,.084,.071,.058,.078],.079)
    s.play(.65,.92,'A4@1.5 D5@1.5 E5 F5@2 E5@.5 C5@.5 A4@2 - D5 F5@2 E5@.5 D5@.5 C5@2',.217)
    s.play(12.18,.92,'A4@2 G4@2 Bb4@1.5 A4@.5 G4 F4@3',.144,'air')
    s.play(19.08,.92,'D5 C5@2 A4@2 F4@1.5 A4@.5 D5@2 E5@2',.179)
    s.chime(23.67,'A5',.061)
    s.chime(24.36,'D6',.045)
    s.bow(27,'A2',4.1,.07)
    s.changes(31,4.14,'d7 b g6 as',[.05,.097,.126,.145],.063)
    # Child's chimes return in the birthday recollection, then the weather turns.
    s.play(32.35,1.03,'A4 D5 E5@.5 F5@1.5 A5@2 F5 D5',.064,'chime')
    s.play(35.9,.76,'D4 F4@2 D4@1.5 A3@.5 G3@2 G#3@2 A3@3',.161,'bow')
    s.field(41,7.4,[98,685],.025,5.8,1.1)
    s.field(45,3.32,[640,6300],.007,1.4,1)

def storm(s):
    # Rain and the boat recede abruptly after capsize, before the light goes out.
    for pan in [-.72,.72]:
        s.field(.05,25.52,[790,9840],.017,.43,.54,pan,.24)
        s.field(.05,25.3,[165,990],.027,.35,.5,pan,.53)
    s.changes(.38,3.5,'dp b as',[.129,.153,.163],0)
    s.play(2.12,.88,'A4@1.5 D5@2 E5 F5@1.5 E5@2 A4',.156)
    for a in [6.74,14.49,19.43,24.49]:
        s.field(a,3.9,[41,242],.099,.027,3.59,-.09,.79)
        s.field(a-.017,1.88,[235,1640],.042,.014,1.8,.14,.88)
        s.hit(a,.291,r(57,72))
    s.creak(4.07,.107)
    for a in np.arange(11.4,22.25,2*PI/3.5):
        s.creak(a,.143,r(.76,.98))
        s.splash(a+.37,.187,.92,.56)
    s.changes(10.8,2.27,'d7 g6 e as b a',[.158,.16,.167,.194,.22,.232],0,atk=.71)
    for i in range(30):
        s.bow(10.85+i*.45,['D3','A3','D3','F3','A3','D3'][i%6],.24,.099+.003*i,.071)
    s.play(12.13,.91,'A4@2 D5 E5 F5@2 E5@1.5 D5@.5 C#5@2 D5@2 E5',.16,'bow')
    s.field(21.6,3.4,[90,1400],.071,2.64,.79)
    s.hit(24.42,.55,54)
    s.splash(24.41,.46,.74)
    s.splash(24.77,.274,.59,-.44)
    s.creak(24.14,.37,.46)
    s.field(25.4,5.3,[61,260],.048,1.1,3.8)
    s.chime(27.12,'A4',.117)
    s.chime(28.41,'D5',.064)
    s.mix_curve=[(0,.8),(24.5,1),(25.55,.14),(26.7,.78),(30.3,.55),(31.45,0)]

def pardon(s):
    # A deliberately unfinished phrase before the apology.
    s.key(.78,'D3',.165)
    s.key(1.05,'A3',.132)
    s.play(1.65,1.21,'A4 D5@1.5 E5@.5 F5@2 - D5@1.5 C5@.5 A4',.202)
    s.bow(3.74,'Bb2',5.4,.118,2.17)
    s.bow(4.11,'F3',5.78,.112,2.67)
    s.bow(7.05,'G3',4.73,.099,1.32)
    s.bow(9.37,'D4',3.05,.081,1.67)
    s.chime(14.73,'A5',.062)

def reunion(s):
    s.wash(.07,5.08,.011)
    s.changes(.05,4.12,'dp d7 b f g6 as',[.086,.105,.099,.116,.104,.137],.087)
    s.play(1.55,.996,'D3@2 A3@2 D4@3',.173,'bow')
    s.play(5.85,1.03,'A4@1.5 D5@1.5 E5 F5@2 E5 D5 C5@3',.199)
    s.play(12.26,1.035,'A3@2 C4 D4 E4@2 D4@1.5 C4@.5 A3@3',.165,'bow')
    s.play(19.18,.892,'D5 F5 E5@2 A4@3',.203)
    s.chime(23.15,'A5',.065)

def scale(s):
    s.changes(.07,3.12,'D9 G9 h A G Db em D9',[.15,.163,.15,.13,.167,.189,.227,.166],.131)
    for a,n,v in [(1.3,'A5',.076),(1.74,'D6',.088),(2.17,'E6',.053),(2.6,'F#6',.049)]:
        s.chime(a,n,v)
    s.play(2.65,.764,'D5 E5 F#5@1.5 E5@.5 D5@2 A4@3',.202,'air')
    s.play(10.42,.78,'A4@1.5 D5 E5@.5 F#5@2 A5@2 B5@2 A5 G5 F#5@1.5 E5@.5 D5@3',.267)
    s.play(15.37,.77,'D4@2 F#4 A4@2 G4 F#4@3 E4@2 D4@3',.189,'bow')
    s.splash(13.6,.154,.89)
    s.wash(17,9,.016)
    s.splash(22.51,.233,.85,.35)
    s.chime(23,'D6',.071)

def dawn(s):
    s.creak(1.2,.102,.78)
    s.wash(.05,6.54,.012)
    s.changes(.12,3.76,'G Db em A D G9',[.064,.067,.083,.085,.063,.061],.089)
    s.play(2.1,.916,'B4@1.5 A4@.5 D5@2 A4 F#4@3 E4@2 G4 F#4 E4@2',.218)
    s.chime(12.39,'A5',.041)
    s.creak(15.94,.078,1.07)
    s.recording(16.58,'sfx/step_wood_2',.093,.69)
    s.chime(16.64,'D5',.063)
    s.key(18.77,'A4',.198)
    s.key(19.76,'D5',.177)
    s.key(21.21,'E5',.146)

def letter(s):
    s.play(.71,1.13,'F#5@3 E5 D5@2 A4@2 - B4 D5@2 A4@3 - D4@2 E4 F#4@3',.216)
    s.changes(.12,4.56,'D Db G9 em A',[.031,.044,.046,.052,.037],.067)
    # Paper movement and faint pencil scratches, receding with the ink.
    s.field(.14,.84,[480,3450],.0036,.12,.5)
    for _ in range(47):
        s.field(r(1.4,18.2),r(.058,.168),[1400,5700],.00042,.015,.046,r(-.29,.25))

def home(s):
    s.changes(.04,3.42,'D G9 Db em G Db A D9',[.082,.108,.149,.163,.133,.074,.122,.138],.086)
    s.play(.8,.85,'A4 D5@1.5 E5@.5 F#5@2 E5 D5 A4@2 F#4@2',.175,'air')
    s.splash(3.33,.151,1.19)
    s.play(8.95,.858,'A4@2 B4 A4 D5@2 F#5@1.5 E5@.5 D5@3',.221)
    s.play(12.1,.865,'D4 F#4@2 G4@2 B4 A4@3',.162,'bow')
    s.mix_curve=[(0,1),(17.15,1),(18.82,.24),(19.89,.26),(21.91,1)]
    s.key(19.65,'A4',.339)
    s.key(20.52,'D5',.298)
    s.play(21.34,.867,'E5 F#5@1.5 E5@.5 D5@3',.197)
    for i in range(6):
        s.recording(21.69+.581*i,'sfx/step_wood_'+str(i%5),.092-i*.012,.77,-.24)
        s.recording(21.98+.492*i,'sfx/step_wood_'+str((i+2)%5),.075-i*.011,1.18,.24)
    s.chime(24.56,'D6',.074)

def credits(s):
    # The theme in D major, flute and piano in canon, strings taking the last line.
    s.changes(.03,3.2,'D9 Db G9 A h G em D9',[.138,.165,.176,.186,.21,.195,.14,.094],.137)
    s.play(.64,.8,'A4 D5@1.5 E5@.5 F#5@2 E5 D5 B4@2 D5@1.5 E5@.5 A5@3',.302)
    s.play(5.22,.8,'A4@1.5 B4@.5 D5@3 E5 D5 C#5@3',.168,'air')
    s.play(13.22,.8,'F#5@1.5 E5@.5 D5 B4 A4@2.5 G4@.5 F#4 E4@2 F#4 A4@1.5 F#4@.5 D4@3',.209,'bow')
    s.play(15.18,.8,'F#4 A4 B4 D5 F#5@1.5 E5@.5 D5 A4@2 F#4 D4@3',.238)
    s.key(25.05,'D3',.198,4.2)
    s.chime(25.61,'E5',.044)
    s.key(26.17,'D5',.15)

def invitation(s):
    s.changes(0,3.48,'G9 Db em A D9 G9 h A G9 D9',[.093,.132,.17,.203,.141,.095,.106,.098,.112,.084],.093)
    s.play(.66,.842,'A4 D5@1.5 E5@.5 F#5@2 E5 D5 A4@3',.211,'air')
    s.play(7.58,.88,'G4@2 B4@1.5 C#5@.5 D5@3 F#5@2 E5 D5 A4@2',.22)
    s.wash(6.29,7.36,.013)
    s.splash(10.77,.233,.9)
    for j,n in enumerate(['A5','D6','E6','F#6']):
        s.chime(10.94+j*.46,n,.071)
    s.play(17.73,.852,'A4@2 B4 D5 E5@2 D5@3',.174,'bow')
    s.play(24.84,.85,'E5@2 F#5 E5 D5@2 A4 D5@3',.233)
    s.splash(30.4,.113,1.08)
    s.field(30.5,5.2,[68,402],.019,.64,2.3)

CUES=[
 (prologue,26.7,-20),(title,7.2,-21),(king,24.8,-20),(breach,27.9,-16.5),
 (current,40.8,-18),(memory,48.8,-20),(storm,34.4,-16.5),(pardon,17.8,-21),
 (reunion,25.8,-20),(scale,27.8,-17.5),(dawn,23.8,-20),(letter,27.5,-21),
 (home,29.8,-18.5),(credits,30,-17.5),(invitation,35.8,-19)
]
if __name__=='__main__':
    for index,(fn,d,loud) in enumerate(CUES):
        name=fn.__name__
        if len(sys.argv)>1 and name not in sys.argv[1:]:continue
        rnd=np.random.default_rng(8827+index)
        piece=Piece(d)
        fn(piece)
        piece.render(name,loud)

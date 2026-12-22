"""Render a small mono bank with sample-locked guard gaps. See sfx/fish/README.md."""
import subprocess,sys
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt
from moon_score import felt

root=Path(__file__).resolve().parents[2]
out=root/'sfx/fish'
R=32000
def n(t):return round(t*R)
def peak(x):return x/max(.00001,max(abs(x)))
def band(x,lo=75,hi=12400):
    return sosfilt(butter(2,[lo,hi],btype='bandpass',fs=R,output='sos'),x)
def read(p,lim=180):
    with sf.SoundFile(p) as f:
        return resample_poly(f.read(int(f.samplerate*lim),dtype='float32',always_2d=True).mean(axis=1),R,f.samplerate)
def tap(x,t,d,speed=1,lo=75,hi=12300):
    y=band(x[n(t):n(t+d)],lo,hi)
    y=np.interp(np.arange(0,len(y),speed),np.arange(len(y)),y)
    return peak(y)*np.minimum(1,np.minimum(np.arange(len(y))/n(.002),np.arange(len(y))[::-1]/n(.013)))
def wet(t,d,*args):
    x=tap(W,t,d,*args)
    i=max(0,np.argmax(np.abs(x)>.11)-n(.007))
    return x[i:]
W=read(sys.argv[1]); S=read(root/'sfx_splash.mp3'); reel=read(root/'sfx_reel.mp3')
wood=[read(root/f'sfx/step_wood_{i}.mp3') for i in (1,2,3)]
coin=read(root/'sfx/coin_1.mp3')
rng=np.random.default_rng(351)
bank=[]
def add(name,length,*parts):
    # Each cell has 50 ms clear space on both sides, including encoder padding.
    target=n(length-.1)
    y=np.zeros(target)
    for at,x,g in parts:
        a=n(at);m=min(len(x),len(y)-a)
        y[a:a+m]+=g*x[:m]
    y*=np.minimum(1,np.arange(target)[::-1]/n(min(.065,length/5)))
    # Preserve transients while making the quiet trickle behind them audible.
    y=.83*np.tanh(peak(y)*1.37)
    print(name,round(sum(len(a) for a in bank)/R,2),length,round(np.sqrt(np.mean(y*y)),3))
    bank.append(np.pad(y,n(.05)))
# Water surface, displaced by a float or tail, then wet fin contact in hand.
add('dip',.5,(0,wet(4.45,.53,1.38),1),(.022,tap(S,.32,.25,1.2),.34))
add('pop',.4,(0,wet(83.47,.34,1.4),1),(.035,tap(S,.14,.22,1.45),.33))
add('bubble',.5,(0,wet(164.08,.48,1.25),1))
add('drop',.4,(0,wet(84.18,.21,1.1),1))
add('drain',1.4,(0,wet(.77,1.72,1.31),1),(.61,wet(6.72,.78,1.08),.62))
add('run',.8,(0,tap(S,.264,.57,.9),.99),(.025,wet(54.64,.44,1.18),.5))
add('tail',.7,(0,tap(S,.035,.3,1.38,120,8400),.75),(.065,tap(S,.35,.38,1.26),.55),(.13,wet(81.5,.47,.98),.37))
add('breach',1.1,(0,tap(S,.184,.47,.88,100,6900),.69),(.023,wet(1.22,.83,1.12),.81),(.19,tap(S,.36,.58,.73),.6))
add('fall',1.3,(0,tap(S,.006,.83,.88,90,9280),.79),(.025,tap(S,.124,.31,.75),.37),(.21,wet(4.45,.55,.78),.46),
    (.24,tap(S,.29,.52,.82),.67))
add('dive',1.1,(0,tap(S,.123,.50,.92,130,7250),.54),(.12,tap(S,.37,.51,.74),.37),(.018,wet(4.45,.51,.85),.91))
for j,t in enumerate((54.58,55.62,52.28)):
    add('fin'+str(j),.6,(0,wet(t,.37,.9+j*.05),.78),(.006,tap(wood[j],0,.17,.89,90,1020),.42),
        (.10,wet(t+.51,.22,1.32),.24),(.145,tap(wood[(j+1)%3],.003,.13,1.18,110,2100),.22))
# Tackle. Compose a mechanical bail clack, loose spool, clutch and release.
add('bail',.4,(0,tap(wood[1],0,.091,1.37),.71),(.018,tap(coin,.018,.153,.93,670,7850),.86),(.088,tap(wood[2],0,.08,1.81),.35))
add('drag',.5,(0,tap(reel,.96,.25,.72,450,3600),.17),(.011,wet(124.52,.4,1.28),.85))
add('teeth',.3,(0,tap(reel,.38,.055,.8,400,3700),.12),(.003,wet(127.5,.134,1.4),.69))
# Tension pulse through a short, damped length of line.
t=np.arange(n(.38))/R
def ping(start,end):
    v=start*t+.067*(end-start)*(np.exp(-t/.067)-1)
    return sum(np.sin(2*np.pi*k*v)*np.exp(-t*(14+k*3))/k for k in range(1,9))*np.minimum(t/.003,1)
add('pull',.6,(0,ping(139,157),.031),(.006,tap(reel,1.5,.06,.72,350,3500),.14),(.008,tap(wood[2],0,.13,1.26,120,3200),.56))
add('snap',.6,(0,ping(153,282),.058),(0,tap(wood[1],0,.087,1.8,240),.81),(.005,tap(coin,.027,.11,1.5,3300),.31))
# Flexible rod through air. A moving band of noise is multiplied by a smooth
# attack envelope. A short piece of the real reel lends the cast some texture.
t=np.arange(n(.5))/R
z=rng.normal(size=len(t))
air=(peak(band(z,650,7300))*np.exp(-((t-.07)/.044)**2)*.76+
     peak(band(z,155,2090))*np.exp(-((t-.118)/.082)**2))
add('sweep',.6,(0,air,.62),(.012,tap(reel,2,.32,.87,1750),.18))
# D major echoes the finale. No piercing octave jumps, no unison with the
# spoken attack at 190 ms. Short felt piano voicings with a light plucked top.
def note(m):
    t=np.arange(n(1.58))/R
    a=band(felt(m)[:len(t)],110,6100)
    v=2*np.pi*440*(2**((m-69)/12))*t
    pluck=sum(np.sin(v*k*np.sqrt(1+.00005*(k*k-1)))*np.exp(-t*(3.85+2*k))/k for k in range(1,9))
    return peak(a*np.exp(-t*2.45)+.24*pluck*np.minimum(1,t/.007))
for label,strokes in [
    ('bright',[(0,50,.67),(0,69,.59),(.055,74,.78),(.10,78,.48),(.23,76,.29)]),
    ('smile',[(0,54,.72),(0,62,.53),(.048,66,.8),(.093,73,.58),(.132,76,.4)]),
    ('spark',[(0,55,.7),(0,69,.71),(.055,74,.64),(.12,78,.58),(.309,81,.45),(.51,78,.34)]),
    ('great',[(0,50,.71),(0,66,.69),(.052,69,.71),(.103,74,.78),(.286,76,.45),(.44,78,.63),(.512,81,.39)])]:
    add(label,1.7,*[(at,note(m),amp) for at,m,amp in strokes])
out.mkdir(parents=True,exist_ok=True)
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(R),'-ac','1','-i','-',
    '-c:a','libmp3lame','-b:a','96k','-map_metadata','-1',str(out/'reeds.mp3')],
    input=np.concatenate(bank).astype('<f4').tobytes(),check=True)

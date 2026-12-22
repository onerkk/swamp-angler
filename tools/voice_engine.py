"""Offline studio for the v1.1-zh ONNX graph. Nothing runs on the player's device.
Predict durations once, direct phoneme timing, then modulate the per-frame
pitch and energy *before* the neural decoder synthesizes the waveform.
"""
import re
from pathlib import Path
import numpy as np
import onnx
from onnx import helper as H, TensorProto as T
import onnxruntime as rt
from opencc import OpenCC
from pypinyin import Style, lazy_pinyin
from collections import Counter,defaultdict

RATE=24000
# Align Taiwan Traditional captions with the model's phoneme set. Override only
# ambiguous sound readings. Character counts are preserved for emphasis.
pronounce={'一行字':'一航字','好长':'好常','交差':'交拆','鲔':'伟','手记':'手寄',
           '划回':'华回','划着':'华着','划了':'华了','划船':'华船','一竿':'一杆',
           '长的虾':'常的虾','鱼竿':'鱼杆','钓竿':'钓杆','发簪':'髮簪','欸':'诶'}
class Phonemes:
    def __init__(self,d):
        self.cc=OpenCC('t2s')
        self.idx={a:int(b) for a,b in (s.rstrip().rsplit(' ',1) for s in (d/'tokens.txt').read_text().splitlines())}
        self.lex={s.split()[0]:s.split()[1:] for s in (d/'lexicon-zh.txt').read_text().splitlines() if len(s.split())>1 and len(s.split()[0])==1}
        stats=defaultdict(Counter)
        for ch,symbols in self.lex.items():
            if not '一'<=ch<='龥' or symbols[-1] not in ('1','2','3','4','5'):continue
            py=lazy_pinyin(ch,style=Style.NORMAL)[0]
            stats[py][tuple(symbols[:-1])]+=1
        self.pymap={k:list(v.most_common(1)[0][0]) for k,v in stats.items()}
    def encode(self,raw):
        txt=self.cc.convert(raw).replace('著','着').replace('妳','你').replace('牠','它')
        for x,y in pronounce.items():txt=txt.replace(x,y)
        txt=txt.translate(str.maketrans('，。！？、；',',.!?,;'))
        assert len(txt)==len(raw),(raw,txt)
        pinyin=lazy_pinyin(txt,style=Style.TONE3,neutral_tone_with_five=True,tone_sandhi=True,errors=lambda s:list(s))
        assert len(pinyin)==len(txt)
        tokens=[0];ranges=[]
        for i,(ch,py) in enumerate(zip(txt,pinyin)):
            k=len(tokens)
            if ch in '.,!?;…':
                if ch!='…' or i==0 or txt[i-1]!='…':tokens.append(self.idx[ch])
            else:
                syll=self.lex.get(ch,[])
                if py[:-1] in self.pymap and py[-1] in '12345':
                    syll=self.pymap[py[:-1]]+[py[-1]]
                if ch in '哇耶哈欸诶啊嗯喔嗨嘿哦呀':syll=self.lex.get(ch,syll)
                if ch=='耶':syll=['ㄝ','1']
                if ch=='爸' and i>0 and txt[i-1]=='爸':syll=['ㄅ','ㄚ','5']
                if ch=='的':syll=['ㄉ','ㄜ','5']
                if ch=='一' and i>0 and txt[i-1]=='第':syll=['ㄧ','1']
                if ch=='了' and txt[i:i+2]!='了解':syll=['ㄌ','ㄜ','5']
                if not syll or not all(t in self.idx for t in syll):raise ValueError((raw,ch,py,syll))
                tokens.extend(self.idx[t] for t in syll)
            ranges.append((k,len(tokens)))
        tokens.append(0)
        return np.array([tokens],np.int64),ranges

def build(source,work):
    # Intermediates are written only to the external model cache. Keep the
    # original model and upstream names intact. Pin graph edits to this export.
    m=onnx.load(source/'model.onnx')
    g=m.graph
    assert g.output[1].name=='onnx::Shape_3411'
    pos=next(i for i,n in enumerate(g.node) if n.name=='/Round')
    used={inp for n in g.node[:pos] for inp in n.input}
    head=H.make_graph(g.node[:pos],'duration',g.input,
        [H.make_tensor_value_info('/Div_output_0',T.FLOAT,[1,None])],
        [w for w in g.initializer if w.name in used])
    d=H.make_model(head,opset_imports=m.opset_import);d.ir_version=m.ir_version
    onnx.save(d,work/'meter.onnx')
    g.input.append(H.make_tensor_value_info('directed',T.FLOAT,[1,None]))
    g.node[pos].input[0]='directed'
    for key,control,op in [('F0','intonation','Mul'),('N','energy','Add')]:
        j=next(i for i,n in enumerate(g.node) if n.name=='/'+key+'_proj/Conv')
        name=g.node[j].output[0]
        g.node[j].output[0]=name+'_plain'
        g.input.append(H.make_tensor_value_info(control,T.FLOAT,[1,1,None]))
        g.node.insert(j+1,H.make_node(op,[name+'_plain',control],[name],name='performance_'+control))
    onnx.save(m,work/'performance.onnx')

class Voice:
    def __init__(self,source,work):
        self.ph=Phonemes(source)
        self.spk=np.fromfile(source/'voices.bin',np.float32).reshape(103,510,256)
        work.mkdir(exist_ok=True,parents=True)
        if not (work/'performance.onnx').exists():build(source,work)
        opt=rt.SessionOptions()
        opt.intra_op_num_threads=1;opt.inter_op_num_threads=1
        opt.log_severity_level=3;opt.enable_cpu_mem_arena=False;opt.enable_mem_pattern=False
        self.meter,self.vocoder=[rt.InferenceSession(str(work/n),opt,providers=['CPUExecutionProvider']) for n in ('meter.onnx','performance.onnx')]
    def measure(self,txt,sid,speed):
        tokens,marks=self.ph.encode(txt)
        style=self.spk[sid,len(tokens[0])-2].copy()
        feed=dict(tokens=tokens,style=style[None],speed=np.array([speed],np.float32))
        return feed,marks,self.meter.run(None,feed)[0][0]
    def play(self,feed,beats,pitch,energy):
        feed.update(directed=beats.astype(np.float32)[None],intonation=pitch.astype(np.float32)[None,None],energy=energy.astype(np.float32)[None,None])
        return self.vocoder.run(['audio'],feed)[0]

# (pace, breath on entry, pitch relative to base at entry/crest/release/end,
#  focus in semitones, vowel stretch, energy). Curves are secondary contours:
# retain the model's individual Mandarin tones and rhythmic consonants.
ROLES=dict(girl=(3,1.00),mermaid=(4,1.04),narrator=(13,1.09),
           player=(96,1.07),king=(101,1.08),old=(94,1.10))
ACT={
 'calm':     (1.00,.00,[ .1,  .5, -.1, -.9], .65,1.07, .0),
 'warm':     ( .98,.03,[ .0, 1.0,  .6, -.6],1.10,1.13,-.1),
 'memory':   ( .96,.09,[ .5,  .1, -.4,-1.4], .80,1.19,-.3),
 'curious':  (1.03,.01,[ .1, 1.3,  .1, 1.9],1.60,1.15, .2),
 'playful':  (1.05,.00,[1.1, 2.2,  .4, 1.1],1.85,1.22, .3),
 'joy':      (1.06,.00,[1.7, 3.4,  .9, 1.7],2.25,1.20, .4),
 'wonder':   ( .99,.05,[ .2, 2.4,  .9, -.4],1.80,1.30,-.1),
 'sad':      ( .95,.11,[ .2, -.6,-1.1,-2.1],-.55,1.25,-.5),
 'afraid':   (1.06,.08,[1.4, 1.9,  .7,  .1],1.65,1.10,-.1),
 'urgent':   (1.10,.00,[ .7, 1.9, 1.0,-1.0],1.60,1.15, .5),
 'stern':    ( .99,.02,[-.3,  .2,-1.0,-1.6], .85,1.14, .2),
 'angry':    (1.06,.00,[1.1, 1.4, -.3,-1.6],1.65,1.12, .5),
 'relief':   ( .97,.11,[ .9, 1.4,  .3,-1.6],1.00,1.19,-.35),
 'whisper':  ( .97,.07,[-.4, -.1, -.8,-1.5], .75,1.18,-.6),
 'resolve':  (1.01,.02,[-.4, .85,  .0,-1.4],1.35,1.14, .25),
 'grateful': ( .95,.08,[ .3, 1.0,  .0,-1.2], .85,1.23,-.3)
}
def phrasing(eng,item,txt,direct):
    from scipy.interpolate import PchipInterpolator
    from scipy.ndimage import gaussian_filter1d
    mood,focus,amount=direct
    name=item['id'];role=item['role'];fish=name.startswith('fish-')
    pace,air,curve,lift,stretch,volume=ACT[mood]
    impact=(.69,.91,1.08)[amount-1]
    sid,base=ROLES[role]
    rate=base*pace
    if fish:rate=1.07*pace
    if name=='mer-0':rate=.99
    if name=='mer-5':rate=1.03
    if role=='king':rate*=1.045
    if name=='ending-31':rate=.94
    if len(txt)>=14 and txt==item['text']:
        rate=max(rate,min(1.26,len(txt)/item['seconds']*.252))
    feed,marks,old=eng.measure(txt,sid,rate)
    # Interior tokens determine syllables. Preserve learned padding at both
    # edges. Removing the left duration drops starting consonants on this model.
    beats=np.maximum(1,np.round(old)).astype(int)
    delta=0.
    j=txt.find(focus)
    for i,(k,h) in enumerate(marks):
        if h==k:continue
        ch=txt[i];accent=j>=0 and j<=i<j+len(focus)
        if ch in '，。！？；、…':
            if i<len(txt)-1 and ch=='…':beats[k]=max(beats[k],6)
            continue
        a,b=k,h
        if h-k>=3:a+=1
        # Vowels carry emphasis, not stops or sibilants.
        scale=1.+((stretch-1)*impact if accent else 0)
        if fish and ch in '哇耶喔呀欸' and i==0:scale=1.5
        if i+1<len(txt) and txt[i+1] in '，；…' and mood in ('sad','memory','whisper','relief'):scale+=.12
        if i==0 and name in ('ending-27','ending-31','lantern-0'):scale=1.38
        for q in range(a,b):
            if beats[q]>11:continue
            value=beats[q]*scale+delta
            beats[q]=max(1,round(value));delta=value-beats[q]
    edge=np.r_[0,np.cumsum(beats)]*2
    n=edge[-1];frames=np.arange(n)
    # The final vowel often contains a learned tail of silence, excluded from
    # the dramatic arc. Only the padding is trimmed after the decoder.
    start=edge[1];last=marks[len(txt.rstrip('，。！？；、…'))-1][1]
    end=min(edge[last],edge[last-1]+14)
    u=np.clip((frames-start)/max(end-start,2),0,1)
    pitch=PchipInterpolator([0,.24,.64,1],curve)(u)*impact
    strength=np.zeros(n)+volume*impact
    # Every clause gets a fresh impulse and a different taper. Longer pages
    # have local, punctuated expression instead of one long pitch trajectory.
    for ci,m in enumerate(re.finditer('[^，。！？；、…]+[，。！？；、…]*',txt)):
        a=m.start();b=a+len(m.group().rstrip('，。！？；、…'))
        p=edge[marks[a][0]];q=min(edge[marks[b-1][1]],edge[marks[b-1][1]-1]+14)
        active=(frames>=p)&(frames<q)
        r=np.clip((frames-p)/max(1,q-p),0,1)
        arc=np.sin(r*np.pi)
        if ci or len(m.group())>=7:
            pitch+=active*(.85*arc-.45*r+(.45 if ci%2 else -.22))*impact
        if '？' in m.group() and mood!='curious':pitch+=active*(r**3)*1.65
        if '！' in m.group() and mood in ('joy','playful'):pitch+=active*(.7+1.2*np.sin(r*np.pi*1.52))
        if fish and txt[a] in '哇欸咦耶嘿' and b-a<=2:
            pitch+=active*np.interp(r,[0,.30,.58,1],[-1.,1.8,2.6,-1.5])
        if b-a>2:strength+=active*(.27*arc-.29*r)
    if j>=0:
        a=edge[marks[j][0]];b=marks[j+len(focus)-1][1];b=min(edge[b],edge[b-1]+13)
        peak=np.exp(-.5*((frames-(a*.51+b*.49))/max(6,(b-a)*.42))**2)
        pitch+=lift*peak*impact
        strength+=peak*(.48 if mood not in ('sad','whisper') else .12)
    seconds=frames/80
    # Shaky breath on an admission or a frightened call, relaxing at the end.
    if mood in ('afraid','sad','relief','grateful'):
        pitch+=impact*np.sin(2*np.pi*(4.46+.24*amount)*seconds)*(.21+.11*amount)*u
    if name=='ending-31':
        pitch=np.interp(u,[0,.12,.43,.54,.76,1],[1,1.9,.8,-.15,.7,-2.45])+.39*np.sin(29*seconds)
        strength-=u*.65
    if name=='ending-36':pitch-=u*.7
    # Preserve room for the model's pitch accents. Avoid hard steps at the
    # boundaries and keep base energy out of the silent padding.
    pitch=gaussian_filter1d(pitch,1.65)
    strength=gaussian_filter1d(strength,1.5)*np.clip((frames-start+4)/5,0,1)*np.clip((end-frames+6)/8,0,1)
    scale=2.**(np.clip(pitch,-3.3,6.6 if fish else 4.9)/12.)
    return eng.play(feed,beats,scale,strength)

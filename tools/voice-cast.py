#!/usr/bin/env python3
"""全角色語音重錄（cast5）。

聲線由 Qwen3-TTS 的 VoiceDesign 依文字描述設計（年齡、性別、個性），沒有模仿任何真人；
選定的一段當參考，再用 Base 模型逐句錄，同一個角色從頭到尾是同一個聲音。

  python tools/voice-cast.py record --work ../tts        # 錄原始 WAV（可中斷，會接著錄）
  python tools/voice-cast.py mix    --work ../tts        # 修頭尾、對時間、調音量 → voices/*.mp3
  python tools/voice-cast.py audit  --work ../tts        # 量每一句的長度、語速、音高

work 目錄：m/ 三個模型檔、qwentts.cpp/build/、cast/<角色>.{spk,rvq,txt}。模型和原始錄音都留在專案外。
"""
import argparse,base64,json,os,pathlib,re,subprocess,sys,time,urllib.request,zlib
import numpy as np,soundfile as sf
ROOT=pathlib.Path(__file__).resolve().parent.parent
SR=24000
# 這些場面有鏡頭或畫面的時間上限，超過會被播放器略過；其他的讓演員自然唸完
LIMIT={'intro':None,'invite':None,'ending':None,'letter':None,'mer':3.7,'lantern':3.36,'bay':4.8}
# 釣到魚當下脫口而出的句子用同一個人的興奮語氣，平靜的用平常語氣
CALM=re.compile(r'^fish-(release|item|small|calm|rain|night|quiet)')

def lines():
    js='''const S=require("./src/voice-script.js").all,C=require("./src/catch-voice.js").lines,V=require("./src/village-lines.js").all;
    console.log(JSON.stringify([...C.map(x=>({...x,kind:"fish"})),...V.map(x=>({...x,kind:"talk"})),...S.map(x=>({...x,kind:"story"}))]))'''
    from opencc import OpenCC
    cc=OpenCC('tw2sp');out=[]
    for r in json.loads(subprocess.run(['node','-e',js],cwd=ROOT,capture_output=True,text=True,check=True).stdout):
        g=r['id'].split('-')[0];lim=0
        if r['kind']=='fish':lim=3.5 if 'release' in r['id'] else 3.95
        elif g in LIMIT:lim=LIMIT[g] or r['seconds']
        role=r['role'].replace('v-','')
        if role=='player' and r['kind']=='fish' and not CALM.match(r['id']):role='player_x'
        # 讀音：換成不會唸錯的寫法，只影響合成，不影響字幕
        t=cc.convert(re.sub(r'<br\s*/?>|\n','',r['text']))
        t=re.sub(r'……+','……',t).strip('…').strip()
        for a,b in SAY.items():t=t.replace(a,b)
        if t[-1] not in '。！？…':t+='。'
        out.append(dict(id=r['id'],role=role,text=t,limit=lim,kind=r['kind']))
    return out
SAY={'牠':'它','妳':'你','擡':'抬'}
def count(t):return len(re.findall(r'[\u4e00-\u9fff]',t))+2*len(re.findall(r'\d+',t))

def edges(x):
    """頭尾靜音的位置（取樣點），回傳有聲音的範圍和逐格能量"""
    hop=240;e=np.sqrt(np.convolve(x*x,np.ones(960)/960,'same'))[::hop];pk=np.percentile(e,97)+1e-6
    on=np.where(e>max(.004,pk*.045))[0]
    return (0,0,e,on) if not len(on) else (max(0,on[0]*hop-960),min(len(x),on[-1]*hop+2400),e,on)
def tighten(x,longest):
    """句子中間的停頓：太長的收到 longest 秒，保留呼吸"""
    a,b,e,on=edges(x);x=x[a:b];keep=[];hop=240;th=max(.004,(np.percentile(e,97))*.045);q=(e[a//hop:b//hop]<=th);i=0;cut=0
    out=[];last=0
    while i<len(q):
        if q[i]:
            j=i
            while j<len(q) and q[j]:j+=1
            n=(j-i)*hop;m=int(longest*SR)
            if n>m and i>0 and j<len(q):
                h=m//2;p,r=i*hop+h,j*hop-(m-h);out.append(x[last:p]);last=r;cut+=r-p
            i=j
        else:i+=1
    out.append(x[last:]);y=out[0]
    for s in out[1:]:
        f=min(240,len(y),len(s));w=np.linspace(0,1,f);y=np.concatenate([y[:-f],y[-f:]*(1-w)+s[:f]*w,s[f:]])
    return y,cut/SR
def measure(x,text):
    import parselmouth
    a,b,e,on=edges(x);
    if b-a<SR*.2:return None
    v=x[a:b].astype(float);s=parselmouth.Sound(v,SR);f=s.to_pitch_ac(pitch_floor=60,pitch_ceiling=600).selected_array['frequency'];f=f[f>0]
    y,_=tighten(x,.35);return dict(dur=(b-a)/SR,tight=len(y)/SR,cps=count(text)/(len(y)/SR),f0=float(np.median(f)) if len(f) else 0,peak=float(np.abs(x).max()),voiced=len(f)*.01/max(.1,(b-a)/SR))

def post(url,body):
    r=urllib.request.Request(url,json.dumps(body).encode(),{'Content-Type':'application/json'});return urllib.request.urlopen(r,timeout=900).read()
class Server:
    URL='http://127.0.0.1:8091'
    def __init__(s,work):s.w=work;s.p=None
    def up(s):
        if s.p and s.p.poll() is None:return
        q=s.w/'qwentts.cpp/build/tts-server'
        s.p=subprocess.Popen([str(q),'--model',str(s.w/'m/qwen-talker-1.7b-base-Q8_0.gguf'),'--codec',str(s.w/'m/qwen-tokenizer-12hz-BF16.gguf'),'--port','8091','--lang','Chinese'],stdout=open(s.w/'server.log','a'),stderr=subprocess.STDOUT,env=dict(os.environ,QWEN_THREADS='2',OMP_NUM_THREADS='2',QWEN_REF_CTX='14'))
        for _ in range(240):
            try:urllib.request.urlopen(s.URL+'/v1/models',timeout=2).read();break
            except Exception:time.sleep(.5)
        for spk in sorted((s.w/'cast').glob('*.spk')):
            b=lambda e:base64.b64encode(spk.with_suffix(e).read_bytes()).decode()
            post(s.URL+'/v1/audio/voices',dict(name=spk.stem,ref_text=spk.with_suffix('.txt').read_text(encoding='utf-8').strip(),spk_b64=b('.spk'),rvq_b64=b('.rvq')))
    def down(s):
        if s.p and s.p.poll() is None:s.p.terminate();s.p.wait()
        s.p=None
    def say(s,voice,text,seed,temp):
        s.up();return post(s.URL+'/v1/audio/speech',dict(input=text,voice=voice,language='Chinese',response_format='wav',seed=seed,temperature=temp,max_new_tokens=int(count(text)*7+50)))
MALE={'old','king','player','player_x','hai','fu'};FEMALE={'narrator','mermaid','mei','man','girl'}
def score(m,row,base):
    """越小越好；None＝沒有聲音。語速、音高偏離角色太多、塞不進鏡頭都扣分"""
    if not m:return 99
    c=0;n=count(row['text']);fast=7.2 if row['role'] in('chao','mei','player_x') else 6.6;slow=2.3 if n>4 else 1.1
    if m['cps']>fast:c+=(m['cps']-fast)*2
    if m['cps']<slow:c+=(slow-m['cps'])*4
    if base:c+=max(0,abs(np.log2(max(m['f0'],50)/base))-.32)*6
    if row['limit']:c+=max(0,m['tight']/row['limit']-1.0)*12
    if row['role'] in MALE and m['f0']>150:c+=6      # 男聲唱成女聲就是錯，不是「差一點」（福伯第一版就是這樣漏掉的）
    if row['role'] in FEMALE and m['f0']<160:c+=6
    if row['role']=='chao' and not 120<m['f0']<235:c+=4   # 十四歲、正在變聲的男生：再高就像小女孩
    if m['voiced']<.3:c+=1
    if m['dur']-m['tight']>2.5:c+=.6
    return c
def record(a):
    raw=a.work/'raw';raw.mkdir(exist_ok=True);log=a.work/'takes.json';T=json.loads(log.read_text()) if log.exists() else {};sv=Server(a.work)
    ref=json.loads((a.work/'cast/f0.json').read_text())
    L=[r for r in lines() if not a.only or re.search(a.only,r['id'])];t0=time.time()
    for i,r in enumerate(L):
        key='%s|%s'%(r['role'],r['text']);old=T.get(r['id'])
        if old and old['key']==key and (raw/(r['id']+'.wav')).exists() and not a.force:continue
        best=None
        for k in range(a.tries):
            while os.path.exists('/tmp/hold'):sv.down();time.sleep(1)
            seed=(zlib.crc32(r['id'].encode())+k*7919)%99991;tmp=raw/'t.wav'
            try:tmp.write_bytes(sv.say(r['role'],r['text'],seed,.8 if k else .85))
            except Exception as e:print('重來',r['id'],repr(e)[:90],flush=True);sv.down();continue
            x,_=sf.read(tmp);m=measure(x,r['text']);c=score(m,r,ref.get(r['role']))
            if best is None or c<best[0]:best=(c,seed,m);tmp.replace(raw/(r['id']+'.wav'))
            if c<.25:break
        if best:
            T[r['id']]=dict(key=key,seed=best[1],score=round(best[0],2),limit=r['limit'],**{k:round(float(v),2) for k,v in (best[2] or {}).items()});log.write_text(json.dumps(T,ensure_ascii=False,indent=0))
            print('%d/%d %s %.0f分 %s'%(i+1,len(L),r['id'],(time.time()-t0)/60,T[r['id']]),flush=True)
    sv.down();print('RECORDED',flush=True)

# 每個人在哪裡說話：旁白和回想貼近麥克風；村民、釣客在戶外，幾乎沒有殘響；人魚在水面上有一點空間；海王很寬
SPACE={'mermaid':(.16,.55),'girl':(.13,.5),'king':(.24,.9),'old':(.05,.3),'narrator':(.035,.25)}
TONE={'king':'bass=g=3:f=130','old':'highshelf=g=-1.5:f=6500','narrator':'bass=g=1:f=160'}
def room(x,wet,rt):
    n=int(rt*SR);g=np.random.default_rng(7);ir=g.standard_normal(n)*np.exp(-6.9*np.arange(n)/n);ir[:int(.012*SR)]=0
    ir=np.convolve(ir,np.ones(6)/6,'same');ir/=np.sqrt((ir**2).sum());from scipy.signal import fftconvolve
    return np.concatenate([x,np.zeros(int(n*.5))])+wet*fftconvolve(x,ir)[:len(x)+int(n*.5)]
def loud(p):
    r=subprocess.run(['ffmpeg','-hide_banner','-i',str(p),'-af','apad=whole_dur=3.2,ebur128','-f','null','-'],capture_output=True,text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS',r)[-1])
def mix(a):
    out=ROOT/'voices';tmp=a.work/'mix';tmp.mkdir(exist_ok=True);bad=[]
    for r in lines():
        if a.only and not re.search(a.only,r['id']):continue
        p=a.work/'raw'/(r['id']+'.wav')
        if not p.exists():bad.append(r['id']);continue
        x,_=sf.read(p);lim=r['limit'];gap=.95;y,_=tighten(x,gap);tail=0
        while lim and len(y)/SR>lim-.02 and gap>.2:gap-=.1;y,_=tighten(x,gap)
        wet=SPACE.get(r['role'])
        if wet:
            z=room(y,*wet);y=z[:max(len(y),int((lim-.08)*SR))] if lim and len(z)/SR>lim-.08 else z
        f=min(len(y),int(.012*SR));y[:f]*=np.linspace(0,1,f);f=min(len(y),int(.06*SR));y[-f:]*=np.linspace(1,0,f)
        w=tmp/(r['id']+'.wav');sf.write(w,y,SR);rate=1.0
        if lim and len(y)/SR>lim-.07:rate=len(y)/SR/(lim-.07)   # 播放器超過鏡頭時間就整句不播，要留一點餘裕
        fx=['highpass=f=65'];fx+=[TONE[r['role']]] if r['role'] in TONE else []
        fx+=['acompressor=threshold=-24dB:ratio=2.2:attack=8:release=140:makeup=1'];fx+=['atempo=%.4f'%rate] if rate>1 else []
        w2=tmp/(r['id']+'.2.wav');subprocess.run(['ffmpeg','-y','-v','error','-i',w,'-af',','.join(fx),'-ar',str(SR),w2],check=True)
        gain=(-18.6 if r['kind']=='fish' else -19.6)-loud(w2)
        subprocess.run(['ffmpeg','-y','-v','error','-i',w2,'-af','volume=%.2fdB,alimiter=limit=0.89:level=0'%gain,'-ar',str(SR),'-ac','1','-c:a','libmp3lame','-b:a','64k','-id3v2_version','3','-metadata','title='+r['id'],out/(r['id']+'.mp3')],check=True)
        if rate>1.12:bad.append('%s×%.2f'%(r['id'],rate))
        w.unlink();w2.unlink()
    print('MIXED；要重錄：',' '.join(bad) or '無')
def audit(a):
    T=json.loads((a.work/'takes.json').read_text());L=lines();by={}
    for r in L:
        t=T.get(r['id'])
        if t:by.setdefault(r['role'],[]).append(t)
        else:print('缺',r['id'])
    for k,v in by.items():print('%-9s %3d 句 音高中位 %3.0f（%3.0f–%3.0f） 字/秒 %.1f 分數>0.25：%d'%(k,len(v),np.median([t['f0'] for t in v]),min(t['f0'] for t in v),max(t['f0'] for t in v),np.median([t['cps'] for t in v]),sum(t['score']>.25 for t in v)))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('do',choices=['record','mix','audit','list']);p.add_argument('--work',type=pathlib.Path,required=True);p.add_argument('--only');p.add_argument('--force',action='store_true');p.add_argument('--tries',type=int,default=3);a=p.parse_args();a.work=a.work.resolve()
    if a.do=='list':
        for r in lines():print(r['id'],r['role'],r['limit'],r['text'])
    else:globals()[a.do](a)

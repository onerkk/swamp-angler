"""量卡頓（PHONE=1 模擬手機的著色器編譯時間：每支 70 毫秒、兩條一起編；GAME=資料夾 可以量舊版本來比）
量卡頓：不畫像素（軟體算圖太慢會蓋掉一切），其餘照跑。記錄每一格間隔、長停頓、時間花在哪一類 GL 呼叫。"""
import json,sys,threading,importlib.util,os,time
from functools import partial
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from pathlib import Path
HERE=Path(__file__).resolve()
ROOT=os.environ.get('GAME',str(HERE.parents[2]))
spec=importlib.util.spec_from_file_location('phone',str(HERE.parents[2]/'tests/check-phone-gpu.py'));phone=importlib.util.module_from_spec(spec);spec.loader.exec_module(phone)
INIT=r"""(()=>{const P=WebGL2RenderingContext.prototype;for(const k of['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','blitFramebuffer'])P[k]=function(){};
const T=window.__T={cat:{},n:{},f:[],ev:[],lt:[]};const C={getProgramInfoLog:'等編譯',getShaderInfoLog:'等編譯',getProgramParameter:'等編譯',getActiveUniform:'等編譯',getUniformLocation:'等編譯',getActiveAttrib:'等編譯',getAttribLocation:'等編譯',compileShader:'送編譯',linkProgram:'送編譯',texImage2D:'貼圖',texSubImage2D:'貼圖',compressedTexImage2D:'貼圖',generateMipmap:'貼圖',bufferData:'幾何',readPixels:'讀回'};
for(const k in C){const o=P[k];if(!o)continue;P[k]=function(...a){const t=performance.now(),r=o.apply(this,a);const d=performance.now()-t,c=C[k];T.cat[c]=(T.cat[c]||0)+d;T.n[k]=(T.n[k]||0)+1;T.fn=T.fn||{};const kk=k+(k==='getProgramParameter'?':'+a[1]:'');T.fn[kk]=(T.fn[kk]||0)+d;return r;};}
let last=performance.now();let pc={};const sizes=[];{const o=P.texImage2D;P.texImage2D=function(...a){const im=a.length===6?a[5]:null,w=im?im.width:a[3],h=im?im.height:a[4];const t=performance.now(),r=o.apply(this,a);sizes.push([w+'x'+h,Math.round(performance.now()-t)]);return r;};}const loop=n=>{const t=performance.now();if(t-last>90){const d={};for(const k in T.cat){const v=Math.round(T.cat[k]-(pc[k]||0));if(v>3)d[k]=v;}(T.bad=T.bad||[]).push([Math.round(t),Math.round(t-last),d,sizes.filter(q=>q[1]>5).map(q=>q.join(':')).slice(0,8).join(' ')]);}sizes.length=0;pc={...T.cat};T.f.push([Math.round(t),Math.round(t-last)]);last=t;requestAnimationFrame(loop);};requestAnimationFrame(loop);
try{new PerformanceObserver(l=>{for(const e of l.getEntries())T.lt.push([Math.round(e.startTime),Math.round(e.duration)]);}).observe({type:'longtask',buffered:true});}catch(e){}
window.__mark=n=>{const s={};for(const k in T.cat)s[k]=Math.round(T.cat[k]);T.ev.push([n,Math.round(performance.now()),s,T.n.linkProgram||0,T.n.texImage2D||0]);};})()"""
PHONE=r'''(()=>{const P=WebGL2RenderingContext.prototype,L=P.linkProgram,G=P.getProgramParameter,I=P.getProgramInfoLog,X=P.getExtension,S=P.getSupportedExtensions,done=new WeakMap();let free=[0,0];const COST=70;
P.linkProgram=function(p){L.call(this,p);const t=performance.now(),k=free[0]<=free[1]?0:1,s=Math.max(t,free[k]);free[k]=s+COST;done.set(p,free[k]);};
const wait=p=>{const e=done.get(p);if(e)while(performance.now()<e);};
P.getProgramInfoLog=function(p){wait(p);return I.call(this,p);};P.getProgramParameter=function(p,k){if(k===0x91B1)return performance.now()>=(done.get(p)||0);wait(p);return G.call(this,p,k);};
P.getExtension=function(n){return n==='KHR_parallel_shader_compile'?{COMPLETION_STATUS_KHR:0x91B1}:X.call(this,n);};P.getSupportedExtensions=function(){return S.call(this).concat('KHR_parallel_shader_compile');};})();'''
def run(rate=1,save=None,steps=('boot','start','wood','cast','atoll','dock')):
    srv=ThreadingHTTPServer(('127.0.0.1',0),partial(phone.H,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--ignore-gpu-blocklist','--disable-dev-shm-usage']);c=b.new_context(viewport=dict(width=412,height=892),device_scale_factor=2.6,has_touch=True,is_mobile=True);p=c.new_page();p.set_default_timeout(240000)
        er=[];p.on('pageerror',lambda e:er.append(str(e)[:300]));p.on('console',lambda m:er.append('C '+m.text[:300]) if m.type=='error' and 'ERR_FAILED' not in m.text else None);p.route('**/*',lambda r:r.continue_() if '127.0.0.1' in r.request.url else r.abort())
        p.add_init_script((PHONE if os.environ.get('PHONE') else '')+INIT);sv=dict(phone.SAVE,spot=0);sv.update(save or {})
        p.add_init_script("if(!localStorage.getItem('swampAngler.v1'))localStorage.setItem('swampAngler.v1',%s)"%json.dumps(json.dumps(sv)))
        if rate>1:c.new_cdp_session(p).send('Emulation.setCPUThrottlingRate',dict(rate=rate))
        t0=time.time();p.goto('http://127.0.0.1:%d/index.html'%srv.server_port,wait_until='domcontentloaded');p.wait_for_function('!!window.__GAME_READY');p.evaluate("__mark('ready')")
        p.evaluate("document.getElementById('startBtn').click()")
        dark="!document.getElementById('fade').classList.contains('on')&&document.getElementById('intro').classList.contains('hidden')"
        p.wait_for_function(dark);p.evaluate("__mark('進場')");p.wait_for_timeout(9000)
        clr="document.querySelectorAll('[id$=Box]').forEach(e=>e.classList.add('hidden'));document.querySelector('[data-k=ok]')?.click();"
        for s in steps[2:]:
            p.evaluate(clr)
            if s=='cast':
                p.evaluate("__mark('拋竿')");p.evaluate("(()=>{const b=document.getElementById('actBtn'),q=t=>new PointerEvent(t,{pointerId:1,bubbles:true,clientX:200,clientY:600});b.dispatchEvent(q('pointerdown'));setTimeout(()=>{b.dispatchEvent(q('pointerup'));window.dispatchEvent(q('pointerup'));},900);})()");p.wait_for_timeout(9000);print('state',p.evaluate('__G.state'),p.evaluate("[__SAVE.uw]"));p.evaluate("__G.state!=='idle'&&document.getElementById('actBtn').click()");p.wait_for_timeout(2500);continue
            i=p.evaluate("i=>SPOTS.findIndex(s=>s.id===i)",s);p.evaluate("i=>{if(__G.state!=='idle')__G.state='idle';__mark('出發');__goSpot(i);}",i);p.wait_for_timeout(700)
            p.wait_for_function("!document.getElementById('fade').classList.contains('on')&&__G.state==='idle'");p.evaluate("s=>__mark('到達 '+s)",s);p.wait_for_timeout(8000)
        p.evaluate("__mark('結束')");T=p.evaluate('__T');b.close()
    srv.shutdown();ev=T['ev'];prev=[None,0,{},0,0]
    for a in ev:
        fr=[d for t,d in T['f'] if prev[1]<t<=a[1]];lt=[d for t,d in T['lt'] if prev[1]<t<=a[1]]
        print('%-12s 用時 %6.1fs │ 停頓>90ms %3d 次 最長 %5d │ >50ms %3d │ 長任務合計 %6d │ 著色器 +%3d 貼圖呼叫 +%4d │ %s'%(a[0],(a[1]-prev[1])/1000,sum(d>90 for d in fr),max(fr or [0]),sum(d>50 for d in fr),sum(lt),a[3]-prev[3],a[4]-prev[4],{k:v-prev[2].get(k,0) for k,v in a[2].items() if v-prev[2].get(k,0)>5}));prev=a
    print('長停頓明細');[print('  ',x) for x in T.get('bad',[]) if x[0]>ev[1][1]][:0];[print('  ',x) for x in [q for q in T.get('bad',[]) if q[0]>ev[1][1]][:60]];print('各呼叫',{k:round(v) for k,v in sorted(T['fn'].items(),key=lambda q:-q[1])[:9]});print('錯誤',er[:6]);return T
if __name__=='__main__':
    T=run(float(sys.argv[1]) if len(sys.argv)>1 else 1);json.dump(T,open('/tmp/stall.json','w'))

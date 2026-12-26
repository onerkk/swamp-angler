"""手機顯示晶片極限檢查：貼圖每支著色器最多 16 張、內插向量最多 15 組。

電腦的測試環境上限是 32 張，超過 16 張也畫得出來，手機卻整片不見（2026-12-24 湖面全黑就是這樣）。
這裡把極限降到和手機一樣，走遍所有釣點，任何一支著色器超過就失敗。CHROMIUM_PATH 可指定瀏覽器。
"""
import json,os,threading
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
CH=["c1","c2","c3","c4","ice","c5","c6","c7"]
SAVE=dict(lv=64,total=592,coins=311767,spot=1,sound=False,hour=11,wxMode="clear",wxCur="clear",kayak=1,yacht=1,mer=dict(n=1),intro=1,gfx="high",lookTip=1,story=dict(ending=1,done=CH,seen=CH+["lantern","e1","s0"],read=CH,backfill=1,intro=1))
LIMIT=r"""(()=>{const C=WebGL2RenderingContext.prototype,link=C.linkProgram,gp=C.getParameter,pp=C.getProgramParameter;window.__gpuBad=[];window.__gpuN=0;window.__gpuMax=0;
C.getParameter=function(k){const v=gp.call(this,k);if(k===this.MAX_TEXTURE_IMAGE_UNITS||k===this.MAX_VERTEX_TEXTURE_IMAGE_UNITS)return Math.min(v,16);if(k===this.MAX_VARYING_VECTORS)return Math.min(v,15);return v;};
C.linkProgram=function(p){link.call(this,p);window.__gpuN++;if(!pp.call(this,p,this.LINK_STATUS)){window.__gpuBad.push('連結失敗 '+this.getProgramInfoLog(p));return;}const T=[this.SAMPLER_2D,this.SAMPLER_CUBE,this.SAMPLER_3D,this.SAMPLER_2D_SHADOW,this.SAMPLER_2D_ARRAY],names=[];let n=0;for(let i=0;i<pp.call(this,p,this.ACTIVE_UNIFORMS);i++){const u=this.getActiveUniform(p,i);if(T.includes(u.type)){n+=u.size;names.push(u.name);}}window.__gpuMax=Math.max(window.__gpuMax,n);if(n>16)window.__gpuBad.push(n+' 張貼圖：'+names.join(' '));};
window.__slowCalls=[];const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>{if(f.name==='frame'){window.tick=f;return -1;}return raf(f);};let last=0;window.step=n=>{if(!last)last=performance.now();const r=__W,k=r.render;r.render=()=>{};try{for(let i=0;i<n;i++)tick(last+=40);}finally{r.render=k;}};})()"""
class H(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
def main():
    s=ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(ROOT)));threading.Thread(target=s.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        o=dict(args=['--ignore-gpu-blocklist','--disable-dev-shm-usage'])
        if os.getenv('CHROMIUM_PATH'):o['executable_path']=os.environ['CHROMIUM_PATH']
        b=pw.chromium.launch(**o);c=b.new_context(viewport=dict(width=412,height=892),has_touch=True,is_mobile=True);p=c.new_page();p.set_default_timeout(150000);p.on('pageerror',lambda e:print('頁面錯誤',str(e)[:300],flush=True))
        p.route('**/*',lambda r:r.continue_() if '127.0.0.1' in r.request.url else r.abort());p.add_init_script(LIMIT);p.add_init_script("localStorage.setItem('swampAngler.v1',%s)"%json.dumps(json.dumps(SAVE)))
        p.goto('http://127.0.0.1:%d/index.html'%s.server_port,wait_until='domcontentloaded');p.wait_for_function('!!window.__GAME_READY&&!!window.tick');p.evaluate("document.getElementById('startBtn').click();step(6)")
        for i,name in enumerate(p.evaluate('SPOTS.map(s=>s.id)')):
            p.evaluate('i=>{if(__G.boatExterior)document.getElementById("boatStation").click();__G.state="idle";__goSpot(i)}',i)
            for _ in range(6):p.wait_for_timeout(700);p.evaluate('step(16)')
            p.evaluate('__W.render()');bad=p.evaluate('__gpuBad');print(name,'著色器',p.evaluate('__gpuN'),'最多貼圖',p.evaluate('__gpuMax'),flush=True);assert not bad,bad
        b.close();print('PASS 所有釣點都在手機顯示晶片的極限內')
if __name__=='__main__':main()

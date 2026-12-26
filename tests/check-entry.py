"""Exercise real streamed startup, resumed downloads, slow engine, slow first draw and retry UI.

Use CHROMIUM_PATH to override Playwright Chromium. Local server only, no player accounts.
"""
import argparse
from functools import partial
import base64
import gzip
import json
import os
from pathlib import Path
from runpy import run_path
from threading import Thread, Event
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
common = run_path(str(ROOT/'tests/check-moon-boat.py'))
args = argparse.ArgumentParser(description=__doc__)
args.add_argument('--output', type=Path)
opts = args.parse_args()
main = (ROOT/'app_main.js').read_bytes()
packet = gzip.compress(main, compresslevel=5)
released, engine = Event(), Event()
calls = []


class Handler(common['Handler']):
    def do_GET(self):
        path = urlsplit(self.path).path
        calls.append(path)
        if path == '/vendor/three.min.js':
            engine.wait(20)
        if path != '/app_main.js':
            return super().do_GET()
        self.send_response(200)
        self.send_header('Content-Type', 'application/javascript')
        self.send_header('Content-Encoding', 'gzip')
        self.send_header('Content-Length', str(len(packet)))
        self.send_header('Cache-Control', 'public, max-age=0')
        self.end_headers()
        split = len(packet) // 2
        self.wfile.write(packet[:split])
        self.wfile.flush()
        released.wait(20)
        self.wfile.write(packet[split:])


def shot(name):
    if opts.output:
        opts.output.mkdir(parents=True, exist_ok=True)
        content = cdp.send('Page.captureScreenshot', {'format':'jpeg','quality':92})['data']
        (opts.output / (name+'.jpg')).write_bytes(base64.b64decode(content))


def visible():
    assert page.evaluate("""() => ['entryBar','entryStage','loadNote','entryClock'].every(id=>{
      const e=document.getElementById(id),r=e.getBoundingClientRect();
      return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth && r.width>0;
    }) && document.querySelector('#intro').scrollWidth<=innerWidth""")
    assert page.locator('#startBtn').is_disabled()


with common['Host'](('127.0.0.1', 0), partial(Handler, directory=str(ROOT))) as host, sync_playwright() as pw:
    Thread(target=host.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{host.server_port}'
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=[
        '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
    save = json.dumps(dict(common['SAVE'], spot=0, hour=10.2))
    ctx = browser.new_context(viewport={'width':355,'height':768},is_mobile=True,has_touch=True,
        storage_state={'origins':[{'origin':base,'localStorage':[{'name':'swampAngler.v1','value':save}]}]},
        service_workers='block')
    page = ctx.new_page()
    cdp = ctx.new_cdp_session(page)
    errors=[]
    page.add_init_script(common['CLOCK'])
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.set_default_timeout(22000)
    try:
        page.goto(base+'/',wait_until='commit')
        page.wait_for_function("parseInt(document.querySelector('#entryValue')?.innerText)>15")
        page.wait_for_function("document.querySelector('#entryClock')?.innerText.includes('1 秒')")
        pct = int(page.locator('#entryBar').get_attribute('aria-valuenow'))
        assert 20 < pct < 80 and page.locator('#entryValue').inner_text()==f'{pct}%'
        visible()
        shot('download')
        for w,h in [(320,568),(640,320),(768,355)]:
            page.set_viewport_size({'width':w,'height':h})
            visible()
        shot('landscape')
        released.set()
        page.wait_for_function("document.querySelector('#entryStage').innerText.includes('引擎')")
        assert page.locator('#entryBar').get_attribute('aria-valuenow') is None
        visible()
        shot('engine')
        page.set_viewport_size({'width':355,'height':768})
        engine.set()
        page.wait_for_function('!!window.__GAME_READY && !!window.tick')
        assert page.locator('#entryWait').is_hidden()
        assert page.locator('#entryClock').is_hidden()
        assert page.locator('#startBtn').is_enabled()
        assert not any('/lod/' in u or 'underwater/' in u for u in calls), calls
        # 封面底下只做小額度的暖機（W.warm），不可以整格整格地畫被遮住的湖
        assert page.evaluate('''() => {
          const original=__W.render;
          let count=0;__W.render=()=>{count++};
          try{stepGame(36);}finally{__W.render=original;}
          return count===0;
        }''')
        shot('ready')
        page.locator('#startBtn').tap()
        visible()
        assert '進入' in page.locator('#entryStage').inner_text()
        assert page.locator('#intro').is_visible()
        shot('enter')
        # Check the first world draw itself. A later scan could hide a duplicate
        # draw on the reflection or scenery layer if we only tested after entry.
        assert page.evaluate('''() => {
          const w=__W,r=w.renderer,base=r.render;
          let checked=0;
          r.render=function(scene,camera){
            if(scene!==w.scene || checked)return;
            for(const root of w.head.children){
              if(!root.userData.viewmodel)continue;
              root.traverse(o=>{
                if(!o.isMesh)return;
                checked++;
                if(o.layers.mask!==4)checked=-10000;
              });
            }
          };
          try{stepGame(4,true);}finally{r.render=base;}
          return checked>0;
        }''')
        # 封面留到第一個畫面真的畫齊（著色器編好、貼圖傳完）才收，最多 6.5 秒
        page.wait_for_function("()=>{stepGame(1,true);return document.getElementById('intro').classList.contains('hidden');}",timeout=60000)
        assert page.locator('#intro').is_hidden()
        # 素材還沒到齊時會停在「移動中」並顯示下載進度，到齊才能操作
        page.wait_for_function("()=>{stepGame(1,true);return __G.state==='idle'&&__G.third;}",timeout=90000)
        assert page.evaluate('__G.saveRef.lv')==64
        page.wait_for_function("performance.getEntriesByType('resource').some(r=>r.name.includes('/lod/'))")
        # 水下素材進場時不搶頻寬：進場要用的（天空、水面、釣竿、手、船、人物）全部要過之後，背景才預先下載（d.js 的 stockUp）
        early=next((i for i,u in enumerate(calls) if 'models/underwater/' in u),len(calls))
        need=[u for u in calls[early:] if any(k in u for k in ('env_day_','rod_real2','arms.glb','angler','tex/water'))]
        assert not need, (need,calls[:early])
        assert calls.count('/app_main.js')==1
        print('PASS gzip progress',pct,'%, timer, 4 mobile sizes, engine, first draw, deferred meshes')
        page.goto(base+'/?again',wait_until='domcontentloaded')
        page.wait_for_function('!!window.__GAME_READY && !!window.tick')
        assert calls.count('/app_main.js')==1, calls.count('/app_main.js')
        page.evaluate("document.getElementById('startBtn').click(); __W.render=()=>{throw Error('fixture')}; stepGame(4)")
        assert page.locator('#startBtn').inner_text()=='重新載入'
        assert page.locator('#entryClock').is_hidden()
        shot('retry')
        assert not errors, errors
        print('PASS same-version reuse after HTTP expiry, failed first draw offers recovery')
        # Intercept the optional SDK only after testing the browser's HTTP cache.
        # Allow choosing local play while a remembered login waits in the background.
        pending = []
        page.route('https://www.gstatic.com/firebasejs/**', lambda route: pending.append(route))
        page.evaluate("localStorage.setItem('swampAngler.cloud','1')")
        page.goto(base+'/?restore',wait_until='domcontentloaded')
        page.wait_for_function('!!window.__GAME_READY && !!window.tick')
        page.wait_for_function("document.querySelector('#cloudLine')?.textContent.includes('請稍候')")
        assert page.locator('#startBtn').is_enabled()
        page.evaluate('__W.renderer.beginBudget=null')
        page.locator('#startBtn').tap()
        page.wait_for_function("()=>{stepGame(2);return document.getElementById('intro').classList.contains('hidden')&&!document.getElementById('fade').classList.contains('on');}",timeout=60000)
        page.locator('#bSet').tap()
        waiting=page.get_by_role('button',name='連線中…')
        waiting.wait_for()
        assert waiting.is_disabled() and len(pending)==1
        pending.pop().abort()
        retry=page.get_by_role('button',name='重新連線')
        retry.wait_for()
        assert page.locator('#errBox').count()==0
        retry.tap()
        waiting.wait_for()
        assert len(pending)==1
        pending.pop().abort()
        retry.wait_for()
        assert page.locator('#errBox').count()==0
        assert page.evaluate('__G.saveRef.lv')==64 and not errors, errors
        print('PASS remembered account does not block play, settings wait, retry, local progress retained')
    finally:
        released.set()
        engine.set()
        browser.close()
        host.shutdown()

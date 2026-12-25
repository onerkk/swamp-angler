"""水下鏡頭檢查：每一個釣點都真的潛下去。

1. 手機顯示晶片極限（每支著色器最多 16 張貼圖、15 組內插向量）：check-phone-gpu 只看水面，這裡補水下。
2. 魚不能變成一團黑、夜裡也不能比白天亮：白天、傍晚、夜裡各畫一次，量魚身的亮度（2026-12-25 反光貼圖編碼錯誤，魚在傍晚整條全黑）。
3. 魚停在餌前面時嘴要朝著餌；預先備好之後，潛下去那一刻幾乎不用再編譯著色器。
4. 魚名卡和洩力面板在四種螢幕尺寸都不能疊在一起。
CHROMIUM_PATH 可指定瀏覽器；SPOTS_ONLY=dock,atoll 可只跑幾個釣點。
"""
import importlib.util
import json
import os
import threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('phone', ROOT / 'tests/check-phone-gpu.py')
phone = importlib.util.module_from_spec(spec)
spec.loader.exec_module(phone)

ANCHOR = 'const tvSea=new THREE.Vector3();'
HOOK = "window.__UWT={UW,SPECIES,place:()=>waterScene?.place(),get s(){return waterScene}};"


class Handler(phone.H):
    """只在測試伺服器上替 app_main.js 加掛鉤，正式檔沒有。"""

    def do_GET(self):
        if self.path.split('?')[0] != '/app_main.js':
            return super().do_GET()
        code = (ROOT / 'app_main.js').read_text()
        assert code.count(ANCHOR) == 1, '測試掛鉤的位置變了'
        data = code.replace(ANCHOR, HOOK + ANCHOR).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'text/javascript')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


DIVE = r"""([fish,L])=>{const {UW,SPECIES}=__UWT,G=__G,sp=SPECIES.find(s=>s.id===fish);G.state='lab';
 UW.start({sp,L,w:1,lvl:1,value:1,xpMul:1,grade:'A',u:.5});
 for(let i=0;i<150;i++){UW.setProgress(Math.min(1,i/100));UW.update(1/50);}
 const s=__UWT.s,f=s.scene.children.find(o=>o.scale&&Math.abs(o.scale.x-L)<1e-6),want=Math.atan2(f.position.z,-f.position.x);
 let e=(f.rotation.y-want)*57.3;e=((e+180)%360+360)%360-180;
 return [Math.round(e),__UWT.place(),__MDL.fishReady(fish)];}"""

SHOT = r"""L=>{const R=__W.renderer,gl=R.getContext(),s=__UWT.s,n0=R.info.programs.length;__UWT.UW.render();
 const f=s.scene.children.find(o=>o.scale&&Math.abs(o.scale.x-L)<1e-6),c=f.position.clone().project(s.cam);
 const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,k=Math.max(4,Math.round(w*.05)),px=new Uint8Array(4*k*k);
 gl.readPixels(Math.round((c.x*.5+.5)*w-k/2),Math.round((c.y*.5+.5)*h-k/2),k,k,gl.RGBA,gl.UNSIGNED_BYTE,px);
 let sum=0,top=0;for(let i=0;i<px.length;i+=4){const q=Math.max(px[i],px[i+1],px[i+2]);sum+=q;top=Math.max(top,q);}
 return [Math.round(sum/(k*k)),top,R.info.programs.length-n0];}"""

CARD = r"""()=>{const G=__G,t=document.getElementById('uwTag'),d=document.getElementById('dragDock');G.state='wait';G.timer=9;G.nib=3;step(2);
 document.body.classList.add('underwater');t.classList.remove('hidden');document.getElementById('uName').textContent='條紋狼鱸混種大型個體';
 const a=t.getBoundingClientRect(),b=d.getBoundingClientRect(),over=b.width&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
 const out=a.left<0||a.right>innerWidth;t.classList.add('hidden');document.body.classList.remove('underwater');G.state='idle';
 return over||out?[a.top,a.bottom,b.top,b.bottom].map(Math.round):null;}"""

HOUR = r"""h=>{const q=__G.state;__G.state='idle';for(let i=0;i<3;i++){__G.hour=h;step(1);__G.hour=h;}__G.state=q;}"""
GO = r"""i=>{if(__G.boatExterior)document.getElementById('boatStation').click();__G.state='idle';__goSpot(i);}"""
READY = r"""f=>{__MDL.want?.(f);return __MDL.fishReady(f)&&__G.state!=='travel';}"""


def warm(page):
    for _ in range(160):
        if page.evaluate('__UWT.UW.prepare()'):
            return
        page.wait_for_timeout(60)


def main():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    fails, seen = [], set()

    def on_console(m):
        if 'WebGLProgram' in m.text or 'image is undefined' in m.text:
            fails.append(m.text[:300])

    with sync_playwright() as pw:
        opt = dict(args=['--ignore-gpu-blocklist', '--disable-dev-shm-usage'])
        if os.getenv('CHROMIUM_PATH'):
            opt['executable_path'] = os.environ['CHROMIUM_PATH']
        browser = pw.chromium.launch(**opt)
        page = browser.new_context(viewport=dict(width=240, height=520), has_touch=True, is_mobile=True).new_page()
        page.set_default_timeout(150000)
        page.on('pageerror', lambda e: fails.append('頁面錯誤 ' + str(e)[:300]))
        page.on('console', on_console)
        page.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url else r.abort())
        page.add_init_script(phone.LIMIT)
        page.add_init_script("localStorage.setItem('swampAngler.v1',%s)" % json.dumps(json.dumps(phone.SAVE)))
        page.goto('http://127.0.0.1:%d/index.html' % server.server_port, wait_until='domcontentloaded')
        page.wait_for_function('!!window.__GAME_READY&&!!window.tick')
        page.evaluate("document.getElementById('startBtn').click();step(6)")
        spots = page.evaluate("SPOTS.map(s=>[s.id,s.loc||'lake'])")
        only = os.getenv('SPOTS_ONLY', '').split(',') if os.getenv('SPOTS_ONLY') else None
        for i, (name, loc) in enumerate(spots):
            if only and name not in only:
                continue
            page.evaluate(GO, i)
            fish, size = ('amber', .8) if loc == 'sea' else ('lmbass', .45)
            for _ in range(14):
                page.wait_for_timeout(600)
                page.evaluate('step(8)')
                if page.evaluate(READY, fish):
                    break
            page.evaluate("__G.state='lab'")
            warm(page)
            page.wait_for_timeout(1500)
            warm(page)
            row = []
            for hour in (11, 17.6, 22):
                page.evaluate(HOUR, hour)
                turn, place, ready = page.evaluate(DIVE, [fish, size])
                mean, top, new = page.evaluate(SHOT, size)
                page.evaluate("__UWT.UW.end();__G.state='idle'")
                row.append((hour, mean, top, new, turn))
                seen.add(place)
                if mean < 14 or top < 40:
                    fails.append('%s %s 點：魚身太暗 %s' % (name, hour, (mean, top)))
                if ready and abs(turn) > 12:
                    fails.append('%s：魚沒有朝著餌（差 %d 度）' % (name, turn))
            if row[2][1] > row[0][1] * 1.12:
                fails.append('%s：夜裡的魚比白天還亮 %s' % (name, (row[0][1], row[2][1])))
            if row[0][3] > 4:
                fails.append('%s：潛下去那一刻還要編譯 %d 支著色器' % (name, row[0][3]))
            print(name, place, '（時刻, 平均亮度, 最亮, 新著色器, 朝向誤差）', row, '最多貼圖', page.evaluate('__gpuMax'), flush=True)
            bad = page.evaluate('__gpuBad')
            assert not bad, bad
        for w, h in ((320, 640), (360, 780), (412, 892), (873, 393)):
            page.set_viewport_size(dict(width=w, height=h))
            hit = page.evaluate(CARD)
            if hit:
                fails.append('%d×%d：魚名卡被洩力面板蓋住 %s' % (w, h, hit))
        browser.close()
    assert not fails, '\n'.join(dict.fromkeys(fails))
    print('PASS 水下 %d 種環境：' % len(seen), '、'.join(sorted(seen)))


if __name__ == '__main__':
    main()

"""聽潮號（水下探索）檢查：真的按按鈕、拖曳轉向、追魚、開寶箱、上浮。

1. 下水、拍到魚、開寶箱、上浮，狀態要回到可以拋竿；重新整理後紀錄還在。
2. 五種螢幕尺寸：按鈕不出界、不互相蓋住；岸上的「下水看看」不壓到其他按鈕。
3. 冰湖沒鑽洞不能下水；威脅出現時立刻浮上來。
4. 大洋看不到底：沒有寶箱，但有魚，鏡頭不會掉到太深。
CHROMIUM_PATH 可指定瀏覽器。
"""
import importlib.util
import json
import math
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

GO = "i=>{if(__G.boatExterior)document.getElementById('boatStation').click();__G.state='idle';__goSpot(i);}"
QUIET = "()=>{window.__RR=window.__RR||__W.renderer.render;__W.renderer.render=()=>{};}"
OVER = r"""()=>{const L=[...document.querySelectorAll('#dive button,#dvJoy,#dvTip')].filter(e=>e.offsetWidth&&!e.closest('#dvCard')&&(e.id!=='dvTip'||e.textContent));
 const R=L.map(e=>[e.id,e.getBoundingClientRect()]),o=[];
 for(const [n,r] of R)if(r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight)o.push(n+' 出界');
 for(let i=0;i<R.length;i++)for(let j=0;j<i;j++){const a=R[i][1],b=R[j][1];if(a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1)o.push(R[j][0]+'×'+R[i][0]);}
 for(const e of L)if(e.tagName==='BUTTON'){const r=e.getBoundingClientRect();if(Math.min(r.width,r.height)<44)o.push(e.id+' 太小');}
 return o;}"""
SHORE = r"""()=>{const b=document.getElementById('diveBtn');if(b.hidden)return ['沒有出現'];const r=b.getBoundingClientRect(),o=[];if(r.left<0||r.right>innerWidth)o.push('出界');
 for(const e of document.querySelectorAll('button,.chip,#dragDock,#actBtn')){if(e===b||b.contains(e))continue;const q=e.getBoundingClientRect(),s=getComputedStyle(e);if(!q.width||s.visibility==='hidden'||s.display==='none'||+s.opacity<.05)continue;
  if(q.left<r.right&&q.right>r.left&&q.top<r.bottom&&q.bottom>r.top)o.push(e.id||e.className);}return o;}"""


class Drone:
    def __init__(self, page):
        self.p = page

    def state(self):
        return self.p.evaluate('__DIVE.state()')

    def goto(self, spot):
        i = self.p.evaluate('id=>SPOTS.findIndex(s=>s.id===id)', spot)
        self.p.evaluate(GO, i)
        for _ in range(30):
            self.p.wait_for_timeout(500)
            self.p.evaluate('step(8)')
            if self.p.evaluate("__G.state==='idle'&&!document.getElementById('fade').classList.contains('on')"):
                break
        self.p.wait_for_timeout(300)
        self.p.evaluate('step(8)')

    def start(self):
        self.p.evaluate("document.getElementById('diveBtn').click()")
        for _ in range(40):
            self.p.wait_for_timeout(300)
            if self.p.evaluate("document.body.classList.contains('diving')"):
                return True
        return False

    def step(self, n):
        self.p.evaluate('step(%d)' % n)

    def look(self, dy, dp):
        k = .0052 * 70 / 64
        self.p.evaluate("([x,y])=>{const u=document.getElementById('dive'),f=(t,a,b)=>u.dispatchEvent(new PointerEvent(t,{pointerId:7,bubbles:true,clientX:a,clientY:b}));f('pointerdown',150,220);f('pointermove',150+x,220+y);f('pointerup',150+x,220+y);}", [-dy / k, -dp / (k * .85)])

    def key(self, down):
        self.p.evaluate("t=>dispatchEvent(new KeyboardEvent(t,{code:'KeyW',bubbles:true,cancelable:true}))", 'keydown' if down else 'keyup')

    def seek(self, chest, stop, tries):
        for n in range(tries):
            s = self.state()
            if n > 8 and s['v'] < .12 and n % 9 == 0:
                self.p.evaluate("document.getElementById('dvRise').dispatchEvent(new PointerEvent('pointerdown',{pointerId:11,bubbles:true}))")
                self.step(16)
                self.p.evaluate("document.getElementById('dvRise').dispatchEvent(new PointerEvent('pointerup',{pointerId:11,bubbles:true}))")
            free = [f for f in s['fish'] if not f['shot']]
            t = s['box'] if chest else (min(free, key=lambda f: f['d']) if free else None)
            if not t:
                self.step(10)
                continue
            dx, dy, dz = t['x'] - s['pos'][0], t['y'] - s['pos'][1], t['z'] - s['pos'][2]
            h = math.hypot(dx, dz)
            turn = (math.atan2(-dx, -dz) - s['yaw'] + math.pi) % (2 * math.pi) - math.pi
            self.look(max(-.6, min(.6, turn)), max(-.4, min(.4, math.atan2(dy, h) - s['pitch'] - (0 if chest else .12))))
            self.key(math.hypot(h, dy) > stop and abs(turn) < .7 and (chest or s['v'] < .6))
            self.step(6)
            if chest and math.hypot(h, dy) <= stop:
                break
            if not chest and any(f['shot'] for f in s['fish']):
                break
        self.key(False)


def main():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(phone.H, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    fails = []

    def need(ok, why):
        if not ok:
            fails.append(why)

    with sync_playwright() as pw:
        opt = dict(args=['--ignore-gpu-blocklist', '--disable-dev-shm-usage'])
        if os.getenv('CHROMIUM_PATH'):
            opt['executable_path'] = os.environ['CHROMIUM_PATH']
        browser = pw.chromium.launch(**opt)
        ctx = browser.new_context(viewport=dict(width=360, height=780), has_touch=True, is_mobile=True)
        page = ctx.new_page()
        page.set_default_timeout(150000)
        page.on('pageerror', lambda e: fails.append('頁面錯誤 ' + str(e)[:300]))
        page.on('console', lambda m: fails.append(m.text[:300]) if 'WebGLProgram' in m.text or 'image is undefined' in m.text else None)
        page.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url else r.abort())
        page.add_init_script(phone.LIMIT)
        page.add_init_script("if(!localStorage.getItem('swampAngler.v1'))localStorage.setItem('swampAngler.v1',%s)" % json.dumps(json.dumps(phone.SAVE)))

        def boot():
            page.goto('http://127.0.0.1:%d/index.html' % server.server_port, wait_until='domcontentloaded')
            page.wait_for_function('!!window.__GAME_READY&&!!window.tick')
            page.evaluate("document.getElementById('startBtn').click();step(6)")
            page.evaluate(QUIET)

        boot()
        d = Drone(page)
        # 完整走一趟：湖邊
        d.goto('dock')
        for w, h in ((320, 640), (360, 780), (412, 892), (873, 393), (1440, 900)):
            page.set_viewport_size(dict(width=w, height=h))
            d.step(8)
            bad = page.evaluate(SHORE)
            need(not bad, '岸上按鈕 %d×%d：%s' % (w, h, bad))
        page.set_viewport_size(dict(width=360, height=780))
        coins = page.evaluate('__SAVE.coins')
        need(d.start(), '按了「下水看看」沒有下水')
        for _ in range(20):
            d.step(10)
            page.wait_for_timeout(300)
            if len(d.state()['fish']) > 3 and d.state()['box']:
                break
        s = d.state()
        need(len(s['fish']) > 2, '湖裡沒有魚')
        need(s['box'], '湖裡沒有寶箱')
        # 抽 400 個位置：箱子不能長在石頭或沉木裡，也不能放到纜線搆不著的地方
        spots = page.evaluate("Array.from({length:400},()=>__DIVE.chestSpot()).filter(q=>q&&Math.hypot(q.x,q.z)<=9.2).length")
        need(spots > 390, '寶箱位置不合格：400 個只有 %d 個可用' % spots)
        for w, h in ((320, 640), (360, 780), (412, 892), (873, 393), (1440, 900)):
            page.set_viewport_size(dict(width=w, height=h))
            d.step(4)
            bad = page.evaluate(OVER)
            need(not bad, '水下 %d×%d：%s' % (w, h, bad))
        page.set_viewport_size(dict(width=360, height=780))
        page.evaluate("document.getElementById('dvAct').click()")
        d.step(60)
        need(d.state()['marks'] > 0, '聲納沒有收到回音')
        d.seek(False, 1.2, 140)
        d.step(3)
        seen = page.evaluate('Object.keys(__SAVE.dive.sp).length')
        need(seen > 0, '追了很久還是拍不到魚')
        d.seek(True, 1.5, 120)
        need(d.state()['act'] == 'open', '開到寶箱旁邊，按鈕沒有變成「打開」')
        page.evaluate("document.getElementById('dvAct').click()")
        d.step(90)
        need(page.evaluate('__SAVE.dive.n') == 1, '寶箱沒有入帳')
        need('寶物' in page.evaluate("document.getElementById('dvCard').innerText"), '寶箱沒有顯示內容')
        need(page.evaluate('__SAVE.coins') > coins, '金幣沒有增加')
        page.evaluate("document.getElementById('dvUp').click()")
        page.wait_for_timeout(1400)
        d.step(8)
        need(page.evaluate("__G.state==='idle'&&!document.body.classList.contains('diving')&&!__DIVE.active()"), '上浮後沒有回到釣點')
        need(not page.evaluate("document.getElementById('diveBtn').hidden"), '上浮後按鈕沒有回來')
        need(d.start(), '第二次下不了水')
        d.step(60)
        page.wait_for_timeout(1500)
        d.step(20)
        need(not d.state()['box'], '同一天同一片水域又出現寶箱')
        page.evaluate("__FACE({x:0,z:-20});__FACE({x:0,z:-20})")
        page.wait_for_timeout(900)
        d.step(4)
        need(page.evaluate("__G.state==='idle'&&!__DIVE.active()"), '威脅出現時沒有浮上來')
        # 大洋：深不見底
        d.goto('blue')
        need(d.start(), '大洋下不了水')
        for _ in range(14):
            d.step(10)
            page.wait_for_timeout(300)
        page.evaluate("document.getElementById('dvSink').dispatchEvent(new PointerEvent('pointerdown',{pointerId:9,bubbles:true}))")
        d.step(300)
        s = d.state()
        need(s['fish'] and not s['box'], '大洋應該有魚、沒有寶箱')
        need(-8.1 < s['pos'][1] < -4, '大洋下潛深度不對 %.1f' % s['pos'][1])
        page.evaluate('__DIVE.end(true)')
        page.wait_for_timeout(600)
        # 冰湖：先鑽洞
        d.goto('ice')
        page.evaluate("document.getElementById('diveBtn').click()")
        page.wait_for_timeout(700)
        need(page.evaluate("__G.state==='idle'&&!__DIVE.active()"), '冰湖沒鑽洞也能下水')
        # 存檔
        kept = page.evaluate('JSON.stringify([Object.keys(__SAVE.dive.sp).length,__SAVE.dive.n])')
        page.evaluate('__saveNow()')
        boot()
        need(page.evaluate('JSON.stringify([Object.keys(__SAVE.dive.sp).length,__SAVE.dive.n])') == kept, '重新整理後紀錄不見了')
        need(not page.evaluate('__gpuBad.length'), str(page.evaluate('__gpuBad')))
        browser.close()
    assert not fails, '\n'.join(dict.fromkeys(fails))
    print('PASS 下水、拍魚、聲納、寶箱、上浮、五種尺寸、大洋、冰湖、存檔')


if __name__ == '__main__':
    main()

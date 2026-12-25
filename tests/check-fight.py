"""搏魚檢查：真的拋竿、起鉤、遛魚，各個方向都要上得來，沒力的魚不可以卡在搆不到的地方。
起因：魚游到碼頭木板底下，魚距 0.0、體力歸零卻永遠釣不上來，最後線自己磨斷。
用法：CHROMIUM_PATH=... python3 tests/check-fight.py [釣點…]"""
import importlib.util
import json
import os
import sys
import threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def mod(name, file):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'tests' / file)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


phone, hud = mod('phone', 'check-phone-gpu.py'), mod('hud', 'check-hud-layout.py')
# 一個會放線、會往反方向拉竿的普通玩家
BOT = r"""()=>{window.__fight=(yaw,power,max,seed)=>{let s=seed;const R=Math.random;Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647;};try{
 const b=document.getElementById('actBtn'),p=t=>new PointerEvent(t,{pointerId:1,bubbles:true,clientX:200,clientY:600});const dn=()=>b.dispatchEvent(p('pointerdown')),up=()=>{b.dispatchEvent(p('pointerup'));window.dispatchEvent(p('pointerup'));};
 __G.state='idle';__G.held=false;__G.yaw=__G.yawT=yaw;step(2);__G.yaw=__G.yawT=yaw;dn();for(let i=0;i<80&&__G.state==='charge'&&__G.power<power;i++){__G.yaw=__G.yawT=yaw;step(1);}up();
 for(let i=0;i<120&&__G.state!=='wait';i++)step(1);if(__G.state!=='wait')return {r:'no-wait '+__G.state};
 for(let k=0;k<260&&__G.state!=='fight';k++){if(__G.state==='wait'){__G.snag=false;__G.noBait=false;__G.nib=0;__G.timer=0;}if(__G.state==='bite'){step(9);if(__G.state==='bite'){dn();step(1);up();}}step(1);if(!/wait|bite|fight/.test(__G.state))return {r:'miss '+__G.state};}
 if(__G.state!=='fight')return {r:'no-bite'};const lab={};let stuck=0,worst=0,t=0,at=null;
 while(__G.state==='fight'&&t<max){const f=__G.f;__G.held=f.T<.78&&!(f.run&&f.T>.6);__G.rodSide=-f.latDir;if(!document.getElementById('netBtn').classList.contains('hidden')&&!f.run){f.netGo=true;}
  step(1);t+=.04;if(f.coverBy)lab[f.coverBy]=+((lab[f.coverBy]||0)+.04).toFixed(2);if(__G.state!=='fight')break;if(f.stam<=1&&f.d<6){stuck+=.04;if(stuck>worst){worst=stuck;at=[+f.pos.x.toFixed(2),+f.pos.z.toFixed(2),+f.d.toFixed(2),f.cover];}}else stuck=0;}
 const r=__G.state==='fight'?'STUCK':__G.state;__G.held=false;const F=__G.f||{},o={r,t:+t.toFixed(1),worst:+worst.toFixed(1),lab,at:F.pos&&[+F.pos.x.toFixed(1),+F.pos.z.toFixed(1),+F.d.toFixed(1)],stam:F.stam&&Math.round(F.stam)};return o;}finally{Math.random=R;}};}"""
# 站在岸上釣：[x, z, 面向]
STAND = dict(west=(-13.9, -8.4, 0), east=(16.4, -8.4, 0), pier=(-.4, .6, 1.35))
PLAN = dict(west=(0, .8, -.8, .4), east=(0, .8, -.8), pier=(0, .2), dock=(.95, -.95, 0, .5, -.5, .95, -.95, 0, .75, -.75), wood=(0, .9, -.9), atoll=(.9, -.9, 0), basalt=(.9, -.9))


def main():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(phone.H, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    fails = []
    with sync_playwright() as pw:
        opt = dict(args=['--ignore-gpu-blocklist', '--disable-dev-shm-usage'])
        if os.getenv('CHROMIUM_PATH'):
            opt['executable_path'] = os.environ['CHROMIUM_PATH']
        browser = pw.chromium.launch(**opt)
        page = browser.new_context(viewport=dict(width=412, height=892), has_touch=True, is_mobile=True).new_page()
        page.set_default_timeout(150000)
        page.on('pageerror', lambda e: fails.append('頁面錯誤 ' + str(e)[:300]))
        page.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url else r.abort())
        page.add_init_script(phone.LIMIT)
        page.add_init_script("if(!localStorage.getItem('swampAngler.v1'))localStorage.setItem('swampAngler.v1',%s)" % json.dumps(json.dumps(phone.SAVE)))
        page.goto('http://127.0.0.1:%d/index.html' % server.server_port, wait_until='domcontentloaded')
        page.wait_for_function('!!window.__GAME_READY&&!!window.tick')
        page.evaluate("document.getElementById('startBtn').click();step(6)")
        page.evaluate(hud.QUIET)
        page.evaluate("__SAVE.kayak=true;__SAVE.yacht=true;__SAVE.uw=false;__SAVE.auto=false;__SAVE.view3=true;1")
        page.evaluate(BOT)
        for spot in sys.argv[1:] or PLAN:
            page.evaluate("id=>{const i=Math.max(0,SPOTS.findIndex(s=>s.id===id));__G.state='idle';__goSpot(i);}", spot)
            for _ in range(60):
                page.wait_for_timeout(400)
                page.evaluate('step(8)')
                if page.evaluate("__G.state==='idle'&&!document.getElementById('fade').classList.contains('on')"):
                    break
            if spot in STAND:
                page.wait_for_function('__TOWN.ready()')
                page.evaluate('([x,z,a])=>{__TOWN.place(x,z,a);step(4);__TOWN.stop();step(20)}', STAND[spot])
                where = page.evaluate('[__TOWN.active(),__G.base.x,__G.base.z,__TOWN.canFish(__G.head)]')
                if where[0] or abs(where[1] - STAND[spot][0]) > .3 or not where[3]:
                    fails.append('%s：停下來沒有在原地拿出竿子 %s' % (spot, where))
            half = page.evaluate("()=>{const h=__W.fishingPhysics.boxes.find(b=>b.label==='船體');return h?h.max.x:0}")
            if half > 3:
                fails.append('%s：船殼半寬 %.0f 公尺，模型在海上才載入時量錯了' % (spot, half))
            won = fought = 0
            for i, yaw in enumerate(PLAN.get(spot, (0, .9, -.9))):
                r = page.evaluate('([y,p,s])=>__fight(y,p,110,s)', [yaw, .25 + .6 * ((i * 37) % 10) / 10, 1000 + i * 7919])
                page.evaluate("__G.held=false;__G.state='idle';document.body.classList.remove('catching');document.querySelectorAll('#catch,[id$=Box]').forEach(e=>e.classList.add('hidden'));step(4)")
                if 'no-' in r['r'] or r['r'].startswith('miss'):
                    continue
                fought += 1
                won += r['r'] == 'land'
                if r['r'] == 'STUCK' or r['worst'] > 9:
                    fails.append('%s 方向 %.2f：沒力的魚卡住 %s' % (spot, yaw, r))
                if '碼頭木板' in r['lab'] or '岸' in r['lab']:
                    fails.append('%s：線不該被自己站的碼頭或隱形的岸擋住 %s' % (spot, r['lab']))
            print(spot, '中魚', fought, '上來', won, flush=True)
            if spot in ('dock', *STAND) and won < fought * .75:
                fails.append('%s 上魚率太低 %d/%d' % (spot, won, fought))
            if spot in STAND:
                now = page.evaluate('[__G.base.x,__G.base.z]')
                if abs(now[0] - STAND[spot][0]) + abs(now[1] - STAND[spot][1]) > .5:
                    fails.append('%s：釣完人被搬走了 %s' % (spot, now))
        browser.close()
    assert not fails, '\n'.join(fails)
    print('PASS 每個方向的魚都遛得上來')


if __name__ == '__main__':
    main()

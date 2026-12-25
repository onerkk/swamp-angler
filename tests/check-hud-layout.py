"""抬頭顯示排版檢查：每種操作狀態 × 八種螢幕尺寸，抓出按鈕互相重疊、超出畫面、太小、字被切。

看到「A × B」就是 A 和 B 疊在一起。新增按鈕時請放進 #hudNotes / #hudSide / #boatTools 這些容器，不要自己寫 position:fixed。
用法：CHROMIUM_PATH=... python3 tests/check-hud-layout.py [狀態名稱 ...]
"""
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
spec = importlib.util.spec_from_file_location('phone', ROOT / 'tests/check-phone-gpu.py')
phone = importlib.util.module_from_spec(spec)
spec.loader.exec_module(phone)

SIZES = ((320, 640), (360, 780), (412, 892), (640, 360), (780, 360), (892, 412), (820, 1180), (1440, 900))
QUIET = "()=>{window.__RR=window.__RR||__W.renderer.render;__W.renderer.render=()=>{};}"
AUDIT = r"""()=>{document.querySelectorAll('[id$=Box]').forEach(e=>e.classList.add('hidden'));   // 手記等對話框會自己跳出來，先收掉
 const Q=['#top .ledger','#top .ib','#top2 .conditions','#top2 button','#bCam','#top3 button','#fpsDisplay','#boatTools button','#dragDock','#act','#joy','#actSub','#wxNav','#wxAct','#hotChip','#scene','#fxBar span','#tour','#castTag','#magWin','#fight','#hook','#boatDial','#boatMenu','#uwTag','#dockPractice','#combo','#traceChip','#lureHud','#toast','#pipFrame','#homeUI .btn','#hallUI button'];
 const vis=e=>{for(let p=e;p&&p!==document;p=p.parentElement){const s=getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'||+s.opacity<.06)return false;}return true;};
 const L=[],o=[];
 for(const q of Q)for(const e of document.querySelectorAll(q)){const r=e.getBoundingClientRect();if(r.width<3||r.height<3||!vis(e)||L.some(x=>x.e===e))continue;if(/^#(actSub|hotChip|scene|castTag|toast)$/.test(q)&&!e.textContent.trim())continue;L.push({e,n:e.id?'#'+e.id:q,r,b:e.tagName==='BUTTON'});}
 for(const {e,n,r,b} of L){if(r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5)o.push('出界 '+n);
  if(b&&Math.min(r.width,r.height)<38)o.push('太小 '+n+' '+Math.round(r.width)+'x'+Math.round(r.height));if(b&&e.scrollWidth>e.clientWidth+1)o.push('字被切 '+n);}
 for(const q of['#coin','#lvN','#clock','#wxI','#baitN','#depthTxt','#top2 .conditions','#top2 button span'])for(const e of document.querySelectorAll(q)){if(!vis(e))continue;for(let x=e;x&&x.id!=='hud';x=x.parentElement){const c=getComputedStyle(x);if(c.overflowX!=='visible'&&x.scrollWidth>x.clientWidth+1){o.push('文字被切 '+(e.id||q)+' '+e.textContent.trim());break;}}}
 // 真的點得到：按鈕中心最上層就是它自己（蓋著透明容器也算錯）
 for(const e of [...L.filter(x=>x.b).map(x=>x.e),document.querySelector('#dragBtn .dtrk'),document.getElementById('joy')]){if(!e||!vis(e)||getComputedStyle(e).pointerEvents==='none')continue;const r=e.getBoundingClientRect();if(!r.width)continue;const at=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(at&&!e.contains(at)&&!at.contains(e))o.push('點不到 '+(e.id||e.className)+'（被 '+(at.id||at.className||at.tagName)+' 蓋住）');}
 const t=document.getElementById('actLbl'),k=document.getElementById('actBtn');if(vis(t)){const a=t.getBoundingClientRect(),c=k.getBoundingClientRect();if(Math.hypot(a.width/2,a.height/2)>c.width*.53||a.height>c.height*.72)o.push('主按鈕字太擠 '+t.textContent);}
 for(let i=0;i<L.length;i++)for(let j=0;j<i;j++){const x=L[i],y=L[j];if(x.e.contains(y.e)||y.e.contains(x.e))continue;
  const w=Math.min(x.r.right,y.r.right)-Math.max(x.r.left,y.r.left),h=Math.min(x.r.bottom,y.r.bottom)-Math.max(x.r.top,y.r.top);if(w<=3||h<=3)continue;
  // 圓形的主按鈕與搖桿：外框四角是空的
  if(/^#(act|joy)$/.test(x.n+'')||/^#(act|joy)$/.test(y.n+''))if(Math.min(w,h)<14)continue;
  o.push(y.n+' × '+x.n);}
 return o;}"""
PRESS = "const b=document.getElementById('actBtn'),p=t=>new PointerEvent(t,{pointerId:1,bubbles:true,clientX:200,clientY:600});const tap=()=>{b.dispatchEvent(p('pointerdown'));step(1);b.dispatchEvent(p('pointerup'));window.dispatchEvent(p('pointerup'));};"
CAST = "()=>{%sconst G=__G;b.dispatchEvent(p('pointerdown'));step(14);b.dispatchEvent(p('pointerup'));window.dispatchEvent(p('pointerup'));for(let i=0;i<40&&!/wait|lure/.test(G.state);i++)step(4);G.snag=false;G.timer=40;G.nib=3;step(2);return G.state;}" % PRESS
BITE = "()=>{const G=__G;__SAVE.uw=false;for(let i=0;i<60&&G.state!=='bite';i++){if(G.state==='wait'){G.snag=false;G.nib=0;G.timer=0;}step(1);}return G.state;}"
FIGHT = "()=>{%sconst G=__G;for(let k=0;k<160&&G.state!=='fight';k++){if(G.state==='wait'){G.snag=false;G.noBait=false;G.nib=0;G.timer=0;step(2);}if(G.state==='bite'){step(9);if(G.state==='bite')tap();}step(2);}document.getElementById('netBtn').classList.remove('hidden');const t=document.getElementById('toast');t.textContent='魚線碰到倒木樹枝！放手降低張力，左右控竿尋找能把魚帶出的角度';t.className='show warn';return G.state;}" % PRESS
FULL = "()=>{const s=(id,h)=>{const e=document.getElementById(id);e.hidden=false;e.classList.remove('hidden');e.innerHTML=h;};s('hotChip','魚群活躍中');s('scene','✨ 海豚群<small>按 📷 拍下來</small>');s('fxBar','<span>☕ 12分</span><span>🍀 3分</span>');s('traceChip','<span>紅尾虹鱒在附近・還有 5 竿</span>');s('tour','大賽 02:31<br>第 2 名 3.4kg');s('combo','連擊 <b>×4</b><small>獎勵 +20%</small>');}"
CHEST = "()=>{const a=document.getElementById('wxAct'),n=document.getElementById('wxNav');a.textContent='打開古代寶箱';n.querySelector('b').textContent='龍宮鐘乳石洞';n.querySelector('small').textContent='1250 m';for(const e of[a,n]){e.hidden=false;Object.defineProperty(e,'hidden',{get:()=>false,set(){},configurable:true});}}"
CHEST_OFF = "()=>{for(const i of['wxAct','wxNav']){const e=document.getElementById(i);delete e.hidden;e.hidden=true;}}"


def main():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(phone.H, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    only, fails = sys.argv[1:], []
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

        def boot():
            page.goto('http://127.0.0.1:%d/index.html' % server.server_port, wait_until='domcontentloaded')
            page.wait_for_function('!!window.__GAME_READY&&!!window.tick')
            page.evaluate("document.getElementById('startBtn').click();step(6)")
            page.evaluate(QUIET)
            page.evaluate("__SAVE.kayak=true;__SAVE.yacht=true;__SAVE.fps=true;__SAVE.baits.spoon=9;1")

        def goto(spot):
            i = page.evaluate('id=>SPOTS.findIndex(s=>s.id===id)', spot)
            page.evaluate("i=>{if(__G.voyaging)document.getElementById('actBtn').click();document.body.classList.contains('toolsOpen')&&document.getElementById('tackleMenu').click();for(const k of['fight','hook','castTag'])document.getElementById(k).classList.add('hidden');__G.state='idle';__goSpot(i);}", i)
            for _ in range(40):
                page.wait_for_timeout(400)
                page.evaluate('step(8)')
                if page.evaluate("__G.state==='idle'&&!document.getElementById('fade').classList.contains('on')"):
                    break
            page.wait_for_timeout(300)
            page.evaluate("step(6);document.querySelector('[data-k=ok]')?.click();document.querySelectorAll('[id$=Box]').forEach(e=>e.classList.add('hidden'));step(2)")

        def click(i):
            page.evaluate("i=>{document.getElementById(i).click();step(8);}", i)

        def want(state, script):
            got = page.evaluate(script)
            if got != state:
                fails.append('沒有進到「%s」狀態（%s）' % (state, got))

        def home():
            goto('dock')
            page.evaluate('__goHome();1')
            for _ in range(20):
                page.wait_for_timeout(500)
                page.evaluate('step(4)')
                if page.evaluate("document.body.classList.contains('athome')&&!document.getElementById('fade').classList.contains('on')"):
                    break
            page.evaluate("document.querySelectorAll('[id$=Box]').forEach(e=>e.classList.add('hidden'));1")

        states = [
            ('碼頭', lambda: goto('dock')),
            ('划船', lambda: goto('wood')),
            ('工具列', lambda: (goto('wood'), click('tackleMenu'))),
            ('遊艇釣位', lambda: goto('atoll')),
            ('航行', lambda: (goto('atoll'), click('boatStation'))),
            ('航行回正', lambda: page.evaluate("document.getElementById('boatCenter').hidden=false;1")),
            ('航行寶箱', lambda: page.evaluate(CHEST)),
            ('航行選單', lambda: (page.evaluate(CHEST_OFF), click('boatMenu'))),
            ('冰湖', lambda: goto('ice')),
            ('事件滿載', lambda: (goto('wood'), page.evaluate(FULL))),
            ('新手練習', lambda: (goto('dock'), page.evaluate("()=>{const d=document.getElementById('dockPractice');d.classList.remove('hidden');d.querySelector('span').textContent='等浮標整個沉下去，再點「起鉤」';}"), want('wait', CAST))),
            ('等魚', lambda: (page.evaluate("document.getElementById('dockPractice').classList.add('hidden');1"), goto('wood'), want('wait', CAST), page.evaluate("()=>{const c=document.getElementById('castTag');c.innerHTML='拋竿距離<b>28.40 米</b>';c.classList.remove('hidden');}"))),
            ('咬餌', lambda: want('bite', BITE)),
            ('搏魚', lambda: want('fight', FIGHT)),
            ('路亞', lambda: (boot(), page.evaluate("__SAVE.bait='spoon';1"), goto('dock'), want('lure', CAST))),
            ('小屋', lambda: (boot(), home())),
            ('標本館', lambda: (click('bHall'), page.wait_for_timeout(3000), page.evaluate('step(8)'))),
        ]
        boot()
        count = 0
        for name, enter in states:
            if only and name not in only:
                continue
            page.set_viewport_size(dict(width=412, height=892))
            enter()
            for w, h in SIZES:
                page.set_viewport_size(dict(width=w, height=h))
                page.evaluate('step(1)')
                page.wait_for_timeout(260)
                bad = page.evaluate(AUDIT)
                count += 1
                if bad:
                    fails.append('%s %d×%d：%s' % (name, w, h, '、'.join(bad)))
                    print(fails[-1], flush=True)
            print('✓ ' + name, page.evaluate('__G.state'), flush=True)
        browser.close()
    server.shutdown()
    assert not fails, '\n'.join(dict.fromkeys(fails))
    print('PASS %d 個畫面：沒有重疊、出界、太小、切字' % count)


if __name__ == '__main__':
    main()
